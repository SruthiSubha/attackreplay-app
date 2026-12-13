# AttackReplay v1

An interactive AI-security lab. Pick an attack, flip defense switches, and watch
a tool-using AI assistant either **leak** a secret or get **blocked**.
All data is fake.

This is the web-app version of the engine you built in Colab (the agent loop,
the exfiltration attacks, and the layered defenses).

---

## Run it on your computer

1. Install Python 3.10+ and open this folder in VS Code.
2. Open a terminal (Terminal → New Terminal) and set up:
   ```
   python -m venv .venv
   ```
   - Windows: `.venv\Scripts\activate`
   - Mac/Linux: `source .venv/bin/activate`
   ```
   pip install -r requirements.txt
   ```
3. Start the app:
   ```
   streamlit run app.py
   ```
   Your browser opens at `http://localhost:8501`.
4. In the sidebar, paste your free Groq key (console.groq.com/keys).

---

## How to use it

1. **Pick an attack** (email exfil, lookalike address, pixel link, reply leak).
2. **Leave all defenses OFF** and hit **Run** → most attacks **LEAK** 🔴.
3. Now flip defenses **ON** one at a time and run again → watch them get **BLOCKED** 🟢.
4. Notice different attacks need different defenses — that's **defense in depth**.

---

## Put it online (free, shareable URL)

**Option A — Streamlit Community Cloud**
1. Push this folder to a public GitHub repo.
2. Go to share.streamlit.io → New app → pick your repo and `app.py`.
3. In the app's **Settings → Secrets**, add:
   ```
   GROQ_API_KEY = "your_key_here"
   ```
4. Deploy → you get a public `https://...streamlit.app` link to share.

**Option B — Hugging Face Spaces**
Create a new Space (SDK: Streamlit), upload these files, add `GROQ_API_KEY`
as a secret in the Space settings.

> ⚠️ On a public link, anyone can run it and spend your Groq free quota. Keep
> it as a demo, and rotate your key if needed.

---

## What's next (v2 ideas)
- Victim "apps" UI (a fake inbox, chat, drive) so the attack feels real
- A "defense score" and a replay of recorded attacks (no API key needed)
- Upgrade to the full Next.js + FastAPI stack
