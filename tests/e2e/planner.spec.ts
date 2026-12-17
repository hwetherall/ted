import { test, expect } from "@playwright/test";

const origin = process.env.PLANNER_TEST_URL || "http://127.0.0.1:3027";
test.use({ baseURL: origin });

test("old guest, team sheet and admin tools are closed", async ({
  request,
}) => {
  for (const url of [
    "/ted/old",
    "/login",
    "/trip",
    "/trip/vault",
    "/admin/ledger",
    "/admin/intake",
    "/admin/itinerary",
    "/api/vault/upload-url",
    "/api/auth/punter/options",
  ]) {
    expect((await request.get(url)).status(), url).toBe(404);
  }
  expect((await request.post("/api/auth/punter/verify")).status()).toBe(404);
});

test("committee preview from headcount to decisions", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(err.message));
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  const visit = async (name: string) => {
    await page.getByRole("navigation").getByText(name, { exact: true }).click();
    await expect(
      page.locator("nav").getByText(name, { exact: true }),
    ).toHaveAttribute("aria-current", "page");
  };
  await page.goto("/?preview=1");
  await expect(page.getByText(/Local preview/)).toBeVisible();
  await visit("Budget");
  await expect(page.getByText("$556.37")).toBeVisible();
  await btn("Add unnamed guest").click();
  await expect(page.getByText("13 expected · 12 paying")).toBeVisible();
  await btn("Remove unnamed guest").click();
  await btn("Edit price").click();
  await page.getByLabel("AUD per payer").fill("550");
  await btn("Save changes").click();
  await expect(page.getByText("Shortfall")).toBeVisible();
  await visit("People");
  await btn("Add guest").click();
  await page.getByLabel("Full name").fill("Test Guest");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Add guest" })
    .click();
  await expect(page.getByText("13 expected · 12 paying")).toBeVisible();
  await visit("Houses");
  await btn("Add house").click();
  await page.getByText("Price, capacity & listing details").click();
  await page
    .getByLabel("Paste listing")
    .fill(
      "Test House\n14 guests · 6 bedrooms · 10 beds\n$2,000 AUD for 2 nights",
    );
  await btn("Fill from text").click();
  await expect(page.getByLabel("Max guests")).toHaveValue("14");
  await btn("Save changes").click();
  await btn("Use in budget").click();
  await expect(page.getByText(/is in the forecast/)).toBeVisible();
  await visit("Budget");
  await expect(page.getByText("$2,180")).toBeVisible();
  await visit("Tasks");
  const karting = page
    .locator(".job")
    .filter({ hasText: "Confirm go-kart availability" });
  await btn("All tasks").click();
  await expect(karting.getByRole("checkbox").first()).toBeDisabled();
  await expect(karting.getByText("Waiting for final attendance")).toBeVisible();
  const trivia = page
    .locator(".job")
    .filter({ hasText: "Plan trivia and games" });
  await trivia.getByRole("checkbox").first().check();
  await expect(trivia.getByText(/1 of 3 done/)).toBeVisible();
  await expect(page.getByText("0 of 9 tasks complete.")).toBeVisible();
  await trivia.getByRole("checkbox").nth(1).check();
  await trivia.getByRole("checkbox").nth(2).check();
  await expect(page.getByText("1 of 9 tasks complete.")).toBeVisible();
  await visit("Decisions");
  const vote = page.getByRole("button", { name: /^Fish and chips/ });
  await vote.click();
  await expect(vote).toHaveAttribute("aria-pressed", "true");
  await vote.click();
  await expect(vote).toHaveAttribute("aria-pressed", "false");
  await vote.click();
  await page.reload();
  await expect(vote).toHaveAttribute("aria-pressed", "true");
  await visit("Weekend");
  await page.getByRole("button", { name: "Edit", exact: true }).first().click();
  await page.getByLabel("Booking status").selectOption("Researching");
  await btn("Save changes").click();
  await expect(page.getByText("Researching")).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  for (const name of [
    "Budget",
    "Tasks",
    "People",
    "Decisions",
    "Houses",
    "Weekend",
    "Overview",
  ]) {
    await btn("Navigation").click();
    await visit(name);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
      name,
    ).toBeLessThanOrEqual(390);
  }
  expect(errors).toEqual([]);
});

test("personal checklist and delegated steps persist", async ({ page }) => {
  await page.goto("/?preview=1");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await button("View my tasks").click();
  await expect(button("My tasks")).toHaveAttribute("aria-pressed", "true");
  const initial = await page.locator(".job").count();
  await button("All tasks").click();
  await page
    .getByLabel("Assign Find a local pub that can seat the group")
    .selectOption("Harry");
  await button("My tasks").click();
  await expect(page.locator(".job")).toHaveCount(initial + 1);
  await page.reload();
  await expect(button("My tasks")).toHaveAttribute("aria-pressed", "true");
  const pub = page.getByRole("checkbox", {
    name: "Find a local pub that can seat the group",
  });
  await pub.check();
  await expect(pub).toBeChecked();
  await button("All tasks").click();
  await button("Edit Shortlist houses in Cape Woolamai").click();
  const modal = page.getByRole("dialog");
  await modal
    .getByRole("combobox", { name: "Assigned to", exact: true })
    .selectOption("Sam Brand");
  await button("Add subtask").click();
  await modal.getByLabel("Subtask 5", { exact: true }).fill("Check heating");
  await modal.getByLabel("Assign Check heating").selectOption("Harry");
  await button("Save changes").click();
  await button("My tasks").click();
  await expect(page.getByText("Check heating", { exact: true })).toBeVisible();
  await expect(page.locator(".job")).toHaveCount(initial + 2);
  await button("Edit Shortlist houses in Cape Woolamai").click();
  await button("Remove subtask 5").click();
  await button("Save changes").click();
  await expect(page.locator(".job")).toHaveCount(initial + 1);
});
test("link-only shortlist keeps the allowance and lets organisers change the link", async ({
  page,
}) => {
  await page.goto("/?preview=1");
  await page.getByRole("navigation").getByText("Houses").click();
  await page.getByText("Add house").click();
  const link = page.getByLabel("Airbnb or property link");
  await link.fill("https://www.airbnb.com.au/rooms/1234567");
  await page.getByText("Save changes").click();
  await expect(
    page.getByRole("heading", { name: "Airbnb · 1234567" }),
  ).toBeVisible();
  await expect(page.getByText("Price pending")).toBeVisible();
  await expect(page.getByText("Use in budget")).toHaveCount(0);
  await page.getByText("Edit", { exact: true }).click();
  await link.fill("https://www.airbnb.com.au/rooms/7654321");
  await page.getByLabel("Property name").fill("Beach House");
  await page.getByText("Save changes").click();
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Beach House" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "View listing" }),
  ).toHaveAttribute("href", "https://www.airbnb.com.au/rooms/7654321");
  await page.getByRole("navigation").getByText("Budget").click();
  await expect(page.getByText("$556.37")).toBeVisible();
});

test("attendance gates the booking and a participant change requests review", async ({
  page,
}) => {
  await page.goto("/?preview=1");
  const tab = async (name: string) =>
    page.getByRole("navigation").getByText(name, { exact: true }).click();
  await tab("Tasks");
  await page.getByRole("button", { name: "Agent", exact: true }).click();
  await expect(page.getByText("Confirm how many beds we need")).toBeVisible();
  await tab("People");
  for (let i = 0; i < 7; i++)
    await page.getByLabel("Remove unnamed guest").click();
  for (const name of ["Harry", "Sam Edwards", "Siyan MJ", "Taylor McNab"]) {
    await page.locator("button.line").filter({ hasText: name }).click();
    await page
      .getByRole("combobox", { name: "Attendance" })
      .selectOption("Confirmed");
    await page.getByRole("button", { name: "Save changes" }).click();
  }
  await tab("Tasks");
  await page.getByRole("button", { name: "All tasks", exact: true }).click();
  const karting = page
    .locator(".job")
    .filter({ hasText: "Confirm go-kart availability" });
  await expect(karting.getByText("5 drivers", { exact: true })).toBeVisible();
  await expect(karting.getByRole("checkbox").last()).toBeDisabled();
  await karting.getByRole("checkbox").first().check();
  await karting.getByRole("checkbox").last().check();
  await tab("People");
  await page.locator("button.line").filter({ hasText: "Harry" }).click();
  await page.getByRole("checkbox", { name: "Karting" }).uncheck();
  await page.getByRole("button", { name: "Save changes" }).click();
  await tab("Tasks");
  await page.getByRole("button", { name: "All tasks", exact: true }).click();
  await expect(karting.getByText("4 drivers", { exact: true })).toBeVisible();
  await expect(karting.getByText(/Previously completed/)).toHaveCount(2);
});
