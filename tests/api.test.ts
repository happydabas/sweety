import { beforeAll, beforeEach, afterAll, it, expect } from "vitest";
import request from "supertest";
import { connect } from "../server/db";
import { api } from "../server/api";
let db: Awaited<ReturnType<typeof connect>>;
let app: ReturnType<typeof api>;
let a: ReturnType<typeof request.agent>;
const login = { name: "Test", email: "a@example.org", password: "test-pass" };
const sample = { day: "2024-12-31", slot: 1, value: 100 };
beforeAll(async () => {
  db = await connect("");
  app = api(db.query);
  a = request.agent(app);
  await a.post("/register").send(login).expect(200);
}, 30000);
afterAll(() => db.close());
beforeEach(async () => {
  await db.query("DELETE FROM readings");
});
it("rejects invalid values, missing values, bad slots, dates and future entries", async () => {
  for (const change of [
    { value: 39 },
    { value: 601 },
    { value: 1.5 },
    { value: null },
    { value: undefined },
    { slot: 4 },
    { day: "2024-02-30" },
    { day: "2999-01-01" },
  ])
    await a
      .post("/readings")
      .send({ ...sample, ...change })
      .expect(400);
});
it("enforces unique slots, including concurrent writes and edits", async () => {
  const attempts = await Promise.all(
    [1, 2].map(() => a.post("/readings").send(sample)),
  );
  expect(attempts.map((r) => r.status).sort()).toEqual([201, 409]);
  for (const slot of [0, 2, 3])
    await a
      .post("/readings")
      .send({ ...sample, slot, value: 100 + slot })
      .expect(201);
  const full = await a.post("/readings").send(sample).expect(409);
  expect(full.body.error).toContain("only 4");
  const { body } = await a.get("/readings?limit=2&page=2").expect(200);
  expect(body.rows).toHaveLength(2);
  expect(body.total).toBe(4);
  await a
    .put("/readings/" + body.rows[0].id)
    .send({ ...sample, slot: 3 })
    .expect(409);
});
it("handles previous December, inclusive month to date and empty days", async () => {
  for (const [slot, value] of [100, 100, 102, 103].entries())
    await a
      .post("/readings")
      .send({ ...sample, slot, value })
      .expect(201);
  await a
    .post("/readings")
    .send({ ...sample, day: "2025-01-01", value: 40 })
    .expect(201);
  await a
    .post("/readings")
    .send({ ...sample, day: "2025-01-03", value: 600 })
    .expect(201);
  const report = async (period: string) =>
    (await a.get("/reports?date=2025-01-02&period=" + period).expect(200)).body;
  expect(await report("monthly")).toMatchObject({
    count: 4,
    low: 100,
    high: 103,
    avg: 101.3,
    start: "2024-12-01",
    end: "2024-12-31",
  });
  expect(await report("mtd")).toMatchObject({ count: 1, avg: 40 });
  expect(await report("daily")).toMatchObject({ count: 0, avg: null });
});
it("isolates accounts, limits doctors and revokes sessions", async () => {
  await a.post("/readings").send(sample).expect(201);
  const b = request.agent(app);
  await b
    .post("/register")
    .send({ ...login, email: "b@example.org" })
    .expect(200);
  const key = (await a.get("/readings")).body.rows[0].id;
  expect((await b.get("/readings")).body.total).toBe(0);
  await b
    .delete("/readings/" + key)
    .send({})
    .expect(404);
  await b
    .put("/readings/" + key)
    .send(sample)
    .expect(404);
  await db.query(
    "UPDATE users SET role='doctor', review='approved' WHERE id=2",
  );
  await b.get("/reports?patient=1&date=2024-12-31&period=daily").expect(403);
  await db.query("INSERT INTO assignments(doctor_id,patient_id) VALUES(2,1)");
  await b.get("/reports?patient=1&date=2024-12-31&period=daily").expect(200);
  await b
    .delete("/readings/" + key)
    .send({})
    .expect(403);
  await a
    .delete("/readings/" + key)
    .send({})
    .expect(200);
  await b.post("/logout").send({}).expect(200);
  await b.get("/me").expect(401);
  await b
    .post("/login")
    .send({ ...login, password: "incorrect" })
    .expect(401);
  await b.post("/login").send(login).expect(200);
});
