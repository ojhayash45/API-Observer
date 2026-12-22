import { useState, useEffect } from "react";
import axios from "axios";
import TraceViewer from "./TraceViewer";

export default function AdvancedApiBuilder({ selectedRequest }) {
  const [method, setMethod] = useState("GET");
  const [url, setUrl] = useState("");
  const [activeTab, setActiveTab] = useState("params");

  const [params, setParams] = useState([{ key: "", value: "" }]);
  const [headers, setHeaders] = useState([{ key: "", value: "" }]);
  const [body, setBody] = useState("");

  const [response, setResponse] = useState(null);
  const [meta, setMeta] = useState({ status: "", time: "" });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [traceOpen, setTraceOpen] = useState(false);

  const env = {
    ...(process.env.REACT_APP_BASE_URL ? { base_url: process.env.REACT_APP_BASE_URL } : {})
  };

  // 🔥 LOAD SELECTED REQUEST (IMPORTANT)
  useEffect(() => {
    if (selectedRequest) {
      setMethod(selectedRequest.method || "GET");
      setUrl(selectedRequest.url || "");

      setParams(
        Object.entries(selectedRequest.queryParams || {}).map(([k, v]) => ({
          key: k,
          value: v,
        }))
      );

      setHeaders(
        Object.entries(selectedRequest.headers || {}).map(([k, v]) => ({
          key: k,
          value: v,
        }))
      );

      setBody(
        selectedRequest.body
          ? JSON.stringify(selectedRequest.body, null, 2)
          : ""
      );
    }
  }, [selectedRequest]);

  // 🔥 Replace {{variables}}
  const resolveUrl = () => {
    let finalUrl = url;
    Object.keys(env).forEach((key) => {
      finalUrl = finalUrl.replace(`{{${key}}}`, env[key]);
    });
    return finalUrl;
  };

  // 🔥 Convert array → object
  const buildObject = (arr) => {
    const obj = {};
    arr.forEach(({ key, value }) => {
      if (key) obj[key] = value;
    });
    return obj;
  };

  const sendRequest = async () => {
    setError("");
    setResponse(null);
    setTraceOpen(false);

    try {
      const targetUrl = resolveUrl();
      new URL(targetUrl);
      const parsedBody = body ? JSON.parse(body) : undefined;
      setLoading(true);

      const res = await axios.post(
        `${process.env.REACT_APP_API_URL || "http://localhost:3000"}/api/requests/execute`,
        {
          method,
          url: targetUrl,
          headers: buildObject(headers),
          queryParams: buildObject(params),
          body: parsedBody,
        }
      );

      setMeta({ status: res.data.status, time: res.data.responseTime });
      setResponse(res.data);
    } catch (err) {
      const message = err.response?.data?.error || err.message;
      setError(message);
      setResponse(err.response?.data || null);
      if (err.response?.data) {
        setMeta({ status: err.response.data.status ?? null, time: err.response.data.responseTime ?? null });
      }
    } finally {
      setLoading(false);
    }
  };

  // 🚀 SAVE TO COLLECTION
  
// SAVE TO COLLECTION
const saveRequest = async () => {
  try {
    const collectionId = prompt("Enter Collection ID");

    if (!collectionId) {
      alert("Collection ID is required");
      return;
    }

    await axios.post(
      `${process.env.REACT_APP_API_URL || "http://localhost:3000"}/api/requests/save/${collectionId}`,
      {
        name: url,
        method,
        url,
        headers: buildObject(headers),
        queryParams: buildObject(params),
        body: body ? JSON.parse(body) : {}
      }
    );

    alert("Saved to collection 🚀");

  } catch (err) {
    console.error("Save error:", err);
    alert(err.response?.data?.error || err.message || "Error saving request");
  }
};


  // ➕ Add row
  const addRow = (setter, state) => {
    setter([...state, { key: "", value: "" }]);
  };

  // ✏️ Update row
  const updateRow = (index, field, value, state, setter) => {
    const updated = [...state];
    updated[index][field] = value;
    setter(updated);
  };

  return (
    <div className="bg-gray-900 text-white p-5 rounded-xl shadow-xl mb-5">

      <h2 className="text-xl font-bold mb-4">Advanced API Builder</h2>

      {/* METHOD + URL */}
      <div className="flex gap-3 mb-4">
        <select
          value={method}
          onChange={(e) => setMethod(e.target.value)}
          className="bg-gray-800 p-2 rounded"
        >
          <option>GET</option>
          <option>POST</option>
          <option>PUT</option>
          <option>PATCH</option>
          <option>DELETE</option>
        </select>

        <input
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="Enter the API URL"
          className="flex-1 bg-gray-800 p-2 rounded"
        />

        <button
          onClick={sendRequest}
          disabled={loading}
          className="bg-blue-500 px-5 rounded disabled:opacity-60"
        >
          {loading ? "Sending..." : "Send"}
        </button>

        <button
          onClick={saveRequest}
          className="bg-green-500 px-5 rounded"
        >
          Save
        </button>
      </div>

      {/* TABS */}
      <div className="flex gap-4 mb-3">
        {["params", "headers", "body"].map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-3 py-1 rounded ${
              activeTab === tab ? "bg-blue-500" : "bg-gray-700"
            }`}
          >
            {tab.toUpperCase()}
          </button>
        ))}
      </div>

      {/* PARAMS / HEADERS */}
      {(activeTab === "params" || activeTab === "headers") && (
        <div>
          {(activeTab === "params" ? params : headers).map((row, i) => (
            <div key={i} className="flex gap-2 mb-2">
              <input
                placeholder="Key"
                value={row.key}
                onChange={(e) =>
                  updateRow(
                    i,
                    "key",
                    e.target.value,
                    activeTab === "params" ? params : headers,
                    activeTab === "params" ? setParams : setHeaders
                  )
                }
                className="bg-gray-800 p-2 rounded w-1/2"
              />
              <input
                placeholder="Value"
                value={row.value}
                onChange={(e) =>
                  updateRow(
                    i,
                    "value",
                    e.target.value,
                    activeTab === "params" ? params : headers,
                    activeTab === "params" ? setParams : setHeaders
                  )
                }
                className="bg-gray-800 p-2 rounded w-1/2"
              />
            </div>
          ))}

          <button
            onClick={() =>
              addRow(
                activeTab === "params" ? setParams : setHeaders,
                activeTab === "params" ? params : headers
              )
            }
            className="text-blue-400"
          >
            + Add
          </button>
        </div>
      )}

      {/* BODY */}
      {activeTab === "body" && (
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder='Enter a JSON request body'
          className="w-full bg-gray-800 p-2 rounded"
          rows={5}
        />
      )}

      {error && <div className="error-state mt-4">{error}</div>}

      {/* RESPONSE META */}
      <div className="mt-4 flex gap-4">
        {response && meta.status != null && <span>Status: {meta.status}</span>}
        {response && Number.isFinite(meta.time) && <span>Time: {meta.time} ms</span>}
        {response?.traceId && <button className="trace-action" onClick={() => setTraceOpen(true)}>Trace API</button>}
      </div>

      {/* RESPONSE */}
      <div className="bg-black p-3 mt-3 rounded text-green-400 text-sm max-h-60 overflow-auto">
        {response
          ? JSON.stringify(response, null, 2)
          : "Response will appear here"}
      </div>
      {traceOpen && <TraceViewer traceId={response.traceId} onClose={() => setTraceOpen(false)} />}

      <section className="flow-diagram-panel" aria-labelledby="full-flow-title">
        <div className="section-heading">
          <div>
            <p className="eyebrow">System architecture</p>
            <h2 id="full-flow-title">Full API execution workflow</h2>
          </div>
          <a className="secondary-button" href="/full-api-flow.svg" target="_blank" rel="noreferrer">
            Open image
          </a>
        </div>
        <p className="flow-diagram-hint">Scroll horizontally to view the complete workflow.</p>
        <div className="flow-diagram-viewport" aria-label="Scrollable API execution workflow diagram" tabIndex={0}>
          <img
            className="full-flow-image"
            src="/full-api-flow.svg"
            alt="Diagram showing the complete API request flow from the React builder to the external API and observability services"
          />
        </div>
      </section>
    </div>
  );
}