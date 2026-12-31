import bcrypt from "bcryptjs";
import { today, type Query } from "./db";
export async function seed(q: Query) {
  const hash = await bcrypt.hash("SweetyDemo42", 10);
  for (const [name, email, role] of [
    ["Aarav Sharma", "patient", "patient"],
    ["Dr Meera Rao", "doctor", "doctor"],
    ["Isha Patel", "isha", "patient"],
  ]) {
    await q(
      "INSERT INTO users(name,email,role,password_hash) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING",
      [name, email + "@sweety.test", role, hash],
    );
  }
  await q(
    "UPDATE users SET review='approved',code='DOC-10482',registration='DEMO-001',specialty='Endocrinology',clinic='Sweety Demo Clinic' WHERE email='doctor@sweety.test' AND role='doctor' AND review IS NULL",
  );
  await q(
    "INSERT INTO assignments(doctor_id,patient_id) SELECT d.id,p.id FROM users d,users p WHERE d.email='doctor@sweety.test' AND p.email IN ('patient@sweety.test','isha@sweety.test') ON CONFLICT DO NOTHING",
  );
  await q(
    `INSERT INTO readings(user_id,day,slot,value)
 SELECT id,$1::date-n,s,CASE WHEN n=0 THEN (ARRAY[94,138,126])[s+1] ELSE
 (ARRAY[91,124,118,113])[s+1]+round(10*sin(n*0.8+s)+random()*17)::int END
 FROM users CROSS JOIN generate_series(0,65) n CROSS JOIN generate_series(0,3) s
 WHERE email IN ('patient@sweety.test','isha@sweety.test') AND (n>0 OR s<3)
 ON CONFLICT DO NOTHING`,
    [today()],
  );
}
