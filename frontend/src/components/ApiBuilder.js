import { useState } from "react";
import axios from "axios";

export default function ApiBuilder() {
  const [method, setMethod] = useState("GET");
  const [url, setUrl] = useState("");
  const [body, setBody] = useState("");
  const [response, setResponse] = useState(null);
  const [loading, setLoading] = useState(false);

  const sendRequest = async () => {
    setLoading(true);
    try {
      const res = await axios({
        method,
        url,
        data: body ? JSON.parse(body) : {},
      });

      setResponse(res.data);
    } catch (err) {
      setResponse(err.message);
    }
    setLoading(false);
  };

  return (
    <div className="bg-gray-800 p-5 rounded-xl shadow-lg mb-5">
      <h2 className="text-lg font-bold mb-4"> API Builder</h2>

      {/* METHOD + URL */}
      <div className="flex gap-3 mb-3">
        <select
          value={method}
          onChange={(e) => setMethod(e.target.value)}
          className="bg-gray-700 p-2 rounded"
        >
          <option>GET</option>
          <option>POST</option>
          <option>PUT</option>
          <option>DELETE</option>
        </select>

        <input
          type="text"
          placeholder="Enter API URL"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          className="flex-1 bg-gray-700 p-2 rounded"
        />

        <button
          onClick={sendRequest}
          className="bg-blue-500 px-4 py-2 rounded"
        >
          {loading ? "Sending..." : "Send"}
        </button>
      </div>

      {/* BODY */}
      <textarea
        placeholder='JSON Body (for POST/PUT)'
        value={body}
        onChange={(e) => setBody(e.target.value)}
        className="w-full bg-gray-700 p-2 rounded mb-3"
        rows={4}
      />

      {/* RESPONSE */}
      <div className="bg-black p-3 rounded text-green-400 text-sm overflow-auto max-h-60">
        {response ? JSON.stringify(response, null, 2) : "Response will appear here"}
      </div>
    </div>
  );
}