let worker = null;

async function initTesseract() {
  if (worker) return;
  worker = await Tesseract.createWorker("eng", 1, {
    workerPath: chrome.runtime.getURL('vendor/worker.min.js'),
    corePath: chrome.runtime.getURL('vendor/tesseract-core.wasm.js'),
    workerBlobURL: false,
    langPath: chrome.runtime.getURL('vendor'),
    logger: m => console.log('Tesseract:', m),
  });
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.target === 'offscreen' && message.action === 'PROCESS_OCR') {
    processImage(message.dataUrl, message.rect).then(density => {
      sendResponse({ density });
    }).catch(err => {
      console.error('OCR Error:', err);
      sendResponse({ error: err.toString() });
    });
    return true; // keep channel open for async
  }
});

async function processImage(dataUrl, rect) {
  await initTesseract();

  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = async () => {
      const canvas = document.getElementById('cropCanvas');
      const dpr = rect.dpr || 1;
      
      const sourceX = rect.x * dpr;
      const sourceY = rect.y * dpr;
      const sourceW = rect.width * dpr;
      const sourceH = rect.height * dpr;

      canvas.width = sourceW;
      canvas.height = sourceH;

      const ctx = canvas.getContext('2d');
      // Draw cropped section of the viewport image
      ctx.drawImage(img, sourceX, sourceY, sourceW, sourceH, 0, 0, sourceW, sourceH);
      
      const croppedDataUrl = canvas.toDataURL('image/png');
      
      try {
        const { data: { text } } = await worker.recognize(croppedDataUrl);
        // Count English character density
        const match = text.match(/[a-zA-Z]/g);
        const count = match ? match.length : 0;
        console.log('OCR Output Text:', text, '| Density:', count);
        resolve(count);
      } catch (err) {
        reject(err);
      }
    };
    img.onerror = reject;
    img.src = dataUrl;
  });
}
