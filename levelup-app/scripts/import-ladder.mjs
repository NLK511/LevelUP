import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PrismaClient } from "@prisma/client";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const prisma = new PrismaClient();

const LADDER_PATH = path.resolve(__dirname, "../../docs/data/career-ladder-2025-h2.json");
const MANAGER_TRACK_CODE = "MANAGER_TRACK";

function compact(values) {
  return values.filter(Boolean);
}

function truncateTitle(text, max = 88) {
  const normalized = String(text).trim();
  if (normalized.length <= max) return normalized;
  return `${normalized.slice(0, max - 1).trimEnd()}…`;
}

function buildLevelDescription(pathName, levelName, definition, inheritedFrom) {
  return compact([
    `Imported from ${pathName} / ${levelName}.`,
    definition.minimum_experience ? `Minimum experience: ${definition.minimum_experience}.` : null,
    definition.salary ? `Salary: ${definition.salary}.` : null,
    definition.invoiced ? `Invoiced: ${definition.invoiced}.` : null,
    definition.source_pages?.length ? `Source pages: ${definition.source_pages.join(", ")}.` : null,
    inheritedFrom ? `Inherited expectations from ${inheritedFrom}.` : null,
    definition.notes?.length ? `Notes: ${definition.notes.join(" ")}` : null,
  ]).join(" ");
}

function buildExpectationGuidance(pathName, levelName, pillarCode, definition, inheritedFrom) {
  return compact([
    `Imported from ${pathName} / ${levelName} / ${pillarCode}.`,
    inheritedFrom ? `Inherited from ${inheritedFrom}.` : null,
    definition.minimum_experience ? `Minimum experience: ${definition.minimum_experience}.` : null,
    definition.source_pages?.length ? `Source pages: ${definition.source_pages.join(", ")}.` : null,
    definition.notes?.length ? `Notes: ${definition.notes.join(" ")}` : null,
  ]).join(" ");
}

function deepClone(value) {
  return JSON.parse(JSON.stringify(value));
}

function resolveLevelDefinition(data, pathCode, levelName, seen = new Set()) {
  const key = `${pathCode}.${levelName}`;
  if (seen.has(key)) {
    throw new Error(`Circular inherits_from detected for ${key}`);
  }

  const raw = data.paths?.[pathCode]?.[levelName];
  if (!raw) {
    throw new Error(`Missing ladder definition for ${key}`);
  }

  if (!raw.inherits_from) {
    return { definition: deepClone(raw), inheritedFrom: null };
  }

  seen.add(key);
  const [sourcePathCode, ...rest] = String(raw.inherits_from).split(".");
  const sourceLevelName = rest.join(".");
  const resolved = resolveLevelDefinition(data, sourcePathCode, sourceLevelName, seen);
  const merged = {
    ...resolved.definition,
    ...deepClone(raw),
    notes: compact([...(resolved.definition.notes ?? []), ...(raw.notes ?? [])]),
    pillars: deepClone(resolved.definition.pillars),
  };
  delete merged.inherits_from;

  return {
    definition: merged,
    inheritedFrom: raw.inherits_from,
  };
}

async function loadLadderData() {
  const raw = await fs.readFile(LADDER_PATH, "utf8");
  return JSON.parse(raw);
}

async function resetLadderData() {
  await prisma.review.deleteMany();
  await prisma.evidenceAttachment.deleteMany();
  await prisma.evidence.deleteMany();
  await prisma.expectationItem.deleteMany();
  await prisma.pathLevel.deleteMany();
  await prisma.level.deleteMany();
  await prisma.careerPath.deleteMany();
  await prisma.pillar.deleteMany();
}

export async function importLadder({ reset = true } = {}) {
  const data = await loadLadderData();

  if (reset) {
    await resetLadderData();
  }

  const pillarMap = new Map();
  for (const [index, pillar] of data.meta.pillars.entries()) {
    const created = await prisma.pillar.create({
      data: {
        name: pillar.code,
        description: pillar.name,
        sortOrder: index,
      },
    });
    pillarMap.set(pillar.code, created);
  }

  const pathMeta = new Map(data.meta.career_paths.map((item) => [item.code, item.name]));
  pathMeta.set(MANAGER_TRACK_CODE, "Manager Track");

  const pathRecords = new Map();
  for (const [code, name] of pathMeta.entries()) {
    const description =
      code === MANAGER_TRACK_CODE
        ? `Imported from ${data.source.title}. Leadership and management-oriented ladder.`
        : `Imported from ${data.source.title}. Career path for ${name}.`;
    const created = await prisma.careerPath.create({ data: { name, description } });
    pathRecords.set(code, created);
  }

  const levelRecords = new Map();
  const icPathCodes = data.meta.career_paths.map((item) => item.code);
  const commonLevels = data.paths.COMMON ?? {};

  for (const [levelIndex, [levelName, levelDefinition]] of Object.entries(commonLevels).entries()) {
    const level = await prisma.level.create({
      data: {
        name: levelName,
        description: buildLevelDescription("COMMON", levelName, levelDefinition, null),
      },
    });
    levelRecords.set(`COMMON.${levelName}`, level);

    for (const pathCode of icPathCodes) {
      await prisma.pathLevel.create({
        data: {
          careerPathId: pathRecords.get(pathCode).id,
          levelId: level.id,
          sortOrder: levelIndex + 1,
        },
      });
    }

    let sortOrder = 1;
    for (const pillarCode of Object.keys(levelDefinition.pillars ?? {})) {
      const pillar = pillarMap.get(pillarCode);
      const statements = levelDefinition.pillars[pillarCode] ?? [];
      for (const statement of statements) {
        await prisma.expectationItem.create({
          data: {
            levelId: level.id,
            pillarId: pillar.id,
            sortOrder: sortOrder++,
            title: truncateTitle(statement),
            description: statement,
            guidance: buildExpectationGuidance("COMMON", levelName, pillarCode, levelDefinition, null),
          },
        });
      }
    }
  }

  for (const [pathCode, levels] of Object.entries(data.paths)) {
    if (pathCode === "COMMON") continue;
    const pathName = pathMeta.get(pathCode);
    if (!pathName) continue;

    const commonCount = Object.keys(commonLevels).length;
    let offset = commonCount;

    for (const [localIndex, levelName] of Object.keys(levels).entries()) {
      const { definition, inheritedFrom } = resolveLevelDefinition(data, pathCode, levelName);
      const levelRecord = await prisma.level.create({
        data: {
          name: `${pathName} · ${levelName}`,
          description: buildLevelDescription(pathName, levelName, definition, inheritedFrom),
        },
      });
      levelRecords.set(`${pathCode}.${levelName}`, levelRecord);

      await prisma.pathLevel.create({
        data: {
          careerPathId: pathRecords.get(pathCode).id,
          levelId: levelRecord.id,
          sortOrder: offset + localIndex + 1,
        },
      });

      let sortOrder = 1;
      for (const pillarCode of Object.keys(definition.pillars ?? {})) {
        const pillar = pillarMap.get(pillarCode);
        const statements = definition.pillars[pillarCode] ?? [];
        for (const statement of statements) {
          await prisma.expectationItem.create({
            data: {
              levelId: levelRecord.id,
              pillarId: pillar.id,
              sortOrder: sortOrder++,
              title: truncateTitle(statement),
              description: statement,
              guidance: buildExpectationGuidance(pathName, levelName, pillarCode, definition, inheritedFrom),
            },
          });
        }
      }
    }
  }

  return {
    sourceTitle: data.source.title,
    pathCount: pathRecords.size,
    levelCount: await prisma.level.count(),
    pillarCount: await prisma.pillar.count(),
    expectationCount: await prisma.expectationItem.count(),
    pathIds: Object.fromEntries(Array.from(pathRecords.entries()).map(([code, record]) => [code, record.id])),
    levelIds: Object.fromEntries(Array.from(levelRecords.entries()).map(([key, record]) => [key, record.id])),
  };
}

if (process.argv[1] === __filename) {
  importLadder()
    .then((result) => {
      console.log(`Imported ladder: ${result.sourceTitle}`);
      console.log(`Paths: ${result.pathCount}`);
      console.log(`Levels: ${result.levelCount}`);
      console.log(`Pillars: ${result.pillarCount}`);
      console.log(`Expectations: ${result.expectationCount}`);
    })
    .catch((error) => {
      console.error(error);
      process.exitCode = 1;
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
