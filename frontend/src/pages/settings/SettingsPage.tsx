import { useAuth } from "../../contexts/useAuth";
import { useAccess } from "../../hooks/useUsers";
import { Button } from "../../components/ui/Button";

export function SettingsPage() {
  const { user, logout } = useAuth();
  const access = useAccess();
  return (
    <section className="max-w-3xl mx-auto space-y-6">
      <h1 className="text-2xl font-bold text-white">Account and access</h1>
      <dl className="grid sm:grid-cols-[10rem_1fr] gap-4 rounded-xl border border-slate-800 p-6 bg-slate-900/50 break-all">
        <dt>Name</dt><dd>{user?.full_name}</dd>
        <dt>Email</dt><dd>{user?.email}</dd>
        <dt>Account ID</dt><dd className="font-mono text-sm">{user?.id}</dd>
        {access.isSuccess && <>
          <dt>Role</dt><dd>{access.data.role ?? "Unassigned"}</dd>
          <dt>Permissions</dt><dd className="flex flex-wrap gap-2">
            {access.data.permissions.map(p => <code key={p} className="text-xs text-cyan-300 bg-slate-800 p-2 rounded">{p}</code>)}
            {!access.data.permissions.length && "No permissions assigned. Contact your administrator."}
          </dd>
        </>}
      </dl>
      {access.isPending && <p>Loading permissions...</p>}
      {access.isError && <p role="alert">Unable to load permissions. <button onClick={() => access.refetch()}>Retry</button></p>}
      {import.meta.env.VITE_DEMO === "true"
        ? <p>Sample account. Reload to reset this workspace.</p>
        : <Button variant="secondary" onClick={logout}>Sign out</Button>}
    </section>
  );
}
