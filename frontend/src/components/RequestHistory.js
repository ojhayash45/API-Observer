import { useEffect, useState } from "react";
import axios from "axios";
import TraceViewer from "./TraceViewer";

const API = process.env.REACT_APP_API_URL || "http://localhost:3000";

export default function RequestHistory() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [method, setMethod] = useState("");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [traceId, setTraceId] = useState("");
  const [notice, setNotice] = useState("");
  const [deletingId, setDeletingId] = useState("");

  useEffect(() => {
    const params = { search, method, status };
    const controller = new AbortController();
    setLoading(true);
    setLogs([]);
    setError("");
    axios.get(`${API}/api/logs`, { params, signal: controller.signal }).then(({ data }) => {
      if (controller.signal.aborted) return;
      setLogs(data);
      setError("");
    }).catch((err) => {
      if (!controller.signal.aborted) setError(err.response?.data?.error || "Unable to load request history");
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [search, method, status]);

  const deleteRecord = async (record) => {
    if (!window.confirm("Permanently delete this API request history record?")) return;

    let apiKey = "";
    if (process.env.REACT_APP_HISTORY_REQUIRE_AUTH === "true") {
      apiKey = window.prompt("Enter history deletion API key") || "";
      if (!apiKey) return;
    }

    setDeletingId(record._id);
    setNotice("");
    try {
      await axios.delete(`${API}/api/request-history/${record._id}`, {
        headers: apiKey ? { Authorization: `Bearer ${apiKey}` } : {},
      });
      setLogs((current) => current.filter((item) => item._id !== record._id));
      setNotice("API request history deleted successfully.");
    } catch (deleteError) {
      setError(deleteError.response?.data?.error || "Unable to delete request history record.");
    } finally {
      setDeletingId("");
    }
  };

  return (
    <div>
      <div className="page-heading"><p className="eyebrow">Observability</p><h1>Request History</h1></div>
      <div className="filters">
        <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search URL" />
        <select value={method} onChange={(event) => setMethod(event.target.value)}><option value="">All methods</option>{["GET", "POST", "PUT", "PATCH", "DELETE"].map((item) => <option key={item}>{item}</option>)}</select>
        <select value={status} onChange={(event) => setStatus(event.target.value)}><option value="">All statuses</option><option value="200">200</option><option value="201">201</option><option value="400">400</option><option value="404">404</option><option value="500">500</option></select>
      </div>
      {error && <div className="error-state">{error}</div>}
      {notice && <div className="success-state">{notice}</div>}
      <section className="panel table-wrap">
        {loading ? <div className="empty-state">Loading request history...</div> : logs.length === 0 && error ? null : logs.length === 0 ? <div className="empty-state">No matching request records.</div> : (
          <table className="history-table">
            <thead><tr><th>Method</th><th>URL</th><th>Status</th><th>Time</th><th>Executed</th><th>Trace</th><th>Actions</th></tr></thead>
            <tbody>{logs.map((log) => (
              <tr key={log._id}><td>{log.method}</td><td>{log.url}</td><td>{log.statusCode || log.errorType || "Network error"}</td><td>{log.responseTime} ms</td><td>{new Date(log.createdAt).toLocaleString()}</td><td>{log.traceId ? <button className="trace-action" onClick={() => setTraceId(log.traceId)}>Trace API</button> : "Unavailable"}</td><td><button className="delete-action" onClick={() => deleteRecord(log)} disabled={deletingId === log._id}>{deletingId === log._id ? "Deleting..." : "Delete"}</button></td></tr>
            ))}</tbody>
          </table>
        )}
      </section>
      {traceId && <TraceViewer traceId={traceId} onClose={() => setTraceId("")} />}
    </div>
  );
}
