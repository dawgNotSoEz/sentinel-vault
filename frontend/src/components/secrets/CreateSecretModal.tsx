import { useState } from "react";
import { X, Shield } from "lucide-react";
import { Button } from "../ui/Button";
import { Input } from "../ui/Input";
import { isAxiosError } from "axios";
import { useCreateCategory, useCategories, useCreateSecret } from "../../hooks/useSecrets";

interface CreateSecretModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function CreateSecretModal({ isOpen, onClose }: CreateSecretModalProps) {
  return isOpen ? <SecretForm onClose={onClose} /> : null;
}

function SecretForm({ onClose }: Pick<CreateSecretModalProps, "onClose">) {
  const [name, setName] = useState("");
  const [value, setValue] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);

  const [category, setCategory] = useState("");
  const [newName, setNewName] = useState("");
  const [isPending, setPending] = useState(false);
  const categories = useCategories();
  const createSecret = useCreateSecret();
  const createCategory = useCreateCategory();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isPending) return;
    if (!name.trim()) return setError("Enter a secret name.");
    if (category === "new" && !newName.trim()) return setError("Enter a category name.");
    setError(null);
    setPending(true);
    let id = category;
    try {
      if (id === "new") {
        id = await createCategory(newName.trim());
        // Keep this selection if secret creation fails, so retries reuse the category.
        setCategory(id);
        setNewName("");
      }
      await createSecret({ name: name.trim(), value, description, category_id: id || null });
      onClose();
    } catch (err: unknown) {
      const status = isAxiosError(err) ? err.response?.status : undefined;
      if (status === 409 && id === "new") {
        setError("That category already exists. Select it from the list or choose another name.");
        void categories.refetch();
      } else if (status === 401 || status === 403) {
        setError("You do not have access. Sign in again.");
      } else if (status === 400 || status === 422) {
        setError("Check the name and category, then try again.");
      } else {
        setError(id === "new" ? "Could not confirm category creation. Check your connection and retry."
          : "Could not confirm secret creation. Check your vault before retrying.");
      }
    } finally {
      setValue("");
      setPending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
      <div className="bg-slate-900 border border-slate-800 rounded-xl shadow-2xl w-full max-w-md max-h-[90dvh] overflow-y-auto">
        <div className="flex justify-between items-center p-6 border-b border-slate-800">
          <h2 className="text-xl font-semibold text-white flex items-center gap-2">
            <Shield className="w-5 h-5 text-cyan-400" />
            Create Secret
          </h2>
          <button aria-label="Close" disabled={isPending} onClick={onClose} className="text-slate-500 hover:text-slate-300 transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form autoComplete="off" onSubmit={handleSubmit}>
          <fieldset disabled={isPending} className="p-6 space-y-4">
          {error && (
            <div role="alert" className="p-3 rounded-md bg-rose-500/10 border border-rose-500/20 text-rose-400 text-sm">
              {error}
            </div>
          )}

          <div className="space-y-2">
            {import.meta.env.VITE_DEMO === "true" && <p className="text-amber-300 text-sm">Demo only. Use fake values. Changes disappear on reload.</p>}
            <label className="text-sm font-medium text-slate-300 block" htmlFor="secret-name">Name</label>
            <Input id="secret-name" maxLength={120}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. prod-db-password"
              required
              className="bg-slate-950 border-slate-800 text-white placeholder-slate-600 focus:border-cyan-500/50 focus:ring-cyan-500/20"
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-slate-300 block" htmlFor="secret-value">Secret Value</label>
            <Input id="secret-value" autoComplete={import.meta.env.VITE_DEMO === "true" ? "off" : "new-password"}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              type={import.meta.env.VITE_DEMO === "true" ? "text" : "password"} spellCheck={false}
              placeholder="Enter a value"
              required
              className="bg-slate-950 border-slate-800 text-white placeholder-slate-600 focus:border-cyan-500/50 focus:ring-cyan-500/20"
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-slate-300 block" htmlFor="secret-description">Description (Optional)</label>
            <Input id="secret-description" maxLength={500}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What is this used for?"
              className="bg-slate-950 border-slate-800 text-white placeholder-slate-600 focus:border-cyan-500/50 focus:ring-cyan-500/20"
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="secret-category" className="text-sm font-medium text-slate-300 block">Category</label>
            <select id="secret-category" value={category}
              onChange={e => { setCategory(e.target.value); setError(null); }}
              className="w-full rounded-md border border-slate-800 bg-slate-950 p-2 text-sm text-white">
              <option value="">Uncategorized</option>
              {categories.data?.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
              <option value="new">+ New category</option>
            </select>
            {categories.isError && (
              <button type="button" className="text-sm text-cyan-300" onClick={() => categories.refetch()}>
                Categories unavailable. Retry
              </button>
            )}
            {category === "new" && (
              <Input aria-label="New category name" placeholder="New category name" required maxLength={80}
                value={newName} onChange={e => setNewName(e.target.value)}
                className="bg-slate-950 border-slate-800 text-white" />
            )}
          </div>

          <div className="pt-4 flex gap-3 justify-end">
            <Button type="button" variant="ghost" onClick={onClose} disabled={isPending}>
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? "Saving..." : "Create Secret"}
            </Button>
          </div>
          </fieldset>
        </form>
      </div>
    </div>
  );
}
