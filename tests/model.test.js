import test from "node:test";
import assert from "node:assert/strict";
import { audioSettings, decibels, DEFAULTS, hostPattern, plan, webOrigin } from "../extension/model.js";

const music = "https://radio.example";
const tab = (id, url, audible = true, muted = false) =>
  ({ id, url, audible, mutedInfo: { muted }, windowId: id % 2 });

test("origins use canonical scheme, host and effective port, never paths or patterns", () => {
  assert.equal(webOrigin("https://RADIO.example:443/a?q=x#t"), music);
  assert.equal(webOrigin("http://[::1]:8000/f"), "http://[::1]:8000");
  assert.equal(webOrigin("https://例え.テスト/"), "https://xn--r8jz45g.xn--zckzah");
  assert.equal(hostPattern(music), music + ":443/*");
  assert.equal(hostPattern("http://radio.example"), "http://radio.example:80/*");
  assert.equal(hostPattern("http://[::1]:8080"), "http://[::1]:8080/*");
  for (const url of [undefined, "", "chrome://settings", "about:blank", "file:///a", "blob:" + music + "/x"]) {
    assert.equal(webOrigin(url), null);
  }
  const pages = [music + "/b", "http://radio.example", music + ":8443",
    "https://x.radio.example", music + ".evil.test"].map((url, id) => tab(id, url));
  assert.deepEqual(plan(pages, [], [music]).targets.map(t => t.tab.id), [0]);
});

test("a tab is a single target even when selected both ways", () => {
  const pages = [tab(1, music), tab(2, music + "/other"), tab(3, "https://video.example")];
  const both = plan(pages, [1, 3], [music]);
  assert.equal(both.trigger, false);
  assert.equal(both.targets.length, 3);
  assert.deepEqual(both.targets.map(t => [t.temporary, t.automatic]),
    [[true, true], [false, true], [true, false]]);
  assert.equal(plan(pages, [3], [music]).trigger, false);
  assert.equal(plan(pages, [1, 3], []).trigger, true);
  assert.equal(plan(pages, [], []).targets.length, 0);
});

test("a hidden URL can trigger or be a temporary target, never a site match", () => {
  const pages = [tab(1, music), tab(2, undefined)];
  assert.equal(plan(pages, [], [music]).trigger, true);
  assert.equal(plan(pages, [2], [music]).trigger, false);
  pages[1].url = "https://after-navigation.example";
  assert.equal(plan(pages, [2], [music]).trigger, false);
});

test("all windows contribute until the last unmuted non-target stops", () => {
  const pages = [tab(1, music), tab(2), tab(3)];
  assert.equal(plan(pages, [], [music]).trigger, true);
  pages[2].mutedInfo.muted = true;
  assert.equal(plan(pages, [], [music]).trigger, true);
  pages[1].audible = false;
  assert.equal(plan(pages, [], [music]).trigger, false);
  pages[2].mutedInfo.muted = false;
  assert.equal(plan(pages, [], [music]).trigger, true);
});

test("settings are bounded, validated individually and always positive", () => {
  assert.deepEqual(DEFAULTS, { volume: 10, attack: 400, release: 750 });
  assert.deepEqual(audioSettings(null), DEFAULTS);
  assert.deepEqual(audioSettings({ volume: 0, attack: 501, release: Infinity }), DEFAULTS);
  assert.deepEqual(audioSettings({ volume: 102, attack: -50, release: "300" }), DEFAULTS);
  for (const sample of [{ volume: 1, attack: 20, release: 50 },
    { volume: 99, attack: 2000, release: 5000 }]) assert.deepEqual(audioSettings(sample), sample);
  assert.equal(decibels(10), "−20.0 dB");
  assert.equal(decibels(50), "−6.0 dB");
  assert.equal(decibels(1), "−40.0 dB");
});
