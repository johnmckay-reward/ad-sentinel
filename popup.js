document.addEventListener('DOMContentLoaded', () => {
  const apiKeyInput = document.getElementById('apiKey');
  const statusDiv = document.getElementById('status');
  const saveBtn = document.getElementById('saveBtn');

  // 1. Load the key if it exists
  chrome.storage.sync.get(['openai_key'], (result) => {
    if (result.openai_key) {
      apiKeyInput.value = result.openai_key;
    }
  });

  // 2. Save the key when clicked
  saveBtn.addEventListener('click', () => {
    const key = apiKeyInput.value.trim();

    if (!key) {
      statusDiv.textContent = "Please enter a key.";
      statusDiv.style.color = "red";
      return;
    }

    chrome.storage.sync.set({ openai_key: key }, () => {
      statusDiv.textContent = "Key saved successfully!";
      statusDiv.className = "success";
      
      // Clear message after 2 seconds
      setTimeout(() => {
        statusDiv.textContent = "";
      }, 2000);
    });
  });
});