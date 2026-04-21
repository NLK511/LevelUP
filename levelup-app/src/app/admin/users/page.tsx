import { updateUserAssignmentAction } from "@/app/actions";
import { requireAdmin } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function AdminUsersPage() {
  await requireAdmin();

  const [users, paths, levels, managers] = await Promise.all([
    prisma.user.findMany({
      include: {
        assignedPath: true,
        currentLevel: true,
        targetLevel: true,
        manager: true,
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.careerPath.findMany({ orderBy: { name: "asc" } }),
    prisma.level.findMany({ orderBy: { name: "asc" } }),
    prisma.user.findMany({ select: { id: true, name: true, email: true }, orderBy: { name: "asc" } }),
  ]);

  return (
    <div className="stack">
      <header className="page-header">
        <div>
          <div className="badge info">Admin</div>
          <h1>User assignments</h1>
          <p>Assign users to paths, levels, managers, and admin status.</p>
        </div>
      </header>

      <div className="list">
        {users.map((user) => (
          <div className="panel stack" key={user.id}>
            <div>
              <strong>{user.name ?? user.email}</strong>
              <p className="muted">{user.email}</p>
            </div>
            <form action={updateUserAssignmentAction} className="form-grid">
              <input type="hidden" name="userId" value={user.id} />
              <div className="field">
                <label>Path</label>
                <select className="select" name="assignedPathId" defaultValue={user.assignedPathId ?? ""}>
                  <option value="">Unassigned</option>
                  {paths.map((path) => (
                    <option key={path.id} value={path.id}>{path.name}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>Current level</label>
                <select className="select" name="currentLevelId" defaultValue={user.currentLevelId ?? ""}>
                  <option value="">Unassigned</option>
                  {levels.map((level) => (
                    <option key={level.id} value={level.id}>{level.name}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>Target level</label>
                <select className="select" name="targetLevelId" defaultValue={user.targetLevelId ?? ""}>
                  <option value="">Auto / none</option>
                  {levels.map((level) => (
                    <option key={level.id} value={level.id}>{level.name}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>Manager</label>
                <select className="select" name="managerId" defaultValue={user.managerId ?? ""}>
                  <option value="">Unassigned</option>
                  {managers.filter((manager) => manager.id !== user.id).map((manager) => (
                    <option key={manager.id} value={manager.id}>{manager.name ?? manager.email}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>
                  <input type="checkbox" name="isAdmin" defaultChecked={user.isAdmin} /> Admin
                </label>
              </div>
              <div className="field" style={{ alignSelf: "end" }}>
                <button className="button" type="submit">Save</button>
              </div>
            </form>
          </div>
        ))}
      </div>
    </div>
  );
}
