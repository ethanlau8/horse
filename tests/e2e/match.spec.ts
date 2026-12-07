import { test, expect } from "@playwright/test";
test("create and reopen a saved match", async ({ page }) => {
  await page.goto("");
  await page.getByLabel("Red player").fill("Alice");
  await page.getByLabel("Blue player").fill("Bob");
  await page.getByLabel("Battlefield").fill("Sandbox");
  await page.getByRole("button", { name: "Create match" }).click();
  await expect(page.getByText("Saved match · Setup")).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: /Sandbox · Alice/ }).click();
  await expect(page.getByText("Saved match · Setup")).toBeVisible();
  await expect(page.getByText("Alice")).toBeVisible();
});
