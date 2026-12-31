import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

export class ApiError extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}

export async function api<T = unknown>(method: string, path: string, body?: unknown): Promise<T> {
  const form = body instanceof FormData;
  const res = await fetch(`/api${path}`, {
    method,
    headers: body && !form ? { "Content-Type": "application/json" } : undefined,
    body: form ? body : body ? JSON.stringify(body) : undefined,
  }).catch(() => { throw new ApiError(0, "Keine Verbindung. Prüfe dein Internet und versuch es noch einmal."); });
  const data = await res.json().catch(() => null) as { error?: string } | null;
  if (!res.ok) throw new ApiError(res.status, data?.error ?? "Da ist etwas schiefgelaufen.");
  return data as T;
}

export const messageOf = (error: unknown) => (error instanceof Error ? error.message : "Da ist etwas schiefgelaufen.");

export function useData<T>(path: string) {
  const [state, setState] = useState<{ data?: T; error?: ApiError }>({});
  const reload = useCallback(async () => {
    try {
      setState({ data: await api<T>("GET", path) });
    } catch (error) {
      setState((old) => ({ data: old.data, error: error as ApiError }));
    }
  }, [path]);
  useEffect(() => {
    void reload();
  }, [reload]);
  return { ...state, reload };
}

/** Runs a change, shows errors as a toast, and blocks double submits. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const run = async (action: () => Promise<unknown>, success?: string) => {
    if (busy) return false;
    setBusy(true);
    try {
      await action();
      if (success) toast.success(success);
      return true;
    } catch (error) {
      toast.error(messageOf(error));
      return false;
    } finally {
      setBusy(false);
    }
  };
  return { busy, run };
}
