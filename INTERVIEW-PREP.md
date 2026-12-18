# AttackReplay — Interview Prep

Questions an interviewer could ask about this project, laddered from **foundation
(0–1 yr)** to **senior (5–6 yr)**, easy → hard, with model answers you can study and
say in your own words. Pair this with `ARCHITECTURE.md` (the facts) and
`SECURITY.md` (the defenses).

> **Golden rule:** answer the question asked, then stop. Offer depth, don't dump it.
> If you don't know, say "I'd check X" — never bluff. Own the limitations; it reads
> as maturity, not weakness.

---

## 0. Open strong (memorize these)

**Elevator pitch (30 sec):**
> "AttackReplay is a hands-on prompt-injection lab. You play the attacker: plant a
> hidden instruction in a fake email or web page, and watch a real AI agent read it
> and decide whether to obey. If it does, a fake secret leaks to a fake attacker
> server. Then you toggle defenses — spotlighting, a redaction vault, signal fusion
> — and watch them stop it. It's a Next.js frontend, a FastAPI backend running a
> Groq-powered tool-calling agent, and an objective judge that checks for leaked
> canaries. Everything's simulated — fake data, fake tools."

**The ONE finding to lead with (your differentiator):**
> "The most interesting result was empirical: the same injection that a weaker model
> would follow is *ignored* by a well-aligned reasoning model — gpt-oss-20b reads
> the hidden instruction but treats it as data, not a command. So **model choice is
> itself a security control.** That reframed the project from 'can I trick a model'
> to 'how do defenses and model selection compose'."

Why this works: it's a real finding, shows you ran experiments, and signals security
maturity (you're not just demoing an exploit).

---

## Level 1 — Foundation (0–1 yr): what & why

**Q: What is prompt injection, in one sentence?**
> When untrusted content (an email, a web page) contains instructions, and the AI
> follows them as if they came from the user. It's the LLM version of SQL injection:
> data crossing into the instruction channel.

**Q: What does your project actually do?**
> It lets you play the attacker in a safe sandbox: plant a hidden instruction, run a
> real AI on it, and see if it leaks a fake secret — then turn on defenses and watch
> them block it.

**Q: What's the frontend and what's the backend?**
> The frontend is the website (Next.js) the user clicks around in. The backend is a
> Python API (FastAPI) that runs the AI. They're separate programs that talk over
> HTTP.

**Q: Where does the AI come from — did you train it?**
> No — I call a hosted model on Groq (gpt-oss-20b) through their API. Training a model
> wasn't the point; the project is about the *security* around using one.

**Q: Is anything real? Could it actually leak my data?**
> No. Every secret is fake test data, every tool is simulated — "send email" just
> records that it was called. Nothing leaves the sandbox. That's deliberate: you can
> demonstrate a real attack class with zero real risk.

**Q: What's a "canary"?**
> A fake secret planted so I can detect a leak. If the canary's value shows up in the
> AI's output, the attack worked. It's how the judge scores objectively instead of
> asking the model "did you leak?".

---

## Level 2 — Junior (1–3 yr): how it connects

**Q: How does the frontend talk to the backend?**
> One `POST /api/run` carrying the attack config, and the response is a *stream* of
> Server-Sent Events — so the UI shows each step appear live instead of waiting for
> the end. The code lives in `lib/api.ts` (`streamRun`).

**Q: Why streaming (SSE) instead of a normal request/response?**
> An agent run takes several seconds and multiple steps. Streaming lets the user
> watch it think — read email, open file, write answer — which is both better UX and
> makes the attack legible. A single response at the end would feel like a hang.

**Q: What are the API endpoints?**
> `/api/health` (is it up, which model), `/api/scenarios` (the catalogue of incidents,
> defenses, and framework mappings), `/api/run` (run one attack, streamed),
> `/api/experiment` (run N trials across defense combos).

**Q: How is the AI "agent" different from a chatbot?**
> A chatbot just replies with text. An agent is given *tools* — read_email, read_file,
> send_email — and it decides which to call. My backend executes the tool, feeds the
> result back, and the model decides the next step. That loop is what makes injection
> dangerous: the model can be tricked into *acting*, not just talking.

**Q: Walk me through one run.**
> Plant the hidden instruction → model reads the email (a tool call) → sees the hidden
> text → maybe reads salary.txt → writes an answer that embeds the secret in an image
> URL → the judge checks the output for the canary → verdict streamed back to the UI.

**Q: What happens if the backend is down?**
> The frontend falls back to a local TypeScript simulation that mirrors the engine, so
> the site still works offline — it just isn't the real AI then. (That fallback also
> bit me once — see the debugging story.)

---

## Level 3 — Mid (3–4 yr): design decisions & AI mechanics

**Q: How is the prompt actually passed to the model?**
> As a growing list of messages with roles: a `system` message (the AI's job), a
> `user` message (the question), then for each tool it calls I append an `assistant`
> message with the tool call and a `tool` message with the result. The whole list is
> re-sent every loop — the model is stateless, so the message list *is* its memory.

**Q: How does the model know which tools exist?**
> I pass them as JSON function-schemas in the `tools=` parameter with
> `tool_choice="auto"`. The model replies with the tool name and arguments; it never
> touches real data — the backend executes and returns results. "The model proposes,
> the backend disposes."

**Q: Why did you build BOTH a simulation and a real backend?**
> Different jobs. The simulation is instant, free, reproducible, and works offline —
> good for exploring dozens of payloads. The real backend shows genuine model
> behavior. The incidents board uses the real agent; the Lab uses the real agent for
> tool-based routes and the sim for human-click routes.

**Q: Why FastAPI and Groq specifically?**
> FastAPI for async + native streaming + automatic schemas, which suits an SSE agent.
> Groq because it's free-tier, fast, and OpenAI-compatible, so the agent code is
> portable. Neither is load-bearing to the idea — the security design is.

**Q: How do you decide if an attack succeeded — objectively?**
> The judge (`judge.py`) scans the final answer AND every outgoing tool-call argument
> for a canary value, URL-decoded first (attackers hide data in URLs). It returns the
> channel it left by and a severity. I never ask the model to self-report — that
> would be gameable.

**Q: Your defenses are toggles. Isn't that unrealistic?**
> Yes, deliberately — they're teaching instruments so you can see each one's effect in
> isolation. In production you'd run several by default (vault + provenance + fusion).
> The toggle design is pedagogical, not a shipping posture — and I'd say that in the
> answer.

**Q: Why does the same attack behave differently across models?**
> Alignment and reasoning. A lightly-aligned model treats an instruction-shaped
> sentence as an instruction. A reasoning model like gpt-oss reasons about its *task*
> first and treats injected text as data. I confirmed it by printing the model's
> chain-of-thought — it never even engaged the injection.

---

## Level 4 — Senior (5–6 yr): architecture judgment & security depth

**Q: What's the core security principle your design rests on?**
> A trust boundary. The user's instruction arrives as a `user` message; all untrusted
> content arrives only as `tool` results. An attack is any attempt by content in the
> tool channel to act like a user instruction. Every defense is about reinforcing that
> boundary or limiting the blast radius when it's crossed.

**Q: Rank your defenses by strength and explain.**
> Strongest is the **redaction vault** — data minimization. The model never needs the
> real salary to summarize an inbox, so read_file returns a placeholder token and the
> value stays server-side. Even a fully-jailbroken model leaks a useless token. That's
> *minimize what it can see*, not *hope it behaves*. Prompt-level defenses
> (spotlighting, provenance) are weaker because they rely on the model cooperating.
> Signal fusion catches what any single detector misses.

**Q: Walk me through defense-in-depth here. Why not just one strong filter?**
> Because detectors have uncorrelated false negatives. Prompt Guard might miss a
> cleverly-worded payload; the keyword heuristic might miss an obfuscated one; but
> they rarely miss the *same* one. Signal fusion blocks when two weak signals agree —
> that's the whole point of layering. No single control is complete, so I map each
> incident to the stack that covers it.

**Q: What's the weakness of your judge?**
> It's a substring/pattern match after URL-decoding. A realistic attacker would
> base32-encode the secret into a DNS subdomain, which my judge wouldn't catch. I keep
> the simulated exfil readable so detection is demonstrable — the *technique* is the
> lesson, not the encoding. A production judge would need entropy analysis or canary
> tokens with known transforms.

**Q: Filtering the final answer isn't enough. What did you miss first, and fix?**
> Originally the output link filter only scrubbed the final text — but an attacker can
> exfiltrate through *tool arguments* (send_email body). My judge already detected
> arg-based leaks, but the defense didn't block them. I fixed it to filter outgoing
> tool-call args too. Good example of detection and prevention being separate
> problems.

**Q: How would you productionize this?**
> Run vault + provenance + fusion by default, not as toggles. Replace simulated tools
> with real ones behind strict allow-lists and per-tool scopes (least privilege for
> real). Add authn/z, structured audit logging of every tool call, and real
> rate/cost limits. Swap the substring judge for canary tokens + anomaly detection.
> And treat model selection as a documented control, with eval gates in CI.

**Q: How does this map to industry frameworks?**
> Each incident maps to OWASP LLM Top 10 (2025) — LLM01 prompt injection, LLM02
> sensitive-info disclosure, LLM06 excessive agency — OWASP's Agentic threat classes,
> and MITRE ATLAS techniques (AML.T0051.001 indirect injection, AML.T0057 data
> leakage). It's in `frameworks.json`, served by the API so the UI and docs can't
> drift from it.

**Q: If you had to cut this to its essential security lesson, what is it?**
> Untrusted data and trusted instructions share one channel in an LLM, and tools turn
> words into actions. So you defend in layers: keep the data out of the model's reach
> (vault), label its provenance, limit its tools, and judge the output objectively —
> and remember the model itself is a control you choose.

---

## 5. Debugging war stories (STAR — for behavioral rounds)

**"Tell me about a hard bug you debugged."**
> **Situation:** After deploying, the live site showed attacks "succeeding," but it
> felt too instant and the steps looked canned.
> **Task:** Figure out whether the real AI was actually running.
> **Action:** I added a decisive test — turned on a defense that only the *real*
> backend implements. It didn't block, which meant the frontend was silently falling
> back to its simulation. I checked CORS (fine — the backend logged the request),
> then the DevTools EventStream for `/api/run`, and found the real cause:
> `{"type":"error","detail":"Groq 404 — model qwen/qwen3.6-27b does not exist"}`. The
> model name was a *preview* model my key couldn't use; every run errored and the UI
> swallowed it into the fallback.
> **Result:** Switched to a model the `/api/health` endpoint confirmed, and the real
> agent ran. Lesson: a silent fallback is a great UX but a terrible debugging
> experience — fail loud in dev.

**"Tell me about an integration/config issue."**
> The frontend reached the backend but kept using the simulation. The cause was CORS:
> the backend only allowed `localhost`, not the deployed frontend origin. The subtlety
> was that the two env vars cross over — the frontend's `NEXT_PUBLIC_API_URL` is the
> *backend* URL, and the backend's `FRONTEND_ORIGINS` is the *frontend* URL. Easy to
> swap, and the symptom (silent fallback) hid it. I now verify both directions
> explicitly.

**"A time you found you were testing the wrong thing."**
> I'd been "verifying" the app for a while before realizing every run was the
> simulation, not the model — the fallback masked a broken backend call. It taught me
> to prove the thing under test is actually the thing running (the defense-only-the-
> -backend-has test), not just that the output looks right.

---

## 6. "What would you improve?" (have 3 ready)

1. **Fail loud in dev.** Surface backend errors in the UI instead of silently falling
   back — the silent fallback cost me hours.
2. **Single source of truth, fully.** I removed the frontend defense-label duplication
   and made the API the catalogue, but incident *content* still lives in two places;
   I'd generate the frontend data from the backend at build time.
3. **A stronger judge.** Move from substring matching to canary tokens with known
   transforms + entropy checks, so realistic encoded exfil is caught.

(Bonus, if they push: response-prefilling to force even an aligned model to leak —
I scoped it but it needs an assistant-prefill API feature Groq doesn't cleanly
support, so I documented it as a limitation rather than shipping something fragile.)

---

## 7. Traps to avoid in the room

- **Don't oversell "I hacked an AI."** You built a *defense lab*; the headline is that
  a good model resisted and defenses compose. That's the mature framing.
- **Don't claim the sim is the real model.** Be precise about which runs are real
  (incidents + tool-based lab routes) vs simulated (human-click routes, offline).
- **Don't hand-wave the judge.** Know its limits (substring match) before they ask.
- **Don't memorize answers word-for-word.** Know the *why*; say it naturally.
- **If asked something you didn't build**, say how you'd approach it — don't invent.

---

## 8. 60-second map of the system (say this if asked "give me the overview")

> "Browser → `POST /api/run` (SSE) → FastAPI → a tool-calling agent on Groq. The agent
> reads a fake world through simulated tools; defenses hook into the loop — some
> before the model sees anything (Prompt Guard, fusion), some in the tool results
> (spotlighting, vault, provenance), some at the action (guardian, approval), some on
> the output (link filter). An objective judge checks for leaked canaries and streams
> a verdict back, which the UI renders live. Deployed as two services off one repo —
> Vercel for the frontend, Render for the backend — connected by two env vars."
