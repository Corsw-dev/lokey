// node --test
import test from "node:test";
import assert from "node:assert/strict";
import { asCue, asHeat, decodeEntry, encodeEntry, fetchAutoCue, fetchHeat, fetchPeak } from "./autoCue.ts";

const DAY = 86_400_000;
const NOW = 1_800_000_000_000;

test("asCue accepts only finite 0 <= start < end", () => {
  assert.deepEqual(asCue({ start: 40, end: 87 }), { start: 40, end: 87 });
  assert.deepEqual(asCue({ start: 0, end: 1, extra: true }), { start: 0, end: 1 });
  for (const bad of [null, undefined, "x", 3, {}, { start: 5, end: 5 }, { start: 9, end: 5 }, { start: -1, end: 5 },
    { start: "1", end: "9" }, { start: NaN, end: 9 }, { start: 1, end: Infinity }, { none: true }]) {
    assert.equal(asCue(bad), null, JSON.stringify(bad));
  }
});

test("a hook is remembered for 7 days, then it is a miss", () => {
  const raw = encodeEntry({ start: 40, end: 87 }, NOW);
  assert.deepEqual(decodeEntry(raw, NOW), { cue: { start: 40, end: 87 } });
  assert.deepEqual(decodeEntry(raw, NOW + 7 * DAY - 1), { cue: { start: 40, end: 87 } });
  assert.equal(decodeEntry(raw, NOW + 7 * DAY), null);
});

test("a remembered 'none' lasts 1 day, not 7", () => {
  const raw = encodeEntry(null, NOW);
  assert.deepEqual(decodeEntry(raw, NOW + DAY - 1), { cue: null });
  assert.equal(decodeEntry(raw, NOW + DAY), null);
});

test("corrupt, missing or future-dated entries are misses", () => {
  assert.equal(decodeEntry(null, NOW), null);
  assert.equal(decodeEntry("", NOW), null);
  assert.equal(decodeEntry("not json", NOW), null);
  assert.equal(decodeEntry("null", NOW), null);
  assert.equal(decodeEntry('{"cue":null}', NOW), null); // no timestamp
  assert.equal(decodeEntry('{"at":1,"cue":{"start":9,"end":2}}', NOW), null); // cue must be sane
  assert.equal(decodeEntry(encodeEntry(null, NOW + 5 * DAY), NOW), null); // clock went backwards
});

test("fetchAutoCue gives null without a browser or for a bad id", async () => {
  assert.equal(await fetchAutoCue("dQw4w9WgXcQ"), null); // no window in node
  assert.equal(await fetchAutoCue("short"), null);
  assert.equal(await fetchAutoCue("../../etc/passwd"), null);
});

test("fetchAutoCue: dedupes, runs 2 at a time, remembers answers, never throws", async () => {
  const g = globalThis as unknown as { window?: unknown; fetch: unknown };
  const realFetch = g.fetch;
  const mem = new Map<string, string>();
  g.window = {
    localStorage: { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v) },
  };
  let active = 0;
  let peak = 0;
  const calls: string[] = [];
  g.fetch = async (url: string) => {
    calls.push(url);
    active++;
    peak = Math.max(peak, active);
    await new Promise((r) => setTimeout(r, 10));
    active--;
    if (url.endsWith("=bbbbbbbbbbb")) return { ok: true, json: async () => ({ none: true }) };
    if (url.endsWith("=eeeeeeeeeee")) return { ok: false, json: async () => ({}) };
    if (url.endsWith("=fffffffffff")) throw new Error("offline");
    return { ok: true, json: async () => ({ start: 40, end: 87 }) };
  };
  try {
    const ids = ["aaaaaaaaaaa", "bbbbbbbbbbb", "ccccccccccc", "ddddddddddd", "eeeeeeeeeee", "fffffffffff"];
    const got = await Promise.all([...ids, "aaaaaaaaaaa", "ccccccccccc"].map(fetchAutoCue));
    assert.deepEqual(got, [
      { start: 40, end: 87 }, null, { start: 40, end: 87 }, { start: 40, end: 87 }, null, null,
      { start: 40, end: 87 }, { start: 40, end: 87 },
    ]);
    assert.equal(calls.length, 6, "duplicates share one request");
    assert.equal(peak, 2, "never more than two at once");

    // hits and 'none' are remembered; failures are not
    assert.ok(mem.has("lokey:peak:aaaaaaaaaaa") && mem.has("lokey:peak:bbbbbbbbbbb"));
    assert.ok(!mem.has("lokey:peak:eeeeeeeeeee") && !mem.has("lokey:peak:fffffffffff"));
    calls.length = 0;
    assert.deepEqual(await fetchAutoCue("aaaaaaaaaaa"), { start: 40, end: 87 });
    assert.equal(await fetchAutoCue("bbbbbbbbbbb"), null);
    assert.equal(calls.length, 0, "answered from localStorage");
    await fetchAutoCue("eeeeeeeeeee");
    assert.equal(calls.length, 1, "a failure is retried next time");

    // storage that throws (private mode / quota) must not break anything
    g.window = {
      get localStorage(): never {
        throw new Error("blocked");
      },
    };
    assert.deepEqual(await fetchAutoCue("ggggggggggg"), { start: 40, end: 87 });
  } finally {
    delete g.window;
    g.fetch = realFetch;
  }
});

// ── heat (the strip's bars) ─────────────────────────────────────────────────

const HEAT = [1, 0.4, 0.3, 0.55, 0.9, 0.6, 0.2];

test("asHeat accepts 1 to 100 numbers in 0..1 and nothing else", () => {
  assert.deepEqual(asHeat(HEAT), HEAT);
  assert.deepEqual(asHeat(Array(100).fill(0.5)), Array(100).fill(0.5));
  for (const bad of [null, undefined, "x", {}, [], Array(101).fill(0.5), [0.5, 1.2], [0.5, -0.1], [0.5, "1"], [0.5, NaN], [0.5, null]]) {
    assert.equal(asHeat(bad), null, JSON.stringify(bad));
  }
});

test("the heat is stored with the cue, same expiry: 7 days with a hook, 1 day with none", () => {
  const hit = encodeEntry({ start: 40, end: 87 }, NOW, HEAT);
  assert.deepEqual(decodeEntry(hit, NOW + 7 * DAY - 1), { cue: { start: 40, end: 87 }, heat: HEAT });
  assert.equal(decodeEntry(hit, NOW + 7 * DAY), null);
  const none = encodeEntry(null, NOW, HEAT);
  assert.deepEqual(decodeEntry(none, NOW + DAY - 1), { cue: null, heat: HEAT });
  assert.equal(decodeEntry(none, NOW + DAY), null);
});

test("an entry written before heat existed is still good, and is written byte for byte the same", () => {
  const old = '{"at":1800000000000,"cue":{"start":40,"end":87}}';
  assert.deepEqual(decodeEntry(old, NOW), { cue: { start: 40, end: 87 } });
  assert.equal(encodeEntry({ start: 40, end: 87 }, NOW), old);
  assert.equal(encodeEntry({ start: 40, end: 87 }, NOW, null), old);
});

test("a garbled heat costs the heat, not the entry", () => {
  const raw = '{"at":1800000000000,"cue":{"start":40,"end":87},"heat":[5,"x"]}';
  assert.deepEqual(decodeEntry(raw, NOW), { cue: { start: 40, end: 87 } });
});

test("fetchPeak and fetchHeat: one request gives the hook and the heat, and both are remembered", async () => {
  const g = globalThis as unknown as { window?: unknown; fetch: unknown };
  const realFetch = g.fetch;
  const mem = new Map<string, string>();
  g.window = {
    localStorage: { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v) },
  };
  const calls: string[] = [];
  g.fetch = async (url: string) => {
    calls.push(url);
    if (url.endsWith("=hhhhhhhhhhh")) return { ok: true, json: async () => ({ start: 40, end: 87, heat: HEAT }) };
    if (url.endsWith("=iiiiiiiiiii")) return { ok: true, json: async () => ({ none: true, heat: HEAT }) };
    if (url.endsWith("=jjjjjjjjjjj")) return { ok: true, json: async () => ({ none: true }) };
    if (url.endsWith("=kkkkkkkkkkk")) return { ok: true, json: async () => ({ start: 40, end: 87, heat: [9, 9] }) };
    return { ok: false, json: async () => ({}) };
  };
  try {
    const [a, b, c, d] = await Promise.all([
      fetchPeak("hhhhhhhhhhh"),
      fetchPeak("iiiiiiiiiii"),
      fetchPeak("jjjjjjjjjjj"),
      fetchPeak("kkkkkkkkkkk"),
    ]);
    assert.deepEqual(a, { cue: { start: 40, end: 87 }, heat: HEAT });
    assert.deepEqual(b, { cue: null, heat: HEAT }, "no hook, but the shape is kept");
    assert.deepEqual(c, { cue: null, heat: null });
    assert.deepEqual(d, { cue: { start: 40, end: 87 }, heat: null }, "bad heat is dropped, the hook is kept");

    calls.length = 0;
    assert.deepEqual(await fetchHeat("hhhhhhhhhhh"), HEAT);
    assert.deepEqual(await fetchAutoCue("hhhhhhhhhhh"), { start: 40, end: 87 });
    assert.deepEqual(await fetchHeat("iiiiiiiiiii"), HEAT);
    assert.equal(await fetchAutoCue("iiiiiiiiiii"), null);
    assert.equal(calls.length, 0, "answered from localStorage");
  } finally {
    delete g.window;
    g.fetch = realFetch;
  }
});

test("fetchHeat gives null without a browser or for a bad id", async () => {
  assert.equal(await fetchHeat("dQw4w9WgXcQ"), null);
  assert.equal(await fetchHeat("short"), null);
});
