import { connect } from "./db";
import { seed } from "./demo";
const db = await connect();
try {
  await seed(db.query);
  console.log("Demo data ready");
} finally {
  await db.close();
}
