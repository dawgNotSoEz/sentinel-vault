import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../lib/api";
import type { SecretSummary, Category } from "../types/secret";

export interface SecretListResponse {
  items: SecretSummary[];
  total: number;
  page: number;
  page_size: number;
}

export function useSecrets(page: number, search: string, category: string) {
  return useQuery({
    queryKey: ["secrets", page, search, category],
    queryFn: async () => {
      const { data } = await api.get<SecretListResponse>("/secrets", { params: { page, search: search || undefined, category_id: category || undefined } });
      return data;
    },
  });
}

interface CreateSecretInput {
  name: string;
  value: string;
  description: string;
  category_id: string | null;
}

export function useCreateSecret() {
  const client = useQueryClient();

  // Mutation variables and Axios errors can both retain the plaintext request.
  // Send it directly and only refresh metadata in React Query.
  return async (payload: CreateSecretInput) => {
    await api.post("/secrets", payload);
    void client.invalidateQueries({ queryKey: ["secrets"] });
  };
}

export function useCreateCategory() {
  const client = useQueryClient();
  return async (name: string) => {
    const { data } = await api.post<Category>("/secrets/categories", { name });
    await client.cancelQueries({ queryKey: ["categories"] });
    client.setQueryData<Category[]>(["categories"], (items = []) =>
      [...items.filter(item => item.id !== data.id), data]
    );
    void client.invalidateQueries({ queryKey: ["categories"] });
    return data.id;
  };
}

export function useCategories() {
  return useQuery({
    queryKey: ["categories"],
    queryFn: async () => {
      const { data } = await api.get<Category[]>("/secrets/categories");
      return data;
    },
  });
}

interface Version {
  id: string;
  version: number;
  created_at: string;
  tags: string[];
}

export function useVersions(id: string) {
  return useQuery({
    queryKey: ["versions", id],
    queryFn: async () => (await api.get<Version[]>("/secrets/" + id + "/versions")).data,
  });
}
