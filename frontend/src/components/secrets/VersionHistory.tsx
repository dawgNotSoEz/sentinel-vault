import { useState } from "react";
import { useVersions } from "../../hooks/useSecrets";
import { Button } from "../ui/Button";

export function VersionHistory({ id }: { id: string }) {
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
