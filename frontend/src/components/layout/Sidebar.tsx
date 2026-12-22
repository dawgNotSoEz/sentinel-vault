
import { NavLink } from "react-router-dom";
import { Shield, Key, FileText, Database, Users, Settings } from "lucide-react";
import { clsx } from "clsx";
import { useAccess } from "../../hooks/useUsers";

export function Sidebar() {
  const { data } = useAccess();
  
  const navItems = [
    { to: "/", icon: Database, label: "Secrets" },

    { to: "/audit", icon: FileText, label: "Audit" },
  ];

  if (data?.permissions.includes("keys:read")) navItems.push({ to: "/keys", icon: Key, label: "Keys" });
  if (data?.permissions.includes("users:read")) navItems.push({ to: "/users", icon: Users, label: "Users" });
  navItems.push({ to: "/settings", icon: Settings, label: "Account" });

  return (
    <aside className="md:w-64 shrink-0 border-r border-slate-800 bg-slate-900/50 backdrop-blur-xl flex flex-col order-last md:order-first">
      <div className="h-16 hidden md:flex items-center px-6 border-b border-slate-800">
        <Shield className="w-6 h-6 text-cyan-400 mr-3" />
        <span className="text-lg font-bold text-white tracking-tight">Sentinel Vault</span>
      </div>

      <nav className="flex justify-around md:block md:py-6 md:px-3 md:space-y-1">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
              clsx(
                "flex flex-col md:flex-row items-center px-1 md:px-3 py-2.5 rounded-lg text-xs md:text-sm font-medium transition-all duration-200",
                isActive
                  ? "bg-cyan-500/10 text-cyan-400"
                  : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
              )
            }
          >
            <item.icon className="w-5 h-5 md:mr-3 flex-shrink-0" />
            {item.label}
          </NavLink>
        ))}
      </nav>
    </aside>
  );
}
