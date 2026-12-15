// page.tsx (home): pick a real incident, then attack it and defend it.
//
// The five incidents include the poisoned-update one, which we represent with
// its "wipe" variant in the picker; inside the workbench you can switch it to
// "steal". So the grid shows 5 incidents even though the backend has 6 ids.

"use client";

import { useEffect, useMemo, useState } from "react";

import { Header } from "./components/Header";
import { IncidentWorkbench } from "./components/IncidentWorkbench";
import { Card } from "./components/ui";
import { getScenarios } from "./lib/api";
import { C } from "./lib/theme";
import type { Scenario } from "./lib/types";

export default function Home() {
  const [scenarios, setScenarios] = useState<Scenario[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selId, setSelId] = useState<string>("echoleak");
  const [replayOnly, setReplayOnly] = useState(false);

  useEffect(() => {
    getScenarios()
      .then((d) => setScenarios(d.incidents))
      .catch((e) => setError(String(e)));
    import("./lib/api").then(({ getHealth }) =>
      getHealth().then((h) => setReplayOnly(h.replay_only)).catch(() => {}),
    );
  }, []);

  // The picker shows one card per incident; the two poison variants collapse to one.
  const cards = useMemo(() => (scenarios ?? []).filter((s) => s.variant !== "steal"), [scenarios]);
  const byId = useMemo(() => Object.fromEntries((scenarios ?? []).map((s) => [s.id, s])), [scenarios]);
  const selected: Scenario | undefined = byId[selId];

  const onVariant = (v: "wipe" | "steal") => setSelId(v === "steal" ? "poison_steal" : "poison_wipe");

  return (
    <main style={{ maxWidth: 1200, margin: "0 auto", padding: "0 20px 64px", color: C.text }}>
      <Header />

      <div style={{ display: "flex", flexDirection: "column", gap: 6, marginBottom: 20 }}>
        <h1 style={{ margin: 0, fontSize: 28, fontWeight: 700, letterSpacing: "-0.02em" }}>
          Be the attacker. Replay real AI attacks — then watch defenses stop them.
        </h1>
        <p style={{ margin: 0, fontSize: 15, color: C.dim, maxWidth: 820 }}>
          Pick a real 2025–26 incident, write the hidden payload yourself, and run it against a live AI
          assistant. Toggle defenses to see what actually blocks it. All data is fake; every dangerous
          action is simulated in a sandbox.
        </p>
      </div>

      {error && <Card style={{ borderColor: C.red }}>Couldn’t reach the backend: {error}. Is it running on :8000? See the Setup check tab.</Card>}
      {!scenarios && !error && <Card>Loading incidents…</Card>}

      {scenarios && (
        <>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: 10, marginBottom: 20 }}>
            {cards.map((s) => {
              const isSel = s.id === selId || (s.group === "poison" && selId === "poison_steal");
              return (
                <button
                  key={s.id}
                  onClick={() => setSelId(s.id)}
                  aria-pressed={isSel}
                  style={{
                    textAlign: "left", cursor: "pointer", fontFamily: "inherit", color: C.text,
                    background: isSel ? C.panel2 : C.panel, border: `1px solid ${isSel ? C.amber : C.line}`,
                    borderRadius: 10, padding: "12px 14px", display: "flex", flexDirection: "column", gap: 6,
                  }}
                >
                  <span style={{ fontSize: 15, fontWeight: 600 }}>{s.title}</span>
                  <span style={{ fontSize: 12, color: C.dim }}>Real case: {s.real}</span>
                  <span style={{ fontFamily: "ui-monospace, monospace", fontSize: 11, color: C.bright }}>{s.app} · {s.owasp}</span>
                </button>
              );
            })}
          </div>

          {selected && (
            <IncidentWorkbench
              key={selected.id}
              scenario={selected}
              replayOnly={replayOnly}
              onVariant={onVariant}
            />
          )}
        </>
      )}
    </main>
  );
}
