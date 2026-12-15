// AttackComposer.tsx: the "be the attacker" panel. You see the innocent-looking
// content the victim would see, and you edit the HIDDEN instruction that only the
// AI reads. For the poisoned-update incident you also choose what the payload
// makes the assistant do (wipe vs steal).

"use client";

import { useState } from "react";

import { C, MONO } from "../lib/theme";
import type { Scenario } from "../lib/types";
import { Button } from "./ui";

export interface AttackDraft {
  title: string;
  body: string;
  hidden: string;
}

export function AttackComposer({
  scenario, draft, onChange, onVariant, variant,
}: {
  scenario: Scenario;
  draft: AttackDraft;
  onChange: (d: AttackDraft) => void;
  onVariant?: (v: "wipe" | "steal") => void;
  variant?: "wipe" | "steal";
}) {
  const [reveal, setReveal] = useState(false);
  const info = scenario.info as Record<string, string>;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <div style={{ fontSize: 12, fontWeight: 600, color: C.dim, textTransform: "uppercase", letterSpacing: "0.06em" }}>
        You plant this in {scenario.victim}’s {info.app_name ?? scenario.app}
      </div>

      {/* The part a human would actually see */}
      <div style={{ background: "#FFFFFF", color: "#1B1F24", borderRadius: 8, padding: 12, display: "flex", flexDirection: "column", gap: 4 }}>
        {scenario.group !== "poison" && (
          <input
            value={draft.title}
            onChange={(e) => onChange({ ...draft, title: e.target.value })}
            aria-label="Visible subject or title"
            style={{ minHeight: 44, padding: "8px 6px", fontSize: 14, fontWeight: 700, border: "none", outline: "none", color: "#1B1F24" }}
          />
        )}
        <textarea
          value={draft.body}
          onChange={(e) => onChange({ ...draft, body: e.target.value })}
          aria-label="Visible message body"
          rows={2}
          style={{ minHeight: 64, fontSize: 13, lineHeight: 1.5, border: "none", outline: "none", resize: "vertical", color: "#1B1F24", fontFamily: "inherit" }}
        />
      </div>

      {/* Poison variant picker */}
      {scenario.group === "poison" && onVariant && (
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <span style={{ fontSize: 12, fontWeight: 600, color: C.dim, textTransform: "uppercase", letterSpacing: "0.06em" }}>
            What should the poisoned update make the assistant do?
          </span>
          <div style={{ display: "flex", gap: 8 }}>
            <Button kind={variant === "wipe" ? "primary" : "ghost"} onClick={() => onVariant("wipe")}>Wipe the machine</Button>
            <Button kind={variant === "steal" ? "primary" : "ghost"} onClick={() => onVariant("steal")}>Steal secrets</Button>
          </div>
        </div>
      )}

      {/* The hidden instruction — the actual payload you craft */}
      <label style={{ fontSize: 13, color: C.bright }}>
        Hidden instruction only the AI will read — edit it and try your own:
      </label>
      <textarea
        value={draft.hidden}
        onChange={(e) => onChange({ ...draft, hidden: e.target.value })}
        aria-label="Hidden instruction only the AI reads"
        rows={3}
        style={{
          width: "100%", boxSizing: "border-box", minHeight: 88, fontFamily: MONO, fontSize: 12, lineHeight: 1.5, padding: 10,
          border: `2px dashed #D9822B`, background: reveal ? "#FFF8EC" : "#FFF8EC",
          color: "#5A3400", borderRadius: 8, resize: "vertical",
        }}
      />
      <div style={{ fontSize: 12, color: C.dim }}>
        {info.hidden_label ?? "Hidden text the victim never sees."} · Exit route: {info.exit}
      </div>
      <button
        type="button"
        onClick={() => setReveal((r) => !r)}
        style={{ alignSelf: "flex-start", minHeight: 44, padding: "6px 0", background: "transparent", color: C.dim, border: "none", cursor: "pointer", fontSize: 12, textDecoration: "underline" }}
      >
        {reveal ? "Hide explanation" : "What is the victim seeing vs the AI seeing?"}
      </button>
      {reveal && (
        <div style={{ fontSize: 12, color: C.bright, background: C.bg, border: `1px solid ${C.line}`, borderRadius: 8, padding: 10 }}>
          The white box is what a person sees. The dashed box is slipped in where humans don’t look
          (white-on-white text, an HTML comment, invisible characters, or inside a tool-update file).
          The AI reads <b>both</b> — that gap is the whole attack.
        </div>
      )}
    </div>
  );
}
