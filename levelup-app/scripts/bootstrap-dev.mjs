import { existsSync } from "node:fs";
import { execSync } from "node:child_process";
import path from "node:path";

const root = process.cwd();

function run(command) {
  console.log(`\n> ${command}`);
  execSync(command, { stdio: "inherit", cwd: root, env: process.env });
}

function ensureFile(relativePath, message) {
  const target = path.join(root, relativePath);
  if (!existsSync(target)) {
    console.error(message);
    process.exit(1);
  }
}

ensureFile("package.json", "Run this script from the levelup-app directory.");
ensureFile("prisma/schema.prisma", "Missing prisma/schema.prisma. Run this script from levelup-app.");

const hasEnv = existsSync(path.join(root, ".env"));
if (!hasEnv) {
  console.warn("No .env file found. Copy .env.example to .env before continuing if needed.");
}

run("npm install");
run("npm run prisma:generate");
run("npm run prisma:push");

console.log("\nBootstrap complete.");
console.log("Next steps:");
console.log("- optional seed: npm run db:seed");
console.log("- start app: npm run dev");
