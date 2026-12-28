import { Client } from "pg";

const SQL = "ALTER TABLE hackathons ADD COLUMN IF NOT EXISTS prize_pool_usd NUMERIC;";

const projectRef = process.env.SUPABASE_PROJECT_REF;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!projectRef || !serviceKey) {
  console.error("Set SUPABASE_PROJECT_REF and SUPABASE_SERVICE_ROLE_KEY env vars.");
  process.exit(1);
}

const candidates = [
  `postgresql://postgres.${projectRef}:${serviceKey}@aws-0-us-east-1.pooler.supabase.com:6543/postgres`,
  `postgresql://postgres.${projectRef}:${serviceKey}@aws-0-us-west-1.pooler.supabase.com:6543/postgres`,
  `postgresql://postgres.${projectRef}:${serviceKey}@aws-0-eu-west-1.pooler.supabase.com:6543/postgres`,
  `postgresql://postgres.${projectRef}:${serviceKey}@db.${projectRef}.supabase.co:5432/postgres?sslmode=require`,
];

for (const connString of candidates) {
  const client = new Client({ connectionString: connString, ssl: { rejectUnauthorized: false } });
  try {
    await client.connect();
    console.log("Connected:", connString.split("@")[1].split(":")[0]);
    const res = await client.query(SQL);
    console.log("ALTER TABLE result:", JSON.stringify(res));
    await client.end();
    process.exit(0);
  } catch (e) {
    console.log("Failed:", connString.split("@")[1].split(":")[0], "-", e.message);
    try { await client.end(); } catch { }
  }
}

console.log("All connection attempts failed.");
process.exit(1);
