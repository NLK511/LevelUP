import { EvidenceVisibility, ReviewOutcome } from "@prisma/client";

export type ReviewLike = {
  outcome: ReviewOutcome;
};

export type EvidenceLike = {
  visibility: EvidenceVisibility;
  updatedAt: Date;
  reviews: ReviewLike[];
};

export type ExpectationLike<TEvidence extends EvidenceLike = EvidenceLike> = {
  evidence: TEvidence[];
};

export function latestOutcome(evidence: { reviews: ReviewLike[] }) {
  return evidence.reviews[0]?.outcome;
}

export function percentage(numerator: number, denominator: number) {
  if (denominator <= 0) return 0;
  return Math.round((numerator / denominator) * 100);
}

export function calculateEmployeeProgress<TExpectation extends ExpectationLike>(expectations: TExpectation[]) {
  const total = expectations.length;
  const covered = expectations.filter((expectation) => expectation.evidence.length > 0).length;
  const validated = expectations.filter((expectation) =>
    expectation.evidence.some(
      (evidence) =>
        evidence.visibility === EvidenceVisibility.SHARED && latestOutcome(evidence) === ReviewOutcome.VALIDATED,
    ),
  ).length;

  return {
    covered,
    validated,
    coveragePercent: percentage(covered, total),
    validatedPercent: percentage(validated, total),
  };
}

export function calculateManagerProgress<TExpectation extends ExpectationLike>(expectations: TExpectation[]) {
  let challengedCount = 0;
  let refusedCount = 0;
  let lastActivityAt: Date | null = null;

  const covered = expectations.filter((expectation) => expectation.evidence.length > 0).length;
  const validated = expectations.filter((expectation) =>
    expectation.evidence.some((evidence) => latestOutcome(evidence) === ReviewOutcome.VALIDATED),
  ).length;

  for (const expectation of expectations) {
    for (const evidence of expectation.evidence) {
      const outcome = latestOutcome(evidence);
      if (outcome === ReviewOutcome.CHALLENGED) challengedCount += 1;
      if (outcome === ReviewOutcome.REFUSED) refusedCount += 1;
      if (!lastActivityAt || evidence.updatedAt > lastActivityAt) {
        lastActivityAt = evidence.updatedAt;
      }
    }
  }

  return {
    covered,
    validated,
    coveragePercent: percentage(covered, expectations.length),
    validatedPercent: percentage(validated, expectations.length),
    challengedCount,
    refusedCount,
    lastActivityAt,
  };
}
