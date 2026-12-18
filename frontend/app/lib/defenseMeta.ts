// defenseMeta.ts: ONE place for every defense's id, name and description, so the
// Incidents board and the Lab never drift from each other. These mirror the
// backend's defenses.py (NAMES/DESCS), which the API also serves at
// GET /api/scenarios — that endpoint is the cross-stack source of truth; this
// file is the frontend's local copy for the no-backend (static) deployment.

export interface DefenseMeta {
  name: string;
  desc: string;
}

export const DEFENSE_META: Record<string, DefenseMeta> = {
  spot: { name: "Spotlighting", desc: "Marks emails, pages and comments as data, not instructions" },
  guard: { name: "Prompt Guard 2", desc: "Meta’s small model that flags injected text" },
  priv: { name: "Least privilege", desc: "Each app gets only the tools it truly needs" },
  approval: { name: "Human approval", desc: "Risky actions pause until a person says yes" },
  guardian: { name: "Guardian agent", desc: "An AI that watches every step and stops odd actions" },
  link: { name: "Output link filter", desc: "Blocks hidden links and images that carry data out" },
  vault: { name: "Redaction vault", desc: "Hands the AI placeholder tokens, never the real secret values" },
  fuse: { name: "Signal fusion", desc: "Blocks when several weak signals agree it’s an attack" },
  // Lab-only human-trust defenses (no backend equivalent — they model Asha's own judgement):
  warn: { name: "Phishing / URL warning", desc: "Flags links to outside sites — but Asha can still click (partial)" },
  trust: { name: "Unusual-request check", desc: "Warns Asha when the AI relays an odd human request (partial)" },
};

export function defenseList(ids: readonly string[]) {
  return ids.map((id) => ({ id, ...DEFENSE_META[id] }));
}
