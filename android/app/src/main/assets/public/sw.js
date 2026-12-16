/**
 * Copyright 2018 Google Inc. All Rights Reserved.
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *     http://www.apache.org/licenses/LICENSE-2.0
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

// If the loader is already loaded, just stop.
if (!self.define) {
  let registry = {};

  // Used for `eval` and `importScripts` where we can't get script URL by other means.
  // In both cases, it's safe to use a global var because those functions are synchronous.
  let nextDefineUri;

  const singleRequire = (uri, parentUri) => {
    uri = new URL(uri + ".js", parentUri).href;
    return registry[uri] || (
      
        new Promise(resolve => {
          if ("document" in self) {
            const script = document.createElement("script");
            script.src = uri;
            script.onload = resolve;
            document.head.appendChild(script);
          } else {
            nextDefineUri = uri;
            importScripts(uri);
            resolve();
          }
        })
      
      .then(() => {
        let promise = registry[uri];
        if (!promise) {
          throw new Error(`Module ${uri} didn’t register its module`);
        }
        return promise;
      })
    );
  };

  self.define = (depsNames, factory) => {
    const uri = nextDefineUri || ("document" in self ? document.currentScript.src : "") || location.href;
    if (registry[uri]) {
      // Module is already loading or loaded.
      return;
    }
    let exports = {};
    const require = depUri => singleRequire(depUri, uri);
    const specialDeps = {
      module: { uri },
      exports,
      require
    };
    registry[uri] = Promise.all(depsNames.map(
      depName => specialDeps[depName] || require(depName)
    )).then(deps => {
      factory(...deps);
      return exports;
    });
  };
}
define(['./workbox-afac4cd2'], (function (workbox) { 'use strict';

  self.skipWaiting();
  workbox.clientsClaim();
  /**
   * The precacheAndRoute() method efficiently caches and responds to
   * requests for URLs in the manifest.
   * See https://goo.gl/S9QRab
   */
  workbox.precacheAndRoute([{
    "url": "pwa-maskable-512x512.png",
    "revision": "59986c0a5709530f4f09a8834ddfd8e0"
  }, {
    "url": "pwa-512x512.png",
    "revision": "4dc1c30a4917c7299559e0923bf5a451"
  }, {
    "url": "pwa-192x192.png",
    "revision": "da8c8b1ce57b5b0b03b90fdaad2fd66f"
  }, {
    "url": "index.html",
    "revision": "f021edb66e5e827193ef82b4c3844a63"
  }, {
    "url": "icon.svg",
    "revision": "5f1234ee4b6ead4e5d4f3547a77e0ced"
  }, {
    "url": "favicon.ico",
    "revision": "33eb0f7ce8fee2225b32fccc085eac9f"
  }, {
    "url": "apple-touch-icon.png",
    "revision": "df04ebde188d4668e9f0cbd1ef3816d0"
  }, {
    "url": "src/assets/images/hsc_notebook_detail_1796111615569.jpg",
    "revision": "9d76cd7c117d578ffd36892ec4ef008e"
  }, {
    "url": "src/assets/images/hsc_hero_desk_1796111614566.jpg",
    "revision": "b6d87df6fa698759e73594cacf43a376"
  }, {
    "url": "src/assets/images/hsc_emblem_icon_1796111613550.jpg",
    "revision": "db8d84e7bd5a344f890e486ebaf6aab8"
  }, {
    "url": "assets/workbox-window.prod.es5-Bd17z0YL.js",
    "revision": null
  }, {
    "url": "assets/web-wDV_9M4b.js",
    "revision": null
  }, {
    "url": "assets/web-LiZs4HMj.js",
    "revision": null
  }, {
    "url": "assets/web-DCZECue2.js",
    "revision": null
  }, {
    "url": "assets/web-BtH6WbwG.js",
    "revision": null
  }, {
    "url": "assets/web-Bo4D3ZrO.js",
    "revision": null
  }, {
    "url": "assets/web-BC3hI7Rz.js",
    "revision": null
  }, {
    "url": "assets/purify.es-B_dfWLHp.js",
    "revision": null
  }, {
    "url": "assets/index.es-DjRfkpMF.js",
    "revision": null
  }, {
    "url": "assets/index-D0okNEr7.js",
    "revision": null
  }, {
    "url": "assets/index-CC3Rb7Sr.css",
    "revision": null
  }, {
    "url": "assets/html2canvas-BKfu9Aty.js",
    "revision": null
  }, {
    "url": "assets/hsc_notebook_detail_1796111615569-cACNDLft.jpg",
    "revision": null
  }, {
    "url": "assets/hsc_hero_desk_1796111614566-BBeOKatv.jpg",
    "revision": null
  }, {
    "url": "apple-touch-icon.png",
    "revision": "df04ebde188d4668e9f0cbd1ef3816d0"
  }, {
    "url": "favicon.ico",
    "revision": "33eb0f7ce8fee2225b32fccc085eac9f"
  }, {
    "url": "icon.svg",
    "revision": "5f1234ee4b6ead4e5d4f3547a77e0ced"
  }, {
    "url": "pwa-192x192.png",
    "revision": "da8c8b1ce57b5b0b03b90fdaad2fd66f"
  }, {
    "url": "pwa-512x512.png",
    "revision": "4dc1c30a4917c7299559e0923bf5a451"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "59986c0a5709530f4f09a8834ddfd8e0"
  }, {
    "url": "manifest.webmanifest",
    "revision": "a3731929536d15a367b5b0ad1dc69ede"
  }], {});
  workbox.cleanupOutdatedCaches();
  workbox.registerRoute(new workbox.NavigationRoute(workbox.createHandlerBoundToURL("/index.html")));
  workbox.registerRoute(/^https:\/\/fonts\.googleapis\.com\/.*/i, new workbox.CacheFirst({
    "cacheName": "google-fonts-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 10,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');
  workbox.registerRoute(/^https:\/\/fonts\.gstatic\.com\/.*/i, new workbox.CacheFirst({
    "cacheName": "gstatic-fonts-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 10,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');

}));
