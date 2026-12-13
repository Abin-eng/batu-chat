# 🦇 Batu Chat

A full-stack AI chatbot web application, Progressive Web App (PWA), and Android app built with **FastAPI**, **Neon PostgreSQL / SQLite**, **Vanilla HTML/CSS/JavaScript**, and **Capacitor**.

Batu Chat supports real-time Server-Sent Events (SSE) streaming, dual LLM inference (**Groq** cloud models with automatic **Ollama** local fallback), optional keyless web search, per-user authentication, and streamlined content safety guardrails.


## 🌐 Live Demo
- **Web App / PWA:** [https://batu-chat.onrender.com/](https://batu-chat.onrender.com/)

> **Note for Reviewers:** Batu Chat is hosted on Render's free tier, which spins down after 15 minutes of inactivity. When opening after inactivity, the app displays a **"Warming up"** splash screen and pings `/health` with backoff while waking the server and database (~15 seconds on first load) before transitioning into the workspace.


---

## ✨ Key Features

- **Real-Time Streaming Chat (SSE):** Smooth token-by-token responses powered by FastAPI `StreamingResponse`.
- **Flexible AI Inference:**
  - Cloud inference via **Groq API** (`llama`, `qwen`, etc.)
  - Local fallback / offline-capable inference via **Ollama** (e.g., `llama3.2:3b`, `qwen3:8b`)
- **Keyless Web Search:** Optional live web context retrieval using `ddgs` (DuckDuckGo Search) without requiring extra paid search API keys.
- **Secure User Accounts & Session Isolation:**
  - Independent email & password registration/login (credentials are local to Batu Chat and hashed with **Argon2id**).
  - `HttpOnly` session cookies (`batu_session`), login rate limiting, and per-user chat history isolation.
- **Dual Database Support:** Uses **SQLite** automatically for zero-config local development and **PostgreSQL** (such as Neon) in production via `DATABASE_URL`.
- **Streamlined Safety Guardrails:** Lightweight input/output moderation and history sanitization (`safety.py`) designed to block high-risk content while avoiding false positives on everyday queries.
- **PWA & Android APK Ready:** Includes `manifest.json`, a network-first Service Worker (`sw.js`) for offline shell support, and Capacitor integration for building an Android APK via GitHub Actions.

---

## 🛠️ Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Backend** | Python, FastAPI, Uvicorn, Server-Sent Events (SSE) |
| **Frontend** | HTML5, CSS3, Vanilla JavaScript, Service Worker (`sw.js`) |
| **Database** | SQLite (Local), PostgreSQL / Neon (Production) |
| **AI & Search** | Groq API, Ollama (Local LLM), `ddgs` (Web Search) |
| **Security** | Argon2id password hashing, `HttpOnly` cookies, Rate Limiting, Regex Safety Filter |
| **Mobile & Hosting** | Capacitor (Android APK), GitHub Actions, Render |

---

## 📁 Project Structure

```text
batu-chat/
├── app.py                 # FastAPI backend, auth, SSE chat streaming, DB & search integration
├── safety.py              # Streamlined input/output moderation & history sanitization
├── sw.js                  # Service worker (network-first with offline cache fallback)
├── requirements.txt       # Python dependencies
├── static/
│   ├── index.html         # Main chat & authentication UI
│   ├── style.css          # Midnight navy & electric blue responsive styling
│   ├── app.js             # Frontend state, SSE stream reader, chat & session controls
│   ├── manifest.json      # PWA manifest
│   └── bat-icon.png       # App icon & mascot
└── tests/
    └── test_safety.py     # Unit tests for safety moderation and sanitization
```

---

## 🚀 Getting Started (Local Development)

### 1. Clone the Repository
```bash
git clone [https://github.com/Abin-eng/batu-chat.git](https://github.com/Abin-eng/batu-chat.git)
cd batu-chat
```

### 2. Create a Virtual Environment & Install Dependencies
```bash
python -m venv .venv
# Windows (PowerShell)
.venv\Scripts\Activate.ps1
# macOS / Linux
source .venv/bin/activate

pip install -r requirements.txt
```

### 3. Configure Environment Variables
Create a `.env` file in the root directory (do not commit `.env` to Git):

```env
# LLM Provider (Groq)
GROQ_API_KEY=your_groq_api_key_here
GROQ_MODEL=llama-3.3-70b-versatile

# Optional Local Fallback (Ollama)
OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_MODEL=llama3.2:3b

# Database (leave blank to use local SQLite automatically)
DATABASE_URL=

# Security & Logging
SESSION_SECRET=replace_with_a_long_random_secret_key
COOKIE_SECURE=false
SAFETY_BLOCKED_TERMS=
LOG_BLOCKED_OUTPUT=false
```

### 4. Run the Application
```bash
uvicorn app:app --reload --host 127.0.0.1 --port 8000
```
Open `http://127.0.0.1:8000` in your browser.

---

## 🧪 Running Tests

Run the safety unit test suite using Python's built-in `unittest` runner:

```bash
python -m unittest discover -s tests
```

---

## 🌐 Deployment & Mobile Build

- **Render / Cloud Hosting:** Set `DATABASE_URL` (e.g., Neon PostgreSQL), `GROQ_API_KEY`, `SESSION_SECRET`, and `COOKIE_SECURE=true` in your host's environment variables. Start the server with:
  ```bash
  uvicorn app:app --host 0.0.0.0 --port $PORT
  ```
- **PWA:** Served directly with `/manifest.json` and `/sw.js` over HTTPS.
- **Android APK (Capacitor):** Sync updated `static/` web assets (`npx cap sync android`) and build the APK locally or through your GitHub Actions workflow.

---

## 🔒 Privacy & Security Notes

- **Standalone Accounts:** Batu Chat manages its own user credentials locally using Argon2id password hashing and never accesses external email/Google passwords.
- **Transport & Storage:** Use HTTPS (`COOKIE_SECURE=true`) in production so session cookies and chat traffic are encrypted in transit.

---

## 👤 Author

**Abin S.**  
- GitHub: [@Abin-eng](https://github.com/Abin-eng)  
- LinkedIn: [linkedin.com/in/abin-s-6a6284255](https://www.linkedin.com/in/abin-s-6a6284255)

---

## 📄 Copyright & License

Copyright © 2026 **Abin S.** All rights reserved.

This project, including its source code, web application, branding, and Android APK builds, is created and owned by **Abin S.** Unauthorized copying, redistribution, or commercial use without explicit permission is prohibited.
