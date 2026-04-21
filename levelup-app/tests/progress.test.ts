import { describe, expect, it } from "vitest";
import { EvidenceVisibility, ReviewOutcome } from "@prisma/client";
import { calculateEmployeeProgress, calculateManagerProgress, latestOutcome, percentage } from "@/lib/progress";

describe("progress helpers", () => {
  it("returns latest review outcome", () => {
    expect(
      latestOutcome({
        reviews: [{ outcome: ReviewOutcome.CHALLENGED }, { outcome: ReviewOutcome.VALIDATED }],
      }),
    ).toBe(ReviewOutcome.CHALLENGED);
  });

  it("returns zero percentage when denominator is zero", () => {
    expect(percentage(3, 0)).toBe(0);
  });

  it("calculates employee coverage and validated progress", () => {
    const now = new Date("2026-04-20T10:00:00.000Z");
    const expectations = [
      {
        evidence: [
          {
            visibility: EvidenceVisibility.SHARED,
            updatedAt: now,
            reviews: [{ outcome: ReviewOutcome.VALIDATED }],
          },
        ],
      },
      {
        evidence: [
          {
            visibility: EvidenceVisibility.PRIVATE,
            updatedAt: now,
            reviews: [],
          },
        ],
      },
      {
        evidence: [],
      },
    ];

    expect(calculateEmployeeProgress(expectations)).toEqual({
      covered: 2,
      validated: 1,
      coveragePercent: 67,
      validatedPercent: 33,
    });
  });

  it("calculates manager progress, outcomes, and last activity", () => {
    const older = new Date("2026-04-19T10:00:00.000Z");
    const newer = new Date("2026-04-20T12:00:00.000Z");
    const expectations = [
      {
        evidence: [
          {
            visibility: EvidenceVisibility.SHARED,
            updatedAt: older,
            reviews: [{ outcome: ReviewOutcome.CHALLENGED }],
          },
          {
            visibility: EvidenceVisibility.SHARED,
            updatedAt: newer,
            reviews: [{ outcome: ReviewOutcome.VALIDATED }],
          },
        ],
      },
      {
        evidence: [
          {
            visibility: EvidenceVisibility.SHARED,
            updatedAt: older,
            reviews: [{ outcome: ReviewOutcome.REFUSED }],
          },
        ],
      },
    ];

    expect(calculateManagerProgress(expectations)).toEqual({
      covered: 2,
      validated: 1,
      coveragePercent: 100,
      validatedPercent: 50,
      challengedCount: 1,
      refusedCount: 1,
      lastActivityAt: newer,
    });
  });
});
