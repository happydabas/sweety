import { randomBytes } from "node:crypto";
import express from "express";
import { Redis } from "ioredis";
import { Queue, Worker } from "bullmq";
import { connect, today, zone } from "./db";
import { api } from "./api";
import { seed } from "./demo";
const db = await connect();
if (
  (process.env.SEED_DEMO === "true" || process.argv.includes("--demo")) &&
  !(await db.query("SELECT 1 FROM users LIMIT 1")).length
)
  await seed(db.query);
const app = express();
const url = process.env.REDIS_URL;
const cache = url
  ? new Redis(url, { maxRetriesPerRequest: 1, enableOfflineQueue: false })
  : undefined;
if (url) {
  const connection = { url };
  const queue = new Queue("sweety-reminders", { connection });
  const worker = new Worker(
    "sweety-reminders",
    async () => {
      const pending = await db.query(
        `SELECT u.id FROM users u LEFT JOIN readings r ON u.id=r.user_id AND day=$1 WHERE role='patient' GROUP BY u.id HAVING count(r.id)<4`,
        [today()],
      );
      for (const patient of pending)
        console.log("Reminder for patient", patient.id);
    },
    { connection },
  );
  worker.on("error", (e) => console.warn(e.message));
  queue
    .upsertJobScheduler(
      "daily",
      { pattern: "0 21 * * *", tz: zone },
      { name: "check-readings", opts: { removeOnComplete: 7 } },
    )
    .catch(console.error);
}
const reviewerKey = process.env.REVIEWER_KEY || randomBytes(16).toString("hex");
if (!process.env.REVIEWER_KEY)
  console.log("Local demo reviewer key (keep private):", reviewerKey);
app.use("/api", api(db.query, cache, reviewerKey));
app.use(express.static("client/dist"));
const port = Number(process.env.PORT || 3000);
app.listen(port, process.env.HOST || "127.0.0.1", () =>
  console.log("Sweety ready at http://localhost:" + port),
);
