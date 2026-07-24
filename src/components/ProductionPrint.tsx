import type { CSSProperties } from "react";
import { money, convertMoney, shootDayResolved } from "../lib";
import type { Production } from "../types";

const BODY = "#334155";
const MUTED = "#64748b";
const LINE = "#e5e7eb";
const SOFT = "#f8fafc";

const TYPE_LABEL: Record<string, string> = {
  film: "Feature Film",
  short_film: "Short Film",
  web_series: "Web Series",
  music_video: "Music Video",
  commercial: "Commercial",
  documentary: "Documentary",
  other: "Production",
};

// Print surface for a production: full dossier + single-day call sheet.
export default function ProductionPrint({
  prod,
  fxRates,
  callDayId,
}: {
  prod: Production;
  fxRates: Record<string, number>;
  callDayId: string | null;
}) {
  const accent = prod.color || "#7c3aed";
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

  const cover = (subtitle: string) => (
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
          {TYPE_LABEL[prod.type] || "Production"} · PRD-{prod.number}
        </div>
        <div style={{ fontSize: "22px", fontWeight: 800, marginTop: "6px" }}>
          {prod.emoji ? `${prod.emoji} ` : ""}
          {prod.title}
        </div>
        <div style={{ fontSize: "12px", opacity: 0.95, marginTop: "6px", fontWeight: 500 }}>
          {subtitle}
        </div>
      </div>
    </div>
  );

  const cv = (amount: number, currency?: string) =>
    convertMoney(amount || 0, currency || prod.currency, prod.currency, fxRates);
  const planned = prod.budgetLines.reduce((s, l) => s + (l.planned || 0), 0);
  const paid = prod.payments.filter((p) => p.status === "paid").reduce((s, p) => s + cv(p.amount, p.currency), 0);
  const pending = prod.payments.filter((p) => p.status === "pending").reduce((s, p) => s + cv(p.amount, p.currency), 0);
  const locName = (id?: string) => prod.locations.find((l) => l.id === id)?.name || "";
  const sceneNo = (id?: string) => {
    const sc = prod.scenes.find((s) => s.id === id);
    return sc ? `Sc ${sc.sceneNo}` : "";
  };

  const cast = prod.crew.filter((c) => c.isCast);
  const crew = prod.crew.filter((c) => !c.isCast);
  const day = prod.shootDays.find((d) => d.id === callDayId) || null;
  const dayResolved = day ? shootDayResolved(prod, day) : { shotIds: [], crewIds: [] };

  return (
    <div id="production-print-root">
      {/* -------- Full dossier -------- */}
      <div className="prod-dossier">
        <div style={styles.page}>
          {cover(
            [prod.genre, prod.startDate ? `Start ${prod.startDate}` : "", prod.logline]
              .filter(Boolean)
              .join(" · ")
          )}

          <div style={{ marginTop: "18px" }}>
            {prod.synopsis && (
              <div style={styles.section}>
                <div style={styles.sectionTitle}>Synopsis</div>
                <div style={{ fontSize: "13px", whiteSpace: "pre-wrap" }}>{prod.synopsis}</div>
              </div>
            )}

            <div style={styles.section}>
              <div style={styles.sectionTitle}>Budget Summary</div>
              <div style={{ fontSize: "13px" }}>
                <div>
                  <strong>Planned:</strong> {money(planned, prod.currency)}
                </div>
                <div>
                  <strong>Paid:</strong> {money(paid, prod.currency)} &nbsp;
                  <strong>Pending:</strong> {money(pending, prod.currency)}
                </div>
              </div>
              {prod.budgetLines.length > 0 && (
                <table style={{ width: "100%", borderCollapse: "collapse", marginTop: "8px" }}>
                  <thead>
                    <tr>
                      <th style={styles.th}>Category</th>
                      <th style={{ ...styles.th, textAlign: "right" }}>Planned</th>
                    </tr>
                  </thead>
                  <tbody>
                    {prod.budgetLines.map((l) => (
                      <tr key={l.id}>
                        <td style={styles.td}>{l.category}</td>
                        <td style={{ ...styles.td, textAlign: "right" }}>
                          {money(l.planned, prod.currency)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            {(cast.length > 0 || crew.length > 0) && (
              <div style={styles.section}>
                <div style={styles.sectionTitle}>Cast & Crew</div>
                <table style={{ width: "100%", borderCollapse: "collapse" }}>
                  <tbody>
                    {cast.map((c) => (
                      <tr key={c.id}>
                        <td style={{ ...styles.td, width: "40%" }}>
                          <strong>{c.name}</strong>
                        </td>
                        <td style={styles.td}>
                          {c.character ? `as ${c.character}` : "Cast"}
                          {c.fee ? ` · ${money(c.fee, c.currency || prod.currency)}` : ""}
                        </td>
                      </tr>
                    ))}
                    {crew.map((c) => (
                      <tr key={c.id}>
                        <td style={{ ...styles.td, width: "40%" }}>
                          <strong>{c.name}</strong>
                        </td>
                        <td style={styles.td}>
                          {[c.role, c.department].filter(Boolean).join(" · ")}
                          {c.fee ? ` · ${money(c.fee, c.currency || prod.currency)}` : ""}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {prod.locations.length > 0 && (
              <div style={styles.section}>
                <div style={styles.sectionTitle}>Locations</div>
                {prod.locations.map((l) => (
                  <div key={l.id} style={{ fontSize: "12px", padding: "4px 0", borderBottom: `1px solid ${SOFT}` }}>
                    <strong>{l.name}</strong> · {l.intExt}
                    {l.address ? ` · ${l.address}` : ""}
                    {l.permit ? ` · permit: ${l.permit}` : ""}
                  </div>
                ))}
              </div>
            )}

            {prod.type === "music_video" && prod.music && (
              <div style={styles.section}>
                <div style={styles.sectionTitle}>Song</div>
                <div style={{ fontSize: "13px" }}>
                  {[prod.music.songTitle, prod.music.artist].filter(Boolean).join(" — ")}
                  {prod.music.bpm ? ` · ${prod.music.bpm} BPM` : ""}
                  {prod.music.songKey ? ` · ${prod.music.songKey}` : ""}
                </div>
                {(prod.music.sections || []).length > 0 && (
                  <table style={{ width: "100%", borderCollapse: "collapse", marginTop: "8px" }}>
                    <thead>
                      <tr>
                        <th style={styles.th}>Section</th>
                        <th style={styles.th}>Time</th>
                        <th style={styles.th}>Lyric / notes</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(prod.music.sections || []).map((s) => (
                        <tr key={s.id}>
                          <td style={styles.td}>{s.label}</td>
                          <td style={styles.td}>
                            {s.startSec != null ? `${s.startSec}s` : "—"}
                            {s.endSec != null ? `–${s.endSec}s` : ""}
                          </td>
                          <td style={styles.td}>{s.lyric || ""}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}

            {prod.scenes.length > 0 && (
              <div style={styles.section}>
                <div style={styles.sectionTitle}>Script & Scenes ({prod.scenes.length})</div>
                {prod.scenes.map((s) => (
                  <div key={s.id} style={{ marginBottom: "10px", breakInside: "avoid" }}>
                    <div style={{ fontSize: "13px", fontWeight: 700, color: "#111827" }}>
                      Scene {s.sceneNo} · {s.intExt}. {s.location || "—"} · {s.timeOfDay}
                    </div>
                    {s.description && (
                      <div style={{ fontSize: "12px", color: MUTED, marginTop: "2px" }}>
                        {s.description}
                      </div>
                    )}
                    {(s.dialogues || []).map((d) => (
                      <div key={d.id} style={{ fontSize: "12px", marginTop: "4px" }}>
                        <strong>{d.character || "—"}:</strong> {d.line}
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            )}

            {prod.shots.length > 0 && (
              <div style={styles.section}>
                <div style={styles.sectionTitle}>Shot List ({prod.shots.length})</div>
                <table style={{ width: "100%", borderCollapse: "collapse" }}>
                  <thead>
                    <tr>
                      <th style={{ ...styles.th, width: "28px" }}>#</th>
                      <th style={styles.th}>Type</th>
                      <th style={styles.th}>Angle / Move</th>
                      <th style={styles.th}>Description</th>
                      <th style={{ ...styles.th, width: "48px" }}>Dur</th>
                    </tr>
                  </thead>
                  <tbody>
                    {prod.shots.map((s) => (
                      <tr key={s.id}>
                        <td style={styles.td}>{s.shotNo}</td>
                        <td style={styles.td}>{s.type || "—"}</td>
                        <td style={styles.td}>
                          {[s.angle, s.movement].filter(Boolean).join(" / ") || "—"}
                        </td>
                        <td style={styles.td}>{s.description || ""}</td>
                        <td style={styles.td}>{s.durationSec ? `${s.durationSec}s` : ""}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {prod.shootDays.length > 0 && (
              <div style={styles.section}>
                <div style={styles.sectionTitle}>Shooting Schedule</div>
                {[...prod.shootDays]
                  .sort((a, b) => (a.date || "").localeCompare(b.date || ""))
                  .map((d, i) => (
                    <div key={d.id} style={{ fontSize: "12px", padding: "6px 0", borderBottom: `1px solid ${SOFT}` }}>
                      <strong>
                        Day {i + 1} · {d.date || "TBD"}
                      </strong>{" "}
                      Call {d.callTime || "—"} / Wrap {d.wrapTime || "—"}
                      <div style={{ color: MUTED }}>
                        {(d.locationIds || []).map(locName).filter(Boolean).join(", ")}
                        {(d.sceneIds || []).length > 0
                          ? ` · ${(d.sceneIds || []).map(sceneNo).filter(Boolean).join(", ")}`
                          : ""}
                      </div>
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
            <span style={{ fontWeight: 700, color: accent }}>Creator OS</span> · Production Dossier
          </div>
        </div>
      </div>

      {/* -------- Single-day call sheet -------- */}
      <div className="prod-callsheet">
        {day && (
          <div style={styles.page}>
            {cover(`Call Sheet · ${day.date || "TBD"} · Call ${day.callTime || "—"} / Wrap ${day.wrapTime || "—"}`)}

            <div style={{ marginTop: "18px" }}>
              {(day.locationIds || []).length > 0 && (
                <div style={styles.section}>
                  <div style={styles.sectionTitle}>Locations</div>
                  {(day.locationIds || []).map((id) => {
                    const l = prod.locations.find((x) => x.id === id);
                    if (!l) return null;
                    return (
                      <div key={id} style={{ fontSize: "12px", padding: "3px 0" }}>
                        <strong>{l.name}</strong> · {l.intExt}
                        {l.address ? ` — ${l.address}` : ""}
                      </div>
                    );
                  })}
                </div>
              )}

              {(day.sceneIds || []).length > 0 && (
                <div style={styles.section}>
                  <div style={styles.sectionTitle}>Scenes</div>
                  {(day.sceneIds || []).map((id) => {
                    const s = prod.scenes.find((x) => x.id === id);
                    if (!s) return null;
                    return (
                      <div key={id} style={{ fontSize: "12px", padding: "3px 0" }}>
                        <strong>Scene {s.sceneNo}</strong> · {s.intExt}. {s.location || "—"} ·{" "}
                        {s.timeOfDay}
                        {s.description ? ` — ${s.description}` : ""}
                      </div>
                    );
                  })}
                </div>
              )}

              {dayResolved.shotIds.length > 0 && (
                <div style={styles.section}>
                  <div style={styles.sectionTitle}>
                    Shot List ({dayResolved.shotIds.length})
                  </div>
                  <table style={{ width: "100%", borderCollapse: "collapse" }}>
                    <thead>
                      <tr>
                        <th style={{ ...styles.th, width: "28px" }}>#</th>
                        <th style={styles.th}>Type</th>
                        <th style={styles.th}>Angle / Move</th>
                        <th style={styles.th}>Description</th>
                        <th style={{ ...styles.th, width: "48px" }}>Dur</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dayResolved.shotIds.map((id) => {
                        const s = prod.shots.find((x) => x.id === id);
                        if (!s) return null;
                        return (
                          <tr key={id}>
                            <td style={styles.td}>{s.shotNo}</td>
                            <td style={styles.td}>{s.type || "—"}</td>
                            <td style={styles.td}>
                              {[s.angle, s.movement].filter(Boolean).join(" / ") || "—"}
                            </td>
                            <td style={styles.td}>{s.description || ""}</td>
                            <td style={styles.td}>{s.durationSec ? `${s.durationSec}s` : ""}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {dayResolved.crewIds.length > 0 && (
                <div style={styles.section}>
                  <div style={styles.sectionTitle}>Cast & Crew Call</div>
                  <table style={{ width: "100%", borderCollapse: "collapse" }}>
                    <tbody>
                      {dayResolved.crewIds.map((id) => {
                        const c = prod.crew.find((x) => x.id === id);
                        if (!c) return null;
                        return (
                          <tr key={id}>
                            <td style={{ ...styles.td, width: "45%" }}>
                              <strong>{c.name}</strong>
                              {c.character ? ` (${c.character})` : ""}
                            </td>
                            <td style={styles.td}>{c.role}</td>
                            <td style={styles.td}>{c.phone || ""}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {(day.meals || day.notes) && (
                <div style={styles.section}>
                  <div style={styles.sectionTitle}>Notes</div>
                  {day.meals && (
                    <div style={{ fontSize: "12px" }}>
                      <strong>Meals:</strong> {day.meals}
                    </div>
                  )}
                  {day.notes && (
                    <div style={{ fontSize: "12px", whiteSpace: "pre-wrap" }}>{day.notes}</div>
                  )}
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
              <span style={{ fontWeight: 700, color: accent }}>{prod.title}</span> · Call Sheet
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
