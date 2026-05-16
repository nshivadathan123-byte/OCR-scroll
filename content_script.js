let isSelecting = false;
let startX, startY;
let currentRect = null;
let currentSpeed = 0; // 0 means stopped
let frameId = null;

let config = { textSpeed: 0.5, noTextSpeed: 4.0 };
chrome.storage.sync.get({ textSpeed: 0.5, noTextSpeed: 4.0 }, (res) => {
  config.textSpeed = res.textSpeed;
  config.noTextSpeed = res.noTextSpeed;
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'sync') {
    if (changes.textSpeed) config.textSpeed = changes.textSpeed.newValue;
    if (changes.noTextSpeed) config.noTextSpeed = changes.noTextSpeed.newValue;
  }
});

// Inject selection UI
const overlay = document.createElement('div');
overlay.id = 'ocr-scroll-overlay';
overlay.style.display = 'none';

const selectionBox = document.createElement('div');
selectionBox.id = 'ocr-scroll-selection';

document.body.appendChild(overlay);
document.body.appendChild(selectionBox);

overlay.addEventListener('mousedown', (e) => {
  isSelecting = true;
  startX = e.clientX;
  startY = e.clientY;
  selectionBox.style.left = `${startX}px`;
  selectionBox.style.top = `${startY}px`;
  selectionBox.style.width = '0px';
  selectionBox.style.height = '0px';
  selectionBox.style.display = 'block';
});

overlay.addEventListener('mousemove', (e) => {
  if (!isSelecting) return;
  const currentX = e.clientX;
  const currentY = e.clientY;
  
  const x = Math.min(startX, currentX);
  const y = Math.min(startY, currentY);
  const width = Math.abs(currentX - startX);
  const height = Math.abs(currentY - startY);

  selectionBox.style.left = `${x}px`;
  selectionBox.style.top = `${y}px`;
  selectionBox.style.width = `${width}px`;
  selectionBox.style.height = `${height}px`;
});

overlay.addEventListener('mouseup', (e) => {
  isSelecting = false;
  overlay.style.display = 'none';
  
  // Calculate final bounds
  currentRect = {
    x: parseInt(selectionBox.style.left, 10),
    y: parseInt(selectionBox.style.top, 10),
    width: parseInt(selectionBox.style.width, 10),
    height: parseInt(selectionBox.style.height, 10),
    dpr: window.devicePixelRatio
  };
  
  // Hide selection box so it doesn't obstruct the screenshot capture behind it
  selectionBox.style.display = 'none';
  
  startScanning();
});

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.action === 'TOGGLE_SELECTION') {
    if (overlay.style.display === 'none') {
      overlay.style.display = 'block';
      stopScanning();
    } else {
      overlay.style.display = 'none';
      selectionBox.style.display = 'none';
    }
    // send response back immediately
    sendResponse({status: "ok"});
  } else if (msg.action === 'STOP') {
    stopScanning();
    selectionBox.style.display = 'none';
    sendResponse({status: "stopped"});
  }
});

let scanInterval;
function startScanning() {
  if (!currentRect || currentRect.width === 0 || currentRect.height === 0) return;
  
  // Request OCR frame every 1000ms
  scanInterval = setInterval(fetchDensity, 1000);
  fetchDensity(); 
  
  if (!frameId) {
    currentSpeed = 2; // initial baseline speed
    scrollLoop();
  }
}

function stopScanning() {
  clearInterval(scanInterval);
  if (frameId) {
    cancelAnimationFrame(frameId);
    frameId = null;
  }
  currentSpeed = 0;
}

function fetchDensity() {
  if (!currentRect) return;
  
  // Refresh dpr incase scaled during operation
  currentRect.dpr = window.devicePixelRatio;

  chrome.runtime.sendMessage({
    action: 'OCR_CAPTURE_REGION',
    rect: currentRect
  }, (response) => {
    if (chrome.runtime.lastError) {
      console.error(chrome.runtime.lastError);
      return;
    }
    if (response && response.density !== undefined) {
      const density = response.density;
      console.log('OCR Density:', density);
      
      // Dynamic Speed Adjustment Formula
      if (density > 0) {
        currentSpeed = config.textSpeed; 
      } else {
        currentSpeed = config.noTextSpeed; 
      }
    }
  });
}

function scrollLoop() {
  if (currentSpeed > 0) {
    window.scrollBy({ top: currentSpeed, left: 0, behavior: 'auto' });
  }
  frameId = requestAnimationFrame(scrollLoop);
}
