import { isAxiosError } from "axios";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { useActiveKEK, useDEKs, useRotateKEK, useBootstrapKEK } from "../../hooks/useKeys";
import { useAccess } from "../../hooks/useUsers";

export function KeyManagementPage() {
  const active = useActiveKEK();
  const deks = useDEKs();
  const rotate = useRotateKEK();
  const bootstrap = useBootstrapKEK();
  const permissions = useAccess().data?.permissions ?? [];
  const missing = isAxiosError(active.error) && active.error.response?.status === 404;

  return (
    <section className="space-y-6 max-w-5xl mx-auto">
      <h1 className="text-2xl font-bold text-white">Key management</h1>
      <Card className="p-6 space-y-4">
        <h2 className="font-semibold text-white">Key encryption key</h2>
        {active.isPending ? <p>Loading key...</p> : missing ? <>
          <p>No active key found.</p>
          {permissions.includes("keys:bootstrap") && <Button disabled={bootstrap.isPending} onClick={() => {
            if (window.confirm("Initialize the vault encryption key?")) bootstrap.mutate();
          }}>Initialize key</Button>}
          {bootstrap.isError && <p role="alert">Initialization failed. Check your permissions and vault configuration.</p>}
        </> : active.isError ? <p role="alert">Unable to load the key. <button onClick={() => active.refetch()}>Retry</button></p> : <>
          <p className="text-xl text-emerald-400">Version {active.data.version} / {active.data.status}</p>
          <p>Provider: {active.data.provider} &middot; Created {new Date(active.data.created_at).toLocaleString()}</p>
          {permissions.includes("keys:rotate") && <>
            <p className="text-sm text-slate-400">Rotation replaces the active key and re-encrypts the data encryption keys.</p>
            <Button variant="danger" disabled={rotate.isPending || active.isFetching} onClick={() => {
              if (window.confirm("Rotate the active key and re-encrypt all data keys?")) rotate.mutate();
            }}>{rotate.isPending ? "Rotating..." : "Rotate key"}</Button>
            {rotate.isError && <p role="alert">Rotation could not be confirmed. Check the audit log before retrying.</p>}
            {rotate.isSuccess && <p role="status">Rotated to version {rotate.data.new_kek.version}. Data keys re-encrypted: {rotate.data.deks_re_encrypted}.</p>}
          </>}
        </>}
      </Card>
      <Card className="p-6 space-y-4">
        <h2 className="font-semibold text-white">Data encryption keys</h2>
        {deks.isPending ? <p>Loading keys...</p> : deks.isError ?
          <p role="alert">Unable to load data keys. <button onClick={() => deks.refetch()}>Retry</button></p> :
          <>
            <p>{deks.data.total} keys</p>
            <ul className="divide-y divide-slate-800 text-sm">
              {deks.data.items.map(key => <li key={key.id} className="flex flex-wrap justify-between gap-3 py-3">
                <code className="break-all">{key.id}</code>
                <span>KEK v{key.kek_version}</span>
                <time dateTime={key.created_at}>{new Date(key.created_at).toLocaleString()}</time>
              </li>)}
            </ul>
          </>}
      </Card>
    </section>
  );
}
