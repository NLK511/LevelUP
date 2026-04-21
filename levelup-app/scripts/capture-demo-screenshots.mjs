import fs from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright";

const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:3000";
const outputDir = path.resolve(process.cwd(), "../docs/demo/screenshots");

async function ensureDir() {
  await fs.mkdir(outputDir, { recursive: true });
}

async function signIn(page, email, password) {
  await page.goto(`${baseURL}/login`, { waitUntil: "networkidle" });
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: /sign in/i }).click();
  await page.waitForLoadState("networkidle");
}

async function capture(page, name, options = {}) {
  await page.screenshot({
    path: path.join(outputDir, name),
    fullPage: true,
    ...options,
  });
}

const accounts = {
  admin: { email: "admin@levelup.local", password: "admin1234" },
  manager: { email: "manager@levelup.local", password: "admin1234" },
  employee: { email: "employee@levelup.local", password: "employee1234" },
};

const browser = await chromium.launch({ headless: true });

try {
  await ensureDir();

  const loginPage = await browser.newPage({ viewport: { width: 1440, height: 960 } });
  await loginPage.goto(`${baseURL}/login`, { waitUntil: "networkidle" });
  await capture(loginPage, "01-login.png");
  await loginPage.close();

  const employeePage = await browser.newPage({ viewport: { width: 1440, height: 1200 } });
  await signIn(employeePage, accounts.employee.email, accounts.employee.password);
  await employeePage.goto(`${baseURL}/dashboard`, { waitUntil: "networkidle" });
  await capture(employeePage, "02-employee-dashboard.png");
  await employeePage.getByText(/No evidence yet/i).first().click();
  await employeePage.waitForLoadState("networkidle");
  await employeePage.getByLabel("Visibility").last().selectOption("SHARED");
  await employeePage.getByLabel("Title").last().fill("Cross-team update shared with coach for review");
  await employeePage.getByLabel("Description").last().fill("Example draft evidence prepared in the expectation dialog and marked as shared so the direct manager can review it.");
  await capture(employeePage, "03-employee-expectation-dialog.png");
  await employeePage.close();

  const managerPage = await browser.newPage({ viewport: { width: 1440, height: 1200 } });
  await signIn(managerPage, accounts.manager.email, accounts.manager.password);
  await managerPage.goto(`${baseURL}/manager`, { waitUntil: "networkidle" });
  await capture(managerPage, "04-manager-dashboard.png");
  await managerPage.getByRole("link", { name: /open/i }).first().click();
  await managerPage.waitForLoadState("networkidle");
  await capture(managerPage, "05-manager-review.png");
  await managerPage.close();

  const adminPage = await browser.newPage({ viewport: { width: 1440, height: 1200 } });
  await signIn(adminPage, accounts.admin.email, accounts.admin.password);
  await adminPage.goto(`${baseURL}/admin/users`, { waitUntil: "networkidle" });
  await capture(adminPage, "06-admin-users.png");
  await adminPage.goto(`${baseURL}/admin/ladder`, { waitUntil: "networkidle" });
  await capture(adminPage, "07-admin-ladder.png");
  await adminPage.goto(`${baseURL}/admin/exports`, { waitUntil: "networkidle" });
  await capture(adminPage, "08-admin-exports.png");
  await adminPage.close();
} finally {
  await browser.close();
}
