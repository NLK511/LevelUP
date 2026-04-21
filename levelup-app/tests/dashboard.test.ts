import { EvidenceVisibility, ReviewOutcome } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";

const mockPrisma = {
  user: {
    findUnique: vi.fn(),
    findMany: vi.fn(),
    findFirst: vi.fn(),
  },
  expectationItem: {
    findMany: vi.fn(),
  },
};

vi.mock("@/lib/prisma", () => ({ prisma: mockPrisma }));

describe("dashboard data loaders", () => {
  it("returns an empty employee dashboard when there is no target level", async () => {
    mockPrisma.user.findUnique.mockResolvedValueOnce({ id: "user-1", targetLevelId: null });
    const mod = await import("@/lib/dashboard");

    await expect(mod.getEmployeeDashboardData("user-1")).resolves.toEqual({
      user: { id: "user-1", targetLevelId: null },
      groupedPillars: [],
      coverage: 0,
      validated: 0,
      feedback: [],
    });
  });

  it("builds grouped pillar, progress, and feedback data for employees", async () => {
    mockPrisma.user.findUnique.mockResolvedValueOnce({
      id: "user-1",
      targetLevelId: "level-1",
      assignedPath: { name: "Data Engineer" },
      currentLevel: { name: "Engineer I" },
      targetLevel: { name: "Engineer II" },
    });

    mockPrisma.expectationItem.findMany.mockResolvedValueOnce([
      {
        id: "exp-1",
        pillarId: "pillar-1",
        pillar: { name: "DEX" },
        title: "Expectation one",
        description: "Desc one",
        guidance: "Guide",
        evidence: [
          {
            id: "e-1",
            title: "Shared validated",
            visibility: EvidenceVisibility.SHARED,
            updatedAt: new Date("2024-01-02"),
            attachments: [],
            reviews: [
              {
                id: "review-2",
                outcome: ReviewOutcome.VALIDATED,
                comment: "Nice",
                createdAt: new Date("2024-01-03"),
                reviewer: { name: "Manager", email: "manager@example.com" },
              },
            ],
          },
        ],
      },
      {
        id: "exp-2",
        pillarId: "pillar-2",
        pillar: { name: "WIS" },
        title: "Expectation two",
        description: "Desc two",
        guidance: null,
        evidence: [
          {
            id: "e-2",
            title: "Private draft",
            visibility: EvidenceVisibility.PRIVATE,
            updatedAt: new Date("2024-01-01"),
            attachments: [],
            reviews: [],
          },
        ],
      },
    ]);

    const mod = await import("@/lib/dashboard");
    const result = await mod.getEmployeeDashboardData("user-1");

    expect(result.coverage).toBe(100);
    expect(result.validated).toBe(50);
    expect(result.groupedPillars).toHaveLength(2);
    expect(result.groupedPillars[0]).toMatchObject({
      pillarId: "pillar-1",
      pillarName: "DEX",
      expectationCount: 1,
      withEvidence: 1,
      withValidated: 1,
    });
    expect(result.feedback).toEqual([
      {
        id: "review-2",
        evidenceTitle: "Shared validated",
        outcome: ReviewOutcome.VALIDATED,
        comment: "Nice",
        reviewerName: "Manager",
        createdAt: new Date("2024-01-03"),
      },
    ]);
  });

  it("builds manager summaries including review counters and last activity", async () => {
    mockPrisma.user.findMany.mockResolvedValueOnce([
      { id: "employee-1", name: "Employee One", targetLevelId: "level-1", currentLevel: null, targetLevel: { name: "Engineer II" } },
      { id: "employee-2", name: "Employee Two", targetLevelId: null, currentLevel: null, targetLevel: null },
    ]);
    mockPrisma.expectationItem.findMany.mockResolvedValueOnce([
      {
        evidence: [
          {
            visibility: EvidenceVisibility.SHARED,
            updatedAt: new Date("2024-01-02"),
            reviews: [{ outcome: ReviewOutcome.CHALLENGED }],
          },
        ],
      },
      {
        evidence: [
          {
            visibility: EvidenceVisibility.SHARED,
            updatedAt: new Date("2024-01-04"),
            reviews: [{ outcome: ReviewOutcome.REFUSED }],
          },
          {
            visibility: EvidenceVisibility.SHARED,
            updatedAt: new Date("2024-01-03"),
            reviews: [{ outcome: ReviewOutcome.VALIDATED }],
          },
        ],
      },
    ]);

    const mod = await import("@/lib/dashboard");
    const result = await mod.getManagerDashboardData("manager-1");

    expect(result[0]).toMatchObject({
      coverage: 100,
      validated: 50,
      challengedCount: 1,
      refusedCount: 1,
      lastActivityAt: new Date("2024-01-04"),
    });
    expect(result[1]).toMatchObject({ coverage: 0, validated: 0, challengedCount: 0, refusedCount: 0, lastActivityAt: null });
  });

  it("returns employee review view only for managers/admins and no data without a target level", async () => {
    mockPrisma.user.findFirst
      .mockResolvedValueOnce({ id: "employee-1", targetLevelId: null, currentLevel: null, targetLevel: null })
      .mockResolvedValueOnce({ id: "employee-2", targetLevelId: "level-2", currentLevel: null, targetLevel: null });
    mockPrisma.expectationItem.findMany.mockResolvedValueOnce([
      { id: "exp-1", pillar: { name: "DEX" }, evidence: [] },
    ]);

    const mod = await import("@/lib/dashboard");

    await expect(mod.getEmployeeReviewView("manager-1", "employee-1")).resolves.toEqual({
      employee: { id: "employee-1", targetLevelId: null, currentLevel: null, targetLevel: null },
      expectations: [],
    });

    const populated = await mod.getEmployeeReviewView("manager-1", "employee-2");
    expect(populated.employee?.id).toBe("employee-2");
    expect(populated.expectations).toEqual([{ id: "exp-1", pillar: { name: "DEX" }, evidence: [] }]);
  });
});
