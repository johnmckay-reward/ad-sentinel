// background.js

// Listen for messages from content.js
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  
  // We only care about the 'analyze' action
  if (request.action === "analyze_element") {
    
    // 1. Retrieve the User's API Key
    chrome.storage.sync.get(['openai_key'], async (result) => {
      const apiKey = result.openai_key;

      if (!apiKey) {
        console.warn("AdSentinel: No API Key found.");
        sendResponse({ error: "No API Key" });
        return;
      }

      try {
        // 2. Prepare the prompt for OpenAI
        // We ask it to return a simple JSON-like boolean to be efficient.
        const systemPrompt = `
          You are an ad detection engine. 
          I will give you a snippet of HTML. 
          Reply with strictly "YES" if it looks like an advertisement, banner, or sponsored content.
          Reply with "NO" if it looks like normal navigation, article content, or a footer.
        `;

        // 3. Call the API
        const response = await fetch("https://api.openai.com/v1/chat/completions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${apiKey}`
          },
          body: JSON.stringify({
            model: "gpt-4o-mini", // Fast and cheap model
            messages: [
              { role: "system", content: systemPrompt },
              { role: "user", content: request.htmlSnippet }
            ],
            max_tokens: 5, // We only need a one-word answer
            temperature: 0 // We want consistent, logical answers
          })
        });

        const data = await response.json();

        // 4. Process the result
        if (data.error) {
           console.error("OpenAI API Error:", data.error);
           sendResponse({ error: data.error.message });
           return;
        }

        const answer = data.choices[0].message.content.trim().toUpperCase();
        console.log(`AdSentinel analyzed snippet. Verdict: ${answer}`);

        // Send 'true' if YES, 'false' if NO
        sendResponse({ isAd: answer.includes("YES") });

      } catch (error) {
        console.error("AdSentinel Network Error:", error);
        sendResponse({ error: error.message });
      }
    });

    return true; // Required to keep the message channel open for async response
  }
});