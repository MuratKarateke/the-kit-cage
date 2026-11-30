import { useEffect, useState } from "react";
import {
  Package,
  Database,
  Server,
  Monitor,
  CheckCircle,
  XCircle,
  RefreshCw,
} from "lucide-react";

import { api } from "./services/api";

function App() {
  const [backend, setBackend] = useState("checking");
  const [database, setDatabase] = useState("checking");

  async function checkHealth() {
    setBackend("checking");
    setDatabase("checking");

    try {
      const response = await api.get("/health");

      setBackend(response.data.backend);
      setDatabase(response.data.database);
    } catch (error: unknown) {
      if (
        typeof error === "object" &&
        error !== null &&
        "response" in error
      ) {
        setBackend("connected");
        setDatabase("disconnected");
      } else {
        setBackend("disconnected");
        setDatabase("unknown");
      }
    }
  }

  useEffect(() => {
    void checkHealth();
  }, []);

  const services = [
    {
      name: "Frontend",
      status: "connected",
      icon: Monitor,
    },
    {
      name: "Backend",
      status: backend,
      icon: Server,
    },
    {
      name: "Database",
      status: database,
      icon: Database,
    },
  ];

  return (
    <main className="min-h-screen flex items-center justify-center p-6">
      <div className="w-full max-w-2xl bg-white rounded-2xl shadow-lg p-8">

        <div className="flex items-center gap-4 mb-8">
          <div className="bg-slate-900 text-white p-4 rounded-xl">
            <Package size={32} />
          </div>

          <div>
            <h1 className="text-3xl font-bold">
              THE KIT CAGE
            </h1>

            <p className="text-slate-500">
              Equipment Loan and Reservation System
            </p>
          </div>
        </div>

        <div className="flex justify-between items-center mb-4">
          <h2 className="text-xl font-semibold">
            System Status
          </h2>

          <button
            onClick={() => void checkHealth()}
            className="flex items-center gap-2 bg-slate-900 text-white px-4 py-2 rounded-lg cursor-pointer"
          >
            <RefreshCw size={16} />
            Refresh
          </button>
        </div>

        <div className="space-y-3">
          {services.map((service) => {
            const Icon = service.icon;
            const connected =
              service.status === "connected";

            return (
              <div
                key={service.name}
                className="flex items-center justify-between border border-slate-200 rounded-xl p-4"
              >
                <div className="flex items-center gap-3">
                  <Icon size={22} />
                  <span>{service.name}</span>
                </div>

                <div
                  className={`flex items-center gap-2 ${
                    connected
                      ? "text-green-600"
                      : service.status === "checking"
                        ? "text-slate-500"
                        : "text-red-600"
                  }`}
                >
                  {connected ? (
                    <CheckCircle size={20} />
                  ) : service.status === "checking" ? (
                    <span>...</span>
                  ) : (
                    <XCircle size={20} />
                  )}

                  {service.status}
                </div>
              </div>
            );
          })}
        </div>

        <p className="text-sm text-slate-400 mt-8">
          Advanced Web Programming — Project 13
        </p>

      </div>
    </main>
  );
}

export default App;
