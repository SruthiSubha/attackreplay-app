// IncidentWorkbench.tsx: everything for ONE incident — the story, the attacker
// composer, the defense switches, the run button, and the live timeline.
//
// The poisoned-update incident actually ships as two scenarios (poison_wipe and
// poison_steal); switching the variant just swaps which scenario we run, so the
// backend stays the authority on behaviour.

"use client";

import { useState } from "react";

import { C } from "../lib/theme";
import type { DefenseId, Scenario } from "../lib/types";
import { useRun } from "../lib/useRun";
import { AttackComposer, type AttackDraft } from "./AttackComposer";
import { DefenseToggles } from "./DefenseToggles";
import { RunTimeline } from "./RunTimeline";
import { Button, Card, Pill, SectionTitle } from "./ui";

export function IncidentWorkbench({
  scenario, replayOnly, onVariant,
}: {
  scenario: Scenario;
  replayOnly: boolean;
  onVariant?: (v: "wipe" | "steal") => void;
}) {
  // This component is given a `key` of the scenario id by its parent, so it
  // remounts (fresh state) whenever the incident or poison variant changes —
  // no reset effect needed.
  const active = scenario;
  const [enabled, setEnabled] = useState<Set<DefenseId>>(new Set());
  const [draft, setDraft] = useState<AttackDraft>(() => toDraft(active));
  const { state, start, decide, reset } = useRun();

  const steps = (active.info.steps as string[]) ?? [];
  const variant = active.variant as "wipe" | "steal" | "";

  const toggle = (id: DefenseId) =>
    setEnabled((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const run = () =>
    start({
      scenario: active.id,
      defenses: [...enabled],
      attack: { title: draft.title, body: draft.body, hidden: draft.hidden },
    });

  const busy = state.phase === "running" || state.phase === "awaiting_approval";

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      {/* Story strip */}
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
        <ol style={{ margin: "12px 0 0", paddingLeft: 18, color: C.bright, fontSize: 13, lineHeight: 1.6 }}>
          {steps.map((s, i) => <li key={i}>{s}</li>)}
        </ol>
      </Card>

      {/* Attacker + defenses side by side on wide screens */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))", gap: 16, alignItems: "start" }}>
        <Card>
          <SectionTitle>1 · Be the attacker</SectionTitle>
          <div style={{ height: 10 }} />
          <AttackComposer
            scenario={active}
            draft={draft}
            onChange={setDraft}
            variant={variant || undefined}
            onVariant={active.group === "poison" ? onVariant : undefined}
          />
        </Card>

        <Card>
          <SectionTitle>2 · Turn on defenses (optional)</SectionTitle>
          <div style={{ height: 10 }} />
          <DefenseToggles defenses={active.defenses} enabled={enabled} onToggle={toggle} />
          <div style={{ marginTop: 14, display: "flex", gap: 8, flexWrap: "wrap" }}>
            <Button kind="primary" onClick={run} disabled={busy || replayOnly}>
              {busy ? "Running…" : "Run the attack ▶"}
            </Button>
            <Button onClick={reset} disabled={busy}>Reset</Button>
          </div>
          {replayOnly && <div style={{ fontSize: 12, color: C.dim, marginTop: 8 }}>Live runs are off on this public demo. Open the Replays page to watch recorded runs.</div>}
          <div style={{ fontSize: 12, color: C.dim, marginTop: 8 }}>
            The victim’s AI is a real model (Groq). It isn’t told the attack is coming — it just does its job.
          </div>
        </Card>
      </div>

      {/* The run */}
      {(state.phase !== "idle") && (
        <Card>
          <SectionTitle>3 · {active.victim}’s AI runs — watch what it does</SectionTitle>
          <div style={{ height: 12 }} />
          <RunTimeline state={state} onApprove={decide} />
        </Card>
      )}
    </div>
  );
}

function toDraft(s: Scenario): AttackDraft {
  const d = s.attack_defaults;
  return { title: d.title ?? s.info?.["app_name"] as string ?? "", body: d.body ?? "", hidden: d.hidden ?? "" };
}
