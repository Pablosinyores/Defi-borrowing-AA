import { Routes, Route, Navigate } from "react-router-dom";
import useAuth from "./hooks/useAuth";
import Layout from "./components/Layout";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Deposit from "./pages/Deposit";
import Borrow from "./pages/Borrow";
import Positions from "./pages/Positions";

function ProtectedRoute({ children, auth }) {
  if (!auth.ready) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-gray-950 gap-4">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-500" />
        <p className="text-gray-400 text-sm">Connecting to Privy...</p>
      </div>
    );
  }
  if (!auth.authenticated) {
    return <Navigate to="/login" replace />;
  }
  if (auth.loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-gray-950 gap-4 relative">
        <div className="fixed inset-0 bg-gray-950/90 backdrop-blur-md z-50" />
        <div className="relative z-50 flex flex-col items-center gap-4">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-500" />
          <p className="text-gray-300 text-sm font-medium">Setting up your account...</p>
          <p className="text-gray-500 text-xs">Creating wallet and syncing data</p>
        </div>
      </div>
    );
  }
  return children;
}

export default function App() {
  const auth = useAuth();

  return (
    <Routes>
      <Route
        path="/login"
        element={
          auth.authenticated ? <Navigate to="/" replace /> : <Login auth={auth} />
        }
      />
      <Route
        element={
          <ProtectedRoute auth={auth}>
            <Layout auth={auth} />
          </ProtectedRoute>
        }
      >
        <Route path="/" element={<Dashboard auth={auth} />} />
        <Route path="/deposit" element={<Deposit auth={auth} />} />
        <Route path="/borrow" element={<Borrow auth={auth} />} />
        <Route path="/positions" element={<Positions auth={auth} />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
