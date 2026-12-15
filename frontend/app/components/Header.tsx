// Header.tsx: the top bar and tab links, shared by every page.

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { C, MONO } from "../lib/theme";

const TABS = [
  { href: "/", label: "Incidents" },
  { href: "/lab", label: "Attack yourself" },
  { href: "/experiments", label: "Experiments" },
  { href: "/replays", label: "Replays" },
  { href: "/setup", label: "Setup check" },
];

export function Header() {
  const path = usePathname();
  return (
    <header style={{ borderBottom: `1px solid ${C.line}`, padding: "16px 0", marginBottom: 20, display: "flex", flexWrap: "wrap", gap: 16, alignItems: "center", justifyContent: "space-between" }}>
      <Link href="/" style={{ display: "flex", alignItems: "center", gap: 10, textDecoration: "none", color: C.text }}>
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke={C.amber} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <polygon points="5 3 19 12 5 21 5 3" />
        </svg>
        <span style={{ fontSize: 20, fontWeight: 700, letterSpacing: "-0.02em" }}>AttackReplay</span>
        <span style={{ fontFamily: MONO, fontSize: 11, color: C.dim, border: `1px solid ${C.line}`, borderRadius: 6, padding: "3px 7px" }}>AI attack lab</span>
      </Link>
      <nav style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {TABS.map((t) => {
          const activeTab = t.href === "/" ? path === "/" : path.startsWith(t.href);
          return (
            <Link
              key={t.href}
              href={t.href}
              style={{
                fontSize: 13, textDecoration: "none", padding: "7px 12px", borderRadius: 8,
                color: activeTab ? C.bg : C.text, background: activeTab ? C.amber : "transparent",
                border: `1px solid ${activeTab ? C.amber : C.line}`,
              }}
            >
              {t.label}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
