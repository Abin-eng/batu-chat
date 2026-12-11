import ollama

MODEL = "llama3.2:3b"
messages = [{"role": "system", "content": "You are a helpful, concise assistant."}]

print(f"Chatting with {MODEL} (type 'exit' to quit)\n")

while True:
  user_input = input("You: ").strip()
  if not user_input:
    continue
  if user_input.lower() in {"exit", "quit"}:
    break

  messages.append({"role": "user", "content": user_input})
  response = ollama.chat(model=MODEL, messages=messages)
  reply = response.message.content
  messages.append({"role": "assistant", "content": reply})
  print(f"AI: {reply}\n")