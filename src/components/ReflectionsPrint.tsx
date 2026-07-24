import type { CSSProperties } from "react";
import type { ReflectionEntry } from "../types";

const INK = "#0f172a";
const BODY = "#334155";
const MUTED = "#64748b";
const LINE = "#e5e7eb";
const SOFT = "#f8fafc";

const longDateTime = (iso: string) => {
  const d = new Date(iso);
  return d.toLocaleDateString("default", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
};

// A clean, light, print-optimized version of the reflection diary.
export default function ReflectionsPrint({
  entries,
  accent = "#7c3aed",
}: {
  entries: ReflectionEntry[];
  accent?: string;
}) {
  const styles: Record<string, CSSProperties> = {
    page: {
      fontFamily: "Inter, system-ui, -apple-system, sans-serif",
      color: BODY,
      background: "#ffffff",
      maxWidth: "820px",
      margin: "0 auto",
      padding: "0 4px 8px",
      lineHeight: 1.5,
    },
    entry: {
      border: `1px solid ${LINE}`,
      borderRadius: "14px",
      padding: "18px 20px",
      marginBottom: "16px",
      breakInside: "avoid",
    },
    q: {
      fontWeight: 700,
      fontSize: "13px",
      color: INK,
      margin: "12px 0 4px",
    },
    a: {
      fontSize: "13px",
      color: "#374151",
      whiteSpace: "pre-wrap",
    },
    muted: { color: MUTED, fontSize: "12px" },
  };

  return (
    <div id="reflect-print-root">
      <div style={styles.page}>
        {/* Cover */}
        <div
          style={{
            position: "relative",
            borderRadius: "14px",
            padding: "16px 18px",
            background: `linear-gradient(135deg, ${accent} 0%, ${accent}cc 55%, ${accent}88 100%)`,
            color: "#fff",
            overflow: "hidden",
            marginTop: "4px",
          }}
        >
          <div
            style={{
              position: "absolute",
              right: "-26px",
              top: "-26px",
              width: "120px",
              height: "120px",
              borderRadius: "50%",
              background: "rgba(255,255,255,0.14)",
            }}
          />
          <div style={{ position: "relative" }}>
            <div
              style={{
                fontSize: "11px",
                fontWeight: 600,
                letterSpacing: "0.12em",
                textTransform: "uppercase",
                opacity: 0.9,
              }}
            >
              Reflection Journal
            </div>
            <div style={{ fontSize: "24px", lineHeight: 1, marginTop: "6px" }}>📖</div>
            <div style={{ fontSize: "24px", fontWeight: 800, marginTop: "6px", letterSpacing: "-0.01em" }}>
              My Reflections
            </div>
            <div style={{ fontSize: "12px", opacity: 0.95, marginTop: "6px", fontWeight: 500 }}>
              {entries.length} entr{entries.length === 1 ? "y" : "ies"} · Generated{" "}
              {new Date().toLocaleDateString("default", { month: "long", day: "numeric", year: "numeric" })}
            </div>
          </div>
        </div>

        {/* Entries */}
        <div style={{ marginTop: "20px" }}>
          {entries.length === 0 && (
            <div style={{ ...styles.muted, textAlign: "center", padding: "40px 0" }}>
              No reflections saved yet.
            </div>
          )}
          {entries.map((entry) => (
            <div key={entry.id} style={styles.entry}>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "10px",
                  paddingBottom: "10px",
                  borderBottom: `2px solid ${SOFT}`,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  {entry.mood && <span style={{ fontSize: "24px" }}>{entry.mood}</span>}
                  <span style={{ fontWeight: 800, fontSize: "15px", color: INK }}>
                    {longDateTime(entry.createdAt)}
                  </span>
                </div>
                <span
                  style={{
                    fontSize: "10px",
                    fontWeight: 700,
                    color: "#fff",
                    background: accent,
                    borderRadius: "999px",
                    padding: "3px 10px",
                    letterSpacing: "0.04em",
                    textTransform: "uppercase",
                  }}
                >
                  {entry.items.length} {entry.items.length === 1 ? "note" : "notes"}
                </span>
              </div>

              {entry.items.map((it, i) => (
                <div key={i}>
                  <div style={styles.q}>
                    <span style={{ color: accent }}>Q.</span> {it.question}
                  </div>
                  <div style={styles.a}>{it.answer}</div>
                </div>
              ))}
            </div>
          ))}
        </div>

        <div
          style={{
            marginTop: "28px",
            paddingTop: "12px",
            borderTop: `1px solid ${LINE}`,
            textAlign: "center",
            ...styles.muted,
          }}
        >
          <span style={{ fontWeight: 700, color: accent }}>Creator OS</span> · Reflection Journal
        </div>
      </div>
    </div>
  );
}
