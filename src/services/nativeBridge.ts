import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { StatusBar, Style } from '@capacitor/status-bar';
import { SplashScreen } from '@capacitor/splash-screen';
import { Preferences } from '@capacitor/preferences';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { Keyboard } from '@capacitor/keyboard';

export function isNativeAndroid(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

export function isNativePlatform(): boolean {
  return Capacitor.isNativePlatform();
}

export async function initNativePlatform(
  isDark: boolean,
  onHardwareBack?: () => boolean
): Promise<() => void> {
  if (!Capacitor.isNativePlatform()) {
    return () => {};
  }

  try {
    await StatusBar.setStyle({ style: isDark ? Style.Dark : Style.Light });
    if (isNativeAndroid()) {
      await StatusBar.setBackgroundColor({ color: isDark ? '#0B0D17' : '#F8FAFC' });
    }
  } catch {
    // Ignore on platforms where StatusBar isn't active
  }

  try {
    await SplashScreen.hide();
  } catch {
    // Ignore
  }

  try {
    await Keyboard.setScroll({ isDisabled: false });
  } catch {
    // Ignore
  }

  const backHandle = await CapApp.addListener('backButton', ({ canGoBack }) => {
    if (onHardwareBack && onHardwareBack()) {
      return;
    }
    if (canGoBack && window.history.length > 1) {
      window.history.back();
    } else {
      CapApp.exitApp();
    }
  });

  return () => {
    backHandle.remove();
  };
}

export async function updateNativeStatusBar(isDark: boolean): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await StatusBar.setStyle({ style: isDark ? Style.Dark : Style.Light });
    if (isNativeAndroid()) {
      await StatusBar.setBackgroundColor({ color: isDark ? '#0B0D17' : '#F8FAFC' });
    }
  } catch {
    // Ignore
  }
}

export async function savePreference(key: string, value: string): Promise<void> {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Ignore storage quota issues
  }
  if (Capacitor.isNativePlatform()) {
    try {
      await Preferences.set({ key, value });
    } catch {
      // Ignore
    }
  }
}

export async function getPreference(key: string): Promise<string | null> {
  if (Capacitor.isNativePlatform()) {
    try {
      const res = await Preferences.get({ key });
      if (res.value !== null) return res.value;
    } catch {
      // Fallback to localStorage
    }
  }
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export async function exportFileCrossPlatform(
  filename: string,
  content: string,
  mimeType: string
): Promise<{ method: 'native-share' | 'download'; location?: string }> {
  if (Capacitor.isNativePlatform()) {
    try {
      const writeRes = await Filesystem.writeFile({
        path: filename,
        data: content,
        directory: Directory.Cache,
        encoding: Encoding.UTF8,
      });

      await Share.share({
        title: filename,
        text: 'HSC Study OS Backup / Export',
        url: writeRes.uri,
        dialogTitle: 'Save or Share HSC Study OS File',
      });
      return { method: 'native-share', location: writeRes.uri };
    } catch {
      // Fall through to browser download
    }
  }

  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  return { method: 'download' };
}

export async function exportPdfCrossPlatform(
  filename: string,
  base64Data: string,
  blob: Blob
): Promise<{ method: 'native-share' | 'download'; location?: string }> {
  if (Capacitor.isNativePlatform()) {
    try {
      const writeRes = await Filesystem.writeFile({
        path: filename,
        data: base64Data,
        directory: Directory.Cache,
      });

      await Share.share({
        title: filename,
        text: 'HSC Study OS Academic Report (PDF)',
        url: writeRes.uri,
        dialogTitle: 'Save or Share HSC Study OS PDF Report',
      });
      return { method: 'native-share', location: writeRes.uri };
    } catch {
      // Fall through to browser download
    }
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  return { method: 'download' };
}
