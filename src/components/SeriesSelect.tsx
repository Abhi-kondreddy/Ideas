import { useMemo, useState } from "react";
import { useStore } from "../store/useStore";

// A dropdown for choosing a series, with an inline "New series…" option that
// creates and persists a new series name. Used in New Content and Content Details.
export default function SeriesSelect({
  value,
  onChange,
}: {
  value?: string;
  onChange: (name: string | undefined) => void;
}) {
  const content = useStore((s) => s.content);
  const seriesNames = useStore((s) => s.seriesNames);
  const addSeries = useStore((s) => s.addSeries);
  const [creating, setCreating] = useState(false);

  const names = useMemo(
    () =>
      Array.from(
        new Set([
          ...seriesNames,
          ...content.map((c) => (c.series || "").trim()).filter(Boolean),
        ])
      ).sort((a, b) => a.localeCompare(b)),
    [seriesNames, content]
  );

  if (creating) {
    return (
      <div className="flex gap-2">
        <input
          className="input"
          autoFocus
          value={value || ""}
          placeholder="New series name (e.g. Office, Diet)"
          onChange={(e) => onChange(e.target.value || undefined)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              if (value?.trim()) addSeries(value.trim());
              setCreating(false);
            }
          }}
        />
        <button
          type="button"
          className="btn-ghost !px-3"
          onClick={() => {
            if (value?.trim()) addSeries(value.trim());
            setCreating(false);
          }}
        >
          Done
        </button>
      </div>
    );
  }

  // If the current value isn't a known series (e.g. typed earlier), still show it.
  const selectValue = !value ? "" : names.includes(value) ? value : "__custom";

  return (
    <select
      className="input"
      value={selectValue}
      onChange={(e) => {
        const v = e.target.value;
        if (v === "__new") {
          onChange("");
          setCreating(true);
        } else if (v === "__custom") {
          /* keep current custom value */
        } else {
          onChange(v || undefined);
        }
      }}
    >
      <option value="">No series</option>
      {selectValue === "__custom" && value && <option value="__custom">{value}</option>}
      {names.map((n) => (
        <option key={n} value={n}>
          {n}
        </option>
      ))}
      <option value="__new">+ New series…</option>
    </select>
  );
}
