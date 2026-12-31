import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH,
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});
const url = "http://127.0.0.1:3000";
const tag = Date.now();
async function start(width) {
  const p = await browser.newPage({ viewport: { width, height: 870 } });
  p.setDefaultTimeout(10000);
  p.on("pageerror", (e) => console.error(e.message));
  await p.goto(url);
  await p.getByText("Welcome back").waitFor();
  return p;
}
const click = (p, name) => p.getByRole("button", { name, exact: true }).click();
async function signup(p, role) {
  await click(p, "New to Sweety? Create account");
  await p.locator("[name=role]").selectOption(role);
  const fields = {
    name: role === "doctor" ? "Dr Nisha Roy" : "Rohan Singh",
    email: role + tag + "@example.org",
    password: "FictionalPass123",
  };
  if (role === "doctor")
    Object.assign(fields, {
      registration: "DEMO-592",
      specialty: "Endocrinology",
      clinic: "River Clinic",
    });
  for (const [key, value] of Object.entries(fields))
    await p.locator("[name=" + key + "]").fill(value);
  await click(p, "Create account");
}
try {
  const d = await start(1200),
    p = await start(390),
    r = await start(900);
  await signup(d, "doctor");
  await d.getByText("Awaiting doctor approval").waitFor();
  await click(r, "Doctor application review");
  await r.getByLabel("Reviewer key").fill(process.env.REVIEWER_KEY);
  await click(r, "View applications");
  await r
    .locator("section")
    .filter({ hasText: "doctor" + tag + "@example.org" })
    .getByText("Approve", { exact: true })
    .click();
  await r
    .getByText("doctor" + tag + "@example.org", { exact: false })
    .waitFor({ state: "hidden" });
  await click(d, "Check status");
  await click(d, "My patients");
  const code = await d.locator("h2").filter({ hasText: /DOC-/ }).innerText();
  await signup(p, "patient");
  await click(p, "Add reading");
  await p.locator("[name=value]").fill("91");
  await click(p, "Save reading");
  await p.getByText("1 of 4").waitFor();
  await click(p, "My doctors");
  await p.getByLabel("Doctor ID").fill(code);
  await click(p, "Find doctor");
  await p.getByText("Reading saved").waitFor({ state: "hidden" });
  await p.screenshot({ path: "screenshots/connect.png", fullPage: true });
  await click(p, "Send request");
  await p.getByText("Cancel request").waitFor();
  await click(d, "Refresh");
  await d.getByText("Accept", { exact: true }).waitFor();
  await d.screenshot({ path: "screenshots/requests.png", fullPage: true });
  await click(d, "Accept");
  await click(d, "View journal");
  await d.locator(".latest").filter({ hasText: "91" }).waitFor();
  await click(p, "Notifications");
  await p.getByText(/accepted your request/).waitFor();
  await click(p, "Mark all read");
  await click(p, "My doctors");
  await click(p, "Disconnect");
  await click(p, "Stop sharing");
  await d.getByText("View doctor ID and requests").waitFor();
  assert.equal(await d.locator(".latest").count(), 0);
  console.log("Connection flow passed");
} finally {
  await browser.close();
}
