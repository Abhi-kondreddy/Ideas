import type { CSSProperties } from "react";
import { estimatedRuntimeSec, formatRuntime } from "../lib";
import type { ContentItem } from "../types";

const INK = "#0f172a";
const BODY = "#334155";
const MUTED = "#64748b";
const LINE = "#e5e7eb";
const SOFT = "#f8fafc";

// A clean, light, print-optimized shoot sheet for on-set / mobile use.
export default function ShootSheetPrint({
  item,
  ticket,
  platformLabel,
  formatLabel,
  accent = "#7c3aed",
}: {
  item: ContentItem | null;
  ticket?: string;
  platformLabel?: string;
  formatLabel?: string;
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
    section: {
      border: `1px solid ${LINE}`,
      borderRadius: "14px",
      padding: "14px 16px",
      marginBottom: "14px",
      breakInside: "avoid",
    },
    sectionTitle: {
      fontSize: "11px",
      fontWeight: 800,
      letterSpacing: "0.1em",
      textTransform: "uppercase",
      color: accent,
      marginBottom: "10px",
    },
    row: {
      display: "flex",
      gap: "10px",
      alignItems: "flex-start",
      padding: "6px 0",
      borderBottom: `1px solid ${SOFT}`,
      fontSize: "13px",
    },
    box: {
      width: "14px",
      height: "14px",
      borderRadius: "4px",
      border: `1.5px solid ${MUTED}`,
      flexShrink: 0,
      marginTop: "2px",
    },
    th: {
      textAlign: "left",
      fontSize: "10px",
      fontWeight: 700,
      textTransform: "uppercase",
      letterSpacing: "0.06em",
      color: MUTED,
      padding: "0 8px 6px 0",
      borderBottom: `2px solid ${SOFT}`,
    },
    td: {
      fontSize: "12px",
      color: "#374151",
      padding: "7px 8px 7px 0",
      borderBottom: `1px solid ${SOFT}`,
      verticalAlign: "top",
    },
    muted: { color: MUTED, fontSize: "12px" },
  };

  if (!item) return <div id="shoot-print-root" />;

  const p = item.production || {};
  const shots = p.shots || [];
  const talking = p.talkingPoints || [];
  const actions = p.actionItems || [];
  const gear = p.gear || [];
  const wardrobe = p.wardrobe || [];
  const locations = p.locations || [];
  const call = p.callSheet;
  const runtime = estimatedRuntimeSec(item);

  const metaBits = [ticket, platformLabel, formatLabel].filter(Boolean).join(" · ");

  return (
    <div id="shoot-print-root">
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
              Shoot Sheet
            </div>
            <div style={{ fontSize: "22px", fontWeight: 800, marginTop: "6px", letterSpacing: "-0.01em" }}>
              🎬 {item.title || "Untitled"}
            </div>
            <div style={{ fontSize: "12px", opacity: 0.95, marginTop: "6px", fontWeight: 500 }}>
              {metaBits}
              {metaBits && (item.targetDate || runtime > 0) ? " · " : ""}
              {item.targetDate ? `Target ${item.targetDate}` : ""}
              {item.targetDate && runtime > 0 ? " · " : ""}
              {runtime > 0 ? `Est. runtime ${formatRuntime(runtime)}` : ""}
            </div>
          </div>
        </div>

        <div style={{ marginTop: "18px" }}>
          {/* Call sheet */}
          {call && (call.date || call.callTime || call.locationName || call.address || call.notes || (call.contacts || []).length > 0) && (
            <div style={styles.section}>
              <div style={styles.sectionTitle}>Call Sheet</div>
              <div style={{ fontSize: "13px", color: "#374151" }}>
                {call.date && <div><strong>Date:</strong> {call.date}</div>}
                {(call.callTime || call.wrapTime) && (
                  <div>
                    <strong>Call:</strong> {call.callTime || "—"} &nbsp; <strong>Wrap:</strong> {call.wrapTime || "—"}
                  </div>
                )}
                {call.locationName && <div><strong>Location:</strong> {call.locationName}</div>}
                {call.address && <div><strong>Address:</strong> {call.address}</div>}
                {call.notes && <div style={{ marginTop: "4px", whiteSpace: "pre-wrap" }}>{call.notes}</div>}
                {(call.contacts || []).length > 0 && (
                  <div style={{ marginTop: "8px" }}>
                    {(call.contacts || []).map((c) => (
                      <div key={c.id}>
                        {c.name}
                        {c.role ? ` — ${c.role}` : ""}
                        {c.phone ? ` · ${c.phone}` : ""}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Shot list */}
          <div style={styles.section}>
            <div style={styles.sectionTitle}>
              Shot List ({shots.length}){runtime > 0 ? ` · Est. ${formatRuntime(runtime)}` : ""}
            </div>
            {shots.length === 0 ? (
              <div style={styles.muted}>No shots planned.</div>
            ) : (
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr>
                    <th style={{ ...styles.th, width: "28px" }}>#</th>
                    <th style={styles.th}>Shot</th>
                    <th style={styles.th}>Angle / Move</th>
                    <th style={styles.th}>Location</th>
                    <th style={{ ...styles.th, width: "54px" }}>Dur</th>
                    <th style={{ ...styles.th, width: "40px" }}>B-roll</th>
                  </tr>
                </thead>
                <tbody>
                  {shots.map((s, i) => (
                    <tr key={s.id}>
                      <td style={styles.td}>{i + 1}</td>
                      <td style={styles.td}>
                        <strong>{s.shotType || "—"}</strong>
                        {s.description ? <div style={{ color: MUTED }}>{s.description}</div> : null}
                        {s.notes ? <div style={{ color: MUTED, fontStyle: "italic" }}>{s.notes}</div> : null}
                      </td>
                      <td style={styles.td}>
                        {[s.angle, s.movement].filter(Boolean).join(" / ") || "—"}
                      </td>
                      <td style={styles.td}>{s.location || "—"}</td>
                      <td style={styles.td}>{s.durationSec ? `${s.durationSec}s` : "—"}</td>
                      <td style={styles.td}>{s.broll ? "Yes" : ""}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          {/* Talking points */}
          {talking.length > 0 && (
            <div style={styles.section}>
              <div style={styles.sectionTitle}>Talking Points</div>
              {talking.map((t) => (
                <div key={t.id} style={styles.row}>
                  <span style={styles.box} />
                  <span style={{ textDecoration: t.done ? "line-through" : "none" }}>{t.text}</span>
                </div>
              ))}
            </div>
          )}

          {/* Action items */}
          {actions.length > 0 && (
            <div style={styles.section}>
              <div style={styles.sectionTitle}>To-Do / Action Items</div>
              {actions.map((a) => (
                <div key={a.id} style={styles.row}>
                  <span style={styles.box} />
                  <span style={{ flex: 1, textDecoration: a.done ? "line-through" : "none" }}>
                    {a.text}
                    {a.owner ? <span style={{ color: MUTED }}> — {a.owner}</span> : null}
                  </span>
                  {a.due && <span style={styles.muted}>{a.due}</span>}
                </div>
              ))}
            </div>
          )}

          {/* Gear + wardrobe side by side */}
          {(gear.length > 0 || wardrobe.length > 0) && (
            <div style={{ display: "flex", gap: "14px" }}>
              {gear.length > 0 && (
                <div style={{ ...styles.section, flex: 1 }}>
                  <div style={styles.sectionTitle}>Gear / Equipment</div>
                  {gear.map((g) => (
                    <div key={g.id} style={styles.row}>
                      <span style={styles.box} />
                      <span>{g.label}</span>
                    </div>
                  ))}
                </div>
              )}
              {wardrobe.length > 0 && (
                <div style={{ ...styles.section, flex: 1 }}>
                  <div style={styles.sectionTitle}>Wardrobe / Props</div>
                  {wardrobe.map((w) => (
                    <div key={w.id} style={styles.row}>
                      <span style={styles.box} />
                      <span>{w.label}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Locations */}
          {locations.length > 0 && (
            <div style={styles.section}>
              <div style={styles.sectionTitle}>Locations</div>
              {locations.map((l) => (
                <div key={l.id} style={styles.row}>
                  <span style={{ flex: 1 }}>
                    <strong>{l.name}</strong>
                    {l.notes ? <span style={{ color: MUTED }}> — {l.notes}</span> : null}
                  </span>
                  {l.time && <span style={styles.muted}>{l.time}</span>}
                </div>
              ))}
            </div>
          )}
        </div>

        <div
          style={{
            marginTop: "24px",
            paddingTop: "12px",
            borderTop: `1px solid ${LINE}`,
            textAlign: "center",
            ...styles.muted,
          }}
        >
          <span style={{ fontWeight: 700, color: accent }}>Creator OS</span> · Shoot Sheet
        </div>
      </div>
    </div>
  );
}
