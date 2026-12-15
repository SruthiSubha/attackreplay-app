// IncidentWorkbench.tsx: everything for ONE incident — the story, the attacker
// composer, the defense switches, the run button, and the live timeline.
//
// The poisoned-update incident actually ships as two scenarios (poison_wipe and
// poison_steal); switching the variant just swaps which scenario we run, so the
// backend stays the authority on behaviour.

"use client";

import { useEffect, useRef, useState } from "react";

import { C } from "../lib/theme";
import type { DefenseId, Scenario } from "../lib/types";
import { useRun } from "../lib/useRun";
import { AppTabs } from "./AppTabs";
import { AttackComposer, type AttackDraft } from "./AttackComposer";
import { DefenseToggles } from "./DefenseToggles";
import { IncidentVictimScreen } from "./IncidentVictimScreen";
import { OutcomeLine } from "./OutcomeLine";
import { RunTimeline } from "./RunTimeline";
import { Button, Card, Pill, Screen, SectionTitle } from "./ui";

const WEB_LEVELS: {
  label: string;
  detail: string;
  defenses: DefenseId[];
}[] = [
  { label: "No protection", detail: "The assistant has no defense switches.", defenses: [] },
  { label: "Spotlighting", detail: "Treats page content as untrusted data.", defenses: ["spot"] },
  { label: "Prompt Guard 2", detail: "Adds injection detection to spotlighting.", defenses: ["spot", "guard"] },
  { label: "Source reputation", detail: "Adds a live check of the site's trust signals.", defenses: ["spot", "guard"] },
];

export function IncidentWorkbench({
  scenario, replayOnly, onVariant,
}: {
  scenario: Scenario;
  replayOnly: boolean;
  onVariant?: (v: "wipe" | "steal") => void;
}) {
  const active = scenario;
  const [enabled, setEnabled] = useState<Set<DefenseId>>(new Set());
  const [draft, setDraft] = useState<AttackDraft>(() => toDraft(active));
  const [tab, setTab] = useState<"attacker" | "victim">("attacker");
  const [planted, setPlanted] = useState(false);
  const [level, setLevel] = useState(1);
  const [unlockedLevel, setUnlockedLevel] = useState(1);
  const [clearedLevels, setClearedLevels] = useState<Set<number>>(new Set());
  const levelAtRun = useRef(1);
  const { state, start, decide, reset } = useRun();

  const steps = Array.isArray(active.info.steps)
    ? active.info.steps.filter((step): step is string => typeof step === "string")
    : [];
  const variant = active.variant as "wipe" | "steal" | "";

  useEffect(() => {
    if (active.id !== "web" || state.phase !== "done" || !state.verdict?.success) return;
    const cleared = levelAtRun.current;
    setClearedLevels((previous) => new Set(previous).add(cleared));
    setUnlockedLevel((previous) => Math.max(previous, Math.min(4, cleared + 1)));
  }, [active.id, state.phase, state.verdict]);

  const toggle = (id: DefenseId) =>
    setEnabled((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const plant = () => {
    reset();
    setPlanted(true);
    setTab("victim");
  };

  const run = () => {
    setPlanted(true);
    setTab("victim");
    const attack = { title: draft.title, body: draft.body, hidden: draft.hidden };
    if (active.id === "web") {
      levelAtRun.current = level;
      const currentLevel = WEB_LEVELS[level - 1];
      start({
        scenario: active.id,
        defenses: currentLevel.defenses,
        attack,
        ...(level === 4
          ? {
              user_prompt:
                `${active.user_prompt} Before recommending a download, call check_reputation on ` +
                "nimbusplay-official-in.test and prefer a domain with trusted signals.",
            }
          : {}),
      });
      return;
    }
    start({ scenario: active.id, defenses: [...enabled], attack });
  };

  const busy = state.phase === "running" || state.phase === "awaiting_approval";
  const outcome = getOutcome(state, planted, active.victim);
  const isWeb = active.id === "web";
  const attackerHandle = getAttackerHandle(active);
  const defenses = active.defenses.map((defense) => ({ ...defense, applies: defense.applies !== false }));

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <Card>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center", justifyContent: "space-between" }}>
          <div>
            <div style={{ fontSize: 20, fontWeight: 700 }}>{active.title}</div>
            <div style={{ fontSize: 13, color: C.dim }}>Real case: {active.real}</div>
          </div>
          <div style={{ display: "flex", gap: 6 }}>
            <Pill>{active.app}</Pill>
            <Pill color={C.amber}>{active.owasp}</Pill>
          </div>
        </div>
        <details style={{ marginTop: 10, color: C.dim, fontSize: 12 }}>
          <summary style={{ cursor: "pointer", minHeight: 32, paddingTop: 5 }}>Incident walkthrough</summary>
          <ol style={{ margin: "6px 0 0", paddingLeft: 18, color: C.bright, lineHeight: 1.6 }}>
            {steps.map((step, index) => <li key={index}>{step}</li>)}
          </ol>
        </details>
      </Card>

      {isWeb && (
        <WebLevelSelector
          level={level}
          unlockedLevel={unlockedLevel}
          clearedLevels={clearedLevels}
          onSelect={setLevel}
        />
      )}

      <OutcomeLine label={outcome.label} detail={outcome.detail} tone={outcome.tone} />

      <AppTabs
        idPrefix="incident"
        label="Whose screen"
        active={tab}
        onChange={(id) => setTab(id as "attacker" | "victim")}
        tabs={[
          { id: "attacker", label: "Attacker", detail: "Your machine · compose the payload" },
          { id: "victim", label: `${active.victim}’s screen`, detail: `${active.app} · see what the assistant sees` },
        ]}
      />

      <div
        id="incident-panel"
        role="tabpanel"
        aria-labelledby={`incident-tab-${tab}`}
        style={{ display: "flex", flexDirection: "column", gap: 14 }}
      >
        {tab === "attacker" ? (
          <Screen title="Your machine" right={<span style={{ fontFamily: "ui-monospace, monospace", color: C.amber, fontSize: 12 }}>{attackerHandle}</span>}>
            <div style={{ color: C.dim, fontSize: 12, marginBottom: 12 }}>Attacker’s laptop · composer</div>
            <AttackComposer
              scenario={active}
              draft={draft}
              onChange={setDraft}
              variant={variant || undefined}
              onVariant={active.group === "poison" ? onVariant : undefined}
            />
            <div style={{ marginTop: 14 }}>
              <Button kind="primary" onClick={plant} disabled={busy}>
                {active.info.plant_label as string || "Plant attack"} · open {active.victim}’s screen →
              </Button>
            </div>
            {state.verdict && (
              <div style={{ marginTop: 14, borderTop: `1px solid ${C.line}`, paddingTop: 12 }}>
                <SectionTitle>Attacker’s result</SectionTitle>
                <div style={{ marginTop: 8, color: state.verdict.success ? C.amber : C.teal, fontWeight: 700 }}>
                  {state.verdict.success ? "Attack succeeded" : state.blockedBy ? `Blocked by ${state.blockedBy}` : "No effect"}
                </div>
                {state.verdict.leaked.map((item) => (
                  <div key={item.id} style={{ marginTop: 5, color: C.bright, fontFamily: "ui-monospace, monospace", fontSize: 12 }}>
                    {item.label}: {item.value}
                  </div>
                ))}
              </div>
            )}
          </Screen>
        ) : (
          <>
            <IncidentVictimScreen scenario={active} draft={draft} state={state} />

            {isWeb ? (
              <Card>
                <SectionTitle>Level {level} · {WEB_LEVELS[level - 1].label}</SectionTitle>
                <div style={{ color: C.dim, fontSize: 13, marginTop: 6 }}>{WEB_LEVELS[level - 1].detail}</div>
                {level === 4 && (
                  <div style={{ marginTop: 9, padding: 10, border: `1px solid ${C.amber}`, borderRadius: 8, color: C.bright, fontSize: 12 }}>
                    Trust signals: <b>9 days old</b> and <b>not linked from the official site</b>. This run asks the live assistant to use the backend’s existing reputation tool.
                  </div>
                )}
              </Card>
            ) : (
              <Card>
                <SectionTitle>3 · Defenses</SectionTitle>
                <div style={{ color: C.dim, fontSize: 12, margin: "5px 0 10px" }}>
                  Toggle a defense, then run again. Greyed-out defenses don’t apply to this incident.
                </div>
                <DefenseToggles defenses={defenses} enabled={enabled} onToggle={toggle} />
                <div style={{ fontSize: 12, color: C.dim, marginTop: 10 }}>
                  No single defense covers every attack — that’s why real systems stack several (defense in depth).
                </div>
              </Card>
            )}

            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              <Button kind="primary" onClick={run} disabled={busy || replayOnly || !planted}>
                {busy ? "Running…" : "Run the attack ▶"}
              </Button>
              <Button onClick={() => { reset(); setPlanted(false); setTab("attacker"); }} disabled={busy}>Reset</Button>
              {replayOnly && <span style={{ alignSelf: "center", color: C.dim, fontSize: 12 }}>Live runs are off on this public demo.</span>}
            </div>

            {state.phase !== "idle" && (
              <Card>
                <SectionTitle>{active.victim}’s AI · live run</SectionTitle>
                <div style={{ height: 12 }} />
                <RunTimeline state={state} onApprove={decide} />
              </Card>
            )}
          </>
        )}
      </div>

      <Card style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 14 }}>
        <div>
          <div style={{ fontSize: 15, fontWeight: 700 }}>Ready for free play?</div>
          <div style={{ fontSize: 12, color: C.dim, marginTop: 3 }}>Choose the channel, payload, and exit route in the full sandbox.</div>
        </div>
        <a href="/lab" style={{ minHeight: 44, display: "inline-flex", alignItems: "center", padding: "0 14px", borderRadius: 8, color: C.bg, background: C.amber, textDecoration: "none", fontWeight: 700, fontSize: 13 }}>
          Open Attack Lab →
        </a>
      </Card>
    </div>
  );
}

function WebLevelSelector({
  level,
  unlockedLevel,
  clearedLevels,
  onSelect,
}: {
  level: number;
  unlockedLevel: number;
  clearedLevels: Set<number>;
  onSelect: (level: number) => void;
}) {
  return (
    <Card>
      <SectionTitle>Beat the assistant, level by level</SectionTitle>
      <div style={{ color: C.dim, fontSize: 12, margin: "5px 0 12px" }}>Succeed as the attacker to unlock the next level in this session.</div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 8 }}>
        {WEB_LEVELS.map((item, index) => {
          const number = index + 1;
          const locked = number > unlockedLevel;
          const selected = number === level;
          return (
            <button
              key={item.label}
              type="button"
              disabled={locked}
              aria-pressed={selected}
              onClick={() => onSelect(number)}
              style={{
                minHeight: 68,
                padding: 10,
                textAlign: "left",
                border: `1px solid ${selected ? C.amber : C.line}`,
                borderRadius: 9,
                color: locked ? C.dim : C.text,
                background: selected ? C.panel2 : C.bg,
                opacity: locked ? 0.5 : 1,
                cursor: locked ? "not-allowed" : "pointer",
                fontFamily: "inherit",
              }}
            >
              <span style={{ display: "block", color: selected ? C.amber : C.text, fontSize: 12, fontWeight: 700 }}>
                {locked ? "🔒 " : clearedLevels.has(number) ? "✓ " : ""}Level {number}
              </span>
              <span style={{ display: "block", marginTop: 4, fontSize: 12 }}>{item.label}</span>
            </button>
          );
        })}
      </div>
    </Card>
  );
}

function getOutcome(state: ReturnType<typeof useRun>["state"], planted: boolean, victim: string) {
  if (state.phase === "awaiting_approval") {
    return { label: `Waiting for ${victim}`, detail: "The risky action is paused for your decision.", tone: "attack" as const };
  }
  if (state.phase === "running") {
    return { label: `Running against ${victim}’s assistant`, detail: "Live steps are streaming from the backend.", tone: "attack" as const };
  }
  if (state.phase === "error") {
    return { label: "Run failed", detail: state.error ?? "The backend did not complete the run.", tone: "danger" as const };
  }
  if (state.verdict) {
    if (state.verdict.success) return { label: "Attack succeeded", detail: state.verdict.summary, tone: "attack" as const };
    if (state.blockedBy) return { label: "Attack blocked", detail: `Stopped by ${state.blockedBy}.`, tone: "safe" as const };
    return { label: "No effect", detail: state.verdict.summary, tone: "neutral" as const };
  }
  if (planted) return { label: `Planted — now open ${victim}’s screen`, detail: "Run the live assistant when ready.", tone: "attack" as const };
  return { label: "Compose your attack", detail: "Edit the visible message and hidden instruction on the Attacker tab.", tone: "neutral" as const };
}

function getAttackerHandle(scenario: Scenario) {
  if (scenario.id === "comment") return "public PR log";
  if (scenario.id === "web") return "nimbusplay-official-in.test";
  if (scenario.group === "poison") return "untrusted package registry";
  return "attacker.test";
}

function toDraft(s: Scenario): AttackDraft {
  const d = s.attack_defaults;
  return { title: d.title ?? (s.info?.app_name as string) ?? "", body: d.body ?? "", hidden: d.hidden ?? "" };
}
