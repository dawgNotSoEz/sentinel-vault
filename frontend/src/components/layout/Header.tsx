import { Link } from "react-router-dom";
import { LogOut, Shield } from "lucide-react";
import { useAuth } from "../../contexts/useAuth";

export function Header() {
  const { user, logout } = useAuth();
  return (
    <header className="flex h-16 shrink-0 items-center gap-2 sm:gap-4 px-3 sm:px-4 border-b border-slate-800 bg-slate-900/30">
      <Link to="/" className="md:hidden flex items-center text-sm gap-1 whitespace-nowrap font-semibold text-white">
        <Shield className="text-cyan-400" /> Sentinel Vault
      </Link>
      {import.meta.env.VITE_DEMO === "true" ? <>
        <span className="ml-auto text-xs text-amber-300"><span className="hidden sm:inline">Public demo · </span>Sample data</span>
        <button className="text-xs text-cyan-300" onClick={() => location.reload()}>Reset<span className="hidden sm:inline"> demo</span></button>
      </> : <>
      <span className="hidden sm:inline text-xs text-emerald-300">Connected vault</span>
      <Link to="/settings" className="ml-auto truncate text-sm hover:text-cyan-400">{user?.full_name}</Link>
      <button onClick={logout} aria-label="Sign out" title="Sign out" className="p-2 hover:text-rose-400"><LogOut size={20}/></button>
      </>}
    </header>
  );
}
