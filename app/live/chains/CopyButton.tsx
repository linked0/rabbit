"use client";

import { useState } from "react";

// /chains: a small copy button next to every address and endpoint (jay, 2026-12-01: "add copy button all the addresses").
// Styles are inline so the page needs no globals.css change.
export default function CopyButton({ text, label = "copy" }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      aria-label={`${label}: ${text}`}
      title={done ? "copied" : "copy"}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
        } catch {
          // http on a LAN/Tailscale address has no clipboard API — fall back to a hidden textarea
          const t = document.createElement("textarea");
          t.value = text;
          t.style.position = "fixed";
          t.style.opacity = "0";
          document.body.appendChild(t);
          t.select();
          document.execCommand("copy");
          t.remove();
        }
        setDone(true);
        setTimeout(() => setDone(false), 1200);
      }}
      style={{
        marginLeft: 6, padding: "0 5px", minWidth: 22, height: 18, lineHeight: "16px", fontSize: 11,
        border: "1px solid var(--border)", borderRadius: 5, background: "transparent",
        color: done ? "#17803d" : "var(--muted)", cursor: "pointer", verticalAlign: "middle",
      }}
    >
      {done ? "✓" : "⧉"}
    </button>
  );
}
