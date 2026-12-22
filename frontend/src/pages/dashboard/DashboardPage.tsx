import { SecretActions } from "../../components/secrets/SecretActions";
import { useState } from "react";
import { Plus, ShieldCheck } from "lucide-react";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { CreateSecretModal } from "../../components/secrets/CreateSecretModal";
import { useCategories, useSecrets, useVersions } from "../../hooks/useSecrets";

import { useAccess } from "../../hooks/useUsers";

export function DashboardPage() {
  const access = useAccess();
  if (access.isPending) return <p>Checking vault access...</p>;
  if (!access.data?.permissions.includes("secrets:read")) {
    return <p role="alert">{access.isError ? "Could not verify your access." : "Ask your vault operator to assign a role to this account."}</p>;
  }
  return <Registry canCreate={access.data.permissions.includes("secrets:create")} />;
}

function Registry({canCreate}: {canCreate: boolean}) {
  const [page, setPage] = useState(1);
  const [term, setTerm] = useState("");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [creating, setCreating] = useState(false);
  const categories = useCategories();
  const { data, isError, refetch } = useSecrets(page, search, category);
  const pages = data ? Math.ceil(data.total / data.page_size) : 0;
  const input = "bg-slate-900 border border-slate-700 rounded-lg p-2 text-white";

  function reset() {
    setPage(1);
    setSearch("");
    setTerm("");
    setCategory("");
  }

  return (
    <div className="space-y-6 max-w-6xl mx-auto text-slate-300">
      <header className="flex flex-wrap justify-between items-center gap-4">
        <h1 className="text-lg sm:text-2xl font-bold text-white flex items-center gap-2">
          <ShieldCheck className="text-cyan-400" /> Secret registry
        </h1>
        {canCreate && <Button onClick={() => setCreating(true)}><Plus size={18} /> New secret</Button>}
      </header>
      <form className="flex flex-wrap gap-3" onSubmit={e => {
        e.preventDefault();
        setSearch(term.trim());
        setPage(1);
      }}>
        <input type="search" aria-label="Search secrets" placeholder="Name or description"
          className={input + " flex-1 min-w-40"} value={term} onChange={e => setTerm(e.target.value)} />
        <select aria-label="Category" className={input + " max-w-full"} value={category}
          onChange={e => { setCategory(e.target.value); setPage(1); }}>
          <option value="">All categories</option>
          {categories.data?.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <Button type="submit">Search</Button>
        <Button type="button" variant="secondary" onClick={reset}>Reset</Button>
      </form>
      {categories.isError && <Button onClick={() => categories.refetch()}>Retry categories</Button>}
      <Card className="divide-y divide-slate-800">
        {isError ? (
          <Button className="m-4" onClick={() => refetch()}>Unable to load secrets. Retry</Button>
        ) : !data ? <p className="p-6">Loading secrets...</p> : (
          <>
            <p role="status" className="p-5 text-slate-400">
              {data.total ? data.total + (data.total === 1 ? " secret" : " secrets")
                : search || category ? "No matches. Try resetting your filters." : canCreate ? "Create your first secret to get started." : "No secrets to display."}
            </p>
            {data.items.map(secret => (
              <article key={secret.id} className="p-5 grid gap-3 md:grid-cols-3">
                <h2 className="font-medium break-all">{secret.name}</h2>
                <div className="text-sm text-slate-400">
                  <p className="text-indigo-300">{secret.category_id
                    ? categories.data?.find(c => c.id === secret.category_id)?.name ?? "Unknown category"
                    : "Uncategorized"}</p>
                  Created {new Date(secret.created_at).toLocaleDateString()}
                </div>
                <div>
                  <History id={secret.id} />
                  <SecretActions id={secret.id} name={secret.name} onDelete={() => {
                    if (page > 1 && data.items.length === 1) setPage(page - 1);
                  }} />
                </div>
              </article>
            ))}
          </>
        )}
      </Card>
      {data && (pages > 1 || page > 1) && (
        <nav aria-label="Registry pages" className="flex flex-wrap gap-4 items-center">
          <Button disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</Button>
          Page {page} of {pages}
          <Button disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</Button>
        </nav>
      )}
      {canCreate && creating && <CreateSecretModal isOpen onClose={() => setCreating(false)} />}
    </div>
  );
}

function History({ id }: { id: string }) {
  const [open, setOpen] = useState(false);
  return (
    <details onToggle={event => setOpen(event.currentTarget.open)}>
      <summary className="cursor-pointer text-cyan-400">Version history</summary>
      {open && <VersionList id={id} />}
    </details>
  );
}

function VersionList({ id }: { id: string }) {
  const versions = useVersions(id);
  if (versions.isError) return <Button onClick={() => versions.refetch()}>Retry history</Button>;
  if (!versions.data) return <p>Loading history...</p>;
  if (!versions.data.length) return <p>No versions recorded.</p>;
  return <ul className="py-2 space-y-2 text-sm break-words">
    {versions.data.map(v => <li key={v.id}>
      v{v.version} · {new Date(v.created_at).toLocaleString()} {v.tags.join(", ")}
    </li>)}
  </ul>;
}
