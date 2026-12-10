import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import type { SpawnSyncReturns } from "node:child_process";
import { test } from "node:test";

const productionEnv = {
  NODE_ENV: "production",
  NEXT_RUNTIME: "nodejs",
  REDIS_URL: "rediss://redis.invalid",
  NEXT_PUBLIC_SUPABASE_URL: "https://supabase.invalid",
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "test-public-key",
  SUPABASE_SECRET_KEY: "test-server-key",
} satisfies NodeJS.ProcessEnv;

function runRegister(env: NodeJS.ProcessEnv): SpawnSyncReturns<string> {
  return spawnSync(process.execPath, [
    "--experimental-strip-types", "--input-type=module", "--eval",
    'import { register } from "./src/instrumentation.ts"; await register();',
  ], { env, encoding: "utf8" });
}

test("production startup reports all missing settings without logging values", () => {
  const result = runRegister({
    ...productionEnv,
    REDIS_URL: "",
    NEXT_PUBLIC_SUPABASE_URL: " ",
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "<publishable-key>",
    SUPABASE_SECRET_KEY: "<supabase-secret-key>",
  });

  assert.equal(result.status, 1, result.stderr);
  assert.match(result.stderr, /REDIS_URL, NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY \(or NEXT_PUBLIC_SUPABASE_ANON_KEY\), SUPABASE_SECRET_KEY \(or SUPABASE_SERVICE_ROLE_KEY\)/);
  assert.doesNotMatch(result.stderr, /<publishable-key>|<supabase-secret-key>/);
});

test("production startup accepts current and legacy Supabase keys", () => {
  const current = runRegister(productionEnv);
  assert.equal(current.status, 0, current.stderr);

  const legacy = runRegister({
    ...productionEnv,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "",
    NEXT_PUBLIC_SUPABASE_ANON_KEY: "test-anon-key",
    SUPABASE_SECRET_KEY: "",
    SUPABASE_SERVICE_ROLE_KEY: "test-role-key",
  });
  assert.equal(legacy.status, 0, legacy.stderr);
});

test("development and Edge startup skip the production Node.js check", () => {
  const development = runRegister({ NODE_ENV: "development", NEXT_RUNTIME: "nodejs" });
  assert.equal(development.status, 0, development.stderr);

  const edge = runRegister({ NODE_ENV: "production", NEXT_RUNTIME: "edge" });
  assert.equal(edge.status, 0, edge.stderr);
});
