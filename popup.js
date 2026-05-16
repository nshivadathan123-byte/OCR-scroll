document.getElementById('selectBtn').addEventListener('click', async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab) {
    chrome.tabs.sendMessage(tab.id, { action: 'TOGGLE_SELECTION' }, () => {
      window.close();
    });
  }
});

document.getElementById('stopBtn').addEventListener('click', async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab) {
    chrome.tabs.sendMessage(tab.id, { action: 'STOP' }, () => {
      window.close();
    });
  }
});

// Configure sliders logic
const textSpeedSlider = document.getElementById('textSpeed');
const textSpeedVal = document.getElementById('textSpeedVal');
const noTextSpeedSlider = document.getElementById('noTextSpeed');
const noTextSpeedVal = document.getElementById('noTextSpeedVal');

// Load saved config
chrome.storage.sync.get({ textSpeed: 0.5, noTextSpeed: 4.0 }, (res) => {
  textSpeedSlider.value = res.textSpeed;
  textSpeedVal.textContent = res.textSpeed;
  noTextSpeedSlider.value = res.noTextSpeed;
  noTextSpeedVal.textContent = res.noTextSpeed;
});

// Add input event listeners to visually update immediately and save
function saveSettings() {
  chrome.storage.sync.set({
    textSpeed: parseFloat(textSpeedSlider.value),
    noTextSpeed: parseFloat(noTextSpeedSlider.value)
  });
}

textSpeedSlider.addEventListener('input', () => {
  textSpeedVal.textContent = textSpeedSlider.value;
  saveSettings();
});

noTextSpeedSlider.addEventListener('input', () => {
  noTextSpeedVal.textContent = noTextSpeedSlider.value;
  saveSettings();
});
