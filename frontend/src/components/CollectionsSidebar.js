import { useEffect, useState } from "react";
import axios from "axios";

export default function CollectionsSidebar({ onSelect }) {
  const [collections, setCollections] = useState([]);
  const [expanded, setExpanded] = useState({});
  const [requests, setRequests] = useState({});
  const [name, setName] = useState("");

  // 🔥 Fetch collections
  const fetchCollections = async () => {
    const res = await axios.get(`${process.env.REACT_APP_API_URL || "http://localhost:3000"}/api/collections`);
    setCollections(res.data);
  };

  useEffect(() => {
    fetchCollections();
  }, []);

  // 🔥 Fetch requests for collection
  const loadRequests = async (collectionId) => {
    if (requests[collectionId]) return;

    const res = await axios.get(
      `${process.env.REACT_APP_API_URL || "http://localhost:3000"}/api/collections/${collectionId}/requests`
    );

    setRequests((prev) => ({
      ...prev,
      [collectionId]: res.data,
    }));
  };

  const toggleCollection = async (id) => {
    setExpanded((prev) => ({ ...prev, [id]: !prev[id] }));
    await loadRequests(id);
  };

  const createCollection = async () => {
    await axios.post(`${process.env.REACT_APP_API_URL || "http://localhost:3000"}/api/collections`, { name });
    setName("");
    fetchCollections();
  };

  return (
    <div className="bg-gray-900 text-white h-screen p-4 overflow-auto">
      <h2 className="text-lg font-bold mb-4">📂 Collections</h2>

      {/* CREATE */}
      <div className="flex gap-2 mb-4">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="New collection"
          className="bg-gray-800 p-2 rounded w-full"
        />
        <button
          onClick={createCollection}
          className="bg-blue-500 px-3 rounded"
        >
          +
        </button>
      </div>

      {/* LIST */}
      {collections.map((col) => (
        <div key={col._id} className="mb-3">
          <div
            onClick={() => toggleCollection(col._id)}
            className="cursor-pointer font-semibold hover:text-blue-400"
          >
            📁 {col.name}
          </div>

          {/* REQUESTS */}
          {expanded[col._id] &&
            requests[col._id]?.map((req) => (
              <div
                key={req._id}
                onClick={() => onSelect(req)}
                className="ml-4 text-sm cursor-pointer hover:text-green-400"
              >
                {req.method} {req.url}
              </div>
            ))}
        </div>
      ))}
    </div>
  );
}