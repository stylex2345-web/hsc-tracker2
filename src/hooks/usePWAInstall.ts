import { useEffect, useState } from 'react';
import { isNativePlatform } from '../services/nativeBridge';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

interface PwaGlobalState {
  deferredPrompt: BeforeInstallPromptEvent | null;
  isInstalled: boolean;
  isIOS: boolean;
  isMobile: boolean;
  isInAppBrowser: boolean;
}

const listeners = new Set<() => void>();

function detectInitialState(): PwaGlobalState {
  if (typeof window === 'undefined') {
    return {
      deferredPrompt: null,
      isInstalled: false,
      isIOS: false,
      isMobile: false,
      isInAppBrowser: false,
    };
  }

  const ua = window.navigator.userAgent || '';
  const uaLower = ua.toLowerCase();
  const isIOS =
    /iphone|ipad|ipod/.test(uaLower) ||
    (uaLower.includes('macintosh') && 'ontouchend' in document);
  const isAndroid = /android/.test(uaLower);
  const isMobile = isIOS || isAndroid || /mobile|tablet/.test(uaLower);
  const isInAppBrowser = /fban|fbav|instagram|line\/|wv\)|; wv\)/i.test(ua);

  const isStandalone =
    isNativePlatform() ||
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true;

  return {
    deferredPrompt: null,
    isInstalled: isStandalone,
    isIOS,
    isMobile,
    isInAppBrowser,
  };
}

let globalState: PwaGlobalState = detectInitialState();

function notifyListeners() {
  listeners.forEach((cb) => cb());
}

if (typeof window !== 'undefined' && !isNativePlatform()) {
  window.addEventListener('beforeinstallprompt', (e: Event) => {
    e.preventDefault();
    globalState = {
      ...globalState,
      deferredPrompt: e as BeforeInstallPromptEvent,
    };
    notifyListeners();
  });

  window.addEventListener('appinstalled', () => {
    globalState = {
      ...globalState,
      isInstalled: true,
      deferredPrompt: null,
    };
    notifyListeners();
  });

  const displayMedia = window.matchMedia('(display-mode: standalone)');
  displayMedia.addEventListener?.('change', (e) => {
    if (e.matches) {
      globalState = {
        ...globalState,
        isInstalled: true,
        deferredPrompt: null,
      };
      notifyListeners();
    }
  });
}

export function usePWAInstall() {
  const [state, setState] = useState<PwaGlobalState>(() => globalState);

  useEffect(() => {
    const sync = () => setState({ ...globalState });
    listeners.add(sync);
    sync();
    return () => {
      listeners.delete(sync);
    };
  }, []);

  const install = async (): Promise<'installed' | 'dismissed' | 'unavailable'> => {
    const promptEvent = globalState.deferredPrompt;
    if (!promptEvent) return 'unavailable';

    try {
      await promptEvent.prompt();
      const { outcome } = await promptEvent.userChoice;
      globalState = {
        ...globalState,
        deferredPrompt: null,
        isInstalled: outcome === 'accepted' ? true : globalState.isInstalled,
      };
      notifyListeners();
      return outcome === 'accepted' ? 'installed' : 'dismissed';
    } catch {
      return 'unavailable';
    }
  };

  return {
    isInstallable: Boolean(state.deferredPrompt),
    isInstalled: state.isInstalled,
    isIOS: state.isIOS,
    isMobile: state.isMobile,
    isInAppBrowser: state.isInAppBrowser,
    install,
  };
}
