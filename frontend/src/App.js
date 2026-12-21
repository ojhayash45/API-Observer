import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import Layout from "./components/Layout";
import Dashboard from "./components/Dashboard";
import AdvancedApiBuilder from "./components/AdvancedApiBuilder";
import RequestHistory from "./components/RequestHistory";
import HomePage from "./components/HomePage";

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/login" element={<Navigate to="/dashboard" replace />} />
        <Route path="/register" element={<Navigate to="/builder" replace />} />
        <Route path="/dashboard" element={<Layout><Dashboard /></Layout>} />
        <Route path="/builder" element={<Layout><AdvancedApiBuilder /></Layout>} />
        <Route path="/history" element={<Layout><RequestHistory /></Layout>} />
        <Route path="/metrics" element={<Layout><Dashboard /></Layout>} />
        <Route path="/tracing" element={<Layout><RequestHistory traceOnly /></Layout>} />
        <Route path="/settings" element={<Layout><div className="panel"><h2>Settings</h2><p>Backend: http://localhost:3000</p><p>Prometheus: http://localhost:9090</p><p>Grafana: http://localhost:3002</p><p>Tracing: Jaeger is queried internally by the backend.</p></div></Layout>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;