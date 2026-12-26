// The file writers behind Save image or clip (src/clip.js): the frames that go in come out again.
import test from 'node:test';
import assert from 'node:assert/strict';
import { read } from '../helpers.mjs';
await import('../../src/clip.js');
const { gif, webm, mp4 } = globalThis.labClip;

// A small GIF reader: every frame composed onto the screen, with its delay
function readGif(b) {
  assert.equal(String.fromCharCode(...b.slice(0, 6)), 'GIF89a');
  const u16 = i => b[i] | b[i + 1] << 8, W = u16(6), H = u16(8), screen = new Uint8Array(W * H * 3), frames = []; let p = 13, delay = 0, clear = -1;
  assert.equal(b[10] & 0x80, 0, 'no global palette');
  const blocks = () => { const out = []; while (b[p]) { out.push(...b.slice(p + 1, p + 1 + b[p])); p += b[p] + 1; } p++; return out; };
  for (;;) {
    const t = b[p++];
    if (t === 0x3b) { assert.equal(p, b.length); return { W, H, frames }; }
    if (t === 0x21) { const kind = b[p++]; if (kind === 0xf9) { clear = b[p + 1] & 1 ? b[p + 4] : -1; delay = u16(p + 2); } blocks(); continue; }
    assert.equal(t, 0x2c);
    const [x, y, w, h] = [u16(p), u16(p + 2), u16(p + 4), u16(p + 6)], n = 2 << (b[p + 8] & 7); p += 9;
    const pal = b.slice(p, p + n * 3); p += n * 3; const min = b[p++], data = blocks(), px = [];
    let size = min + 1, acc = 0, have = 0, table = [], prev = null; const CLEAR = 1 << min, reset = () => { table = Array.from({ length: CLEAR + 2 }, (_, i) => [i]); size = min + 1; prev = null; };
    done: for (const byte of data) { acc |= byte << have; have += 8; while (have >= size) {
      const code = acc & (1 << size) - 1; acc >>>= size; have -= size;
      if (code === CLEAR) { reset(); continue; } if (code === CLEAR + 1) break done;
      const s = code < table.length ? table[code] : [...prev, prev[0]]; for (const v of s) px.push(v);
      if (prev && table.length < 4096) table.push([...prev, s[0]]); prev = s; if (table.length === 1 << size && size < 12) size++;
    } }
    assert.equal(px.length, w * h, 'every pixel of the frame is there');
    px.forEach((c, i) => { if (c !== clear) screen.set(pal.slice(c * 3, c * 3 + 3), ((y + Math.floor(i / w)) * W + x + i % w) * 3); });
    frames.push({ delay, box: [x, y, w, h], px: screen.slice() });
  }
}
const W = 90, H = 70, paint = f => { const a = new Uint8ClampedArray(W * H * 4); for (let i = 0; i < W * H; i++) a.set([...f(i % W, Math.floor(i / W)), 255], i * 4); return a; };
const same = (f, a, within = 0) => { let worst = 0; for (let i = 0; i < W * H; i++) for (let c = 0; c < 3; c++) worst = Math.max(worst, Math.abs(f.px[i * 3 + c] - a[i * 4 + c])); assert.ok(worst <= within, 'off by ' + worst); };

test('a GIF keeps flat colors exactly, stores only what moved, and holds a still frame longer', () => {
  const box = x0 => paint((x, y) => x >= x0 && x < x0 + 10 && y >= 20 && y < 30 ? [220, 60, 40] : [16, 24, 40]), a = box(5), b = box(12), g = gif(W, H);
  g.add(a, 10); g.add(a, 10); g.add(b, 110);
  const r = readGif(g.finish());
  assert.deepEqual([r.W, r.H, r.frames.map(f => f.delay)], [W, H, [20, 110]]);
  same(r.frames[0], a); same(r.frames[1], b); assert.deepEqual(r.frames[1].box, [5, 20, 17, 10]);
});
test('a GIF of thousands of colors stays close, and fills its code table more than once', () => {
  let s = 7; const noise = () => (s = s * 16807 % 2147483647) % 256, a = paint((x, y) => [x * 255 / W | 0, y * 255 / H | 0, 128]), b = paint(() => [noise(), noise(), noise()]), g = gif(W, H);
  g.add(a, 10); g.add(b, 10); const r = readGif(g.finish());
  same(r.frames[0], a, 24); assert.equal(r.frames.length, 2);
});

const frames = Array.from({ length: 5 }, (_, i) => ({ data: Uint8Array.from([i, i + 1, i + 2, i + 3].slice(0, 2 + i % 3)), key: i % 4 === 0, us: i * 40000, dus: 40000 }));
const color = { primaries: 'bt709', transfer: 'bt709', matrix: 'bt709', fullRange: false };
test('an MP4 has its index before the video, and every frame at its offset, size and time', () => {
  const b = mp4({ width: 1280, height: 720, frames, description: Uint8Array.from([1, 100, 0, 31]), color }), v = new DataView(b.buffer), box = {};
  const walk = (from, to) => { for (let p = from; p < to;) { const n = v.getUint32(p), t = String.fromCharCode(...b.slice(p + 4, p + 8)); assert.ok(n >= 8 && p + n <= to, t); box[t] = [p + 8, p + n]; if (/^(moov|trak|mdia|minf|stbl|dinf)$/.test(t)) walk(p + 8, p + n); p += n; } };
  walk(0, b.length);
  assert.ok(box.moov[0] < box.mdat[0]); const at = v.getUint32(box.stco[0] + 8); assert.equal(at, box.mdat[0]);
  let p = at; frames.forEach((f, i) => { const n = v.getUint32(box.stsz[0] + 12 + i * 4); assert.deepEqual([...b.slice(p, p + n)], [...f.data]); p += n; }); assert.equal(p, b.length);
  assert.deepEqual([4, 8, 12].map(o => v.getUint32(box.stts[0] + o)), [1, 5, 3600]); assert.deepEqual([4, 8, 12].map(o => v.getUint32(box.stss[0] + o)), [2, 1, 5]);
  assert.equal(v.getUint32(box.mvhd[0] + 16) / v.getUint32(box.mvhd[0] + 12), 0.2);
});
test('a WebM has a length, a place to jump to per key frame, and every frame at its time', () => {
  const b = webm({ width: 1280, height: 720, frames, codec: 'V_VP9', color }), num = (p, n) => { let x = 0; for (let i = 0; i < n; i++) x = x * 256 + b[p + i]; return x; };
  const list = (p, to) => { const out = []; while (p < to) { let k = Math.clz32(b[p]) - 23; const id = num(p, k); p += k; k = Math.clz32(b[p]) - 23; const n = num(p, k) - 2 ** (7 * k); p += k; out.push({ id, from: p, to: p + n, n }); p += n; } assert.equal(p, to); return out; };
  const seg = list(0, b.length)[1]; assert.equal(seg.id, 0x18538067); const parts = list(seg.from, seg.to), clusters = parts.filter(x => x.id === 0x1f43b675), got = [];
  for (const c of clusters) { const [t, ...bl] = list(c.from, c.to); for (const x of bl) got.push([num(t.from, t.n) + num(x.from + 1, 2), b[x.from + 3] === 0x80, [...b.slice(x.from + 4, x.to)]]); }
  assert.deepEqual(got, frames.map(f => [f.us / 1000, f.key, [...f.data]]));
  const cues = list(...['from', 'to'].map(k => parts.find(x => x.id === 0x1c53bb6b)[k])); assert.equal(cues.length, clusters.length);
  cues.forEach((q, i) => { const pos = list(...['from', 'to'].map(k => list(q.from, q.to)[1][k]))[1]; assert.equal(b[seg.from + num(pos.from, pos.n)], 0x1f, 'cue ' + i); assert.equal(num(seg.from + num(pos.from, pos.n), 4), 0x1f43b675); });
  const dur = list(...['from', 'to'].map(k => parts[0][k])).find(x => x.id === 0x4489); assert.equal(new DataView(b.buffer).getFloat64(dur.from), 200);
});
test('the frame script of Save image or clip can sit inside a page', () => {
  assert.doesNotMatch(globalThis.labClip.frameSource, /<\/script|<!--/i);
  assert.doesNotMatch(read('src/clip.js'), /https?:\/\/(?!www\.w3\.org)/, 'it loads nothing from elsewhere');
});
