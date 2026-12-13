import os
import sys

import httpx
from dotenv import load_dotenv

load_dotenv()

API_KEY = os.getenv("GROQ_API_KEY", "").strip()
BASE_URL = os.getenv("LLM_BASE_URL", "https://api.groq.com/openai/v1").rstrip("/")
MODEL = os.getenv("DEFAULT_MODEL", "openai/gpt-oss-120b").strip() or "openai/gpt-oss-120b"

if not API_KEY:
    print("Error: GROQ_API_KEY is not set. Add it to your environment or .env file.", file=sys.stderr)
    sys.exit(1)

messages = [{"role": "system", "content": "You are a helpful, concise assistant."}]

print(f"Chatting with {MODEL} via Groq (type 'exit' to quit)\n")

with httpx.Client(timeout=60) as client:
    while True:
        user_input = input("You: ").strip()
        if not user_input:
            continue
        if user_input.lower() in {"exit", "quit"}:
            break

        messages.append({"role": "user", "content": user_input})
        try:
            response = client.post(
                f"{BASE_URL}/chat/completions",
                headers={
                    "Authorization": f"Bearer {API_KEY}",
                    "Content-Type": "application/json",
                },
                json={
                    "model": MODEL,
                    "messages": messages,
                },
            )
            response.raise_for_status()
            data = response.json()
            reply = data["choices"][0]["message"]["content"]
        except httpx.HTTPStatusError as exc:
            print(f"API error ({exc.response.status_code}): {exc.response.text[:200]}\n")
            messages.pop()
            continue
        except Exception as exc:
            print(f"Request failed: {exc}\n")
            messages.pop()
            continue

        messages.append({"role": "assistant", "content": reply})
        print(f"AI: {reply}\n")