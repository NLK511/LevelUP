import { expect, test, type Page } from "@playwright/test";

const adminEmail = process.env.E2E_ADMIN_EMAIL ?? "admin@levelup.local";
const adminPassword = process.env.E2E_ADMIN_PASSWORD ?? "admin1234";
const employeeEmail = process.env.E2E_EMPLOYEE_EMAIL ?? "employee@levelup.local";
const employeePassword = process.env.E2E_EMPLOYEE_PASSWORD ?? "employee1234";
const managerEmail = process.env.E2E_MANAGER_EMAIL ?? "manager@levelup.local";
const managerPassword = process.env.E2E_MANAGER_PASSWORD ?? "admin1234";

async function signIn(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: /sign in/i }).click();
}

test.describe("LevelUP MVP smoke journeys", () => {
  test("employee can sign in and browse the dashboard", async ({ page }) => {
    await signIn(page, employeeEmail, employeePassword);
    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.getByText(/Employee dashboard/i)).toBeVisible();
    await expect(page.getByText(/Browse expectations by pillar/i)).toBeVisible();
  });

  test("manager can access direct reports", async ({ page }) => {
    await signIn(page, managerEmail, managerPassword);
    await page.goto("/manager");
    await expect(page.getByText(/Manager dashboard/i)).toBeVisible();
    await expect(page.getByText(/Direct reports/i)).toBeVisible();
  });

  test("admin can access exports", async ({ page }) => {
    await signIn(page, adminEmail, adminPassword);
    await page.goto("/admin/exports");
    await expect(page.getByText(/CSV exports/i)).toBeVisible();
    await expect(page.getByRole("link", { name: /Download users CSV/i })).toBeVisible();
  });
});
