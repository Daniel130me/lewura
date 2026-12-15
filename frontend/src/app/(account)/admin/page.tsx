import { AdminDashboard } from "@/components/admin-dashboard";

export default function AdminPage() {
  return (
    <div className="mx-auto max-w-7xl px-5 py-12 sm:px-8">
      <p className="text-sm font-semibold text-brand">Restricted workspace</p>
      <h1 className="mt-2 font-display text-5xl font-semibold tracking-tight">
        Platform administration
      </h1>
      <p className="mb-10 mt-3 text-muted">
        Commission settings and agent account controls.
      </p>
      <AdminDashboard />
    </div>
  );
}
