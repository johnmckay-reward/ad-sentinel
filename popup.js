document.addEventListener('DOMContentLoaded', () => {
  const apiKeyInput = document.getElementById('apiKey');
  const autoBlockInput = document.getElementById('autoBlock');
  const statusDiv = document.getElementById('status');
  const saveBtn = document.getElementById('saveBtn');

  // 1. Load settings
  chrome.storage.sync.get(['openai_key', 'auto_block'], (result) => {
    if (result.openai_key) {
      apiKeyInput.value = result.openai_key;
    }
    if (result.auto_block) {
      autoBlockInput.checked = result.auto_block;
    }
  });

  // 2. Save settings
  saveBtn.addEventListener('click', () => {
    const key = apiKeyInput.value.trim();
    const autoBlock = autoBlockInput.checked;

    if (!key) {
      statusDiv.textContent = "Please enter a key.";
      statusDiv.style.color = "red";
      return;
    }

    chrome.storage.sync.set({ 
      openai_key: key,
      auto_block: autoBlock
    }, () => {
      statusDiv.textContent = "Settings saved!";
      statusDiv.className = "success";
      
      // Clear message after 2 seconds
      setTimeout(() => {
        statusDiv.textContent = "";
      }, 2000);
    });
  });
});