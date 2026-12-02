import assert from "node:assert/strict";
import { test } from "node:test";

globalThis.window = { location: { origin: "https://doctor.example" }, dispatchEvent() {} };
const { authFetch, setApiTokenProvider } = await import("../src/lib/authFetch.js");

const answer = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

test("retries once with a freshly minted token when the backend says the token expired", async () => {
  const sent = [];
  const asked = [];
  setApiTokenProvider(async (options) => { asked.push(options?.skipCache ? "fresh" : "cached"); return options?.skipCache ? "new-token" : "old-token"; });
  globalThis.fetch = async (_url, init) => {
    sent.push(new Headers(init.headers).get("Authorization"));
    return sent.length === 1 ? answer(401, { error: "doctor_portal_auth_required", reason: "token_expired" }) : answer(200, { ok: true });
  };
  const res = await authFetch("https://api.example/doctor/clinical-inbox");
  assert.equal(res.status, 200);
  assert.deepEqual(sent, ["Bearer old-token", "Bearer new-token"]);
  assert.deepEqual(asked, ["cached", "fresh"]);
});

test("does not retry a refusal that is about access, not a stale token", async () => {
  let calls = 0;
  setApiTokenProvider(async () => "token");
  globalThis.fetch = async () => { calls++; return answer(401, { error: "doctor_portal_auth_required", reason: "clinical_actor_not_found" }); };
  const res = await authFetch("https://api.example/doctor/clinical-inbox");
  assert.equal(res.status, 401);
  assert.equal(calls, 1);
});

test("retries at most once", async () => {
  let calls = 0;
  setApiTokenProvider(async () => "token");
  globalThis.fetch = async () => { calls++; return answer(401, { reason: "token_expired" }); };
  const res = await authFetch("https://api.example/doctor/dashboard/appointments");
  assert.equal(res.status, 401);
  assert.equal(calls, 2);
});

test("leaves calls that are not for the doctor API untouched", async () => {
  let calls = 0;
  setApiTokenProvider(async () => "token");
  globalThis.fetch = async (_url, init) => { calls++; assert.equal(new Headers(init.headers).get("Authorization"), null); return answer(401, { reason: "token_expired" }); };
  await authFetch("https://elsewhere.example/public");
  assert.equal(calls, 1);
});
