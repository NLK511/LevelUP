import {
  attachLevelToPathAction,
  createExpectationAction,
  createLevelAction,
  createPathAction,
  createPillarAction,
} from "@/app/actions";
import { requireAdmin } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function AdminLadderPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  await requireAdmin();
  const { error } = await searchParams;

  const [paths, levels, pillars, expectations] = await Promise.all([
    prisma.careerPath.findMany({ include: { pathLevels: { include: { level: true }, orderBy: { sortOrder: "asc" } } }, orderBy: { name: "asc" } }),
    prisma.level.findMany({ orderBy: { name: "asc" } }),
    prisma.pillar.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
    prisma.expectationItem.findMany({ include: { level: true, pillar: true }, orderBy: [{ level: { name: "asc" } }, { pillar: { sortOrder: "asc" } }, { sortOrder: "asc" }] }),
  ]);

  return (
    <div className="stack">
      <header className="page-header">
        <div>
          <div className="badge info">Admin</div>
          <h1>Ladder management</h1>
          <p>Create paths, levels, pillars, path ordering, and expectation items.</p>
        </div>
      </header>

      {error ? <div className="badge danger">{error}</div> : null}

      <div className="card-grid">
        <section className="panel stack">
          <h2 className="section-title">Create career path</h2>
          <form action={createPathAction} className="stack">
            <div className="field">
              <label htmlFor="path-name">Name</label>
              <input className="input" id="path-name" name="name" required />
            </div>
            <div className="field">
              <label htmlFor="path-description">Description</label>
              <textarea className="textarea" id="path-description" name="description" />
            </div>
            <button className="button" type="submit">Create path</button>
          </form>
        </section>

        <section className="panel stack">
          <h2 className="section-title">Create level</h2>
          <form action={createLevelAction} className="stack">
            <div className="field">
              <label htmlFor="level-name">Name</label>
              <input className="input" id="level-name" name="name" required />
            </div>
            <div className="field">
              <label htmlFor="level-description">Description</label>
              <textarea className="textarea" id="level-description" name="description" />
            </div>
            <button className="button" type="submit">Create level</button>
          </form>
        </section>

        <section className="panel stack">
          <h2 className="section-title">Create pillar</h2>
          <form action={createPillarAction} className="stack">
            <div className="field">
              <label htmlFor="pillar-name">Name</label>
              <input className="input" id="pillar-name" name="name" required />
            </div>
            <div className="field">
              <label htmlFor="pillar-description">Description</label>
              <textarea className="textarea" id="pillar-description" name="description" />
            </div>
            <div className="field">
              <label htmlFor="pillar-sortOrder">Sort order</label>
              <input className="input" id="pillar-sortOrder" name="sortOrder" type="number" defaultValue={0} />
            </div>
            <button className="button" type="submit">Create pillar</button>
          </form>
        </section>
      </div>

      <section className="panel stack">
        <h2 className="section-title">Attach level to path</h2>
        <form action={attachLevelToPathAction} className="form-grid">
          <div className="field">
            <label htmlFor="careerPathId">Path</label>
            <select className="select" id="careerPathId" name="careerPathId" required>
              <option value="">Select path</option>
              {paths.map((path) => (
                <option key={path.id} value={path.id}>{path.name}</option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="levelId">Level</label>
            <select className="select" id="levelId" name="levelId" required>
              <option value="">Select level</option>
              {levels.map((level) => (
                <option key={level.id} value={level.id}>{level.name}</option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="sortOrder">Sort order</label>
            <input className="input" id="sortOrder" name="sortOrder" type="number" defaultValue={0} />
          </div>
          <div className="field" style={{ alignSelf: "end" }}>
            <button className="button" type="submit">Attach</button>
          </div>
        </form>
      </section>

      <section className="panel stack">
        <h2 className="section-title">Create expectation item</h2>
        <form action={createExpectationAction} className="stack">
          <div className="form-grid">
            <div className="field">
              <label htmlFor="expectation-level">Level</label>
              <select className="select" id="expectation-level" name="levelId" required>
                <option value="">Select level</option>
                {levels.map((level) => (
                  <option key={level.id} value={level.id}>{level.name}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="expectation-pillar">Pillar</label>
              <select className="select" id="expectation-pillar" name="pillarId" required>
                <option value="">Select pillar</option>
                {pillars.map((pillar) => (
                  <option key={pillar.id} value={pillar.id}>{pillar.name}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="expectation-sort">Sort order</label>
              <input className="input" id="expectation-sort" name="sortOrder" type="number" defaultValue={0} />
            </div>
          </div>
          <div className="field">
            <label htmlFor="expectation-title">Title</label>
            <input className="input" id="expectation-title" name="title" required />
          </div>
          <div className="field">
            <label htmlFor="expectation-description">Description</label>
            <textarea className="textarea" id="expectation-description" name="description" required />
          </div>
          <div className="field">
            <label htmlFor="expectation-guidance">Guidance</label>
            <textarea className="textarea" id="expectation-guidance" name="guidance" />
          </div>
          <button className="button" type="submit">Create expectation</button>
        </form>
      </section>

      <div className="split-grid">
        <section className="panel stack">
          <h2 className="section-title">Current paths</h2>
          <div className="list">
            {paths.map((path) => (
              <div className="list-item" key={path.id}>
                <strong>{path.name}</strong>
                <p className="muted">{path.description ?? "No description."}</p>
                <p className="helper">
                  Levels: {path.pathLevels.length > 0 ? path.pathLevels.map((entry) => `${entry.sortOrder}. ${entry.level.name}`).join(", ") : "None attached"}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section className="panel stack">
          <h2 className="section-title">Pillars and expectations</h2>
          <div className="list">
            {pillars.map((pillar) => (
              <div className="list-item" key={pillar.id}>
                <strong>{pillar.name}</strong>
                <p className="muted">{pillar.description ?? "No description."}</p>
                <p className="helper">
                  {expectations.filter((item) => item.pillarId === pillar.id).length} expectation(s)
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
