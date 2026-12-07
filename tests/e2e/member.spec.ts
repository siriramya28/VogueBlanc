import { test, expect } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";
import { randomUUID } from "node:crypto";

test.skip(
  !process.env.VOGUEBLANC_MEMBER_TESTS,
  "Requires an isolated Supabase project and running worker.",
);
test("member lifecycle: signup, upload, cutout, save, RSVP, publish, privacy, cancellation and deletion", async ({
  page,
}) => {
  test.setTimeout(180000);
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  const admin = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false },
  });
  const suffix = randomUUID().slice(0, 8),
    email = `vogueblanc-${suffix}@example.com`,
    password = "Test-only-password-987!";
  const otherEmail = `other-${suffix}@example.com`;
  const eventId = randomUUID();
  let memberId: string | undefined, otherId: string | undefined;
  const { error: eventError } = await admin
    .from("events")
    .insert({
      id: eventId,
      title: `Test runway ${suffix}`,
      city: "Paris",
      venue: "Integration hall",
      category: "Runway",
      starts_at: new Date(Date.now() + 86400000).toISOString(),
      description: "Isolated automated test event.",
      dress_code: "Tailoring",
      capacity: 2,
      published: true,
      demo: false,
    });
  expect(eventError).toBeNull();
  try {
    await page.goto("/");
    await page.getByRole("button", { name: "Become a member" }).click();
    await page
      .getByRole("button", { name: "New here? Create an account" })
      .click();
    await page.getByLabel("Your handle").fill(`tester_${suffix}`);
    await page.getByLabel("Email", { exact: true }).fill(email);
    await page.getByLabel("Password", { exact: true }).fill(password);
    await page
      .getByRole("button", { name: "Create account", exact: true })
      .click();
    await expect(
      page.getByRole("button", { name: `@tester_${suffix}` }),
    ).toBeVisible();
    memberId = (await admin.auth.admin.listUsers()).data.users.find(
      (u) => u.email === email,
    )?.id;
    expect(memberId).toBeTruthy();
    await page
      .getByRole("navigation")
      .getByRole("button", { name: "My wardrobe" })
      .click();
    await page.getByRole("button", { name: "Add a garment" }).click();
    await page.getByLabel("Garment name").fill("My private blazer");
    await page
      .getByLabel("Category", { exact: true })
      .selectOption("Outerwear");
    const buffer = await sharp("public/garments/blazer.svg").png().toBuffer();
    await page
      .getByLabel("Photo · JPG, PNG, or WebP · up to 10 MB")
      .setInputFiles({ name: "blazer.png", mimeType: "image/png", buffer });
    await page
      .getByRole("button", { name: "Add garment", exact: true })
      .click();
    const card = page
      .locator(".wardrobe-card")
      .filter({ hasText: "My private blazer" });
    await expect(card).toBeVisible();
    await expect(card.locator(".wardrobe-kind")).toHaveText("YOUR WARDROBE", {
      timeout: 100000,
    });
    await card.getByRole("button", { name: "Edit", exact: true }).click();
    await page.getByLabel("Representative color").fill("#ff5500");
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByRole("dialog")).not.toBeVisible();
    await card.getByRole("button", { name: "Style this piece" }).click();
    await page.getByLabel("Look name").fill("A private account look");
    await page.getByLabel("Dress for an occasion").selectOption(eventId);
    await page.getByRole("button", { name: "Save look", exact: true }).click();
    await expect(
      page
        .getByRole("status")
        .filter({ hasText: "Look saved to your account." }),
    ).toBeVisible();
    await page
      .getByRole("navigation")
      .getByRole("button", { name: "My plans" })
      .click();
    await page.getByRole("button", { name: "Open in studio" }).click();
    await expect(page.getByLabel("Look name")).toHaveValue(
      "A private account look",
    );
    // Update the same row, exercising column-level grants used by the Save action.
    await page.getByLabel("Look name").fill("Updated account look");
    await page.getByRole("button", { name: "Save look", exact: true }).click();
    await expect
      .poll(
        async () =>
          (await admin.from("outfits").select("title").eq("user_id", memberId!))
            .data?.[0]?.title,
      )
      .toBe("Updated account look");
    await page
      .getByRole("button", { name: "Publish to the community" })
      .click();
    await page.getByRole("button", { name: "Publish publicly" }).click();
    await expect(page.getByRole("dialog")).not.toBeVisible();
    await page
      .getByRole("navigation")
      .getByRole("button", { name: "Lookbooks", exact: true })
      .click();
    await expect(
      page
        .locator(".published-look")
        .filter({ hasText: "Updated account look" }),
    ).toBeVisible();
    await page
      .getByRole("navigation")
      .getByRole("button", { name: "Discover", exact: true })
      .click();
    await page.getByLabel("Search events").fill(suffix);
    await page.locator(".event-card").click();
    await page.getByRole("button", { name: "Reserve a pass" }).click();
    await expect(page.getByRole("dialog")).not.toBeVisible();
    await page
      .getByRole("navigation")
      .getByRole("button", { name: "My plans" })
      .click();
    await expect(
      page.locator(".pass").filter({ hasText: suffix }),
    ).toBeVisible();
    const created = await admin.auth.admin.createUser({
      email: otherEmail,
      password,
      email_confirm: true,
    });
    expect(created.error).toBeNull();
    otherId = created.data.user!.id;
    const other = createClient(url, anon, { auth: { persistSession: false } });
    expect(
      (await other.auth.signInWithPassword({ email: otherEmail, password }))
        .error,
    ).toBeNull();
    for (const table of ["garments", "outfits", "reservations"]) {
      const result = await other
        .from(table)
        .select("*")
        .eq("user_id", memberId!);
      expect(result.error).toBeNull();
      expect(result.data).toEqual([]);
    }
    const garment = (
      await admin.from("garments").select("*").eq("user_id", memberId!)
    ).data![0];
    expect(
      (await other.storage.from("wardrobe").download(garment.object_path))
        .error,
    ).not.toBeNull();
    await page
      .getByRole("button", { name: "Cancel reservation", exact: true })
      .click();
    await expect(page.locator(".pass")).toHaveCount(0);
    await page
      .getByRole("navigation")
      .getByRole("button", { name: "Lookbooks", exact: true })
      .click();
    await page
      .locator(".published-look")
      .filter({ hasText: "Updated account look" })
      .getByRole("button", { name: "Unpublish" })
      .click();
    await expect(
      page
        .locator(".published-look")
        .filter({ hasText: "Updated account look" }),
    ).toHaveCount(0);
    await page.getByRole("button", { name: `@tester_${suffix}` }).click();
    await page
      .getByText("Delete account and personal data", { exact: true })
      .click();
    await page.getByLabel("Confirmation", { exact: true }).fill("DELETE");
    await page
      .getByRole("button", { name: "Permanently delete account" })
      .click();
    await expect(
      page.getByRole("button", { name: "Become a member" }),
    ).toBeVisible();
    expect(
      (await admin.auth.admin.getUserById(memberId!)).data.user,
    ).toBeNull();
    expect((await admin.storage.from("wardrobe").list(memberId!)).data).toEqual(
      [],
    );
  } finally {
    for (const id of [memberId, otherId])
      if (id) {
        const garments = await admin
          .from("garments")
          .select("object_path,cutout_path,thumbnail_path")
          .eq("user_id", id);
        const paths = (garments.data || [])
          .flatMap((g) => [g.object_path, g.cutout_path, g.thumbnail_path])
          .filter(Boolean);
        if (paths.length) await admin.storage.from("wardrobe").remove(paths);
        const books = await admin
          .from("lookbooks")
          .select("image_path")
          .eq("user_id", id);
        if (books.data?.length)
          await admin.storage
            .from("lookbooks")
            .remove(books.data.map((b) => b.image_path));
        await admin.auth.admin.deleteUser(id);
      }
    await admin.from("events").delete().eq("id", eventId);
  }
});
