/* AI Vision Code IDE (browser edition) – where the free libraries are loaded from.
 * Everything comes from the jsDelivr CDN; the browser caches it after the first visit.
 */
(function () {
  const NPM = 'https://cdn.jsdelivr.net/npm/';
  window.AIV_CONFIG = {
    // The "full" Pyodide distribution includes the numpy and OpenCV packages.
    pyodide: 'https://cdn.jsdelivr.net/pyodide/v0.27.7/full/',
    faceapi: NPM + '@vladmandic/face-api@1.7.15/dist/face-api.js',
    faceModels: NPM + '@vladmandic/face-api@1.7.15/model/',
  };

  const loaded = {};
  window.loadScript = function (url) {
    if (loaded[url]) return loaded[url];
    loaded[url] = new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = url; s.crossOrigin = 'anonymous'; s.async = true;
      s.onload = res;
      s.onerror = () => { delete loaded[url]; rej(new Error('Could not load ' + url + ' – check the internet connection.')); };
      document.head.appendChild(s);
    });
    return loaded[url];
  };
})();
