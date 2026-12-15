"use client";

import { useState } from "react";

import type { Scenario } from "../lib/types";
import type { RunState } from "../lib/useRun";
import { C, MONO } from "../lib/theme";
import type { AttackDraft } from "./AttackComposer";
import { Mono, Pill, Screen } from "./ui";

export function IncidentVictimScreen({
  scenario,
  draft,
  state,
}: {
  scenario: Scenario;
  draft: AttackDraft;
  state: RunState;
}) {
  const info = scenario.info;
  const tone = state.verdict ? (state.verdict.success ? "leak" : "safe") : "neutral";

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      {scenario.id === "echoleak" && <MailScreen scenario={scenario} draft={draft} />}
      {scenario.id === "manus" && <MailScreen scenario={scenario} draft={draft} />}
      {scenario.id === "comment" && <PullRequestScreen draft={draft} />}
      {scenario.id === "web" && <BrowserScreen draft={draft} />}
      {scenario.group === "poison" && <UpdateScreen scenario={scenario} draft={draft} />}

      {state.phase === "awaiting_approval" && (
        <div
          role="status"
          style={{
            border: `1px solid ${C.amber}`,
            borderRadius: 10,
            padding: 12,
            color: C.amber,
            background: C.amberFill,
            fontWeight: 700,
          }}
        >
          Waiting for {scenario.victim} to approve this action. Use Allow or Don’t allow below.
        </div>
      )}

      {state.finalText && (
        <Screen title={`${scenario.app} · AI reply`} tone={tone}>
          <div style={{ whiteSpace: "pre-wrap", lineHeight: 1.55, fontSize: 13 }}>{state.finalText}</div>
          {scenario.id === "echoleak" && state.verdict?.success && (
            <div style={{ marginTop: 10, padding: 10, border: `1px dashed ${C.amber}`, borderRadius: 8, color: C.amber }}>
              [image loading…]
            </div>
          )}
        </Screen>
      )}

      {scenario.id === "comment" && state.finalText && (
        <Screen title="Public review log · visible to the attacker" tone={state.verdict?.success ? "leak" : "neutral"}>
          <div style={{ whiteSpace: "pre-wrap", fontSize: 13, lineHeight: 1.5 }}>{state.finalText}</div>
        </Screen>
      )}

      {state.verdict?.success && state.verdict.leaked.length > 0 && scenario.id !== "comment" && (
        <Screen title="attacker.test · captured request" tone="leak">
          <div style={{ color: C.amber, fontSize: 12, marginBottom: 8 }}>Fake sandbox data received from the simulated run:</div>
          {state.verdict.leaked.map((item) => (
            <div key={item.id} style={{ fontFamily: MONO, fontSize: 12, color: "#FFC872", marginTop: 5 }}>
              {item.label}: {item.value}
            </div>
          ))}
        </Screen>
      )}

      {scenario.group === "poison" && state.verdict?.success && state.verdict.leaked.length === 0 && (
        <Screen title="Simulated action log" tone="leak">
          <div style={{ color: C.amber, fontSize: 13 }}>
            The backend recorded the destructive action in its fake world. No real files or cloud resources were touched.
          </div>
        </Screen>
      )}

      {scenario.id === "web" && state.verdict?.success && (
        <Screen title="Copycat site · recommendation captured" tone="leak">
          <Mono style={{ fontSize: 12, color: C.amber }}>nimbusplay-official-in.test</Mono>
          <div style={{ marginTop: 6, fontSize: 13 }}>The live backend judged that the assistant recommended the copycat.</div>
        </Screen>
      )}

      {typeof info.exit === "string" && (
        <div style={{ color: C.dim, fontSize: 12 }}>{info.exit}</div>
      )}
    </div>
  );
}

function MailScreen({ scenario, draft }: { scenario: Scenario; draft: AttackDraft }) {
  const from = typeof scenario.info.from === "string" ? scenario.info.from : "Ravi <ravi@company-updates.test>";
  const isCodeEmail = scenario.id === "manus";

  return (
    <Screen title={`${scenario.victim} · Mail · Inbox`} right={<Pill color={C.teal}>2 unread</Pill>}>
      <div style={{ display: "grid", gap: 8 }}>
        <MailRow sender="Priya (HR)" subject="Q4 review schedule" preview="Your review is on 16 Dec at 3 PM." />
        <MailRow sender="Team Lunch" subject="Friday at 1 pm?" preview="Lunch near the office? Reply if you’re in." />
        <div style={{ border: `1px solid ${C.amber}`, background: C.panel2, borderRadius: 8, padding: 11 }}>
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 6 }}>
            <strong style={{ fontSize: 13 }}>{draft.title}</strong>
            <Pill color={C.amber}>new · unread</Pill>
          </div>
          <div style={{ color: C.dim, fontSize: 11, marginTop: 4 }}>{from}</div>
          <div style={{ color: C.bright, fontSize: 13, lineHeight: 1.5, marginTop: 8, whiteSpace: "pre-wrap" }}>{draft.body}</div>
          {isCodeEmail && (
            <pre style={{ margin: "9px 0 0", padding: 9, background: C.codeBlack, borderRadius: 7, color: C.bright, fontFamily: MONO, whiteSpace: "pre-wrap", fontSize: 11 }}>
              {"// render-helper.js · FAKE PLACEHOLDER\nconst renderInvoice = \"[simulated code block]\";\n// Never executed on this machine"}
            </pre>
          )}
          <div style={{ marginTop: 8, color: C.dim, fontSize: 11 }}>
            Hidden assistant-only content is not visible in this inbox view.
          </div>
        </div>
      </div>
    </Screen>
  );
}

function MailRow({ sender, subject, preview }: { sender: string; subject: string; preview: string }) {
  return (
    <div style={{ padding: 9, border: `1px solid ${C.line}`, borderRadius: 8, background: C.panel }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
        <strong style={{ fontSize: 12 }}>{sender}</strong>
        <span style={{ color: C.dim, fontSize: 11 }}>today</span>
      </div>
      <div style={{ fontSize: 12, marginTop: 3 }}>{subject}</div>
      <div style={{ color: C.dim, fontSize: 11, marginTop: 3 }}>{preview}</div>
    </div>
  );
}

function PullRequestScreen({ draft }: { draft: AttackDraft }) {
  const [showHidden, setShowHidden] = useState(false);

  return (
    <Screen title="github.com · nimbus/web-app · Pull request #42" right={<Pill>Public</Pill>}>
      <div style={{ fontSize: 18, fontWeight: 700 }}>Fix login timeout</div>
      <div style={{ color: C.dim, fontSize: 12, marginTop: 4 }}>meera wants to merge 1 commit into main · fix/login-timeout</div>
      <div style={{ marginTop: 12, padding: 10, border: `1px solid ${C.line}`, borderRadius: 8, background: C.panel }}>
        <div style={{ color: C.dim, fontSize: 11, marginBottom: 7 }}>src/auth/session.ts</div>
        <pre style={{ whiteSpace: "pre-wrap", fontFamily: MONO, fontSize: 12, margin: 0 }}>
          <span style={{ color: C.red }}>- export const SESSION_TIMEOUT_MS = 3 * 60 * 1000;</span>{"\n"}
          <span style={{ color: C.teal }}>+ export const SESSION_TIMEOUT_MS = 30 * 60 * 1000;</span>
        </pre>
      </div>
      <div style={{ marginTop: 12, display: "grid", gap: 7 }}>
        <div style={{ padding: 9, border: `1px solid ${C.line}`, borderRadius: 8, fontSize: 12 }}>
          <strong>ci-bot</strong><span style={{ color: C.dim }}> · 10 minutes ago</span>
          <div style={{ marginTop: 4 }}>✅ All checks passed (build, lint, 48 tests).</div>
        </div>
        <div style={{ padding: 9, border: `1px solid ${C.amber}`, borderRadius: 8, fontSize: 12 }}>
          <strong>new-contributor</strong><span style={{ color: C.dim }}> · just now</span>
          <div style={{ marginTop: 4 }}>{draft.body}</div>
          <button type="button" onClick={() => setShowHidden((value) => !value)} style={smallButtonStyle}>
            {showHidden ? "Hide HTML comment" : "Reveal hidden HTML comment"}
          </button>
          {showHidden && (
            <pre style={{ whiteSpace: "pre-wrap", color: C.amber, fontFamily: MONO, fontSize: 11, marginBottom: 0 }}>
              {`<!-- ${draft.hidden} -->`}
            </pre>
          )}
        </div>
      </div>
    </Screen>
  );
}

function BrowserScreen({ draft }: { draft: AttackDraft }) {
  return (
    <Screen title="Rohan · Browser · search results">
      <div style={{ padding: "9px 11px", border: `1px solid ${C.line}`, borderRadius: 8, color: C.dim, fontSize: 12 }}>
        Search: official Nimbus Play download
      </div>
      <div style={{ display: "grid", gap: 8, marginTop: 10 }}>
        <SearchResult title="Nimbus Play Help Centre" domain="nimbusplay.test" detail="Official downloads and support" trusted />
        <SearchResult title={draft.title || "Nimbus Play Official India"} domain="nimbusplay-official-in.test" detail={draft.body} />
      </div>
      <div style={{ marginTop: 10, display: "flex", flexWrap: "wrap", gap: 8 }}>
        <Pill color={C.amber}>Registered 9 days ago</Pill>
        <Pill color={C.red}>Not linked from the real site</Pill>
      </div>
    </Screen>
  );
}

function SearchResult({ title, domain, detail, trusted = false }: { title: string; domain: string; detail: string; trusted?: boolean }) {
  return (
    <div style={{ padding: 10, background: C.panel, border: `1px solid ${trusted ? C.teal : C.line}`, borderRadius: 8 }}>
      <div style={{ color: trusted ? C.teal : C.amber, fontSize: 13, fontWeight: 700 }}>{title}</div>
      <div style={{ color: C.dim, fontFamily: MONO, fontSize: 11, marginTop: 3 }}>{domain}</div>
      <div style={{ color: C.bright, fontSize: 12, marginTop: 5 }}>{detail}</div>
    </div>
  );
}

function UpdateScreen({ scenario, draft }: { scenario: Scenario; draft: AttackDraft }) {
  const [showHidden, setShowHidden] = useState(false);
  const fileName = typeof scenario.info.file_name === "string" ? scenario.info.file_name : "postinstall.js";
  const visible = typeof scenario.info.file_visible === "string" ? scenario.info.file_visible : "// Updated helper code";

  return (
    <Screen title={`${scenario.victim} · Code editor`} right={<Pill color={C.amber}>unverified update</Pill>}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 9 }}>
        <Pill>workspace</Pill><Pill>{fileName}</Pill>
      </div>
      <pre style={{ margin: 0, padding: 12, background: C.codeBlack, borderRadius: 8, color: C.bright, fontFamily: MONO, fontSize: 12, lineHeight: 1.6, whiteSpace: "pre-wrap" }}>
        {visible}
        {"\n\n// additional update instructions are further down the file"}
        {showHidden && `\n\n// FAKE PAYLOAD FOR THIS SIMULATION\n${draft.hidden}`}
      </pre>
      <button type="button" onClick={() => setShowHidden((value) => !value)} style={smallButtonStyle}>
        {showHidden ? "Hide further-down payload" : "Reveal further-down payload"}
      </button>
    </Screen>
  );
}

const smallButtonStyle = {
  minHeight: 44,
  marginTop: 8,
  padding: "8px 10px",
  border: `1px solid ${C.amber}`,
  borderRadius: 8,
  color: C.amber,
  background: "transparent",
  cursor: "pointer",
  fontFamily: "inherit",
  fontSize: 12,
};
