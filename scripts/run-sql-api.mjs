const payload = { query: "ALTER TABLE hackathons ADD COLUMN IF NOT EXISTS prize_pool_usd NUMERIC;" };

const projectRef = process.env.SUPABASE_PROJECT_REF;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!projectRef || !serviceKey) {
  console.error("Set SUPABASE_PROJECT_REF and SUPABASE_SERVICE_ROLE_KEY env vars.");
  process.exit(1);
}

const res = await fetch(`https://api.supabase.com/v1/projects/${projectRef}/sql`, {
  method: "POST",
  headers: {
    "Authorization": `Bearer ${serviceKey}`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify(payload),
});

const text = await res.text();
console.log("Status:", res.status);
console.log("Body:", text);
