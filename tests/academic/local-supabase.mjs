// Pipe the local CLI's "status -o json" to stdin. Never read application .env files.
import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";

const config = JSON.parse(readFileSync(0, "utf8"));
const origin = config.API_URL;
assert.ok(/^http:\/\/127\.0\.0\.1:(54321|55321)$/.test(origin), "Disposable local Supabase required");
const admin = config.SERVICE_ROLE_KEY;
const anon = config.ANON_KEY;
assert.ok(admin && anon && admin !== anon, "Local CLI keys required");

async function request(path, token, method = "GET", body) {
  const response = await fetch(origin + path, {
    method, redirect: "error", signal: AbortSignal.timeout(10000),
    headers: {
      apikey: token === admin ? admin : anon,
      Authorization: "Bearer " + token,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(method + " " + path.split("?")[0] + " returned " + response.status);
  const text = await response.text();
  return text ? JSON.parse(text) : null;
}

const created = new Set();
async function student() {
  const email = randomUUID() + "@example.invalid";
  const password = randomBytes(32).toString("hex") + "Aa!";
  const { id } = await request("/auth/v1/admin/users", admin, "POST", { email, password, email_confirm: true });
  assert.ok(id);
  created.add(id);
  const session = await request("/auth/v1/token?grant_type=password", anon, "POST", { email, password });
  assert.ok(session.access_token && session.user.id === id);
  return { id, token: session.access_token };
}

async function remove(id) {
  assert.ok(created.has(id));
  await request("/auth/v1/admin/users/" + id, admin, "DELETE");
  created.delete(id);
}

const key = "simplify-selected-weekly-program";
const records = "/rest/v1/academic_records?select=user_id,payload,revision&record_key=eq." + key;
try {
  const a = await student();
  const b = await student();
  for (const [student, value] of [[a, "one"], [b, "two"]]) {
    const rows = await request("/rest/v1/rpc/save_academic_record", student.token, "POST",
      { p_key: key, p_payload: value, p_revision: 0 });
    assert.equal(rows.length, 1);
    assert.equal(rows[0].user_id, student.id);
  }
  const check = async (student, value) => {
    const rows = await request(records, student.token);
    assert.equal(rows.length, 1);
    assert.deepEqual(rows[0], { user_id: student.id, payload: value, revision: 1 });
  };
  await check(a, "one");
  await check(b, "two");
  await remove(a.id);
  assert.equal((await request(records + "&user_id=eq." + a.id, admin)).length, 0);
  await check(b, "two");
  console.log("PASS local Auth sign-in, owner-scoped RPC, RLS and account deletion");
} finally {
  for (const id of created) await remove(id);
}
