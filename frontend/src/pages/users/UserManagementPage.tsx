import { useState } from "react";
import { useUsers } from "../../hooks/useUsers";
import { Input } from "../../components/ui/Input";

export function UserManagementPage() {
  const users = useUsers();
  const [search, setSearch] = useState("");
  const matches = users.data?.filter(u => [u.full_name, u.email, u.role_name ?? ""].some(value =>
    value.toLowerCase().includes(search.trim().toLowerCase())));
  return (
    <section className="max-w-5xl mx-auto space-y-5">
      <h1 className="text-2xl font-bold text-white">User directory</h1>
      <Input type="search" aria-label="Search users" placeholder="Search by name, email or role" value={search} onChange={e => setSearch(e.target.value)} />
      {users.isPending ? <p>Loading directory...</p> : users.isError ?
        <p role="alert">Unable to load users. <button onClick={() => users.refetch()}>Retry</button></p> :
        !matches?.length ? <p>No matching users.</p> :
        <ul className="divide-y divide-slate-800">
          {matches.map(u => <li key={u.id} className="grid sm:grid-cols-[2fr_1fr_1fr] gap-2 py-4 items-center">
            <div className="break-all"><strong>{u.full_name}</strong><p className="text-sm text-slate-400">{u.email}</p></div>
            <span>{u.role_name ?? "Unassigned"}</span>
            <span className={u.is_active ? "text-emerald-400" : "text-rose-400"}>{u.is_active ? "Active" : "Inactive"}</span>
          </li>)}
        </ul>}
    </section>
  );
}
