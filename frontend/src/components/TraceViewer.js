import { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import { X } from "lucide-react";

const API = process.env.REACT_APP_API_URL || "http://localhost:3000";

function formatDuration(value) {
  if (value < 1) return `${value.toFixed(2)} ms`;
  if (value < 1000) return `${value.toFixed(1)} ms`;
  return `${(value / 1000).toFixed(2)} s`;
}

export default function TraceViewer({ traceId, onClose }) {
  const [trace, setTrace] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [expanded, setExpanded] = useState({});

  const loadTrace = useCallback(async () => {
    if (!traceId) return;
    setLoading(true);
    setError("");

    try {
      const { data } = await axios.get(`${API}/api/traces/${traceId}`, { timeout: 12000 });
      setTrace(data);
      setExpanded(Object.fromEntries(data.spans.map((span) => [span.spanId, true])));
    } catch (requestError) {
      const status = requestError.response?.status;
      setTrace(null);

      if (status === 404) {
        setError("This trace is still being collected or is unavailable in Jaeger.");
      } else if (status === 504) {
        setError("The tracing backend timed out. Verify Jaeger is running and try again.");
      } else if (status === 503) {
        setError(requestError.response?.data?.error || "Jaeger is unavailable. Verify the tracing service is running.");
      } else {
        setError(requestError.response?.data?.error || "Unable to load this trace.");
      }
    } finally {
      setLoading(false);
    }
  }, [traceId]);

  useEffect(() => {
    loadTrace();
  }, [loadTrace]);

  const spanTree = useMemo(() => {
    if (!trace) return [];
    const children = new Map();
    trace.spans.forEach((span) => {
      const key = span.parentSpanId || "";
      if (!children.has(key)) children.set(key, []);
      children.get(key).push(span);
    });
    const makeTree = (span) => ({
      ...span,
      children: (children.get(span.spanId) || []).map(makeTree),
    });
    return (children.get("") || []).map(makeTree);
  }, [trace]);

  const toggleSpan = (spanId) => {
    setExpanded((current) => ({ ...current, [spanId]: !current[spanId] }));
  };

  const renderSpan = (span, depth = 0) => {
    const hasChildren = span.children.length > 0;
    const barStart = trace.durationMs ? Math.max(0, (span.startOffsetMs / trace.durationMs) * 100) : 0;
    const barWidth = trace.durationMs ? Math.min(100 - barStart, Math.max(1, (span.durationMs / trace.durationMs) * 100)) : 100;
    const showDetails = expanded[span.spanId];

    return (
      <div className={`trace-span${span.error ? " trace-span-error" : ""}`} key={span.spanId}>
        <div className="trace-span-row">
          <button className="trace-span-name" style={{ paddingLeft: `${depth * 18}px` }} onClick={() => toggleSpan(span.spanId)}>
            <span className="trace-tree-indicator">{hasChildren ? (showDetails ? "−" : "+") : "·"}</span>
            <span><strong>{span.operationName}</strong><small>{span.serviceName}</small></span>
          </button>
          <div className="trace-timeline-cell">
            <span className={`trace-timeline-bar${span.error ? " failed" : ""}`} style={{ left: `${barStart}%`, width: `${barWidth}%` }} title={`${span.operationName}: ${formatDuration(span.durationMs)}`} />
          </div>
          <span className={span.error ? "trace-failed-label" : ""}>{formatDuration(span.durationMs)}</span>
        </div>
        {showDetails && (
          <div className="trace-span-details" style={{ marginLeft: `${depth * 18 + 24}px` }}>
            <div><span>Trace ID</span><code>{trace.traceId}</code></div>
            <div><span>Span ID</span><code>{span.spanId}</code></div>
            <div><span>Parent Span ID</span><code>{span.parentSpanId || "—"}</code></div>
            <div><span>Service</span><span>{span.serviceName}</span></div>
            <div><span>Operation</span><span>{span.operationName}</span></div>
            <div><span>HTTP method / endpoint</span><span>{span.httpMethod || "—"} {span.endpoint || ""}</span></div>
            <div><span>HTTP status</span><span>{span.statusCode || "—"}</span></div>
            <div><span>Started</span><span>{new Date(span.startTime).toLocaleString()}</span></div>
            <div><span>Ended</span><span>{new Date(span.endTime).toLocaleString()}</span></div>
            {span.logs.length > 0 && <pre>{JSON.stringify(span.logs, null, 2)}</pre>}
            <pre>{JSON.stringify(span.tags, null, 2)}</pre>
          </div>
        )}
        {hasChildren && showDetails && span.children.map((child) => renderSpan(child, depth + 1))}
      </div>
    );
  };

  return (
    <div className="trace-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section className="trace-dialog" role="dialog" aria-modal="true" aria-labelledby="trace-title">
        <header className="trace-dialog-header">
          <div><p className="eyebrow">Distributed trace</p><h2 id="trace-title">Request execution</h2></div>
          <button className="icon-button" onClick={onClose} aria-label="Close trace"><X size={20} /></button>
        </header>
        <div className="trace-dialog-content">
          <div className="trace-id-card"><span>Trace ID</span><code>{traceId}</code></div>
          {loading && <div className="empty-state">Loading trace from the tracing backend…</div>}
          {error && <div className="error-state trace-error">{error}<button onClick={loadTrace} disabled={loading}>Retry</button></div>}
          {trace && (
            <>
              <div className="trace-summary">
                <div><span>Duration</span><strong>{formatDuration(trace.durationMs)}</strong></div>
                <div><span>Spans</span><strong>{trace.spans.length}</strong></div>
                <div><span>Started</span><strong>{new Date(trace.startTime).toLocaleString()}</strong></div>
              </div>
              <div className="trace-legend"><span>Span hierarchy</span><span>Execution timeline</span><span>Duration</span></div>
              <div className="trace-span-list">{spanTree.length ? spanTree.map((span) => renderSpan(span)) : <div className="empty-state">The trace contains no spans.</div>}</div>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
