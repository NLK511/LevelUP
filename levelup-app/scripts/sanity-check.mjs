import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const failures = [];

function check(condition, message) {
  if (!condition) failures.push(message);
}

function readText(relativePath) {
  return readFileSync(path.join(root, relativePath), "utf8");
}

const criticalFiles = [
  "src/app/login/page.tsx",
  "src/app/signup/page.tsx",
  "src/app/dashboard/page.tsx",
  "src/app/manager/page.tsx",
  "src/app/admin/ladder/page.tsx",
  "src/app/admin/users/page.tsx",
  "src/app/admin/exports/page.tsx",
  "src/app/api/auth/[...nextauth]/route.ts",
  "src/app/api/files/[attachmentId]/route.ts",
  "src/auth.ts",
  "prisma/schema.prisma",
  ".env.example",
  "docker-compose.yml",
];

for (const file of criticalFiles) {
  check(existsSync(path.join(root, file)), `Missing required file: ${file}`);
}

const envExample = readText(".env.example");
check(envExample.includes("DATABASE_URL="), ".env.example must include DATABASE_URL");
check(envExample.includes("AUTH_SECRET="), ".env.example must include AUTH_SECRET");

const packageJson = JSON.parse(readText("package.json"));
check(Boolean(packageJson.scripts?.build), "package.json must define build script");
check(Boolean(packageJson.scripts?.lint), "package.json must define lint script");
check(Boolean(packageJson.scripts?.test), "package.json must define test script");
check(Boolean(packageJson.scripts?.sanity), "package.json must define sanity script");

const schema = readText("prisma/schema.prisma");
for (const modelName of ["User", "CareerPath", "Level", "Pillar", "ExpectationItem", "Evidence", "Review"]) {
  check(schema.includes(`model ${modelName}`), `Prisma schema must include model ${modelName}`);
}

if (failures.length > 0) {
  console.error("Sanity checks failed:");
  for (const failure of failures) {
    console.error(`- ${failure}`);
  }
  process.exit(1);
}

console.log("Sanity checks passed.");
