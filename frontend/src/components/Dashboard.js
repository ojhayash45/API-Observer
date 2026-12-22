import { useEffect, useMemo, useState } from "react";
import axios from "axios";
import {
  CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ReferenceLine,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import TraceViewer from "./TraceViewer";

const API = process.env.REACT_APP_API_URL || "http://localhost:3000";
const REFRESH_MS = Math.max(5000, Number(process.env.REACT_APP_ANALYTICS_REFRESH_MS || 15000));
const STATUS_COLORS = { "2xx": "#00CDDF", "3xx": "#B7A6FF", "4xx": "#EDC686", "5xx": "#FF608D", network: "#B8C2DE" };
const EMPTY_DATA = {
  overview: { totalRequests: 0, successfulRequests: 0, failedRequests: 0, averageLatency: 0, errorRate: 0, minLatency: 0, maxLatency: 0 },
  statusDistribution: [], latencyTrend: [], slowApis: [], topFailureApis: [], topVolumeApis: [],
  networkErrors: [], networkErrorCount: 0, endpoints: [], requests: { items: [], total: 0, page: 1, totalPages: 0 },
};

function formatTime(value) {
  return value ? new Date(value).toLocaleString() : "—";
}

function formatLatency(value) {
  return `${Math.round(Number(value) || 0)} ms`;
}

function LatencyTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const item = payload[0].payload;
  return (
    <div className="chart-tooltip">
      <strong>{item.method} {item.url}</strong>
      <span>{formatTime(item.timestamp)}</span>
      <span>Status: {item.statusCode || "Network error"}</span>
      <span>Latency: {formatLatency(item.latency)}</span>
      {item.slow && <b>Slow request</b>}
    </div>
  );
}

export default function Dashboard() {
  const [filters, setFilters] = useState({
    range: "24h", endpoint: "", method: "", statusClass: "", search: "",
    failedOnly: false, slowOnly: false, minLatency: "", maxLatency: "", statusCode: "",
    slowThresholdMs: Number(process.env.REACT_APP_SLOW_REQUEST_THRESHOLD_MS || 1000),
    page: 1, pageSize: 25, sortBy: "createdAt", sortOrder: "desc", from: "", to: "",
  });
  const [data, setData] = useState(EMPTY_DATA);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedRecord, setSelectedRecord] = useState(null);
  const [traceId, setTraceId] = useState("");
  const [reload, setReload] = useState(0);

  const query = useMemo(() => {
    const params = { ...filters };
    ["failedOnly", "slowOnly"].forEach((key) => { if (!params[key]) delete params[key]; else params[key] = "true"; });
    Object.keys(params).forEach((key) => {
      if (params[key] === "" || params[key] === undefined || params[key] === null) delete params[key];
    });
    return params;
  }, [filters]);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      setLoading(true);
      axios.get(`${API}/api/analytics`, { params: query }).then(({ data: result }) => {
        if (active) {
          setData(result);
          setError("");
        }
      }).catch((requestError) => {
        if (active) setError(requestError.response?.data?.error || "Unable to load API analytics.");
      }).finally(() => {
        if (active) setLoading(false);
      });
    }, filters.search ? 250 : 0);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, filters.search]);

  useEffect(() => {
    const interval = setInterval(() => setReload((value) => value + 1), REFRESH_MS);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (reload) setFilters((current) => ({ ...current }));
  }, [reload]);

  const updateFilter = (key, value) => {
    setFilters((current) => ({ ...current, [key]: value, ...(key === "page" ? {} : { page: 1 }) }));
  };
  const selectStatus = (category) => updateFilter("statusClass", filters.statusClass === category ? "" : category);
  const overview = data.overview || EMPTY_DATA.overview;
  const requestData = data.requests || EMPTY_DATA.requests;
  const trend = data.latencyTrend || [];
  const page = requestData.page || filters.page;
  const totalPages = requestData.totalPages || 0;
  const cards = [
    ["Total requests", overview.totalRequests],
    ["Successful", overview.successfulRequests],
    ["Failed", overview.failedRequests],
    ["Average latency", formatLatency(overview.averageLatency)],
    ["Error rate", `${Number(overview.errorRate || 0).toFixed(2)}%`],
  ];

  return (
    <div>
      <div className="page-heading dashboard-heading">
        <div><p className="eyebrow">API observability</p><h1>Performance analytics</h1></div>
        <button className="secondary-button" onClick={() => setReload((value) => value + 1)}>Refresh</button>
      </div>

      <section className="panel analytics-filters" aria-label="Analytics filters">
        <label>Time range
          <select value={filters.range} onChange={(event) => updateFilter("range", event.target.value)}>
            <option value="5m">Last 5 minutes</option><option value="15m">Last 15 minutes</option>
            <option value="1h">Last 1 hour</option><option value="24h">Last 24 hours</option>
            <option value="7d">Last 7 days</option><option value="custom">Custom range</option>
          </select>
        </label>
        {filters.range === "custom" && <>
          <label>From <input type="datetime-local" value={filters.from} onChange={(event) => updateFilter("from", event.target.value)} /></label>
          <label>To <input type="datetime-local" value={filters.to} onChange={(event) => updateFilter("to", event.target.value)} /></label>
        </>}
        <label>API endpoint
          <select value={filters.endpoint} onChange={(event) => updateFilter("endpoint", event.target.value)}>
            <option value="">All APIs</option>{(data.endpoints || []).map((endpoint) => <option key={endpoint} value={endpoint}>{endpoint}</option>)}
          </select>
        </label>
        <label>Method
          <select value={filters.method} onChange={(event) => updateFilter("method", event.target.value)}>
            <option value="">All methods</option>{["GET", "POST", "PUT", "PATCH", "DELETE"].map((method) => <option key={method}>{method}</option>)}
          </select>
        </label>
        <label>HTTP status code <input type="number" min="100" max="599" value={filters.statusCode} onChange={(event) => updateFilter("statusCode", event.target.value)} placeholder="Any" /></label>
        <label>Search <input value={filters.search} onChange={(event) => updateFilter("search", event.target.value)} placeholder="Search endpoint" /></label>
        <label>Min latency (ms) <input type="number" min="0" value={filters.minLatency} onChange={(event) => updateFilter("minLatency", event.target.value)} /></label>
        <label>Max latency (ms) <input type="number" min="0" value={filters.maxLatency} onChange={(event) => updateFilter("maxLatency", event.target.value)} /></label>
        <label>Slow threshold (ms) <input type="number" min="1" value={filters.slowThresholdMs} onChange={(event) => updateFilter("slowThresholdMs", event.target.value)} /></label>
        <label className="checkbox-filter"><input type="checkbox" checked={filters.failedOnly} onChange={(event) => updateFilter("failedOnly", event.target.checked)} />Failed only</label>
        <label className="checkbox-filter"><input type="checkbox" checked={filters.slowOnly} onChange={(event) => updateFilter("slowOnly", event.target.checked)} />Slow only</label>
        <button className="clear-filter" onClick={() => setFilters((current) => ({
          ...current, range: "24h", endpoint: "", method: "", statusClass: "", search: "",
          failedOnly: false, slowOnly: false, minLatency: "", maxLatency: "", statusCode: "", page: 1,
          from: "", to: "",
        }))}>Clear filters</button>
      </section>

      {error && <div className="error-state dashboard-error">{error}</div>}
      {loading && <div className="loading-line">Updating analytics…</div>}

      {!loading && !error && !overview.totalRequests && (
        <div className="panel empty-state">No requests match these filters. Run a request in API Builder or change the filters.</div>
      )}
      {!error && overview.totalRequests > 0 && <>
      <div className="metric-grid">
        {cards.map(([label, value]) => <div className="metric-card" key={label}><span>{label}</span><strong>{value}</strong></div>)}
      </div>
      <div className="latency-summary">
        <span>Min <strong>{formatLatency(overview.minLatency)}</strong></span>
        <span>Max <strong>{formatLatency(overview.maxLatency)}</strong></span>
        <span>Average <strong>{formatLatency(overview.averageLatency)}</strong></span>
        <span>Slow threshold <strong>{filters.slowThresholdMs} ms</strong></span>
      </div>

      {filters.endpoint && data.apiDetails && (
        <section className="panel endpoint-performance">
          <div className="section-heading"><div><p className="eyebrow">Selected API</p><h2>{filters.endpoint}</h2></div><span className="method-chip">{filters.method || "All methods"}</span></div>
          <div className="percentile-grid">
            {[
              ["Requests", data.apiDetails.totalRequests],
              ["Successful", data.apiDetails.successfulRequests],
              ["Failed", data.apiDetails.failedRequests],
              ["Average", formatLatency(data.apiDetails.averageLatency)],
              ["Minimum", formatLatency(data.apiDetails.minLatency)],
              ["Maximum", formatLatency(data.apiDetails.maxLatency)],
              ["P50", formatLatency(data.apiDetails.p50)],
              ["P90", formatLatency(data.apiDetails.p90)],
              ["P95", formatLatency(data.apiDetails.p95)],
              ["P99", formatLatency(data.apiDetails.p99)],
              ["Error rate", `${Number(data.apiDetails.errorRate).toFixed(2)}%`],
            ].map(([label, value]) => <div key={label}><span>{label}</span><strong>{value}</strong></div>)}
          </div>
          <div className="endpoint-status-summary">{data.apiDetails.statusDistribution.map((item) => <span key={item.category}>{item.category}: {item.count} ({Number(item.percentage).toFixed(1)}%)</span>)}</div>
        </section>
      )}

      <div className="chart-grid analytics-chart-grid">
        <section className="panel">
          <div className="section-heading"><div><h2>API latency trend</h2><p>Actual execution durations over time</p></div><span className="chart-stat">{trend.length} requests</span></div>
          {trend.length === 0 ? <div className="empty-state chart-empty">No requests in this time range.</div> : (
            <ResponsiveContainer width="100%" height={280}>
              <LineChart data={trend} margin={{ top: 12, right: 12, bottom: 4, left: 0 }}>
                <CartesianGrid stroke="#383762" strokeDasharray="3 3" />
                <XAxis dataKey="timestamp" tickFormatter={(value) => new Date(value).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} minTickGap={30} />
                <YAxis unit=" ms" />
                <Tooltip content={<LatencyTooltip />} />
                <ReferenceLine y={Number(filters.slowThresholdMs) || 1000} stroke="#EDC686" strokeDasharray="4 4" label="Slow" />
                <Line type="monotone" dataKey="latency" name="Latency" stroke="#00CDDF" strokeWidth={2} dot={(props) => {
                  const color = props.payload.slow ? "#EDC686" : props.payload.success ? "#00CDDF" : "#FF608D";
                  return <circle cx={props.cx} cy={props.cy} r={3} fill={color} stroke={color} />;
                }} activeDot={{ r: 6 }} />
              </LineChart>
            </ResponsiveContainer>
          )}
        </section>

        <section className="panel">
          <div className="section-heading"><div><h2>HTTP status distribution</h2><p>Select a category to filter requests</p></div></div>
          {data.statusDistribution?.length ? (
            <div className="status-chart-wrap">
              <ResponsiveContainer width="52%" height={250}>
                <PieChart>
                  <Pie data={data.statusDistribution} dataKey="count" nameKey="category" innerRadius={58} outerRadius={92} paddingAngle={3} onClick={(entry) => selectStatus(entry.category)}>
                    {data.statusDistribution.map((entry) => <Cell key={entry.category} fill={STATUS_COLORS[entry.category] || "#94a3b8"} />)}
                  </Pie>
                  <Tooltip formatter={(value, name) => [`${value} requests`, name]} />
                </PieChart>
              </ResponsiveContainer>
              <div className="status-legend">{data.statusDistribution.map((item) => (
                <button key={item.category} className={filters.statusClass === item.category ? "selected" : ""} onClick={() => selectStatus(item.category)}>
                  <i style={{ background: STATUS_COLORS[item.category] || "#94a3b8" }} />
                  <span>{item.category === "network" ? "Network errors" : item.category}</span>
                  <strong>{item.count}</strong><small>{Number(item.percentage).toFixed(1)}%</small>
                </button>
              ))}</div>
            </div>
          ) : <div className="empty-state chart-empty">No status data for this selection.</div>}
        </section>
      </div>

      <div className="insight-grid">
        <section className="panel">
          <div className="section-heading"><div><h2>Top slow APIs</h2><p>Requests meeting the configured threshold of {filters.slowThresholdMs} ms</p></div></div>
          {(data.slowApis || []).length === 0 ? <div className="empty-state">No slow APIs in this period.</div> : (
            <div className="insight-list">{data.slowApis.map((api) => (
              <button key={`${api.method}-${api.endpoint}`} className="insight-row" onClick={() => setFilters((current) => ({ ...current, endpoint: api.endpoint, method: api.method, page: 1 }))}>
                <span><b>{api.method}</b> {api.endpoint}<small>{api.requests} slow requests · {api.errorRate.toFixed(1)}% errors {api.latencyTrend === "increasing" ? "· latency rising" : ""}</small></span>
                <strong>{api.averageLatency} ms avg</strong>
              </button>
            ))}</div>
          )}
        </section>
        <section className="panel">
          <div className="section-heading"><div><h2>Network errors</h2><p>{data.networkErrorCount || 0} failures before an HTTP response</p></div></div>
          {(data.networkErrors || []).length === 0 ? <div className="empty-state">No network errors recorded.</div> : (
            <div className="network-error-list">{data.networkErrors.map((item) => (
              <div className="network-error-row" key={item.requestId || `${item.createdAt}-${item.url}`}>
                <div><strong>{item.errorType || "Network error"}</strong><span>{item.method} {item.url}</span><small>{formatTime(item.createdAt)} · {formatLatency(item.responseTime)}</small>{item.error?.message && <small>{item.error.message}</small>}</div>
                <div className="row-actions">
                  <button onClick={() => setSelectedRecord(item)}>Details</button>
                  {item.traceId && <button onClick={() => setTraceId(item.traceId)}>Trace API</button>}
                </div>
              </div>
            ))}</div>
          )}
        </section>
      </div>

      <div className="insight-grid ranking-grid">
        <section className="panel">
          <div className="section-heading"><div><h2>Highest failure rate</h2><p>APIs with the greatest proportion of failed executions</p></div></div>
          {(data.topFailureApis || []).length === 0 ? <div className="empty-state">No API failures recorded.</div> : (
            <div className="insight-list">{data.topFailureApis.map((api) => (
              <button key={`${api.method}-${api.endpoint}`} className="insight-row" onClick={() => setFilters((current) => ({ ...current, endpoint: api.endpoint, method: api.method, page: 1 }))}>
                <span><b>{api.method}</b> {api.endpoint}<small>{api.failures} failed · {api.requests} total</small></span><strong>{Number(api.errorRate).toFixed(1)}% errors</strong>
              </button>
            ))}</div>
          )}
        </section>
        <section className="panel">
          <div className="section-heading"><div><h2>Highest request volume</h2><p>Most frequently executed APIs</p></div></div>
          {(data.topVolumeApis || []).length === 0 ? <div className="empty-state">No API requests recorded.</div> : (
            <div className="insight-list">{data.topVolumeApis.map((api) => (
              <button key={`${api.method}-${api.endpoint}`} className="insight-row" onClick={() => setFilters((current) => ({ ...current, endpoint: api.endpoint, method: api.method, page: 1 }))}>
                <span><b>{api.method}</b> {api.endpoint}<small>{Number(api.errorRate).toFixed(1)}% errors · {formatLatency(api.averageLatency)} average</small></span><strong>{api.requests} requests</strong>
              </button>
            ))}</div>
          )}
        </section>
      </div>

      <section className="panel table-panel">
        <div className="section-heading">
          <div><h2>API request history</h2><p>{requestData.total || 0} matching requests · select a row action to inspect the execution</p></div>
          <div className="table-controls">
            <label className="page-size-select">Sort by
              <select value={filters.sortBy} onChange={(event) => updateFilter("sortBy", event.target.value)}>
                <option value="createdAt">Timestamp</option><option value="responseTime">Latency</option><option value="statusCode">Status code</option><option value="method">Method</option>
              </select>
            </label>
            <label className="page-size-select">Order
              <select value={filters.sortOrder} onChange={(event) => updateFilter("sortOrder", event.target.value)}>
                <option value="desc">Descending</option><option value="asc">Ascending</option>
              </select>
            </label>
            <label className="page-size-select">Rows
              <select value={filters.pageSize} onChange={(event) => setFilters((current) => ({ ...current, pageSize: Number(event.target.value), page: 1 }))}>
                {[10, 25, 50, 100].map((size) => <option key={size} value={size}>{size}</option>)}
              </select>
            </label>
          </div>
        </div>
        <div className="table-wrap">
          <table className="history-table analytics-table">
            <thead><tr><th>Endpoint</th><th>Method</th><th>Status</th><th>Latency</th><th>Timestamp</th><th>Trace ID</th><th>Actions</th></tr></thead>
            <tbody>{requestData.items?.map((record) => (
              <tr key={record.requestId || record._id}>
                <td className="endpoint-cell" title={record.url}>{record.url}</td>
                <td><span className="method-chip">{record.method}</span></td>
                <td><span className={`status-chip${record.success ? " good" : " bad"}`}>{record.statusCode || record.errorType || "Network error"}</span></td>
                <td className={record.responseTime >= Number(filters.slowThresholdMs) ? "slow-latency" : ""}>{formatLatency(record.responseTime)}</td>
                <td>{formatTime(record.createdAt)}</td>
                <td><code>{record.traceId || "—"}</code></td>
                <td><div className="row-actions"><button onClick={() => setSelectedRecord(record)}>Response</button><button onClick={() => setSelectedRecord(record)}>Details</button>{record.traceId && <button onClick={() => setTraceId(record.traceId)}>Trace API</button>}</div></td>
              </tr>
            ))}</tbody>
          </table>
          {(!requestData.items || requestData.items.length === 0) && <div className="empty-state table-empty">No API executions match these filters.</div>}
        </div>
        <div className="pagination">
          <span>Page {page} of {Math.max(1, totalPages)}</span>
          <div><button disabled={page <= 1 || loading} onClick={() => updateFilter("page", page - 1)}>Previous</button><button disabled={page >= totalPages || loading} onClick={() => updateFilter("page", page + 1)}>Next</button></div>
        </div>
      </section>

      </>}
      {selectedRecord && (
        <div className="trace-backdrop" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setSelectedRecord(null);
        }}>
          <section className="trace-dialog record-dialog" role="dialog" aria-modal="true" aria-labelledby="record-title">
            <header className="trace-dialog-header"><div><p className="eyebrow">Request execution</p><h2 id="record-title">{selectedRecord.method} {selectedRecord.url}</h2></div><button className="icon-button" onClick={() => setSelectedRecord(null)} aria-label="Close details">×</button></header>
            <div className="record-details">
              <div><span>Request ID</span><code>{selectedRecord.requestId || "—"}</code></div>
              <div><span>Trace ID</span><code>{selectedRecord.traceId || "—"}</code></div>
              <div><span>Status</span><span>{selectedRecord.statusCode || selectedRecord.errorType || "Network error"}</span></div>
              <div><span>Latency</span><span>{formatLatency(selectedRecord.responseTime)}</span></div>
              <div><span>Timestamp</span><span>{formatTime(selectedRecord.createdAt)}</span></div>
              {selectedRecord.error?.message && <div><span>Error</span><span>{selectedRecord.error.message}</span></div>}
              <h3>Response</h3><pre>{JSON.stringify(selectedRecord.response ?? selectedRecord.error ?? null, null, 2)}</pre>
              {selectedRecord.traceId && <button className="trace-action" onClick={() => { setTraceId(selectedRecord.traceId); setSelectedRecord(null); }}>Trace API</button>}
            </div>
          </section>
        </div>
      )}
      {traceId && <TraceViewer traceId={traceId} onClose={() => setTraceId("")} />}
    </div>
  );
}
