import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { EvidenceType, EvidenceVisibility, ReviewOutcome } from "@prisma/client";
import { createEvidenceAction, deleteEvidenceAction, updateEvidenceAction, updateEvidenceVisibilityAction } from "@/app/actions";
import { getCurrentUserRecord } from "@/lib/auth-helpers";
import { getEmployeeDashboardData } from "@/lib/dashboard";

export const dynamic = "force-dynamic";

function outcomeBadge(outcome: ReviewOutcome) {
  if (outcome === ReviewOutcome.VALIDATED) return "badge success";
  if (outcome === ReviewOutcome.CHALLENGED) return "badge warning";
  return "badge danger";
}

function buildDashboardHref(params: {
  pillarId?: string | null;
  expectationId?: string | null;
  error?: string | null;
}) {
  const search = new URLSearchParams();
  if (params.pillarId) search.set("pillar", params.pillarId);
  if (params.expectationId) search.set("expectation", params.expectationId);
  if (params.error) search.set("error", params.error);
  const query = search.toString();
  return query ? `/dashboard?${query}` : "/dashboard";
}

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; pillar?: string; expectation?: string }>;
}) {
  const user = await getCurrentUserRecord();
  const data = await getEmployeeDashboardData(user.id);
  const { error, pillar, expectation } = await searchParams;

  const selectedPillar =
    data.groupedPillars.find((group) => group.pillarId === pillar) ?? data.groupedPillars[0] ?? null;
  const selectedExpectation =
    selectedPillar?.expectations.find((item) => item.id === expectation) ??
    data.groupedPillars.flatMap((group) => group.expectations).find((item) => item.id === expectation) ??
    null;
  const dialogHref = selectedExpectation
    ? buildDashboardHref({
        pillarId: selectedPillar?.pillarId ?? selectedExpectation.pillarId,
        expectationId: selectedExpectation.id,
        error,
      })
    : buildDashboardHref({ pillarId: selectedPillar?.pillarId ?? null, error });
  const selectedExpectationTitle = selectedExpectation?.description || selectedExpectation?.title;

  return (
    <div className="stack">
      <header className="page-header">
        <div>
          <div className="badge info">Employee dashboard</div>
          <h1>{user.name ?? user.email}</h1>
          <p>
            Path: {user.assignedPath?.name ?? "Not assigned"} · Current level: {user.currentLevel?.name ?? "Not set"} ·
            Target level: {user.targetLevel?.name ?? "Not set"}
          </p>
        </div>
        {user.directReports.length > 0 || user.isAdmin ? (
          <div className="inline-actions">
            <Link className="button-secondary" href="/manager">
              Open manager view
            </Link>
          </div>
        ) : null}
      </header>

      {error ? <div className="badge danger">{error}</div> : null}

      <section className="metric-grid">
        <div className="metric">
          <div className="muted">Coverage</div>
          <div className="metric-value">{data.coverage}%</div>
          <p className="helper">Expectations with at least one evidence item.</p>
        </div>
        <div className="metric">
          <div className="muted">Validated</div>
          <div className="metric-value">{data.validated}%</div>
          <p className="helper">Expectations with at least one validated shared evidence.</p>
        </div>
        <div className="metric">
          <div className="muted">Manager</div>
          <div className="metric-value" style={{ fontSize: "1.2rem" }}>
            {user.manager?.name ?? "Unassigned"}
          </div>
          <p className="helper">Direct manager visible in manager workflow.</p>
        </div>
      </section>

      <div className="split-grid">
        <section className="stack">
          <div className="panel stack">
            <div>
              <div className="badge info">Target-level pillars</div>
              <h2 className="section-title">Browse expectations by pillar</h2>
              <p className="muted">Switch pillars, inspect expectations, and open a dialog to review or add evidence.</p>
            </div>

            {data.groupedPillars.length === 0 ? (
              <p className="muted">No target-level expectations are available yet.</p>
            ) : (
              <>
                <div className="pill-toggle-row">
                  {data.groupedPillars.map((group) => {
                    const active = selectedPillar?.pillarId === group.pillarId;
                    return (
                      <Link
                        key={group.pillarId}
                        href={buildDashboardHref({ pillarId: group.pillarId, error })}
                        className={active ? "pill-toggle active" : "pill-toggle"}
                      >
                        <span>{group.pillarName}</span>
                        <span className="pill-toggle-meta">
                          {group.withEvidence}/{group.expectationCount}
                        </span>
                      </Link>
                    );
                  })}
                </div>

                {selectedPillar ? (
                  <div className="stack">
                    <div className="pillar-summary">
                      <div>
                        <div className="badge info">{selectedPillar.pillarName}</div>
                        <h3 className="section-title">{selectedPillar.expectationCount} expectations</h3>
                      </div>
                      <div className="stack" style={{ justifyItems: "start" }}>
                        <span className="badge">Coverage {selectedPillar.withEvidence}/{selectedPillar.expectationCount}</span>
                        <span className="badge success">Validated {selectedPillar.withValidated}/{selectedPillar.expectationCount}</span>
                      </div>
                    </div>

                    <div className="list">
                      {selectedPillar.expectations.map((expectationItem) => {
                        const hasEvidence = expectationItem.evidence.length > 0;
                        const latestReview = expectationItem.evidence.flatMap((item) => item.reviews).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())[0];
                        const displayTitle = expectationItem.description || expectationItem.title;
                        return (
                          <Link
                            key={expectationItem.id}
                            href={buildDashboardHref({
                              pillarId: selectedPillar.pillarId,
                              expectationId: expectationItem.id,
                              error,
                            })}
                            className="expectation-link-card"
                          >
                            <div className="expectation-link-main">
                              <strong className="expectation-link-title">{displayTitle}</strong>
                              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                                <span className={hasEvidence ? "badge info" : "badge warning"}>
                                  {hasEvidence ? `${expectationItem.evidence.length} evidence item(s)` : "No evidence yet"}
                                </span>
                                {latestReview ? (
                                  <span className={outcomeBadge(latestReview.outcome)}>{latestReview.outcome}</span>
                                ) : null}
                              </div>
                            </div>
                            <span className="expectation-link-icon" aria-hidden="true">
                              <ArrowUpRight size={18} strokeWidth={2.2} />
                            </span>
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                ) : null}
              </>
            )}
          </div>
        </section>

        <aside className="stack">
          <div className="panel stack">
            <h2 className="section-title">Recent feedback</h2>
            {data.feedback.length === 0 ? (
              <p className="muted">No reviews yet.</p>
            ) : (
              data.feedback.map((item) => (
                <div key={item.id} className="list-item">
                  <div className={outcomeBadge(item.outcome)}>{item.outcome}</div>
                  <strong>{item.evidenceTitle}</strong>
                  <p>{item.comment ?? "No comment provided."}</p>
                  <p className="helper">
                    {item.reviewerName} · {item.createdAt.toLocaleDateString()}
                  </p>
                </div>
              ))
            )}
          </div>
        </aside>
      </div>

      {selectedExpectation ? (
        <div className="modal-backdrop">
          <Link
            aria-label="Close expectation dialog"
            className="modal-backdrop-close"
            href={buildDashboardHref({ pillarId: selectedPillar?.pillarId ?? null, error })}
          />
          <div className="modal-card stack">
            <div style={{ display: "flex", justifyContent: "space-between", gap: 16, alignItems: "start" }}>
              <div>
                <div className="badge info">Expectation detail</div>
                <h2 className="section-title">{selectedExpectationTitle}</h2>
              </div>
              <Link
                className="button-secondary"
                href={buildDashboardHref({ pillarId: selectedPillar?.pillarId ?? null, error })}
              >
                Close
              </Link>
            </div>

            <section className="expectation-detail-card stack">
              <div className="expectation-detail-grid">
                <div>
                  <div className="helper">Pillar</div>
                  <strong>{selectedExpectation.pillar.name}</strong>
                </div>
                <div>
                  <div className="helper">Evidence recorded</div>
                  <strong>{selectedExpectation.evidence.length}</strong>
                </div>
                <div>
                  <div className="helper">Latest review</div>
                  <strong>
                    {selectedExpectation.evidence
                      .flatMap((item) => item.reviews)
                      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())[0]?.outcome ?? "Not reviewed"}
                  </strong>
                </div>
              </div>
              <div className="stack">
                {selectedExpectation.description !== selectedExpectationTitle ? (
                  <div>
                    <div className="helper">Description</div>
                    <p>{selectedExpectation.description}</p>
                  </div>
                ) : null}
                {selectedExpectation.guidance ? (
                  <div>
                    <div className="helper">Guidance</div>
                    <p>{selectedExpectation.guidance}</p>
                  </div>
                ) : null}
              </div>
            </section>

            <div className="modal-grid">
              <section className="stack">
                <h3 className="section-title">Recorded evidence</h3>
                {selectedExpectation.evidence.length === 0 ? (
                  <div className="list-item">
                    <p className="muted">No evidence recorded yet for this expectation.</p>
                  </div>
                ) : (
                  selectedExpectation.evidence.map((evidence) => {
                    const latestReview = evidence.reviews[0];
                    return (
                      <div className="card stack" key={evidence.id}>
                        <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
                          <div>
                            <strong>{evidence.title}</strong>
                            <p className="muted">{evidence.description ?? "No description provided."}</p>
                            {evidence.linkUrl ? (
                              <p>
                                <a href={evidence.linkUrl} target="_blank" rel="noreferrer">
                                  {evidence.linkUrl}
                                </a>
                              </p>
                            ) : null}
                          </div>
                          <div className="stack">
                            <span className={`badge ${evidence.visibility === EvidenceVisibility.SHARED ? "info" : "warning"}`}>
                              {evidence.visibility}
                            </span>
                            {latestReview ? (
                              <span className={outcomeBadge(latestReview.outcome)}>{latestReview.outcome}</span>
                            ) : (
                              <span className="badge">Not reviewed</span>
                            )}
                          </div>
                        </div>

                        {evidence.attachments.length > 0 ? (
                          <div className="stack">
                            {evidence.attachments.map((attachment) => (
                              <a key={attachment.id} href={`/api/files/${attachment.id}`} className="button-secondary">
                                Download {attachment.fileName}
                              </a>
                            ))}
                          </div>
                        ) : null}

                        {latestReview ? (
                          <div className="list-item">
                            <strong>Latest manager feedback</strong>
                            <p>{latestReview.comment ?? "No comment provided."}</p>
                            <p className="helper">
                              By {latestReview.reviewer.name ?? latestReview.reviewer.email} on {latestReview.createdAt.toLocaleDateString()}
                            </p>
                          </div>
                        ) : null}

                        <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
                          <form action={updateEvidenceVisibilityAction}>
                            <input type="hidden" name="evidenceId" value={evidence.id} />
                            <input type="hidden" name="redirectTo" value={dialogHref} />
                            <input
                              type="hidden"
                              name="visibility"
                              value={
                                evidence.visibility === EvidenceVisibility.PRIVATE
                                  ? EvidenceVisibility.SHARED
                                  : EvidenceVisibility.PRIVATE
                              }
                            />
                            <button className="button-secondary" type="submit">
                              Make {evidence.visibility === EvidenceVisibility.PRIVATE ? "shared" : "private"}
                            </button>
                          </form>
                          <form action={deleteEvidenceAction}>
                            <input type="hidden" name="evidenceId" value={evidence.id} />
                            <input type="hidden" name="redirectTo" value={dialogHref} />
                            <button className="button-danger" type="submit">
                              Delete
                            </button>
                          </form>
                        </div>

                        <details className="inline-editor">
                          <summary>Edit evidence</summary>
                          <form action={updateEvidenceAction} className="stack inline-editor-form">
                            <input type="hidden" name="evidenceId" value={evidence.id} />
                            <input type="hidden" name="redirectTo" value={dialogHref} />
                            <div className="form-grid">
                              <div className="field">
                                <label htmlFor={`type-${evidence.id}`}>Evidence type</label>
                                <select className="select" id={`type-${evidence.id}`} name="type" defaultValue={evidence.type}>
                                  <option value={EvidenceType.TEXT}>Text note</option>
                                  <option value={EvidenceType.LINK}>Link</option>
                                  <option value={EvidenceType.FILE}>File upload</option>
                                </select>
                              </div>
                              <div className="field">
                                <label htmlFor={`visibility-${evidence.id}`}>Visibility</label>
                                <select className="select" id={`visibility-${evidence.id}`} name="visibility" defaultValue={evidence.visibility}>
                                  <option value={EvidenceVisibility.PRIVATE}>Private</option>
                                  <option value={EvidenceVisibility.SHARED}>Shared</option>
                                </select>
                              </div>
                            </div>
                            <div className="field">
                              <label htmlFor={`title-${evidence.id}`}>Title</label>
                              <input className="input" id={`title-${evidence.id}`} name="title" defaultValue={evidence.title} required />
                            </div>
                            <div className="field">
                              <label htmlFor={`description-${evidence.id}`}>Description</label>
                              <textarea className="textarea" id={`description-${evidence.id}`} name="description" defaultValue={evidence.description ?? ""} />
                            </div>
                            <div className="field">
                              <label htmlFor={`link-${evidence.id}`}>Link URL</label>
                              <input className="input" id={`link-${evidence.id}`} name="linkUrl" type="url" defaultValue={evidence.linkUrl ?? ""} />
                            </div>
                            <div className="field">
                              <label htmlFor={`file-${evidence.id}`}>Add another file attachment</label>
                              <input className="input" id={`file-${evidence.id}`} name="file" type="file" accept=".png,.pdf,.txt,.xlsx,.csv,.jpeg" />
                            </div>
                            <button className="button" type="submit">Save changes</button>
                          </form>
                        </details>
                      </div>
                    );
                  })
                )}
              </section>

              <section className="panel stack modal-form-panel">
                <div>
                  <h3 className="section-title">Add new evidence</h3>
                  <p className="muted">Add evidence directly to this expectation.</p>
                </div>
                <form action={createEvidenceAction} className="stack">
                  <input type="hidden" name="expectationItemId" value={selectedExpectation.id} />
                  <input type="hidden" name="redirectTo" value={dialogHref} />
                  <div className="form-grid">
                    <div className="field">
                      <label htmlFor="type">Evidence type</label>
                      <select className="select" id="type" name="type" defaultValue={EvidenceType.TEXT}>
                        <option value={EvidenceType.TEXT}>Text note</option>
                        <option value={EvidenceType.LINK}>Link</option>
                        <option value={EvidenceType.FILE}>File upload</option>
                      </select>
                    </div>
                    <div className="field">
                      <label htmlFor="visibility">Visibility</label>
                      <select className="select" id="visibility" name="visibility" defaultValue={EvidenceVisibility.PRIVATE}>
                        <option value={EvidenceVisibility.PRIVATE}>Private</option>
                        <option value={EvidenceVisibility.SHARED}>Shared</option>
                      </select>
                    </div>
                  </div>
                  <div className="field">
                    <label htmlFor="title">Title</label>
                    <input className="input" id="title" name="title" required />
                  </div>
                  <div className="field">
                    <label htmlFor="description">Description</label>
                    <textarea className="textarea" id="description" name="description" />
                  </div>
                  <div className="field">
                    <label htmlFor="linkUrl">Link URL (for link evidence)</label>
                    <input className="input" id="linkUrl" name="linkUrl" type="url" />
                  </div>
                  <div className="field">
                    <label htmlFor="file">File upload (.png .pdf .txt .xlsx .csv .jpeg, max 5 MB)</label>
                    <input className="input" id="file" name="file" type="file" accept=".png,.pdf,.txt,.xlsx,.csv,.jpeg" />
                  </div>
                  <button className="button" type="submit">
                    Save evidence
                  </button>
                </form>
              </section>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
