"use client";

import { useEffect, useRef, useState } from "react";

/** Text that types itself out. All of it is on the page from the start, so the box doesn't grow and a screen reader reads it once.
 *  `within`: a long text goes faster, to be done in so many milliseconds. `onEnd` is called when the last letter is there. */
export function Typed({ text, calm, within, onEnd }: { text: string; calm: boolean; within?: number; onEnd?: () => void }) {
  const [n, setN] = useState(calm ? text.length : 0), end = useRef(onEnd), over = n >= text.length; end.current = onEnd;
  useEffect(() => {
    if (calm) return;
    const step = within ? Math.max(1, (text.length * 24) / within) : 1, id = setInterval(() => setN((k) => { if (k >= text.length) clearInterval(id); return k + step; }), 24);
    return () => clearInterval(id);
  }, [text, calm, within]);
  useEffect(() => { if (over) end.current?.(); }, [over]);
  return <>{text.slice(0, n)}<span style={{ opacity: 0 }}>{text.slice(n)}</span></>;
}
