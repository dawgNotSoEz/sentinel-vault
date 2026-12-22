import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { api } from "../lib/api";

import { AuthContext, type User } from "./useAuth";

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const client = useQueryClient();
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const expire = () => {
      client.clear();
      setUser(null);
    };
    window.addEventListener("session-expired", expire);
    const initAuth = async () => {
      try {
        const res = await api.get("/auth/me");
        if (active) setUser(res.data);
      } catch {
        if (active) setUser(null);
      }
      if (active) setIsLoading(false);
    };

    initAuth();
    return () => {
      active = false;
      window.removeEventListener("session-expired", expire);
    };
  }, [client]);

  const login = (userData: User) => {
    client.clear();
    setUser(userData);
  };

  const logout = async () => {
    try {
      await api.post("/auth/logout");
    } catch {
      window.alert("Sign-out could not be confirmed. Your session may still be active. Close the browser or retry before leaving this device.");
    } finally {
      client.clear();
      setUser(null);
    }
  };

  return (
    <AuthContext.Provider value={{ user, isAuthenticated: !!user, isLoading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}
