import { PrismaClient, EvidenceStatus, EvidenceType, EvidenceVisibility, ReviewOutcome } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const employee = await prisma.user.findUnique({ where: { email: "employee@levelup.local" } });
  const manager = await prisma.user.findUnique({ where: { email: "manager@levelup.local" } });

  if (!employee || !manager || !employee.targetLevelId) {
    throw new Error("Demo users or target level are missing. Seed the app before preparing demo data.");
  }

  const expectations = await prisma.expectationItem.findMany({
    where: { levelId: employee.targetLevelId, active: true },
    include: { pillar: true },
    orderBy: [{ pillar: { sortOrder: "asc" } }, { sortOrder: "asc" }],
  });

  const firstPillarId = expectations[0]?.pillarId;
  const demoExpectations = expectations.filter((item) => item.pillarId === firstPillarId).slice(0, 3);

  if (demoExpectations.length < 3) {
    throw new Error("Not enough expectations found on the employee target level to prepare demo data.");
  }

  await prisma.review.deleteMany({
    where: {
      evidence: {
        employeeId: employee.id,
      },
    },
  });

  await prisma.evidenceAttachment.deleteMany({
    where: {
      evidence: {
        employeeId: employee.id,
      },
    },
  });

  await prisma.evidence.deleteMany({
    where: { employeeId: employee.id },
  });

  const validatedEvidence = await prisma.evidence.create({
    data: {
      employeeId: employee.id,
      expectationItemId: demoExpectations[0].id,
      title: "Coordinated delivery of a scoped feature with clear status updates",
      description: "Delivered a well-defined task, shared status updates proactively, and aligned assumptions early with the team.",
      type: EvidenceType.TEXT,
      visibility: EvidenceVisibility.SHARED,
      status: EvidenceStatus.REVIEWED,
    },
  });

  await prisma.review.create({
    data: {
      evidenceId: validatedEvidence.id,
      reviewerId: manager.id,
      outcome: ReviewOutcome.VALIDATED,
      comment: "Good example of target-level execution and communication.",
    },
  });

  const refusedEvidence = await prisma.evidence.create({
    data: {
      employeeId: employee.id,
      expectationItemId: demoExpectations[1].id,
      title: "Claimed ownership without enough concrete delivery detail",
      description: "The evidence mentions the outcome but not enough detail on personal contribution, trade-offs, or follow-through.",
      type: EvidenceType.TEXT,
      visibility: EvidenceVisibility.SHARED,
      status: EvidenceStatus.REVIEWED,
    },
  });

  await prisma.review.create({
    data: {
      evidenceId: refusedEvidence.id,
      reviewerId: manager.id,
      outcome: ReviewOutcome.REFUSED,
      comment: "Needs a clearer description of what was personally owned and what measurable result it produced.",
    },
  });

  console.log("Prepared demo deck data.");
  console.log(`Employee target level: ${employee.targetLevelId}`);
  console.log(`Demo expectations: ${demoExpectations.map((item) => item.id).join(", ")}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
