# Batu Chat
Free, private chatbot: FastAPI + SQLite + vanilla JS. Runs on local Ollama models; any free OpenAI-compatible API works via `.env`.

## Run
```bash
ollama pull qwen3:8b          # or: gemma3, phi4-mini
python -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env          # optional for Ollama; required for cloud
python app.py                 # open http://127.0.0.1:8000
```
## Layout
- `app.py` – API, SQLite storage, streaming proxy, friendly errors
- `static/` – `index.html`, `style.css`, `app.js`
- `static/bat-icon.png` – Batu mascot, assistant avatar, and favicon

## API and optional web search
FastAPI's OpenAPI docs are available at `/docs`. JSON routes cover authentication, models, chats, and messages. The stream route is `POST /api/chats/{cid}/stream`; it accepts `content`, `model`, `system`, `temperature`, `retry`, and `web_search`. `web_search` defaults to `false`; set it to `true` for that message only. Existing authentication cookies and rate/message-size limits apply before a search is attempted.

The stream emits SSE `data:` events containing a token (`{"t":"..."}`), a completion (`{"done":true,"sources":[...]}`), or an error (`{"error":{"code":"...","message":"..."}}`). Search results are included as source metadata on completion; a search-provider failure returns a JSON 503 before streaming begins. The provider-specific `ddgs` call is isolated in `search_web()` in `app.py`.

The web UI's “Search the web” checkbox is off by default. To use it from another client, include `"web_search": true` in the stream request; no additional `.env` setting is required.

## Safety, passwords, and privacy
Batu Chat adds an all-ages system policy, blocks detected profanity/abusive language and selected unsafe topics before model/search processing, filters search snippets and legacy conversation display, and screens the complete assistant response before emitting SSE text. This buffering keeps the existing SSE event format but delays token display until the response is screened. These local keyword checks and model instructions are best-effort safeguards: they can miss unsafe content or block benign text and are not a guarantee of child safety, legal compliance, or professional advice. Optional additional blocked terms can be set with `SAFETY_BLOCKED_TERMS` as a comma-separated list.

New passwords are stored as Argon2id hashes. Existing PBKDF2 password hashes are verified at sign-in and upgraded to Argon2id after a successful login. Passwords are not stored in plaintext; sessions use random HttpOnly cookies while only token hashes are stored in SQLite.

Batu Chat is **not end-to-end encrypted**. The server and configured model provider process plaintext prompts and replies. Browser-to-server traffic is protected only when the app is deployed behind HTTPS; backend-to-provider transport depends on `LLM_BASE_URL` and may be unencrypted if configured with HTTP. The SQLite database is protected by host filesystem access controls, not database-level encryption. Do not send information that must remain secret from the server or model provider.
