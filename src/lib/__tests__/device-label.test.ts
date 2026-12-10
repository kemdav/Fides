import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { describeDevice } from "../auth/device-label.ts";

const chromeWindows = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36";
const edgeWindows = `${chromeWindows} Edg/130.0.0.0`;
const safariIphone = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";
const chromeAndroid = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36";
const firefoxMac = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:132.0) Gecko/20100101 Firefox/132.0";

describe("describeDevice", () => {
  it("names the browser and system", () => {
    assert.deepEqual(describeDevice(chromeWindows), { label: "Chrome on Windows", mobile: false });
    assert.deepEqual(describeDevice(firefoxMac), { label: "Firefox on macOS", mobile: false });
  });

  it("does not mistake edge for chrome or iphone for mac", () => {
    assert.equal(describeDevice(edgeWindows).label, "Edge on Windows");
    assert.deepEqual(describeDevice(safariIphone), { label: "Safari on iOS", mobile: true });
  });

  it("does not mistake android for linux", () => {
    assert.deepEqual(describeDevice(chromeAndroid), { label: "Chrome on Android", mobile: true });
  });

  it("falls back for missing or unknown agents", () => {
    assert.deepEqual(describeDevice(null), { label: "Unknown device", mobile: false });
    assert.deepEqual(describeDevice("curl/8.0"), { label: "Unknown device", mobile: false });
  });
});
