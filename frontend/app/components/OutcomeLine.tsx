import { C } from "../lib/theme";

export function OutcomeLine({
  label,
  detail,
  tone = "neutral",
}: {
  label: string;
  detail?: string;
  tone?: "neutral" | "attack" | "safe" | "danger";
}) {
  const color =
    tone === "attack" ? C.amber :
    tone === "safe" ? C.teal :
    tone === "danger" ? C.red : C.dim;

  return (
    <div
      aria-live="polite"
      style={{
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        gap: 8,
        minHeight: 44,
        padding: "9px 13px",
        border: `1px solid ${tone === "neutral" ? C.line : color}`,
        borderRadius: 10,
        background: C.panel,
      }}
    >
      <span style={{ color, fontWeight: 700, fontSize: 14 }}>{label}</span>
      {detail && <span style={{ color: C.dim, fontSize: 12 }}>{detail}</span>}
    </div>
  );
}
