import Link from "next/link";
import { getManagerDashboardData } from "@/lib/dashboard";
import { requireManager } from "@/lib/auth-helpers";

export const dynamic = "force-dynamic";

export default async function ManagerPage() {
  const manager = await requireManager();
  const reports = await getManagerDashboardData(manager.id);

  return (
    <div className="stack">
      <header className="page-header">
        <div>
          <div className="badge info">Manager dashboard</div>
          <h1>Direct reports</h1>
          <p>Review shared evidence, monitor progress, and drill into employee details.</p>
        </div>
      </header>

      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>Employee</th>
              <th>Current level</th>
              <th>Target level</th>
              <th>Coverage</th>
              <th>Validated</th>
              <th>Challenged</th>
              <th>Refused</th>
              <th>Last activity</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {reports.length === 0 ? (
              <tr>
                <td colSpan={9} className="muted">
                  No direct reports assigned yet.
                </td>
              </tr>
            ) : (
              reports.map((entry) => (
                <tr key={entry.report.id}>
                  <td>
                    <strong>{entry.report.name ?? entry.report.email}</strong>
                    <div className="muted">{entry.report.email}</div>
                  </td>
                  <td>{entry.report.currentLevel?.name ?? "—"}</td>
                  <td>{entry.report.targetLevel?.name ?? "—"}</td>
                  <td>{entry.coverage}%</td>
                  <td>{entry.validated}%</td>
                  <td>{entry.challengedCount}</td>
                  <td>{entry.refusedCount}</td>
                  <td>{entry.lastActivityAt ? entry.lastActivityAt.toLocaleDateString() : "—"}</td>
                  <td>
                    <Link className="button-secondary" href={`/manager/employees/${entry.report.id}`}>
                      Open
                    </Link>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
