import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import Layout from "./components/Layout";
import Dashboard from "./components/Dashboard";
import AdvancedApiBuilder from "./components/AdvancedApiBuilder";
import RequestHistory from "./components/RequestHistory";
import HomePage from "./components/HomePage";
import AuthPage from "./components/AuthPage";
import { AuthProvider, useAuth } from "./context/AuthContext";

function ProtectedPage({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <main className="auth-loading">Checking your session…</main>;
  }
  if (!user) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }
  return children;
}

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/login" element={<AuthPage mode="login" />} />
          <Route path="/register" element={<AuthPage mode="register" />} />
          <Route path="/dashboard" element={<ProtectedPage><Layout><Dashboard /></Layout></ProtectedPage>} />
          <Route path="/builder" element={<ProtectedPage><Layout><AdvancedApiBuilder /></Layout></ProtectedPage>} />
          <Route path="/history" element={<ProtectedPage><Layout><RequestHistory /></Layout></ProtectedPage>} />
          <Route path="/metrics" element={<ProtectedPage><Layout><Dashboard /></Layout></ProtectedPage>} />
          <Route path="/tracing" element={<ProtectedPage><Layout><RequestHistory traceOnly /></Layout></ProtectedPage>} />
          <Route path="/settings" element={<ProtectedPage><Layout><div className="panel"><h2>Settings</h2><p>Backend: http://localhost:3000</p><p>Prometheus: http://localhost:9090</p><p>Grafana: http://localhost:3002</p><p>Tracing: Jaeger is queried internally by the backend.</p></div></Layout></ProtectedPage>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;