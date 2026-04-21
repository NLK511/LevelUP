import Link from "next/link";
import { auth } from "@/auth";
import { logoutAction } from "@/app/actions";
import { prisma } from "@/lib/prisma";

export async function AppNav() {
  const session = await auth();

  if (!session?.user?.id) {
    return null;
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    include: { directReports: { select: { id: true } } },
  });

  if (!user) return null;

  const isManager = user.directReports.length > 0 || user.isAdmin;

  return (
    <nav className="navbar">
      <div>
        <Link href="/dashboard" className="brand">
          LevelUP · Agile Lab
        </Link>
        <p className="helper">Career growth tracking for employees, managers, and admins.</p>
      </div>
      <div className="nav-links">
        <Link className="nav-link" href="/dashboard">
          Employee
        </Link>
        {isManager ? (
          <Link className="nav-link" href="/manager">
            Manager
          </Link>
        ) : null}
        {user.isAdmin ? (
          <>
            <Link className="nav-link" href="/admin/ladder">
              Ladder
            </Link>
            <Link className="nav-link" href="/admin/users">
              Users
            </Link>
            <Link className="nav-link" href="/admin/exports">
              Exports
            </Link>
          </>
        ) : null}
        <form action={logoutAction}>
          <button className="button-secondary" type="submit">
            Sign out
          </button>
        </form>
      </div>
    </nav>
  );
}
