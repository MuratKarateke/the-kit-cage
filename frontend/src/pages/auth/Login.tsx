import { useState } from "react";
import type { FormEvent } from "react";
import axios from "axios";
import {
  Package,
  UserRound,
  LockKeyhole,
  ArrowRight,
  Eye,
  EyeOff,
} from "lucide-react";

import { api } from "../../services/api";
import type { User } from "../../types/auth";

interface Props {
  onLogin: (user: User) => void;
}

export default function Login({ onLogin }: Props) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError("");

    try {
      const response = await api.post<{ user: User }>(
        "/auth/login",
        { username, password }
      );

      onLogin(response.data.user);
    } catch (err) {
      setError(
        axios.isAxiosError(err)
          ? err.response?.data?.message || "Connection failed."
          : "An unexpected error occurred."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen grid lg:grid-cols-2">

      <section className="hidden lg:flex flex-col justify-between bg-slate-950 text-white p-16">

        <div className="flex items-center gap-3">
          <Package size={32} />
          <span className="text-xl font-bold tracking-widest">
            THE KIT CAGE
          </span>
        </div>

        <div>
          <p className="text-sky-400 text-sm tracking-widest mb-6">
            EQUIPMENT MANAGEMENT PLATFORM
          </p>

          <h1 className="text-6xl font-bold leading-tight">
            The right equipment.
            <br />
            At the right time.
          </h1>

          <p className="text-slate-400 text-lg mt-8 max-w-lg">
            Reserve equipment, manage loans and track
            every asset from one secure platform.
          </p>
        </div>

        <p className="text-slate-500 text-sm">
          Advanced Web Programming — Project 13
        </p>

      </section>

      <section className="flex items-center justify-center bg-slate-50 p-8">

        <div className="w-full max-w-md">

          <div className="bg-slate-950 text-white rounded-2xl w-14 h-14 flex items-center justify-center mb-8">
            <Package size={28} />
          </div>

          <h2 className="text-3xl font-bold text-slate-900">
            Welcome back
          </h2>

          <p className="text-slate-500 mt-2 mb-8">
            Sign in to your Kit Cage account.
          </p>

          <form onSubmit={submit} className="space-y-5">

            <div>
              <label htmlFor="username" className="block font-medium text-sm mb-2">
                Username
              </label>

              <div className="relative">
                <UserRound
                  size={18}
                  className="absolute left-4 top-4 text-slate-400"
                />

                <input
                  id="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  autoComplete="username"
                  maxLength={80}
                  placeholder="Enter your username"
                  required
                  className="w-full border border-slate-300 bg-white rounded-xl p-3 pl-11 outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>
            </div>

            <div>
              <label htmlFor="password" className="block font-medium text-sm mb-2">
                Password
              </label>

              <div className="relative">
                <LockKeyhole
                  size={18}
                  className="absolute left-4 top-4 text-slate-400"
                />

                <input
                  id="password"
                  type={visible ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  required
                  className="w-full border border-slate-300 bg-white rounded-xl p-3 pl-11 pr-12 outline-none focus:ring-2 focus:ring-sky-500"
                />

                <button
                  type="button"
                  aria-label={visible ? "Hide password" : "Show password"}
                  onClick={() => setVisible(!visible)}
                  className="absolute right-4 top-4 text-slate-500 cursor-pointer"
                >
                  {visible ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            {error && (
              <div role="alert" className="bg-red-50 text-red-700 border border-red-200 rounded-xl p-3 text-sm">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-3 bg-slate-950 text-white rounded-xl py-4 font-semibold hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
            >
              {loading ? "Signing in..." : "Sign in"}
              <ArrowRight size={18} />
            </button>

          </form>

          <p className="text-center text-slate-400 text-sm mt-8">
            Kit Cage Equipment Management System
          </p>

        </div>
      </section>

    </main>
  );
}
