import assert from "node:assert/strict";
import { test } from "node:test";
import { buildSitemap, SITEMAP_URL_LIMIT, storefrontPaths } from "../../features/public-sitemap/model.ts";

const pages = [{ path: "", priority: 1, changeFrequency: "monthly", lastModified: new Date("2026-01-01") }] as const;

test("static pages and every storefront page are listed under the base url", () => {
  const urls = buildSitemap("https://fides.test", pages, [{ slug: "Glow-Salon ", updatedAt: "2026-02-01T00:00:00Z" }]).map((e) => e.url);
  assert.equal(urls[0], "https://fides.test");
  assert.equal(urls.length, 1 + storefrontPaths.length);
  assert.ok(urls.includes("https://fides.test/glow-salon"));
  assert.ok(urls.includes("https://fides.test/glow-salon/services"));
});

test("slugs are encoded and blank slugs are skipped", () => {
  const urls = buildSitemap("https://fides.test", [], [{ slug: "a b", updatedAt: null }, { slug: " ", updatedAt: null }]).map((e) => e.url);
  assert.ok(urls.every((url) => url.startsWith("https://fides.test/a%20b")));
  assert.equal(urls.length, storefrontPaths.length);
});

test("the url count never exceeds the sitemap limit", () => {
  const many = Array.from({ length: SITEMAP_URL_LIMIT }, (_, i) => ({ slug: `s${i}`, updatedAt: null }));
  assert.equal(buildSitemap("https://fides.test", pages, many).length, SITEMAP_URL_LIMIT);
});
