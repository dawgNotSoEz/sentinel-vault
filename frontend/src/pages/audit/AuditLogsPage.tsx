import { useState } from "react";
import { FileText, Download, ShieldAlert, CheckCircle2, XCircle } from "lucide-react";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { useAuditLogs, type AuditEvent } from "../../hooks/useAuditLogs";

function exportPage(events: AuditEvent[], page: number) {
  const columns = ["id", "created_at", "resource_type", "resource_id", "user_id", "action", "outcome", "ip_address"] as const;
  function cell(value: string | null) {
    const text = (value ?? "").replace(/[\r\n\t]/g, " ");
    // Quoting alone does not prevent spreadsheet formula execution.
    const prefix = /^\s*[=+@\-\uFF1D\uFF0B\uFF0D\uFF20]/.test(text) ? "'" : "";
    return '"' + prefix + text.replace(/"/g, '""') + '"';
  }
  const rows = events.map(event => columns.map(key => cell(event[key])).join(","));
  const csv = [columns.join(","), ...rows].join("\r\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `audit-page-${page}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function AuditLogsPage() {
  const [page, setPage] = useState(1);
  const [outcome, setOutcome] = useState<AuditEvent["outcome"] | "">("");
  const { data: auditData, isLoading, isError, refetch } = useAuditLogs(page, outcome);
  const pages = auditData ? Math.max(1, Math.ceil(auditData.total / auditData.page_size)) : 1;
  const logs = auditData?.items;

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <div className="flex flex-wrap gap-3 justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <FileText className="text-amber-400 w-6 h-6" />
            Audit Trail
          </h1>
          <p className="text-slate-400 mt-1">Immutable record of all cryptographic operations and access events.</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <select aria-label="Filter by outcome" className="rounded-md bg-slate-900 border border-slate-700 px-3 text-sm text-white"
            value={outcome} onChange={e => {
              setPage(1);
              setOutcome(e.target.value as typeof outcome);
            }}>
            <option value="">All outcomes</option>
            <option value="success">Success</option>
            <option value="failure">Failure</option>
            <option value="denied">Denied</option>
          </select>
          <Button variant="secondary" disabled={!logs?.length || isError}
            onClick={() => logs && exportPage(logs, page)}>
            <Download className="w-4 h-4 mr-2" />
            Export page CSV
          </Button>
        </div>
      </div>

      <Card className="bg-slate-900/50 backdrop-blur border-slate-800 overflow-hidden">
        {isLoading ? (
          <div className="p-12 text-center text-amber-500 animate-pulse">Loading audit trail...</div>
        ) : isError ? (
          <div role="alert" className="p-6 text-slate-300">Could not load audit events. <Button variant="secondary" onClick={() => refetch()}>Retry</Button></div>
        ) : logs && logs.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-slate-300">
              <thead className="bg-slate-800/50 text-slate-400 uppercase text-xs font-semibold">
                <tr>
                  <th className="px-6 py-4">Timestamp</th>
                  <th className="px-6 py-4">Resource</th>
                  <th className="px-6 py-4">Actor ID</th>
                  <th className="px-6 py-4">Action</th>
                  <th className="px-6 py-4">Status</th>
                  <th className="px-6 py-4">IP Address</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/50">
                {logs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-800/20 transition-colors">
                    <td className="px-6 py-4 whitespace-nowrap text-slate-400">
                      {new Date(log.created_at).toLocaleString()}
                    </td>
                    <td className="px-6 py-4">
                      <span className="inline-flex items-center px-2 py-1 rounded-md text-xs font-medium bg-slate-800 text-slate-300 border border-slate-700">
                        {log.resource_type}
                      </span>
                    </td>
                    <td className="px-6 py-4 font-mono text-xs text-slate-500">
                      {log.user_id ? log.user_id.slice(0, 8) + "..." : "Unknown"}
                    </td>
                    <td className="px-6 py-4 text-slate-300">
                      {log.action}
                    </td>
                    <td className="px-6 py-4">
                      {log.outcome === "success" ? (
                        <div className="flex items-center text-emerald-400">
                          <CheckCircle2 className="w-4 h-4 mr-1.5" />
                          Success
                        </div>
                      ) : (
                        <div className="flex items-center text-rose-400">
                          <XCircle className="w-4 h-4 mr-1.5" />
                          {log.outcome === "denied" ? "Denied" : "Failure"}
                        </div>
                      )}
                    </td>
                    <td className="px-6 py-4 text-xs text-slate-500 font-mono">
                      {log.ip_address || "N/A"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-12 text-center">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-slate-800/50 mb-4">
              <ShieldAlert className="w-8 h-8 text-slate-500" />
            </div>
            <h3 className="text-lg font-medium text-slate-300 mb-2">No audit events found</h3>
            <p className="text-slate-500 max-w-sm mx-auto mb-6">
              There are no logs matching your current filters or the system is completely new.
            </p>
          </div>
        )}
      </Card>
      <nav aria-label="Audit pages" className="flex flex-wrap items-center justify-between gap-3 text-sm text-slate-300">
        <Button variant="secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
        <span aria-live="polite">{auditData && !isError && `Page ${page} of ${pages} (${auditData.total} events)`}</span>
        <Button variant="secondary" disabled={page >= pages || isError} onClick={() => setPage(page + 1)}>Next</Button>
      </nav>
    </div>
  );
}
