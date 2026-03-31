const textInput = document.getElementById('textInput');
const status = document.getElementById('status');

chrome.storage.sync.get(['savedText'], (result) => {
  textInput.value = result.savedText || '';
});

document.getElementById('saveBtn').addEventListener('click', () => {
  const value = textInput.value;
  chrome.storage.sync.set({ savedText: value }, () => {
    status.textContent = 'Saved.';
    setTimeout(() => (status.textContent = ''), 1500);
  });
});
