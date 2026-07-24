import type { Pillar } from "../types";

export default function PillarBadge({
  pillar,
  size = "sm",
}: {
  pillar?: Pillar;
  size?: "sm" | "md";
}) {
  if (!pillar) return null;
  return (
    <span
      className="chip"
      style={{
        borderColor: `${pillar.color}55`,
        background: `${pillar.color}18`,
        color: pillar.color,
        fontSize: size === "md" ? 13 : 12,
      }}
    >
      <span>{pillar.icon}</span>
      {pillar.name}
    </span>
  );
}
