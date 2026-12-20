import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import Layout from "./components/Layout";
import Dashboard from "./components/Dashboard";
import AdvancedApiBuilder from "./components/AdvancedApiBuilder";
import RequestHistory from "./components/RequestHistory";

function App() {
  return (
    <BrowserRouter>
      <Layout>
        <Routes>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/builder" element={<AdvancedApiBuilder />} />
          <Route path="/history" element={<RequestHistory />} />
          <Route path="/metrics" element={<Dashboard />} />
          <Route path="/tracing" element={<RequestHistory traceOnly />} />
          <Route path="/settings" element={<div className="panel"><h2>Settings</h2><p>Backend: http://localhost:3000</p><p>Prometheus: http://localhost:9090</p><p>Grafana: http://localhost:3002</p><p>Tracing: Jaeger is queried internally by the backend.</p></div>} />
        </Routes>
      </Layout>
    </BrowserRouter>
  );
}

export default App;