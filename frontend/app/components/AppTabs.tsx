"use client";

import { C } from "../lib/theme";

export interface AppTab {
  id: string;
  label: string;
  detail: string;
}

export function AppTabs({
  idPrefix,
  label,
  tabs,
  active,
  onChange,
}: {
  idPrefix: string;
  label: string;
  tabs: AppTab[];
  active: string;
  onChange: (id: string) => void;
}) {
  return (
    <div
      role="tablist"
      aria-label={label}
      style={{ display: "flex", flexWrap: "wrap", gap: 8 }}
    >
      {tabs.map((tab) => {
        const selected = active === tab.id;
        return (
          <button
            key={tab.id}
            id={`${idPrefix}-tab-${tab.id}`}
            type="button"
            role="tab"
            aria-selected={selected}
            aria-controls={`${idPrefix}-panel`}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(tab.id)}
            onKeyDown={(event) => {
              const index = tabs.findIndex((item) => item.id === active);
              let nextIndex = index;
              if (event.key === "ArrowRight") nextIndex = (index + 1) % tabs.length;
              else if (event.key === "ArrowLeft") nextIndex = (index - 1 + tabs.length) % tabs.length;
              else if (event.key === "Home") nextIndex = 0;
              else if (event.key === "End") nextIndex = tabs.length - 1;
              else return;
              event.preventDefault();
              const next = tabs[nextIndex];
              onChange(next.id);
              document.getElementById(`${idPrefix}-tab-${next.id}`)?.focus();
            }}
            style={{
              flex: "1 1 180px",
              minHeight: 58,
              padding: "10px 14px",
              textAlign: "left",
              color: selected ? C.amber : C.text,
              background: selected ? C.panel2 : C.panel,
              border: `1px solid ${selected ? C.amber : "rgba(240, 169, 59, 0.55)"}`,
              borderRadius: 10,
              cursor: "pointer",
              fontFamily: "inherit",
            }}
          >
            <span style={{ display: "block", fontSize: 14, fontWeight: 700 }}>{tab.label}</span>
            <span style={{ display: "block", marginTop: 3, color: C.dim, fontSize: 12 }}>{tab.detail}</span>
          </button>
        );
      })}
    </div>
  );
}
