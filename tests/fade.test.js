import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { DEFAULTS } from "../extension/model.js";

const code = readFileSync(new URL("../extension/fade.js", import.meta.url), "utf8");
const createFader = runInNewContext(code + "\ncreateFader");
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-7, `${a} ≠ ${b}`);

function harness() {
  const events = [];
  const gain = {
    cancelAndHoldAtTime: time => events.push(["hold", time]),
    setValueAtTime: (v, t) => events.push(["set", v, t]),
    exponentialRampToValueAtTime: (v, t) => events.push(["ramp", v, t])
  };
  const context = { currentTime: 0, createGain: () => ({ gain }) };
  const fader = createFader(context);
  function move(time, target, settings = DEFAULTS, immediate) {
    context.currentTime = time;
    events.length = 0;
    const remaining = fader.set(target, settings, immediate);
    return { remaining, events: [...events] };
  }
  return move;
}

test("start after silence and use the specified attack and release endpoints", () => {
  const move = harness();
  assert.deepEqual(move(31, 0.1).events, [["hold", 31], ["set", 1, 31], ["ramp", 0.1, 31.4]]);
  assert.deepEqual(move(47, 1).events, [["hold", 47], ["set", 0.1, 47], ["ramp", 1, 47.75]]);
});

test("reversals use the exact current value on a straight dB ramp", () => {
  const move = harness();
  move(1, 0.1);
  const release = move(1.2, 1);
  near(release.events[1][1], Math.sqrt(0.1));
  near(release.remaining, 0.75);
  const retarget = move(1.575, 0.05);
  near(retarget.events[1][1], 0.1 ** 0.25);
  near(retarget.remaining, 0.4);
});

test("overlapping triggers do not restart a fade, edits retime its remainder", () => {
  const move = harness();
  move(0, 0.1);
  assert.deepEqual(move(0.1, 0.1).events, []);
  const retimed = move(0.2, 0.1, { ...DEFAULTS, attack: 1000 });
  near(retimed.events[1][1], Math.sqrt(0.1));
  near(retimed.remaining, 0.5);
  near(move(0.45, 0.1).remaining, 0.1);
  assert.deepEqual(move(1, 0.1).events, []);
  assert.deepEqual(move(1, 1, DEFAULTS, true).events, [["hold", 1], ["set", 1, 1]]);
});

test("rapid retargets stay continuous within the gain bounds", () => {
  const move = harness();
  let value = 1;
  for (let n = 0; n < 500; n++) {
    const target = n % 2 === 0 ? 0.01 : 1;
    const { events, remaining } = move(n / 100, target);
    near(events[1][1], value);
    assert.ok(value >= 0.01 && value <= 1);
    value *= (target / value) ** (0.01 / remaining);
  }
  for (const bad of [0, -1, 1.5, NaN, Infinity]) assert.throws(() => move(7, bad));
});
