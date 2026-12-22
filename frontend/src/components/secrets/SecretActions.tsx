import { useCallback, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "../../lib/api";
import { Button } from "../ui/Button";

import { useAccess } from "../../hooks/useUsers";

const required = { Reveal: "secrets:read", Replace: "secrets:update", Delete: "secrets:delete" };
type Action = "Reveal" | "Replace" | "Delete";

export function SecretActions({ id, name, onDelete }: {
  id: string; name: string; onDelete: () => void;
}) {
  const permissions = useAccess().data?.permissions ?? [];
  const [action, setAction] = useState<Action | null>(null);
  const close = useCallback(() => setAction(null), []);
  return <div className="flex flex-wrap gap-2 mt-3">
    {(["Reveal", "Replace", "Delete"] as const).filter(a => permissions.includes(required[a])).map(a =>
      <Button key={a} size="sm" variant="secondary" onClick={() => setAction(a)}>{a}</Button>
    )}
    {action && permissions.includes(required[action]) && <ActionDialog id={id} name={name} action={action} close={close} onDelete={onDelete} />}
  </div>;
}

function ActionDialog({ id, name, action, close, onDelete }: {
  id: string; name: string; action: Action; close: () => void; onDelete: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const client = useQueryClient();
  const [value, setValue] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);

  useEffect(() => {
    if (action !== "Reveal") return;
    const hide = () => { if (document.hidden) close(); };
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("blur", close);
    const timer = value !== null ? window.setTimeout(close, 15000) : undefined;
    return () => {
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("blur", close);
      clearTimeout(timer);
    };
  }, [action, close, value]);

  async function run(form: HTMLFormElement) {
    if (busy) return;
    const path = "/secrets/" + id;
    setBusy(true);
    setError(false);
    try {
      if (action === "Reveal") {
        const response = await api.get<{value: string}>(path + "/value");
        setValue(response.data.value);
      } else {
        if (action === "Replace") {
          await api.put(path, { value: new FormData(form).get("replacement") });
        } else {
          await api.delete(path);
          void client.invalidateQueries({ queryKey: ["versions", id], refetchType: "none" });
          onDelete();
        }
        if (action === "Replace") void client.invalidateQueries({ queryKey: ["versions", id] });
        void client.invalidateQueries({ queryKey: ["secrets"] });
        close();
      }
      void client.invalidateQueries({ queryKey: ["audit_logs"] });
    } catch {
      setError(true);
    } finally {
      form.reset();
      setBusy(false);
    }
  }

  return <dialog ref={dialog} aria-labelledby="action-title" onCancel={e => {
    e.preventDefault();
    if (!busy || action === "Reveal") close();
  }} className="m-auto w-[min(92vw,28rem)] rounded-xl border border-slate-700 bg-slate-900 text-slate-100 p-6 backdrop:bg-slate-950/80">
    <form className="space-y-5" onSubmit={e => { e.preventDefault(); void run(e.currentTarget); }}>
      <h2 id="action-title" className="text-lg font-semibold break-all">{action} {name}</h2>
      {action === "Reveal" && <p>This read is logged. The value hides after 15 seconds or when you switch windows.</p>}
      {value !== null && <pre className="whitespace-pre-wrap break-all max-h-48 overflow-auto bg-slate-950 p-3">{value}</pre>}
      {action === "Replace" && <>
        {import.meta.env.VITE_DEMO === "true" && <p className="text-amber-300">Demo only. Use fake values.</p>}
        <p>Save a new version in this vault. Change the credential at its provider separately.</p>
        <input aria-label="New value" name="replacement" required spellCheck={false}
          type={import.meta.env.VITE_DEMO === "true" ? "text" : "password"}
          autoComplete={import.meta.env.VITE_DEMO === "true" ? "off" : "new-password"}
          placeholder="New value" className="w-full p-3 rounded bg-slate-950" />
      </>}
      {action === "Delete" && <p>This removes the secret from the registry. It does not revoke the credential at its provider.</p>}
      {error && <p role="alert">Request failed. Check the registry before retrying.</p>}
      <div className="flex justify-end gap-3">
        <Button type="button" variant="secondary" disabled={busy && action !== "Reveal"} onClick={close}>
          {value !== null ? "Hide" : "Cancel"}
        </Button>
        {value === null && <Button type="submit" variant={action === "Delete" ? "danger" : "primary"} disabled={busy}>
          {busy ? "Working..." : "Confirm " + action.toLowerCase()}
        </Button>}
      </div>
    </form>
  </dialog>;
}
