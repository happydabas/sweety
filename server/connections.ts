import { Router } from "express";

import { z } from "zod";
import type { Query } from "./db";
const id = z.coerce.number().int().positive().max(2147483647);
const code = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^DOC-[0-9A-F]{5,12}$/, "Enter a valid doctor ID.");
const publicFields = "name,code,specialty,clinic";
export function connections(q: Query) {
  const router = Router();
  router.get("/connections", async (_, res) => {
    const u = res.locals.user;
    const doctor = u.role === "doctor";
    const links = await q(
      doctor
        ? "SELECT id,name,status FROM assignments JOIN users ON patient_id=id WHERE doctor_id=$1 AND status IN ('pending','connected') ORDER BY changed_at DESC"
        : "SELECT id,name,code,specialty,clinic,status FROM assignments JOIN users ON doctor_id=id WHERE patient_id=$1 AND status IN ('pending','connected') ORDER BY changed_at DESC",
      [u.id],
    );
    const notices = await q(
      "SELECT id,message,seen,created_at FROM notices WHERE owner=$1 ORDER BY id DESC LIMIT 30",
      [u.id],
    );
    res.json({ links, notices });
  });
  router.post("/notices/read", async (req, res) => {
    await q("UPDATE notices SET seen=true WHERE owner=$1 AND id<=$2", [
      res.locals.user.id,
      id.parse(req.body.id),
    ]);
    res.json({ ok: true });
  });
  router.post("/find-doctor", async (req, res) => {
    if (res.locals.user.role !== "patient") return res.sendStatus(403);
    const [d] = await q(
      "SELECT " + publicFields + " FROM users WHERE role='doctor' AND code=$1",
      [code.parse(req.body.code)],
    );
    if (!d)
      return res.status(404).json({ error: "No doctor found. Check the ID." });
    res.json(d);
  });
  router.post("/connections", async (req, res) => {
    const u = res.locals.user;
    const action = z
      .enum(["request", "accept", "reject", "cancel", "disconnect"])
      .parse(req.body.action);
    const doctor = u.role === "doctor";
    if (doctor !== (action === "accept" || action === "reject"))
      return res.status(403).json({ error: "Action unavailable." });
    let rows;
    if (action === "request") {
      rows = await q(
        `INSERT INTO assignments(doctor_id,patient_id,status)
 SELECT id,$1,'pending' FROM users WHERE code=$2 AND role='doctor'
 ON CONFLICT(doctor_id,patient_id) DO UPDATE SET status='pending',changed_at=now()
 WHERE assignments.status IN ('cancelled','rejected','disconnected') RETURNING status`,
        [u.id, code.parse(req.body.code)],
      );
    } else {
      const other = id.parse(req.body.id);
      const status = {
        accept: "connected",
        reject: "rejected",
        cancel: "cancelled",
        disconnect: "disconnected",
      }[action];
      rows = await q(
        "UPDATE assignments SET status=$1,changed_at=now() WHERE doctor_id=$2 AND patient_id=$3 AND status=$4 RETURNING status",
        [
          status,
          doctor ? u.id : other,
          doctor ? other : u.id,
          action === "disconnect" ? "connected" : "pending",
        ],
      );
    }
    if (!rows.length)
      return res.status(409).json({
        error:
          "This connection has changed or already exists. Refresh to check its status.",
      });
    res.json(rows[0]);
  });
  return router;
}
