import { EvidenceVisibility, Prisma, ReviewOutcome } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { calculateEmployeeProgress, calculateManagerProgress, latestOutcome } from "@/lib/progress";

const expectationInclude = {
  pillar: true,
  evidence: {
    include: {
      attachments: true,
      reviews: {
        orderBy: { createdAt: "desc" as const },
        include: { reviewer: { select: { id: true, name: true, email: true } } },
      },
    },
    orderBy: { updatedAt: "desc" as const },
  },
} satisfies Prisma.ExpectationItemInclude;

export async function getEmployeeDashboardData(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      assignedPath: true,
      currentLevel: true,
      targetLevel: true,
    },
  });

  if (!user?.targetLevelId) return { user, groupedPillars: [], coverage: 0, validated: 0, feedback: [] };

  const expectations = await prisma.expectationItem.findMany({
    where: { levelId: user.targetLevelId, active: true },
    include: expectationInclude,
    orderBy: [{ pillar: { sortOrder: "asc" } }, { sortOrder: "asc" }],
  });

  const progress = calculateEmployeeProgress(expectations);
  const groupedMap = new Map<string, {
    pillarId: string;
    pillarName: string;
    expectationCount: number;
    withEvidence: number;
    withValidated: number;
    expectations: typeof expectations;
  }>();

  const feedback: Array<{
    id: string;
    evidenceTitle: string;
    outcome: ReviewOutcome;
    comment: string | null;
    reviewerName: string;
    createdAt: Date;
  }> = [];

  for (const expectation of expectations) {
    const anyEvidence = expectation.evidence.length > 0;
    const anyValidated = expectation.evidence.some(
      (item) => item.visibility === EvidenceVisibility.SHARED && latestOutcome(item) === ReviewOutcome.VALIDATED,
    );

    for (const evidence of expectation.evidence) {
      const review = evidence.reviews[0];
      if (review) {
        feedback.push({
          id: review.id,
          evidenceTitle: evidence.title,
          outcome: review.outcome,
          comment: review.comment,
          reviewerName: review.reviewer.name ?? review.reviewer.email ?? "Manager",
          createdAt: review.createdAt,
        });
      }
    }

    const existing = groupedMap.get(expectation.pillarId) ?? {
      pillarId: expectation.pillarId,
      pillarName: expectation.pillar.name,
      expectationCount: 0,
      withEvidence: 0,
      withValidated: 0,
      expectations: [] as typeof expectations,
    };

    existing.expectationCount += 1;
    if (anyEvidence) existing.withEvidence += 1;
    if (anyValidated) existing.withValidated += 1;
    existing.expectations.push(expectation);
    groupedMap.set(expectation.pillarId, existing);
  }

  return {
    user,
    groupedPillars: Array.from(groupedMap.values()),
    coverage: progress.coveragePercent,
    validated: progress.validatedPercent,
    feedback: feedback.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()).slice(0, 6),
  };
}

export async function getManagerDashboardData(managerId: string) {
  const reports = await prisma.user.findMany({
    where: { managerId, active: true },
    include: {
      currentLevel: true,
      targetLevel: true,
    },
    orderBy: { name: "asc" },
  });

  const summaries = await Promise.all(
    reports.map(async (report) => {
      if (!report.targetLevelId) {
        return {
          report,
          coverage: 0,
          validated: 0,
          challengedCount: 0,
          refusedCount: 0,
          lastActivityAt: null as Date | null,
        };
      }

      const expectations = await prisma.expectationItem.findMany({
        where: { levelId: report.targetLevelId, active: true },
        include: {
          evidence: {
            where: { employeeId: report.id, visibility: EvidenceVisibility.SHARED },
            include: { reviews: { orderBy: { createdAt: "desc" } } },
          },
        },
      });

      const progress = calculateManagerProgress(expectations);

      return {
        report,
        coverage: progress.coveragePercent,
        validated: progress.validatedPercent,
        challengedCount: progress.challengedCount,
        refusedCount: progress.refusedCount,
        lastActivityAt: progress.lastActivityAt,
      };
    }),
  );

  return summaries;
}

export async function getEmployeeReviewView(managerId: string, employeeId: string) {
  const employee = await prisma.user.findFirst({
    where: {
      id: employeeId,
      OR: [{ managerId }, { id: managerId }],
    },
    include: {
      currentLevel: true,
      targetLevel: true,
    },
  });

  if (!employee?.targetLevelId) return { employee, expectations: [] };

  const expectations = await prisma.expectationItem.findMany({
    where: { levelId: employee.targetLevelId, active: true },
    include: {
      pillar: true,
      evidence: {
        where: { employeeId: employee.id, visibility: EvidenceVisibility.SHARED },
        include: {
          attachments: true,
          reviews: {
            orderBy: { createdAt: "desc" },
            include: { reviewer: { select: { name: true, email: true } } },
          },
        },
        orderBy: { updatedAt: "desc" },
      },
    },
    orderBy: [{ pillar: { sortOrder: "asc" } }, { sortOrder: "asc" }],
  });

  return { employee, expectations };
}
