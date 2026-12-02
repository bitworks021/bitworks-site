/* AI Vision Pro 8 – where the free AI libraries are loaded from.
 * Everything comes from free public CDNs (jsDelivr + Google MediaPipe model
 * storage), so the Netlify site itself only serves a few small files.
 * Add ?local=1 to the URL to load libraries from /vendor/ instead (offline labs).
 */
(function () {
  const local = new URLSearchParams(location.search).has('local');
  const NPM = local ? '/vendor/' : 'https://cdn.jsdelivr.net/npm/';
  const MP_MODELS = local ? '/vendor/mediapipe-models/' : 'https://storage.googleapis.com/mediapipe-models/';
  window.AIV_CONFIG = {
    local,
    pyodide: NPM + 'pyodide@0.27.7/',
    codemirror: NPM + 'codemirror@5.65.21/',
    faceapi: NPM + '@vladmandic/face-api@1.7.15/dist/face-api.js',
    faceModels: NPM + '@vladmandic/face-api@1.7.15/model/',
    mediapipe: NPM + '@mediapipe/tasks-vision@0.10.34/vision_bundle.mjs',
    mediapipeWasm: NPM + '@mediapipe/tasks-vision@0.10.34/wasm',
    tesseract: NPM + 'tesseract.js@5.1.1/dist/tesseract.min.js',
    tesseractWorker: NPM + 'tesseract.js@5.1.1/dist/worker.min.js',
    tesseractCore: NPM + 'tesseract.js-core@5.1.1/',
    tesseractLang: NPM + '@tesseract.js-data/eng@1.0.0/4.0.0_best_int',
    jsqr: NPM + 'jsqr@1.4.0/dist/jsQR.js',
    fontCss: local ? null : NPM + '@fontsource/baloo-2@5.3.0/index.css',
    models: {
      gesture: MP_MODELS + 'gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task',
      pose: MP_MODELS + 'pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
      objects: MP_MODELS + 'object_detector/efficientdet_lite0/float16/1/efficientdet_lite0.tflite',
      classifier: MP_MODELS + 'image_classifier/efficientnet_lite0/float32/1/efficientnet_lite0.tflite',
      embedder: MP_MODELS + 'image_embedder/mobilenet_v3_small/float32/1/mobilenet_v3_small.tflite',
    },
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
  window.loadCss = function (url) {
    const l = document.createElement('link');
    l.rel = 'stylesheet'; l.href = url; l.crossOrigin = 'anonymous';
    document.head.appendChild(l);
  };
})();
