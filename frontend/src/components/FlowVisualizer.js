import { useEffect, useState } from "react";
import socket from "../services/socket";

export default function FlowVisualizer() {
  const [logs, setLogs] = useState([]);
  const [status, setStatus] = useState("Idle");

  useEffect(() => {
    socket.on("api-started", () => setStatus("Running..."));

    socket.on("api-finished", (data) => {
      setStatus("Completed");
      setLogs((prev) => [data, ...prev]);
    });

    return () => {
      socket.off("api-started");
      socket.off("api-finished");
    };
  }, []);

  return (
    <div className="bg-gray-800 p-5 rounded-xl shadow-lg">
      <h2 className="text-lg font-bold mb-3">⚡ Live API Execution</h2>

      <p className="mb-3">
        Status: <span className="text-blue-400">{status}</span>
      </p>

      {logs.map((log, index) => (
        <div key={index} className="bg-gray-700 p-4 rounded-lg mb-3">
          <p>Status: {log.result.status}</p>
          <p>Time: {log.result.time} ms</p>

          <div className="mt-2">
            {log.steps.map((step, i) => (
              <div key={i} className="flex justify-between text-sm">
                <span>{step.step}</span>
                <span>{step.time} ms</span>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}