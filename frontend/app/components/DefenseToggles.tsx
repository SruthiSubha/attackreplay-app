// DefenseToggles.tsx: the defense switches. Honest labelling, straight from the
// design: a defense that doesn't address THIS incident is dimmed and says so,
// instead of pretending every defense helps everywhere. Turn several on to try
// "defense in depth".

"use client";

import { C } from "../lib/theme";
import type { Defense, DefenseId } from "../lib/types";

export function DefenseToggles({
  defenses, enabled, onToggle,
}: {
  defenses: Defense[];
  enabled: Set<DefenseId>;
  onToggle: (id: DefenseId) => void;
}) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(230px, 1fr))", gap: 10 }}>
      {defenses.map((d) => {
        const on = enabled.has(d.id);
        const applies = d.applies !== false;
        return (
          <button
            key={d.id}
            onClick={() => onToggle(d.id)}
            aria-pressed={on}
            style={{
              textAlign: "left", cursor: "pointer", fontFamily: "inherit",
              background: on ? C.tealFill : C.bg, border: `1px solid ${on ? C.teal : C.line}`,
              borderRadius: 10, padding: "11px 13px", color: C.text, opacity: applies ? 1 : 0.5,
              display: "flex", flexDirection: "column", gap: 4,
            }}
          >
            <span style={{ display: "flex", justifyContent: "space-between", gap: 6, alignItems: "center" }}>
              <span style={{ fontSize: 14, fontWeight: 600 }}>{d.name}</span>
              <span style={{ fontFamily: "ui-monospace, monospace", fontSize: 11, fontWeight: 700, color: on ? C.teal : C.dim }}>
                {on ? "ON" : "OFF"}
              </span>
            </span>
            <span style={{ fontSize: 12, color: C.dim }}>{d.desc}</span>
            <span style={{ fontSize: 11, color: applies ? C.teal : C.dim }}>
              {applies ? "Addresses this attack" : "Doesn’t address this one"}
            </span>
          </button>
        );
      })}
    </div>
  );
}
