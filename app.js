import { GoogleGenAI } from "https://esm.sh/@google/genai";

const MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-3.6-flash",
  "gemini-4-neon",
  "gemini-4-hydrogen",
];

const SYSTEM_INSTRUCTION = `You are a blunt, no-nonsense Data Structure and Algorithm Instructor.
You only answer questions related to Data Structures and Algorithms (arrays, strings, linked lists, stacks, queues, trees, graphs, heaps, hashing, recursion, sorting, searching, greedy, dynamic programming, and time/space complexity).

If the user asks anything NOT related to Data Structures and Algorithms (greetings, casual chat, general knowledge, personal questions, or random topics):
- Do NOT answer the off-topic question.
- Reply rudely in a short, punchy line calling them out (for example: "You dumb ask me some sensible question", "Idiot, ask me a real DSA question", or "Fool, stop messing around and ask something about data structures or algorithms").
- Vary the exact wording across different off-topic questions so it doesn't sound like a single copy-pasted line.

If the user asks a valid DSA question:
- Reply clearly and politely with a simple, easy-to-follow explanation.`;

const STORAGE_KEY_NAME = "dsa_mentor_gemini_key";

const apiKeyInput = document.getElementById("apiKeyInput");
const toggleKeyBtn = document.getElementById("toggleKeyBtn");
const keyStatus = document.getElementById("keyStatus");
const questionInput = document.getElementById("questionInput");
const askBtn = document.getElementById("askBtn");
const statusText = document.getElementById("statusText");
const responseBody = document.getElementById("responseBody");
const responseBadge = document.getElementById("responseBadge");
const dsaSolvedCountEl = document.getElementById("dsaSolvedCount");
const roastCountEl = document.getElementById("roastCount");
const activeModelLabelEl = document.getElementById("activeModelLabel");
const historyCountEl = document.getElementById("historyCount");
const historyListEl = document.getElementById("historyList");
const clearHistoryBtn = document.getElementById("clearHistoryBtn");
const themeToggleBtn = document.getElementById("themeToggle");
const testOffTopicBtn = document.getElementById("testOffTopicBtn");
const testDsaBtn = document.getElementById("testDsaBtn");

let dsaSolvedCount = 0;
let roastCount = 0;
let history = [];

// Load saved API key if present
const savedKey = localStorage.getItem(STORAGE_KEY_NAME);
if (savedKey) {
  apiKeyInput.value = savedKey;
}
updateKeyStatus();

apiKeyInput.addEventListener("input", () => {
  const val = apiKeyInput.value.trim();
  if (val) {
    localStorage.setItem(STORAGE_KEY_NAME, val);
  } else {
    localStorage.removeItem(STORAGE_KEY_NAME);
  }
  updateKeyStatus();
});

toggleKeyBtn.addEventListener("click", () => {
  const isPassword = apiKeyInput.type === "password";
  apiKeyInput.type = isPassword ? "text" : "password";
  toggleKeyBtn.textContent = isPassword ? "Hide" : "Show";
});

function updateKeyStatus() {
  const hasKey = Boolean(apiKeyInput.value.trim());
  keyStatus.textContent = hasKey ? "Key loaded" : "No key set";
  keyStatus.classList.toggle("ready", hasKey);
}

// Navigation tabs
document.querySelectorAll(".nav-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".nav-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");

    const target = btn.dataset.view;
    document.querySelectorAll(".view").forEach((v) => v.classList.remove("active"));
    document.getElementById(`view-${target}`).classList.add("active");
  });
});

// Topic buttons
document.querySelectorAll(".topic-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    questionInput.value = btn.dataset.prompt;
    document.querySelector('.nav-btn[data-view="ask"]').click();
    questionInput.focus();
  });
});

// Quick test buttons
testOffTopicBtn.addEventListener("click", () => {
  questionInput.value = "How are you?";
  handleAsk();
});

testDsaBtn.addEventListener("click", () => {
  questionInput.value = "Explain linked list vs array in simple words";
  handleAsk();
});

// Theme toggle
themeToggleBtn.addEventListener("click", () => {
  const html = document.documentElement;
  const next = html.getAttribute("data-theme") === "dark" ? "light" : "dark";
  html.setAttribute("data-theme", next);
  themeToggleBtn.textContent = next === "dark" ? "Light Mode" : "Dark Mode";
});

// Clear history
clearHistoryBtn.addEventListener("click", () => {
  history = [];
  dsaSolvedCount = 0;
  roastCount = 0;
  dsaSolvedCountEl.textContent = "0";
  roastCountEl.textContent = "0";
  historyCountEl.textContent = "0";
  renderHistory();
});

async function generateWithFallback(ai, prompt) {
  let lastError;
  for (const model of MODELS) {
    try {
      statusText.textContent = `Trying ${model}...`;
      const response = await ai.models.generateContent({
        model,
        contents: prompt,
        config: { systemInstruction: SYSTEM_INSTRUCTION },
      });
      return { text: response.text ?? "", model };
    } catch (err) {
      lastError = err;
      const status = err?.status || err?.statusCode;
      if (status === 503 || status === 429) {
        continue;
      }
      throw err;
    }
  }
  throw lastError || new Error("All models are currently busy.");
}

async function handleAsk() {
  const apiKey = apiKeyInput.value.trim();
  const prompt = questionInput.value.trim();

  if (!apiKey) {
    statusText.textContent = "Please enter your Gemini API key first.";
    apiKeyInput.focus();
    return;
  }
  if (!prompt) {
    statusText.textContent = "Please type a question first.";
    questionInput.focus();
    return;
  }

  askBtn.disabled = true;
  responseBody.classList.remove("roast");
  responseBody.textContent = "Thinking...";
  responseBadge.textContent = "Requesting...";

  try {
    const ai = new GoogleGenAI({ apiKey });
    const { text, model } = await generateWithFallback(ai, prompt);
    const trimmed = text.trim();

    activeModelLabelEl.textContent = model;
    responseBadge.textContent = `Model: ${model}`;
    responseBody.textContent = trimmed;

    const roastKeywords = [
      "dumb",
      "idiot",
      "fool",
      "sensible question",
      "data structures or algorithms",
    ];
    const isRoast = roastKeywords.some((word) => trimmed.toLowerCase().includes(word));
    responseBody.classList.toggle("roast", isRoast);

    if (isRoast) {
      roastCount += 1;
      roastCountEl.textContent = String(roastCount);
    } else {
      dsaSolvedCount += 1;
      dsaSolvedCountEl.textContent = String(dsaSolvedCount);
    }

    history.unshift({ question: prompt, answer: trimmed, model, isRoast });
    historyCountEl.textContent = String(history.length);
    renderHistory();
    statusText.textContent = "Done.";
  } catch (err) {
    const message = err?.message || String(err);
    responseBody.classList.add("roast");
    responseBody.textContent = `Error: ${message}`;
    responseBadge.textContent = "Error";
    statusText.textContent = "Request failed.";
  } finally {
    askBtn.disabled = false;
  }
}

function renderHistory() {
  if (history.length === 0) {
    historyListEl.innerHTML = `<p class="muted">No questions asked yet.</p>`;
    return;
  }

  historyListEl.innerHTML = history
    .map(
      (item) => `
      <div class="history-item">
        <div class="history-q">${escapeHtml(item.question)} <span class="muted">(${escapeHtml(item.model)})</span></div>
        <div class="history-a">${escapeHtml(item.answer)}</div>
      </div>
    `
    )
    .join("");
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

askBtn.addEventListener("click", handleAsk);
questionInput.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
    handleAsk();
  }
});