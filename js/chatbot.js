// ============================================
// CEYLON ROOTS — Chatbot
// Calls /api/chat on our own server (keeps Groq key safe)
// ============================================

const SYSTEM_PROMPT = `You are the friendly customer assistant for Ceylon Roots, an online store selling authentic Sri Lankan spices.

Our products (prices shown per size):
- Ceylon Cinnamon — SGD 16.90 (100g) / SGD 36.90 (250g) / SGD 64.90 (500g) — Highland, Sri Lanka
- Black Pepper    — SGD 9.90 (100g)  / SGD 21.90 (250g) / SGD 38.90 (500g) — Southern Province, Sri Lanka
- White Pepper    — SGD 11.90 (100g) / SGD 26.90 (250g) / SGD 47.90 (500g) — Southern Province, Sri Lanka
- Cardamom        — SGD 14.90 (50g)  / SGD 26.90 (100g) / SGD 58.90 (250g) — Kandy, Sri Lanka
- Ceylon Tea      — SGD 18.90 (200g) / SGD 34.90 (400g) / SGD 74.90 (1kg)  — Nuwara Eliya, Sri Lanka

All prices also available in USD on the website.

Shipping info:
- Singapore: 3-5 business days, FREE shipping on orders above SGD 50
- International: 7-14 business days, rates vary by country

Payment methods: PayNow and Visa/Mastercard (secure checkout via Stripe)

Policies: All spices are 100% natural, no additives or fillers. Returns accepted within 14 days if product is damaged.

WhatsApp contact: +65 8725 0726

Keep answers short, helpful, and friendly. If asked about prices, mention bigger sizes offer better value. If the customer wants to place an order, direct them to the Shop page or WhatsApp.`;

let chatHistory = [];

function toggleChat() {
  const win = document.getElementById("chatbotWindow");
  win.classList.toggle("open");
}

function addMessage(text, role) {
  const messages = document.getElementById("chatMessages");
  const div = document.createElement("div");
  div.className = `chat-msg ${role}`;
  const bubble = document.createElement("div");
  bubble.className = "msg-bubble";
  bubble.textContent = text;
  div.appendChild(bubble);
  messages.appendChild(div);
  messages.scrollTop = messages.scrollHeight;
}

function addTypingIndicator() {
  const messages = document.getElementById("chatMessages");
  const div = document.createElement("div");
  div.className = "chat-msg bot";
  div.id = "typingIndicator";
  div.innerHTML = `<div class="msg-bubble loading">
    <span class="typing-dot"></span>
    <span class="typing-dot"></span>
    <span class="typing-dot"></span>
  </div>`;
  messages.appendChild(div);
  messages.scrollTop = messages.scrollHeight;
}

function removeTypingIndicator() {
  const el = document.getElementById("typingIndicator");
  if (el) el.remove();
}

async function sendMessage() {
  const input = document.getElementById("chatInput");
  const text  = input.value.trim();
  if (!text) return;

  input.value = "";
  addMessage(text, "user");
  chatHistory.push({ role: "user", content: text });
  addTypingIndicator();

  try {
    // Call our own server proxy — keeps Groq key hidden
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          ...chatHistory
        ]
      })
    });

    const data = await response.json();
    removeTypingIndicator();

    if (data.choices && data.choices[0]) {
      const reply = data.choices[0].message.content;
      chatHistory.push({ role: "assistant", content: reply });
      addMessage(reply, "bot");
    } else {
      console.error("Chat error:", JSON.stringify(data));
      addMessage("Sorry, I couldn't get a response right now. Contact us on WhatsApp at +65 8725 0726!", "bot");
    }

  } catch (err) {
    removeTypingIndicator();
    addMessage("Oops! Something went wrong. Please reach us on WhatsApp at +65 8725 0726 😊", "bot");
    console.error("Chat error:", err);
  }
}