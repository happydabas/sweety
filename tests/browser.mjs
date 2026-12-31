import { chromium } from "playwright-core";
const b = await chromium.launch({
  executablePath: process.env.CHROME_PATH,
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});
const p = await b.newPage({ viewport: { width: 1360, height: 1000 } });
p.setDefaultTimeout(4500);
p.on("pageerror", (e) => console.log("error", e.message));
p.on("response", (r) => {
  if (r.status() >= 400) console.log(r.status(), r.url());
});
const click = (name) =>
  p.getByRole("button", { name, exact: true }).first().click();
await p.goto("http://127.0.0.1:3000");
await click("Patient demo");
await p.waitForSelector(".slot");
await p.mouse.move(0, 0);
await p.waitForTimeout(600);
await p.screenshot({ path: "screenshots/overview.png", fullPage: true });
await p.setViewportSize({ width: 390, height: 844 });
await p.waitForTimeout(400);
await p.screenshot({ path: "screenshots/mobile.png", fullPage: true });
await click("7 days");
await p
  .locator("button[aria-pressed=true]")
  .filter({ hasText: "7 days" })
  .waitFor();
await click("Previous day");
await p.getByText("4 of 4").waitFor();
await click("Next day");
await p.getByText("3 of 4").waitFor();
for (const width of [320, 420, 768, 820]) {
  await p.setViewportSize({ width, height: 844 });
  await p.waitForTimeout(160);
  if (
    await p.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    )
  )
    throw Error("Overflow at " + width);
}
await p.setViewportSize({ width: 390, height: 844 });
await click("Add reading");
await p.locator("[name=value]").fill("141");
await click("Save reading");
await p.getByText("4 of 4").waitFor();
await click("History");
await click("Edit reading");
await p.locator("[name=value]").fill("135");
await click("Save reading");
await p.waitForSelector("dialog:not([open])", { state: "attached" });
await click("Delete reading");
await click("Delete");
await click("Reports");
await click("Previous month");
await p.waitForSelector(".record");
await p.getByText("Reading deleted").waitFor({ state: "hidden" });
await p.screenshot({ path: "screenshots/report.png" });
await click("Account");
await click("Sign out");
await click("Doctor demo");
await p.waitForSelector(".slot");
await p.locator("select").selectOption({ index: 1 });
await p.getByRole("heading", { name: "Isha Patel" }).waitFor();
console.log("browser passed");
await b.close();
