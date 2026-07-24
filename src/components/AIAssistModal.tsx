import { useEffect, useMemo, useState } from "react";
import {
  Sparkles,
  Wand2,
  Copy,
  Check,
  ClipboardCopy,
  Hash,
  Quote,
  ListChecks,
  Lightbulb,
  Megaphone,
  Image as ImageIcon,
  Rocket,
  FileDown,
} from "lucide-react";
import Modal from "./Modal";
import {
  generateBrief,
  briefToMarkdown,
  buildAIPrompt,
  type ContentBrief,
} from "../services/brief";

interface Props {
  open: boolean;
  onClose: () => void;
  title: string;
  pillar?: string;
  platform?: string;
  format?: string;
  initialIdea?: string;
  onApplyHook?: (hook: string) => void;
  onSaveToNotes?: (markdown: string) => void;
}

function useCopied() {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  useEffect(() => {
    if (!copiedKey) return;
    const t = setTimeout(() => setCopiedKey(null), 1600);
    return () => clearTimeout(t);
  }, [copiedKey]);
  const copy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
    } catch {
      /* clipboard blocked; ignore */
    }
  };
  return { copiedKey, copy };
}

export default function AIAssistModal({
  open,
  onClose,
  title,
  pillar,
  platform,
  format,
  initialIdea,
  onApplyHook,
  onSaveToNotes,
}: Props) {
  const [idea, setIdea] = useState(initialIdea || "");
  const [brief, setBrief] = useState<ContentBrief | null>(null);
  const { copiedKey, copy } = useCopied();

  // Reset when opened for a different item.
  useEffect(() => {
    if (open) {
      setIdea(initialIdea || "");
      setBrief(null);
    }
  }, [open, title, initialIdea]);

  const input = useMemo(
    () => ({ title, idea, pillar, platform, format }),
    [title, idea, pillar, platform, format]
  );

  const generate = () => setBrief(generateBrief(input));
  const meta = [pillar, platform, format].filter(Boolean).join(" · ");

  return (
    <Modal
      open={open}
      title="AI Assist — Video Brief"
      onClose={onClose}
      footer={
        <>
          <button className="btn-ghost" onClick={onClose}>
            Close
          </button>
          {brief && onSaveToNotes && (
            <button
              className="btn-primary"
              onClick={() => {
                onSaveToNotes(briefToMarkdown(brief));
                onClose();
              }}
            >
              <FileDown size={15} /> Save to notes
            </button>
          )}
        </>
      }
    >
      <div>
        <label className="label">Title</label>
        <div className="input flex items-center bg-white/[0.02] text-white/80">
          {title || <span className="text-white/30">Untitled</span>}
        </div>
        {meta && <div className="mt-1 text-xs text-white/40">{meta}</div>}
      </div>

      <div>
        <label className="label">Describe your idea (what do you want this video to do?)</label>
        <textarea
          className="input min-h-[80px]"
          value={idea}
          onChange={(e) => setIdea(e.target.value)}
          placeholder="e.g. Show my full push-day workout in Tokyo, motivate people to train while traveling, keep it fast and punchy."
          autoFocus
        />
      </div>

      <div className="flex flex-wrap gap-2">
        <button className="btn-primary" onClick={generate}>
          <Wand2 size={16} /> {brief ? "Regenerate brief" : "Generate brief"}
        </button>
        <button
          className="btn-ghost"
          onClick={() => copy(buildAIPrompt(input), "prompt")}
          title="Copy a prompt to paste into ChatGPT, Gemini, etc."
        >
          {copiedKey === "prompt" ? <Check size={16} className="text-emerald-400" /> : <ClipboardCopy size={16} />}
          Copy AI prompt
        </button>
      </div>

      {!brief && (
        <div className="rounded-xl border border-dashed border-white/10 p-4 text-center text-sm text-white/40">
          <Sparkles size={18} className="mx-auto mb-2 text-fuchsia-300" />
          Add a short description and hit <span className="text-white/70">Generate brief</span> for hooks, 3 concepts,
          hashtags, a caption and more. No account or premium needed — or copy the AI prompt to use any chatbot.
        </div>
      )}

      {brief && (
        <div className="space-y-4">
          <Section icon={<Quote size={15} />} title="Hook options" onCopy={() => copy(brief.hooks.join("\n"), "hooks")} copied={copiedKey === "hooks"}>
            <div className="space-y-1.5">
              {brief.hooks.map((h, i) => (
                <div key={i} className="flex items-start gap-2 rounded-lg border border-white/10 bg-white/[0.02] p-2">
                  <span className="flex-1 text-sm text-white/80">{h}</span>
                  {onApplyHook && (
                    <button
                      className="shrink-0 rounded-md bg-white/5 px-2 py-1 text-[11px] font-medium text-white/70 transition hover:bg-white/10"
                      onClick={() => onApplyHook(h)}
                      title="Use as this item's hook"
                    >
                      Use
                    </button>
                  )}
                  <button
                    className="shrink-0 text-white/30 transition hover:text-white"
                    onClick={() => copy(h, `hook-${i}`)}
                  >
                    {copiedKey === `hook-${i}` ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
                  </button>
                </div>
              ))}
            </div>
          </Section>

          <Section icon={<Lightbulb size={15} />} title="3 Concept directions">
            <div className="space-y-3">
              {brief.concepts.map((c, i) => (
                <div key={i} className="rounded-xl border border-white/10 bg-white/[0.02] p-3">
                  <div className="mb-1 flex items-center gap-2">
                    <span className="grid h-6 w-6 place-items-center rounded-full bg-gradient-to-r from-fuchsia-500 to-cyan-400 text-xs font-bold text-white">
                      {i + 1}
                    </span>
                    <span className="font-display text-sm font-semibold text-white">{c.angle}</span>
                  </div>
                  <p className="mb-2 text-sm text-white/70">{c.premise}</p>
                  <p className="mb-2 text-sm text-white/80">
                    <span className="text-white/40">Hook: </span>“{c.hook}”
                  </p>
                  <div className="mb-2 flex items-start gap-1.5 text-xs text-white/60">
                    <ListChecks size={13} className="mt-0.5 shrink-0 text-cyan-300" />
                    <ol className="list-decimal space-y-0.5 pl-4">
                      {c.outline.map((o, j) => (
                        <li key={j}>{o}</li>
                      ))}
                    </ol>
                  </div>
                  <p className="text-xs italic text-white/40">Why it works: {c.why}</p>
                </div>
              ))}
            </div>
          </Section>

          <Section icon={<Hash size={15} />} title="Hashtags" onCopy={() => copy(brief.hashtags.join(" "), "tags")} copied={copiedKey === "tags"}>
            <div className="flex flex-wrap gap-1.5">
              {brief.hashtags.map((t) => (
                <span key={t} className="chip border-white/10 bg-white/[0.04] text-white/70">
                  {t}
                </span>
              ))}
            </div>
          </Section>

          <Section icon={<Sparkles size={15} />} title="Title variations" onCopy={() => copy(brief.titleVariations.join("\n"), "titles")} copied={copiedKey === "titles"}>
            <ul className="space-y-1 text-sm text-white/75">
              {brief.titleVariations.map((t, i) => (
                <li key={i}>• {t}</li>
              ))}
            </ul>
          </Section>

          <Section icon={<Megaphone size={15} />} title="Caption / description" onCopy={() => copy(brief.caption, "caption")} copied={copiedKey === "caption"}>
            <pre className="whitespace-pre-wrap rounded-lg border border-white/10 bg-white/[0.02] p-3 font-sans text-sm text-white/75">
              {brief.caption}
            </pre>
          </Section>

          <div className="grid gap-4 sm:grid-cols-2">
            <Section icon={<Megaphone size={15} />} title="Call-to-actions">
              <ul className="space-y-1 text-sm text-white/70">
                {brief.ctas.map((c, i) => (
                  <li key={i}>• {c}</li>
                ))}
              </ul>
            </Section>
            <Section icon={<ImageIcon size={15} />} title="Thumbnail ideas">
              <ul className="space-y-1 text-sm text-white/70">
                {brief.thumbnailIdeas.map((c, i) => (
                  <li key={i}>• {c}</li>
                ))}
              </ul>
            </Section>
          </div>

          <Section icon={<Rocket size={15} />} title="Posting tips">
            <ul className="space-y-1 text-sm text-white/70">
              {brief.postingTips.map((c, i) => (
                <li key={i}>• {c}</li>
              ))}
            </ul>
          </Section>

          <button
            className="btn-ghost w-full justify-center"
            onClick={() => copy(briefToMarkdown(brief), "all")}
          >
            {copiedKey === "all" ? <Check size={16} className="text-emerald-400" /> : <Copy size={16} />}
            Copy full brief
          </button>
        </div>
      )}
    </Modal>
  );
}

function Section({
  icon,
  title,
  children,
  onCopy,
  copied,
}: {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
  onCopy?: () => void;
  copied?: boolean;
}) {
  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-white/40">
          <span className="text-fuchsia-300">{icon}</span>
          {title}
        </div>
        {onCopy && (
          <button className="text-white/30 transition hover:text-white" onClick={onCopy} title={`Copy ${title.toLowerCase()}`}>
            {copied ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
          </button>
        )}
      </div>
      {children}
    </div>
  );
}
