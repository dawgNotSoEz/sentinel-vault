import { useQuery } from "@tanstack/react-query";
import { api } from "../lib/api";
import { useAuth } from "../contexts/useAuth";

interface Access {
  role: string | null;
  permissions: string[];
}

export function useAccess() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["access", user?.id],
    enabled: !!user,
    retry: false,
    queryFn: async ({ signal }) => (await api.get<Access>("/roles/me", { signal })).data,
  });
}

interface UserSummary {
  id: string;
  email: string;
  full_name: string;
  role_name: string | null;
  is_active: boolean;
  created_at: string;
}

export function useUsers() {
  return useQuery({
    queryKey: ["users"],
    retry: false,
    queryFn: async ({ signal }) => (await api.get<UserSummary[]>("/roles/users/all", { signal })).data,
  });
}
