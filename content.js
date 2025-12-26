// content.js - AdSentinel Final v1

// --- 1. CSS INJECTION (For smooth removal) ---
// We inject a style tag to handle the smooth collapsing animation.
const style = document.createElement('style');
style.textContent = `
  .adsentinel-collapsed {
    transition: all 0.5s ease-out !important;
    height: 0 !important;
    min-height: 0 !important;
    max-height: 0 !important;
    padding: 0 !important;
    margin: 0 !important;
    opacity: 0 !important;
    overflow: hidden !important;
    border: none !important;
    pointer-events: none !important;
  }
`;
document.head.appendChild(style);


// --- 2. STATE MANAGEMENT ---
const checkedElements = new WeakSet();
const SUSPECT_KEYWORDS = ['ad', 'sponsor', 'promo', 'banner', 'commercial', 'partner', 'outbrain', 'taboola'];

let adQueue = [];            // Stores confirmed ads waiting for permission
let removalApproved = false; // Has the user clicked "Remove All" yet?
let dialogShown = false;     // Is the UI currently visible?


// --- 3. THE UI BUILDER ---
function createDialog() {
  if (dialogShown) return;
  dialogShown = true;

  const dialog = document.createElement('div');
  dialog.id = "adsentinel-dialog";
  
  dialog.style.cssText = `
    position: fixed;
    bottom: 20px;
    right: 20px;
    background: #1a1a1a;
    color: #ffffff;
    padding: 24px;
    border-radius: 12px;
    box-shadow: 0 10px 30px rgba(0,0,0,0.5);
    z-index: 2147483647; /* Maximum possible Z-index */
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    width: 320px;
    border: 1px solid #333;
    animation: slideIn 0.3s ease-out;
  `;

  dialog.innerHTML = `
    <h3 style="margin: 0 0 8px 0; font-size: 18px; font-weight: 600;">AdSentinel Detected Ads</h3>
    <p style="margin: 0 0 20px 0; font-size: 14px; color: #aaa; line-height: 1.4;">
      We identified potential advertisements on this page using AI. Would you like to clean them up?
    </p>
    <div style="display: flex; gap: 10px;">
      <button id="as-yes-btn" style="flex: 1; padding: 10px; background: #3b82f6; color: white; border: none; border-radius: 6px; cursor: pointer; font-weight: 600; font-size: 13px;">Remove All</button>
      <button id="as-no-btn" style="flex: 1; padding: 10px; background: #333; color: white; border: none; border-radius: 6px; cursor: pointer; font-size: 13px;">Ignore</button>
    </div>
  `;

  document.body.appendChild(dialog);

  document.getElementById('as-yes-btn').addEventListener('click', () => {
    removalApproved = true;
    processQueue(); // Nuke everything currently in the list
    dialog.remove();
  });

  document.getElementById('as-no-btn').addEventListener('click', () => {
    removalApproved = false;
    dialog.remove();
  });
}


// --- 4. QUEUE PROCESSING ---

function processQueue() {
  adQueue.forEach(element => {
    hideElement(element);
  });
  adQueue = [];
}

function handleAdVerdict(element, isAd) {
  if (!isAd) return;

  if (removalApproved) {
    // If permission granted, destroy immediately
    hideElement(element);
  } else {
    // Otherwise, wait in the lobby
    adQueue.push(element);
    createDialog();
  }
}


// --- 5. THE PUNISHMENT (Hiding & Collapsing) ---

function hideElement(element) {
  // Find the outermost wrapper to ensure we don't leave empty whitespace
  const target = findOutermostAdContainer(element);
  
  console.log("🔥 AdSentinel collapsing:", target);
  
  // Apply the CSS class that sets height to 0 and opacity to 0
  target.classList.add('adsentinel-collapsed');
  
  // Mark as blocked so we don't scan it again
  target.setAttribute('data-adsentinel-blocked', "true");
}

function findOutermostAdContainer(element) {
  let current = element;
  let attempts = 0;
  
  // Climb up the DOM tree (max 3 levels) to find a suitable container
  while (current.parentElement && attempts < 3) {
    const parent = current.parentElement;
    
    // Check 1: Explicit Wrapper Names
    const parentAttrs = (parent.className + " " + parent.id).toLowerCase();
    const isExplicitWrapper = ['wrapper', 'container', 'slot', 'outer', 'box'].some(w => parentAttrs.includes(w)) &&
                              ['ad', 'banner', 'sponsor', 'commercial'].some(w => parentAttrs.includes(w));

    // Check 2: Empty Shells (Parent has very little text content aside from the ad)
    // We clone to check text length without modifying the real DOM
    const clone = parent.cloneNode(true);
    const textLen = clone.innerText ? clone.innerText.length : 0;
    const isLikelyShell = textLen < 100; // Arbitrary threshold for "wrapper" elements

    if (isExplicitWrapper || isLikelyShell) {
      current = parent; // Move target up
    } else {
      break; // Stop climbing, this looks like real content
    }
    
    attempts++;
  }
  
  return current;
}


// --- 6. THE SCANNER & AI COMMS ---

function askTheAI(element) {
  const htmlSnippet = element.outerHTML.substring(0, 800); 

  chrome.runtime.sendMessage({
    action: "analyze_element",
    htmlSnippet: htmlSnippet
  }, (response) => {
    if (chrome.runtime.lastError) return;

    if (response && response.isAd) {
      handleAdVerdict(element, true);
    }
  });
}

function processElement(element) {
  // Safety checks
  if (!element || element.nodeType !== 1) return;
  
  // Only check containers, not small text tags
  if (!['DIV', 'SECTION', 'IFRAME', 'ASIDE', 'LI'].includes(element.tagName)) return;
  
  // Don't re-check logic
  if (checkedElements.has(element)) return;
  checkedElements.add(element);

  // Pre-filter: Check ID/Class/Label
  const attributes = (element.className + " " + element.id + " " + (element.getAttribute('aria-label')||"")).toLowerCase();
  
  const isSuspect = SUSPECT_KEYWORDS.some(keyword => attributes.includes(keyword)) || element.tagName === 'IFRAME';

  if (isSuspect) {
    askTheAI(element);
  }
}


// --- 7. THE OBSERVER (Handling Dynamic Content) ---
const observer = new MutationObserver((mutations) => {
  mutations.forEach((mutation) => {
    mutation.addedNodes.forEach((node) => {
      if (node.nodeType === 1) {
        processElement(node);
        // Also scan children of the new node
        node.querySelectorAll('div, iframe, section').forEach(processElement);
      }
    });
  });
});

observer.observe(document.body, { childList: true, subtree: true });

// Run initial scan
document.querySelectorAll('div, iframe, section, aside').forEach(processElement);