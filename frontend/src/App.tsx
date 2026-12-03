import { useEffect, useState } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
} from "react-router-dom";
import axios from "axios";

import Login from "./pages/auth/Login";
import Dashboard from "./pages/Dashboard";

import { api } from "./services/api";
import type { User } from "./types/auth";

function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [connectionError, setConnectionError] = useState(false);

  useEffect(() => {
    let active = true;

    api.get<{ user: User }>("/auth/me")
      .then((response) => {
        if (active) setUser(response.data.user);
      })
      .catch((error) => {
        if (!active) return;

        if (
          axios.isAxiosError(error) &&
          error.response?.status === 401
        ) {
          setUser(null);
        } else {
          setConnectionError(true);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <main className="min-h-screen flex items-center justify-center">
        Checking session...
      </main>
    );
  }

  if (connectionError) {
    return (
      <main className="min-h-screen flex flex-col gap-4 items-center justify-center">
        <p>Unable to connect to the server.</p>

        <button
          onClick={() => window.location.reload()}
          className="bg-slate-900 text-white px-5 py-2 rounded-lg"
        >
          Retry
        </button>
      </main>
    );
  }

  return (
    <BrowserRouter>

      <Routes>

        <Route
          path="/login"
          element={
            user
              ? <Navigate to="/dashboard" replace />
              : <Login onLogin={setUser} />
          }
        />

        <Route
          path="/dashboard"
          element={
            user
              ? (
                <Dashboard
                  user={user}
                  onLogout={() => setUser(null)}
                />
              )
              : <Navigate to="/login" replace />
          }
        />

        <Route
          path="*"
          element={
            <Navigate
              to={user ? "/dashboard" : "/login"}
              replace
            />
          }
        />

      </Routes>

    </BrowserRouter>
  );
}

export default App;
