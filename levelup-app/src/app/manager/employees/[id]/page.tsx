import { notFound } from "next/navigation";
import { ReviewOutcome } from "@prisma/client";
import { createReviewAction } from "@/app/actions";
import { getEmployeeReviewView } from "@/lib/dashboard";
import { requireManager } from "@/lib/auth-helpers";

export const dynamic = "force-dynamic";

function badgeClass(outcome: ReviewOutcome) {
  if (outcome === ReviewOutcome.VALIDATED) return "badge success";
  if (outcome === ReviewOutcome.CHALLENGED) return "badge warning";
  return "badge danger";
}

export default async function ManagerEmployeePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const manager = await requireManager();
  const { id } = await params;
  const { employee, expectations } = await getEmployeeReviewView(manager.id, id);

  if (!employee) {
    notFound();
  }

  return (
    <div className="stack">
      <header className="page-header">
        <div>
          <div className="badge info">Review employee</div>
          <h1>{employee.name ?? employee.email}</h1>
          <p>
            Current level: {employee.currentLevel?.name ?? "Not set"} · Target level: {employee.targetLevel?.name ?? "Not set"}
          </p>
        </div>
      </header>

      {expectations.length === 0 ? (
        <div className="panel">
          <p className="muted">This employee has no target level or no expectation items for it yet.</p>
        </div>
      ) : (
        expectations.map((expectation) => (
          <section className="panel stack" key={expectation.id}>
            <div>
              <div className="badge info">{expectation.pillar.name}</div>
              <h2 className="section-title">{expectation.title}</h2>
              <p className="muted">{expectation.description}</p>
            </div>

            {expectation.evidence.length === 0 ? (
              <p className="muted">No shared evidence for this expectation yet.</p>
            ) : (
              expectation.evidence.map((evidence) => {
                const latestReview = evidence.reviews[0];
                return (
                  <div className="card stack" key={evidence.id}>
                    <div style={{ display: "flex", justifyContent: "space-between", gap: 16, flexWrap: "wrap" }}>
                      <div>
                        <strong>{evidence.title}</strong>
                        <p>{evidence.description ?? "No description provided."}</p>
                        {evidence.linkUrl ? (
                          <p>
                            <a href={evidence.linkUrl} target="_blank" rel="noreferrer">
                              {evidence.linkUrl}
                            </a>
                          </p>
                        ) : null}
                      </div>
                      <div className="stack">
                        {latestReview ? (
                          <span className={badgeClass(latestReview.outcome)}>{latestReview.outcome}</span>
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

                    {evidence.reviews.length > 0 ? (
                      <div className="stack">
                        <strong>Review history</strong>
                        {evidence.reviews.map((review) => (
                          <div className="list-item" key={review.id}>
                            <div className={badgeClass(review.outcome)}>{review.outcome}</div>
                            <p>{review.comment ?? "No comment provided."}</p>
                            <p className="helper">
                              {review.reviewer.name ?? review.reviewer.email} · {review.createdAt.toLocaleDateString()}
                            </p>
                          </div>
                        ))}
                      </div>
                    ) : null}

                    <form action={createReviewAction} className="stack">
                      <input type="hidden" name="evidenceId" value={evidence.id} />
                      <input type="hidden" name="employeeId" value={employee.id} />
                      <div className="form-grid">
                        <div className="field">
                          <label htmlFor={`outcome-${evidence.id}`}>Outcome</label>
                          <select className="select" id={`outcome-${evidence.id}`} name="outcome" defaultValue={ReviewOutcome.VALIDATED}>
                            <option value={ReviewOutcome.VALIDATED}>Validated</option>
                            <option value={ReviewOutcome.CHALLENGED}>Challenged</option>
                            <option value={ReviewOutcome.REFUSED}>Refused</option>
                          </select>
                        </div>
                        <div className="field" style={{ gridColumn: "1 / -1" }}>
                          <label htmlFor={`comment-${evidence.id}`}>Comment</label>
                          <textarea className="textarea" id={`comment-${evidence.id}`} name="comment" />
                        </div>
                      </div>
                      <button className="button" type="submit">
                        Save review
                      </button>
                    </form>
                  </div>
                );
              })
            )}
          </section>
        ))
      )}
    </div>
  );
}
