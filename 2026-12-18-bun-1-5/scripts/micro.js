// Runtime micro-benchmarks for the cases the Bun 1.5 release post claims got faster.
// Prints "case<TAB>ns_per_op" per case: median of 5 batches, each batch run for ~200 ms
// after a warm-up batch. Run once per Bun version, in separate processes.
import zlib from "node:zlib";

const big = (n) => "7".repeat(n);
const text50k = Array.from({ length: 1500 }, (_, i) => `line ${i} with some words in it`).join("\n");
const mb = Buffer.from(Array.from({ length: 30000 }, (_, i) => `{"id":${i},"name":"item ${i}","ok":true}`).join("\n")).subarray(0, 1 << 20);
const kb128 = mb.subarray(0, 128 << 10);
const gz = zlib.gzipSync(mb);
const br = zlib.brotliCompressSync(mb);
const zst = typeof zlib.zstdCompressSync === "function" ? zlib.zstdCompressSync(mb) : null;
const map = new Map(Array.from({ length: 1000 }, (_, i) => [i, i]));
const objs = Array.from({ length: 2000 }, (_, i) => ({ id: i, name: `n${i}`, tags: ["a", "b"], nested: { x: i } }));
const json = JSON.stringify(objs);
const i32 = Int32Array.from({ length: 100000 }, () => (Math.random() * 1e9) | 0);
const u8 = new Uint8Array(1000).map((_, i) => i & 255);
const src16 = new Uint8Array(16), dst = new Uint8Array(64);
const nested = { a: 1, b: { c: [1, 2, 3], d: { e: "x", f: [{ g: 1 }, { h: 2 }] } }, s: "hello" };
const hundred = Array.from({ length: 100 }, (_, i) => ({ ...nested, i }));
const bigA = BigInt(big(100000)), bigB = BigInt("3" + big(99999));
const keys16k = Object.fromEntries(Array.from({ length: 16000 }, (_, i) => [`k${i}`, i]));
const routes = Array.from({ length: 30 }, (_, i) => new RegExp(`^/api/v1/resource${i}/(\\d+)$`));
const glob = typeof Bun !== "undefined" ? new Bun.Glob("src/**/*.{ts,tsx}") : null;
const date = new Date(1734567890123);
const et = new EventTarget(); et.addEventListener("x", () => {});

const cases = {
  "map for-of, 1000 entries": () => { let s = 0; for (const [k, v] of map) s += k + v; return s; },
  "map.forEach, 1000 entries": () => { let s = 0; map.forEach((v, k) => { s += k + v; }); return s; },
  "JSON.stringify, 2000 objects": () => JSON.stringify(objs),
  "JSON.parse, 2000 objects": () => JSON.parse(json),
  "BigInt(string), 100000 digits": () => BigInt(big(100000)),
  "BigInt a*b, 100000 digits": () => bigA * bigB,
  "Int32Array slice().sort(), 100000": () => i32.slice().sort(),
  "Uint8Array.set, 16 bytes": () => dst.set(src16, 8),
  "[...Uint8Array], 1000 bytes": () => [...u8],
  "Uint8Array.join, 1000 bytes": () => u8.join(),
  "text.match(/\\n/g), 50 KB": () => text50k.match(/\n/g),
  "text.split(/\\r?\\n/), 50 KB": () => text50k.split(/\r?\n/),
  "replace trim, 50 chars": () => "   some string that is about fifty characters  ".replace(/^\s+|\s+$/g, ""),
  "route.test, 30 routes": () => routes.some((r) => r.test("/api/v1/resource29/123")),
  "toLocaleString en-US": () => (1234567.891).toLocaleString("en-US"),
  "date.toISOString": () => date.toISOString(),
  "structuredClone, nested object": () => structuredClone(nested),
  "structuredClone, 100 objects": () => structuredClone(hundred),
  "URL parse": () => new URL("https://user:pw@example.com:8080/a/b/c?x=1&y=2#frag"),
  "URLSearchParams parse": () => new URLSearchParams("a=1&b=2&c=hello%20world&d=x&e=y&f=z"),
  "new Headers, 8 entries": () => new Headers({ a: "1", b: "2", c: "3", d: "4", e: "5", f: "6", g: "7", h: "8" }),
  "EventTarget dispatch": () => et.dispatchEvent(new Event("x")),
  "AbortController create+abort": () => { const c = new AbortController(); c.abort(); return c.signal.aborted; },
  "gzipSync, 1 MB": () => zlib.gzipSync(mb),
  "gunzipSync, 1 MB": () => zlib.gunzipSync(gz),
  "brotliCompressSync q11, 128 KB": () => zlib.brotliCompressSync(kb128, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 11 } }),
  "brotliDecompressSync, 1 MB": () => zlib.brotliDecompressSync(br),
  ...(zst ? { "zstdDecompressSync, 1 MB": () => zlib.zstdDecompressSync(zst) } : {}),
  ...(glob ? { "Bun.Glob.match": () => glob.match("src/components/blog/TimingChart.tsx") } : {}),
  "Bun.inspect, 16000 keys": () => (typeof Bun !== "undefined" ? Bun.inspect(keys16k) : String(keys16k)),
};

const only = process.argv[2];
for (const [name, fn] of Object.entries(cases)) {
  if (only && !name.includes(only)) continue;
  const batch = () => { let n = 0; const t0 = Bun.nanoseconds(); let t; do { fn(); n++; t = Bun.nanoseconds() - t0; } while (t < 2e8); return t / n; };
  batch();
  const r = Array.from({ length: 5 }, batch).sort((a, b) => a - b);
  console.log(`${name}\t${r[2].toFixed(1)}`);
}

// One-shot cases (whole operation, ms): allSettled with many rejections.
const t0 = Bun.nanoseconds();
await Promise.allSettled(Array.from({ length: 20000 }, () => Promise.reject(new Error("x"))));
console.log(`Promise.allSettled, 20000 rejections (one shot)\t${(Bun.nanoseconds() - t0).toFixed(1)}`);
