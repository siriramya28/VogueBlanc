import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
test.skip(
  !!process.env.VOGUEBLANC_MEMBER_TESTS,
  "Guest suite runs without backend configuration.",
);
test("discover, search, filter and style for a sample occasion", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Good plans. Even better outfits." }),
  ).toBeVisible();
  await page.getByLabel("Search events").fill("Copenhagen");
  await expect(page.locator(".event-card")).toHaveCount(1);
  await page.locator(".event-card").click();
  await expect(page.getByRole("dialog")).toContainText("fictional event");
  await page.getByRole("button", { name: "Plan a look" }).click();
  await expect(page.getByLabel("Dress for an occasion")).toHaveValue(
    "sample-studio",
  );
  await expect(page.locator("canvas")).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});
test("compose, transform, undo, reload draft, and export a real vertical PNG", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("navigation")
    .getByRole("button", { name: "Styling studio" })
    .click();
  await page
    .getByRole("button", { name: "The tailored blazer Outerwear", exact: true })
    .click();
  await page.getByLabel("Rotation", { exact: true }).fill("25");
  await expect(page.getByText("Rotation · 25°")).toBeVisible();
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(page.getByText("Rotation · 0°")).toBeVisible();
  await page.getByRole("button", { name: "Redo", exact: true }).click();
  await page.getByLabel("Look name").fill("My first edit");
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          JSON.parse(localStorage.getItem("vb-draft") || "{}").items?.[0]
            ?.rotation,
      ),
    )
    .toBe(25);
  await page.reload();
  await page
    .getByRole("navigation")
    .getByRole("button", { name: "Styling studio" })
    .click();
  await expect(page.getByLabel("Look name")).toHaveValue("My first edit");
  await expect(page.locator(".layer-row")).toHaveCount(1);
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export lookbook" }).click();
  const download = await downloadPromise;
  const bytes = await readFile((await download.path())!);
  expect(bytes.subarray(1, 4).toString()).toBe("PNG");
  expect(bytes.readUInt32BE(16)).toBe(1080);
  expect(bytes.readUInt32BE(20)).toBe(1920);
});
test("empty states, guest membership boundary, and mobile layout", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByLabel("Search events").fill("not-a-real-city");
  await expect(
    page.getByRole("heading", { name: "No occasions found." }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Reset filters", exact: true })
    .click();
  await expect(page.locator(".event-card")).toHaveCount(3);
  await page
    .getByRole("navigation")
    .getByRole("button", { name: "My wardrobe" })
    .click();
  await page.getByRole("button", { name: "Add a garment" }).click();
  await expect(page.getByRole("dialog")).toContainText(
    "Member accounts are not configured",
  );
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).not.toBeVisible();
  await page
    .getByRole("navigation")
    .getByRole("button", { name: "My plans" })
    .click();
  await expect(
    page.getByRole("heading", { name: "Keep the looks. Make the plans." }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});
test("account deletion is unavailable without server configuration", async ({
  request,
}) => {
  const result = await request.delete("/api/account");
  expect(result.status()).toBe(503);
});
