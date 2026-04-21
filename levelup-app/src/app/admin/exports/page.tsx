import Link from "next/link";
import { requireAdmin } from "@/lib/auth-helpers";

const exportTypes = [
  { slug: "users", label: "Users" },
  { slug: "ladder", label: "Ladder structure" },
  { slug: "evidence", label: "Evidence records" },
  { slug: "reviews", label: "Review records" },
  { slug: "progress", label: "Progress summary" },
];

export default async function AdminExportsPage() {
  await requireAdmin();

  return (
    <div className="stack">
      <header className="page-header">
        <div>
          <div className="badge info">Admin</div>
          <h1>CSV exports</h1>
          <p>Download operational data as CSV files.</p>
        </div>
      </header>

      <div className="card-grid">
        {exportTypes.map((item) => (
          <div className="panel stack" key={item.slug}>
            <h2 className="section-title">{item.label}</h2>
            <p className="muted">Download a CSV export for {item.label.toLowerCase()}.</p>
            <Link className="button" href={`/admin/exports/${item.slug}`}>
              Download CSV
            </Link>
          </div>
        ))}
      </div>
    </div>
  );
}
