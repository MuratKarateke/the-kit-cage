import { useEffect, useState } from "react";
import axios from "axios";
import {
  Package,
  LogOut,
  Clock,
  ClipboardList,
  CheckCircle,
} from "lucide-react";

import { api } from "../services/api";
import type { User } from "../types/auth";

interface Loan {
  id: number;
  code: string;
  item_name: string;
  borrower: string;
  due_at: string;
  status: "active" | "overdue" | "returned";
}

interface Props {
  user: User;
  onLogout: () => void;
}

export default function Dashboard({ user, onLogout }: Props) {
  const [loans, setLoans] = useState<Loan[] | null>(null);
  const [error, setError] = useState("");
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    let active = true;

    api.get<{ loans: Loan[] }>("/loans")
      .then((response) => {
        if (active) setLoans(response.data.loans);
      })
      .catch(() => {
        if (active) setError("Could not load loan records.");
      });

    return () => {
      active = false;
    };
  }, [user.id]);

  async function logout() {
    setLoggingOut(true);
    setError("");

    try {
      await api.post("/auth/logout");
      onLogout();
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.status === 401) {
        onLogout();
      } else {
        setError("Logout failed. Please try again.");
      }
    } finally {
      setLoggingOut(false);
    }
  }

  const roleNames = {
    admin: "Administrator",
    keeper: "Keeper",
    member: "Member",
  };

  const stats = [
    {
      name: "Total Loans",
      value: loans?.length,
      icon: ClipboardList,
    },
    {
      name: "Active Loans",
      value: loans?.filter((l) => l.status === "active").length,
      icon: Package,
    },
    {
      name: "Overdue Loans",
      value: loans?.filter((l) => l.status === "overdue").length,
      icon: Clock,
    },
    {
      name: "Returned Loans",
      value: loans?.filter((l) => l.status === "returned").length,
      icon: CheckCircle,
    },
  ];

  return (
    <main className="min-h-screen bg-slate-100">

      <header className="bg-slate-950 text-white px-6 py-5 flex flex-wrap items-center justify-between gap-4">

        <div className="flex items-center gap-3">
          <Package size={28} />
          <span className="font-bold tracking-wide">
            THE KIT CAGE
          </span>
        </div>

        <div className="flex items-center gap-5">
          <div>
            <div className="font-medium">{user.full_name}</div>
            <div className="text-xs text-slate-400">
              {roleNames[user.role]}
            </div>
          </div>

          <button
            onClick={() => void logout()}
            disabled={loggingOut}
            className="flex items-center gap-2 border border-slate-600 rounded-lg px-4 py-2 cursor-pointer disabled:opacity-50"
          >
            <LogOut size={16} />
            Logout
          </button>
        </div>

      </header>

      <section className="max-w-7xl mx-auto p-6 lg:p-10">

        <p className="text-sm font-medium text-sky-700 mb-2">
          {roleNames[user.role]} Dashboard
        </p>

        <h1 className="text-3xl font-bold">
          Welcome, {user.full_name}
        </h1>

        <p className="text-slate-500 mt-2">
          Your equipment management overview.
        </p>

        {error && (
          <p role="alert" className="mt-4 p-3 rounded-lg bg-red-50 text-red-700">
            {error}
          </p>
        )}

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-8">

          {stats.map((stat) => {
            const Icon = stat.icon;

            return (
              <article
                key={stat.name}
                className="bg-white border border-slate-200 rounded-xl p-5"
              >
                <Icon size={22} className="text-sky-700" />

                <div className="text-slate-500 text-sm mt-4">
                  {stat.name}
                </div>

                <div className="text-3xl font-bold mt-1">
                  {stat.value ?? "—"}
                </div>
              </article>
            );
          })}

        </div>

        <section className="mt-8 bg-white border border-slate-200 rounded-xl p-6">

          <h2 className="text-xl font-bold mb-5">
            {user.role === "member" ? "My Loans" : "All Loans"}
          </h2>

          {loans === null ? (
            <p className="text-slate-500">
              {error ? "Records unavailable." : "Loading..."}
            </p>
          ) : loans.length === 0 ? (
            <p className="text-slate-500">
              No loan records found.
            </p>
          ) : (
            <div className="overflow-x-auto">

              <table className="w-full text-sm text-left">

                <thead className="border-b border-slate-200 text-slate-500">
                  <tr>
                    <th className="p-3">Code</th>
                    <th className="p-3">Equipment</th>
                    <th className="p-3">Borrower</th>
                    <th className="p-3">Due</th>
                    <th className="p-3">Status</th>
                  </tr>
                </thead>

                <tbody>
                  {loans.map((loan) => (
                    <tr key={loan.id} className="border-b border-slate-100">

                      <td className="p-3 font-medium">
                        {loan.code}
                      </td>

                      <td className="p-3">{loan.item_name}</td>
                      <td className="p-3">{loan.borrower}</td>

                      <td className="p-3">
                        {new Date(loan.due_at).toLocaleString(
                          "en-GB",
                          { timeZone: "Europe/Istanbul" }
                        )}
                      </td>

                      <td className={`p-3 font-medium ${
                        loan.status === "overdue"
                          ? "text-red-600"
                          : "text-emerald-700"
                      }`}>
                        {loan.status}
                      </td>

                    </tr>
                  ))}
                </tbody>

              </table>

            </div>
          )}

        </section>

      </section>

    </main>
  );
}
