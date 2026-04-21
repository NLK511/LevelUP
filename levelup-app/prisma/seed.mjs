import bcrypt from "bcryptjs";
import { PrismaClient, EvidenceStatus, EvidenceType, EvidenceVisibility, ReviewOutcome } from "@prisma/client";
import { importLadder } from "../scripts/import-ladder.mjs";

const prisma = new PrismaClient();

async function main() {
  const imported = await importLadder();

  const adminPasswordHash = await bcrypt.hash("admin1234", 10);
  const employeePasswordHash = await bcrypt.hash("employee1234", 10);

  const dePathId = imported.pathIds.DE;
  const rookieLevelId = imported.levelIds["COMMON.Engineer Rookie"];
  const engineer1Id = imported.levelIds["DE.Engineer I"];
  const engineer3Id = imported.levelIds["DE.Engineer III"];
  const engineer4Id = imported.levelIds["DE.Engineer IV"];

  const admin = await prisma.user.upsert({
    where: { email: "admin@levelup.local" },
    update: { isAdmin: true, assignedPathId: dePathId, currentLevelId: engineer4Id, targetLevelId: null, managerId: null },
    create: {
      email: "admin@levelup.local",
      name: "LevelUP Admin",
      passwordHash: adminPasswordHash,
      isAdmin: true,
      assignedPathId: dePathId,
      currentLevelId: engineer4Id,
    },
  });

  const manager = await prisma.user.upsert({
    where: { email: "manager@levelup.local" },
    update: { assignedPathId: dePathId, currentLevelId: engineer3Id, targetLevelId: engineer4Id, managerId: null },
    create: {
      email: "manager@levelup.local",
      name: "Demo Manager",
      passwordHash: adminPasswordHash,
      assignedPathId: dePathId,
      currentLevelId: engineer3Id,
      targetLevelId: engineer4Id,
    },
  });

  const employee = await prisma.user.upsert({
    where: { email: "employee@levelup.local" },
    update: {
      assignedPathId: dePathId,
      currentLevelId: rookieLevelId,
      targetLevelId: engineer1Id,
      managerId: manager.id,
    },
    create: {
      email: "employee@levelup.local",
      name: "Demo Employee",
      passwordHash: employeePasswordHash,
      assignedPathId: dePathId,
      currentLevelId: rookieLevelId,
      targetLevelId: engineer1Id,
      managerId: manager.id,
    },
  });

  await prisma.review.deleteMany({ where: { id: "seed-review" } });
  await prisma.evidenceAttachment.deleteMany({ where: { evidenceId: "seed-evidence" } });
  await prisma.evidence.deleteMany({ where: { id: "seed-evidence" } });

  const expectation = await prisma.expectationItem.findFirstOrThrow({
    where: { levelId: engineer1Id },
    orderBy: [{ pillar: { sortOrder: "asc" } }, { sortOrder: "asc" }],
  });

  const evidence = await prisma.evidence.create({
    data: {
      id: "seed-evidence",
      employeeId: employee.id,
      expectationItemId: expectation.id,
      title: "Completed first DE onboarding task independently",
      description: "Delivered a well-defined task, shared status updates, and documented the outcome for the team.",
      type: EvidenceType.TEXT,
      visibility: EvidenceVisibility.SHARED,
      status: EvidenceStatus.REVIEWED,
    },
  });

  await prisma.review.create({
    data: {
      id: "seed-review",
      evidenceId: evidence.id,
      reviewerId: manager.id,
      outcome: ReviewOutcome.VALIDATED,
      comment: "Clear first example of target-level behavior. Good start.",
    },
  });

  console.log("Seed complete.");
  console.log(`Imported ladder: ${imported.sourceTitle}`);
  console.log(`Paths: ${imported.pathCount} · Levels: ${imported.levelCount} · Expectations: ${imported.expectationCount}`);
  console.log("Admin login: admin@levelup.local / admin1234");
  console.log("Manager login: manager@levelup.local / admin1234");
  console.log("Employee login: employee@levelup.local / employee1234");
  console.log(`Admin user id: ${admin.id}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
