chrome.runtime.onInstalled.addListener(() => {
  setupOffscreenDocument();
});

let creating;
async function setupOffscreenDocument() {
  const offscreenUrl = chrome.runtime.getURL('ocr_worker.html');
  const existingContexts = await chrome.runtime.getContexts({
    contextTypes: ['OFFSCREEN_DOCUMENT'],
    documentUrls: [offscreenUrl]
  });

  if (existingContexts.length > 0) {
    return;
  }

  if (creating) {
    await creating;
  } else {
    creating = chrome.offscreen.createDocument({
      url: offscreenUrl,
      reasons: ['DOM_PARSER', 'WORKERS'],
      justification: 'Parsing OCR off the main thread.'
    });
    await creating;
    creating = null;
  }
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'OCR_CAPTURE_REGION') {
    handleCapture(message.rect, sender.tab).then(density => {
      sendResponse({ density });
    }).catch(err => {
      console.error(err);
      sendResponse({ error: err.toString() });
    });
    return true; // Keep message channel open for async response
  }
});

async function handleCapture(rect, tab) {
  await setupOffscreenDocument();
  
  // Capture visible tab
  const dataUrl = await chrome.tabs.captureVisibleTab(tab.windowId, { format: 'png' });
  
  // Pass to offscreen document
  const response = await chrome.runtime.sendMessage({
    target: 'offscreen',
    action: 'PROCESS_OCR',
    dataUrl: dataUrl,
    rect: rect
  });
  
  return response.density;
}
