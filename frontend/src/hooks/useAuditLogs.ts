import { useQuery } from "@tanstack/react-query";
import { api } from "../lib/api";

export interface AuditEvent {
  id: string;
  user_id: string | null;
  resource_id: string | null;
  resource_type: string;
  action: string;
  outcome: "success" | "failure" | "denied";
  metadata_json: Record<string, unknown>;
  ip_address: string | null;
  user_agent: string | null;
  created_at: string;
}

export interface AuditListResponse {
  items: AuditEvent[];
  total: number;
  page: number;
  page_size: number;
}

export function useAuditLogs(page: number, outcome: AuditEvent["outcome"] | "") {
  const params = { page, page_size: 25, outcome: outcome || undefined };
  return useQuery({
    queryKey: ["audit_logs", params],
    queryFn: async ({ signal }) => {
      const { data } = await api.get<AuditListResponse>("/audit", { params, signal });
      return data;
    },
  });
}
