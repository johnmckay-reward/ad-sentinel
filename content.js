// content.js - AdSentinel

// 1. MEMORY
// We use a WeakSet to track elements we've already checked.
// This prevents infinite loops and re-checking the same ads.
const checkedElements = new WeakSet(); 

// 2. THE SUSPECT LIST (The Pre-Filter)
// We only bother the AI if an element looks suspicious.
const SUSPECT_KEYWORDS = ['ad', 'sponsor', 'promo', 'banner', 'commercial', 'partner', 'outbrain', 'taboola'];

function processElement(element) {
  // Safety checks: Must be an HTML element, not text
  if (!element || element.nodeType !== 1) return;
  
  // Optimization: Only look at containers, not bold tags or spans
  if (!['DIV', 'SECTION', 'IFRAME', 'ASIDE', 'LI'].includes(element.tagName)) return;
  
  // Don't check the same thing twice
  if (checkedElements.has(element)) return;
  checkedElements.add(element);

  // PRE-FILTER LOGIC
  // We check the ID, Class, and Aria-Labels for our keywords.
  const attributes = (element.className + " " + element.id + " " + (element.getAttribute('aria-label')||"")).toLowerCase();
  
  // It is a suspect if it has a keyword OR it is an iFrame (common for ads)
  const isSuspect = SUSPECT_KEYWORDS.some(keyword => attributes.includes(keyword)) || element.tagName === 'IFRAME';

  if (isSuspect) {
    askTheAI(element);
  }
}

// 3. THE COMMUNICATION
function askTheAI(element) {
  // We truncate the HTML to 800 chars to save money/tokens. 
  // The outer wrapper usually contains the "ad" class names anyway.
  const htmlSnippet = element.outerHTML.substring(0, 800); 

  chrome.runtime.sendMessage({
    action: "analyze_element",
    htmlSnippet: htmlSnippet
  }, (response) => {
    // Handle extension reloads/errors silently
    if (chrome.runtime.lastError) return;

    if (response && response.isAd) {
      markAsAd(element);
    }
  });
}

// 4. THE PUNISHMENT
function markAsAd(element) {
  console.log("🤖 AdSentinel detected:", element);
  
  // VISUAL DEBUG MODE
  // Instead of hiding it, we highlight it RED so you can see the AI working.
  element.style.border = "5px solid red";
  element.style.boxSizing = "border-box";
  element.setAttribute("data-adsentinel-blocked", "true");
  
  // UNCOMMENT THIS LINE TO ACTUALLY HIDE THE ADS:
  // element.style.display = "none";
}

// 5. THE OBSERVER (Watch for lazy-loaded ads)
const observer = new MutationObserver((mutations) => {
  mutations.forEach((mutation) => {
    mutation.addedNodes.forEach((node) => {
      if (node.nodeType === 1) {
        // Check the new node
        processElement(node);
        // Also quickly scan its children
        const children = node.querySelectorAll('div, iframe, section');
        children.forEach(processElement);
      }
    });
  });
});

// Start watching the page body for changes
observer.observe(document.body, { childList: true, subtree: true });

// Run immediately on the content already loaded
document.querySelectorAll('div, iframe, section, aside').forEach(processElement);