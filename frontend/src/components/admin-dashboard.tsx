"use client";

import { useEffect, useState } from "react";
import { EmptyState } from "@/components/empty-state";
import { formatNaira } from "@/components/listing-card";
import { browserApi, postJson } from "@/lib/browser-api";

type Settings = { platformCommissionPct: number; agentCommissionPct: number };
type Agent = {
  id: string;
  code: string;
  status: string;
  name: string;
  email: string;
  listings: number;
  clicks: number;
  bookingsDriven: number;
  lifetimeKobo: number;
};

export function AdminDashboard() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function load() {
    try {
      const [current, result] = await Promise.all([
        browserApi<Settings>("/api/admin/settings"),
        browserApi<{ items: Agent[] }>("/api/admin/agents"),
      ]);
      setSettings(current);
      setAgents(result.items);
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "This admin workspace is unavailable.",
      );
    }
  }
  useEffect(() => {
    void load();
  }, []);

  async function save(formData: FormData) {
    try {
      const result = await browserApi<Settings>("/api/admin/settings", {
        method: "PUT",
        body: JSON.stringify({
          platformCommissionPct: Number(formData.get("platformCommissionPct")),
          agentCommissionPct: Number(formData.get("agentCommissionPct")),
        }),
      });
      setSettings(result);
      setMessage("Commission settings saved.");
    } catch (caught) {
      setMessage(
        caught instanceof Error ? caught.message : "Could not save settings.",
      );
    }
  }
  async function changeStatus(agent: Agent) {
    await postJson(
      `/api/admin/agents/${encodeURIComponent(agent.id)}/${agent.status === "ACTIVE" ? "suspend" : "activate"}`,
    );
    await load();
  }

  if (error)
    return (
      <EmptyState
        title="Admin access required"
        message={error}
        actionHref="/login?next=/admin"
        actionLabel="Sign in as admin"
      />
    );
  if (!settings)
    return <div className="h-52 animate-pulse rounded-3xl bg-white" />;
  return (
    <>
      <form
        action={save}
        className="grid gap-5 rounded-3xl bg-white p-6 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
      >
        <label className="text-sm font-semibold">
          Platform commission %
          <input
            className="mt-2 block w-full rounded-xl border border-line px-4 py-3 font-normal"
            defaultValue={settings.platformCommissionPct}
            max="60"
            min="0"
            name="platformCommissionPct"
            type="number"
          />
        </label>
        <label className="text-sm font-semibold">
          Agent commission %
          <input
            className="mt-2 block w-full rounded-xl border border-line px-4 py-3 font-normal"
            defaultValue={settings.agentCommissionPct}
            max="60"
            min="0"
            name="agentCommissionPct"
            type="number"
          />
        </label>
        <button
          className="rounded-xl bg-brand px-5 py-3 text-sm font-semibold text-white"
          type="submit"
        >
          Save settings
        </button>
        {message ? (
          <p className="text-sm text-muted sm:col-span-3">{message}</p>
        ) : null}
      </form>
      <h2 className="mt-12 text-2xl font-semibold">Agents</h2>
      <div className="mt-5 overflow-x-auto rounded-2xl bg-white">
        <table className="w-full min-w-[48rem] text-left text-sm">
          <thead className="border-b border-line text-muted">
            <tr>
              <th className="p-4">Agent</th>
              <th className="p-4">Code</th>
              <th className="p-4">Listings</th>
              <th className="p-4">Clicks</th>
              <th className="p-4">Lifetime</th>
              <th className="p-4">Status</th>
            </tr>
          </thead>
          <tbody>
            {agents.map((agent) => (
              <tr className="border-b border-line last:border-0" key={agent.id}>
                <td className="p-4">
                  <strong>{agent.name || "Unnamed agent"}</strong>
                  <br />
                  <span className="text-xs text-muted">{agent.email}</span>
                </td>
                <td className="p-4 font-mono">{agent.code}</td>
                <td className="p-4 tabular-nums">{agent.listings}</td>
                <td className="p-4 tabular-nums">{agent.clicks}</td>
                <td className="p-4">{formatNaira(agent.lifetimeKobo / 100)}</td>
                <td className="p-4">
                  <button
                    className={`rounded-lg px-3 py-2 text-xs font-semibold ${agent.status === "ACTIVE" ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"}`}
                    onClick={() => void changeStatus(agent)}
                    type="button"
                  >
                    {agent.status}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
