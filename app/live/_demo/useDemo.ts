"use client";

import { useCallback, useEffect, useState } from "react";

/// 데모 페이지의 상태: GET url 을 처음 한 번, 그리고 무언가 한 뒤마다 다시 읽는다. every 를 주면 그 간격(ms)으로도 읽는다.
export function useDemo<S>(url: string, every?: number) {
  const [state, setState] = useState<S | null>(null);
  const [error, setError] = useState<string | null>(null);
  const reload = useCallback(async () => {
    try {
      setState(await ask<S>(url));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, [url]);
  useEffect(() => {
    void reload();
    if (!every) return;
    const t = setInterval(reload, every);
    return () => clearInterval(t);
  }, [reload, every]);
  return { state, error, reload };
}

/// JSON 으로 묻고 답한다. 실패하면 서버가 적은 이유를 그대로 던진다.
export async function ask<T>(url: string, body?: unknown): Promise<T> {
  const r = await fetch(url, body === undefined ? { cache: "no-store" } : { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const j = (await r.json().catch(() => ({}))) as T & { error?: string };
  if (!r.ok) throw new Error(j.error ?? `HTTP ${r.status}`);
  return j;
}
