// Save image or clip: turns one version of a lesson into a PNG, a GIF or a video, without a screen recording.
// The version runs in a frame of its own, the host sets the time, and every frame is read back and encoded, so a slow computer
// gives the same clip as a fast one. Loaded by the lab the first time someone opens Save image or clip (dist/clip.js).
// Plain script, no dependencies: defines window.labClip (globalThis in Node, for the unit tests).
(function (g) {
  // ---- Bytes
  function bytes() {
    var b = new Uint8Array(65536), n = 0;
    function room(k) { if (n + k > b.length) { var c = new Uint8Array(Math.max(b.length * 2, n + k)); c.set(b.subarray(0, n)); b = c; } }
    return { u8: function (v) { room(1); b[n++] = v; }, add: function (a) { room(a.length); b.set(a, n); n += a.length; }, at: function (i, v) { b[i] = v; },
      length: function () { return n; }, out: function () { return b.slice(0, n); } };
  }
  function text(s) { return Uint8Array.from(s, function (c) { return c.charCodeAt(0); }); }
  function uint(v, k) { var a = new Uint8Array(k); for (var i = k - 1; i >= 0; i--) { a[i] = v % 256; v = Math.floor(v / 256); } return a; }
  function join() {
    var parts = Array.prototype.concat.apply([], arguments).map(function (p) { return typeof p === 'number' ? [p] : typeof p === 'string' ? text(p) : p; });
    var out = new Uint8Array(parts.reduce(function (s, p) { return s + p.length; }, 0)), n = 0;
    parts.forEach(function (p) { out.set(p, n); n += p.length; });
    return out;
  }

  // ---- GIF: a palette per frame, made from the pixels that changed; the rest stays as drawn before
  function palette(rgba, use, max) {
    var N = 32768, cnt = new Uint32Array(N), R = new Uint32Array(N), G = new Uint32Array(N), B = new Uint32Array(N), bins = [], i, b;
    for (i = 0; i < use.length; i++) if (use[i]) {
      var p = i * 4; b = (rgba[p] >> 3) << 10 | (rgba[p + 1] >> 3) << 5 | rgba[p + 2] >> 3;
      if (!cnt[b]) bins.push(b);
      cnt[b]++; R[b] += rgba[p]; G[b] += rgba[p + 1]; B[b] += rgba[p + 2];
    }
    var axis = [function (x) { return x >> 10; }, function (x) { return x >> 5 & 31; }, function (x) { return x & 31; }];
    function box(list) {
      var n = 0, wide = 0, ax = 0;
      list.forEach(function (x) { n += cnt[x]; });
      axis.forEach(function (f, a) { var lo = 31, hi = 0; list.forEach(function (x) { var v = f(x); if (v < lo) lo = v; if (v > hi) hi = v; }); if (hi - lo > wide) { wide = hi - lo; ax = a; } });
      return { list: list, n: n, ax: ax, rank: wide * Math.sqrt(n) };
    }
    var boxes = bins.length <= max ? bins.map(function (x) { return { list: [x], n: cnt[x] }; }) : [box(bins)];
    while (bins.length > max && boxes.length < max) {
      var k = 0; boxes.forEach(function (q, j) { if (q.rank > boxes[k].rank) k = j; });
      var q = boxes[k]; if (!q.rank) break;
      var f = axis[q.ax], sorted = q.list.sort(function (x, y) { return f(x) - f(y); }), half = 0, cut = 0;
      while (cut < sorted.length - 1 && half < q.n / 2) half += cnt[sorted[cut++]];
      boxes.splice(k, 1, box(sorted.slice(0, cut)), box(sorted.slice(cut)));
    }
    var index = new Uint8Array(N), colors = boxes.map(function (q, j) {
      var r = 0, gg = 0, bb = 0; q.list.forEach(function (x) { index[x] = j; r += R[x]; gg += G[x]; bb += B[x]; });
      return [Math.round(r / q.n), Math.round(gg / q.n), Math.round(bb / q.n)];
    });
    return { colors: colors, index: index };
  }
  function lzw(out, px, bits) {
    var clear = 1 << bits, size = bits + 1, next = clear + 2, acc = 0, have = 0, block = [], MASK = 8191, keys = new Int32Array(MASK + 1).fill(-1), vals = new Int16Array(MASK + 1);
    function flush() { if (block.length) { out.u8(block.length); out.add(block); block = []; } }
    function put(code) { acc |= code << have; have += size; while (have >= 8) { block.push(acc & 255); acc >>>= 8; have -= 8; if (block.length === 255) flush(); } }
    out.u8(bits); put(clear);
    var pre = px[0];
    for (var i = 1; i < px.length; i++) {
      var c = px[i], key = c << 12 | pre, h = (c * 31 ^ pre * 7) & MASK;
      while (keys[h] !== -1 && keys[h] !== key) h = (h + 1) & MASK;
      if (keys[h] === key) { pre = vals[h]; continue; }
      put(pre); pre = c;
      if (next < 4096) { keys[h] = key; vals[h] = next; if (next === 1 << size && size < 12) size++; next++; }
      else { put(clear); keys.fill(-1); size = bits + 1; next = clear + 2; }
    }
    put(pre); put(clear + 1); if (have) { block.push(acc & 255); if (block.length === 255) flush(); }
    flush(); out.u8(0);
  }
  // add(rgba, cs): one frame shown for cs hundredths of a second. finish(): the file.
  function gif(w, h) {
    var out = bytes(), prev = null, delayAt = 0, delay = 0;
    out.add(join('GIF89a', [w & 255, w >> 8, h & 255, h >> 8, 0x70, 0, 0], [0x21, 0xff, 11], 'NETSCAPE2.0', [3, 1, 0, 0, 0]));
    function setDelay(cs) { delay = Math.min(65535, cs); out.at(delayAt, delay & 255); out.at(delayAt + 1, delay >> 8); }
    return {
      add: function (rgba, cs) {
        var x0 = w, y0 = h, x1 = -1, y1 = -1, x, y, p, same;
        var now = new Uint32Array(rgba.buffer, rgba.byteOffset, w * h);
        for (y = 0, p = 0; y < h; y++) for (x = 0; x < w; x++, p++) if (!prev || now[p] !== prev[p]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
        if (x1 < 0) { setDelay(delay + cs); return; }
        var bw = x1 - x0 + 1, bh = y1 - y0 + 1, use = new Uint8Array(w * h), px = new Uint8Array(bw * bh); same = 0;
        for (y = y0; y <= y1; y++) for (x = x0; x <= x1; x++) { p = y * w + x; if (!prev || now[p] !== prev[p]) use[p] = 1; else same = 1; }
        var pal = palette(rgba, use, 255), base = same ? 1 : 0, n = pal.colors.length + base, bits = Math.max(2, Math.ceil(Math.log2(n))), i = 0;
        for (y = y0; y <= y1; y++) for (x = x0; x <= x1; x++, i++) { p = y * w + x; if (use[p]) px[i] = base + pal.index[(rgba[p * 4] >> 3) << 10 | (rgba[p * 4 + 1] >> 3) << 5 | rgba[p * 4 + 2] >> 3]; }
        out.add([0x21, 0xf9, 4, 1 << 2 | same]); delayAt = out.length(); out.add([0, 0, 0, 0]); setDelay(cs);
        out.add([0x2c, x0 & 255, x0 >> 8, y0 & 255, y0 >> 8, bw & 255, bw >> 8, bh & 255, bh >> 8, 0x80 | bits - 1]);
        for (i = 0; i < 1 << bits; i++) out.add(pal.colors[i - base] || [0, 0, 0]);
        lzw(out, px, bits);
        prev = new Uint32Array(now);
      },
      finish: function () { out.u8(0x3b); return out.out(); }
    };
  }

  // ---- Video containers around frames the browser encoded: [{ data, key, us, dus }] (microseconds)
  // color: the numbers the file uses for the encoder's color space, so players do not shift the colors
  var CODES = { bt709: 1, bt470bg: 5, smpte170m: 6, 'iec61966-2-1': 13, rgb: 0 };
  function colorOf(cs) { return cs && CODES[cs.primaries] && CODES[cs.transfer] && CODES[cs.matrix] ? { p: CODES[cs.primaries], t: CODES[cs.transfer], m: CODES[cs.matrix], full: cs.fullRange ? 1 : 0 } : null; }
  function webm(v) {
    function E(id) { var body = join.apply(null, Array.prototype.slice.call(arguments, 1)), n = body.length, k = 1; while (n >= Math.pow(2, 7 * k) - 1) k++; var size = uint(n, k); size[0] |= 1 << (8 - k); var hex = id.toString(16); return join(uint(id, hex.length / 2), size, body); }
    function f64(x) { var b = new Uint8Array(8); new DataView(b.buffer).setFloat64(0, x); return b; }
    var F = v.frames, last = F[F.length - 1], ms = function (us) { return Math.round(us / 1000); }, c = colorOf(v.color);
    var info = E(0x1549a966, E(0x2ad7b1, uint(1000000, 3)), E(0x4489, f64((last.us + last.dus) / 1000)), E(0x4d80, 'Visualization Lab'), E(0x5741, 'Visualization Lab'));
    var tracks = E(0x1654ae6b, E(0xae, E(0xd7, [1]), E(0x73c5, [1]), E(0x9c, [0]), E(0x83, [1]), E(0x86, v.codec),
      E(0xe0, [E(0xb0, uint(v.width, 2)), E(0xba, uint(v.height, 2))].concat(c ? [E(0x55b0, E(0x55b1, [c.m]), E(0x55b9, [c.full ? 2 : 1]), E(0x55ba, [c.t]), E(0x55bb, [c.p]))] : []))));
    // A cluster per key frame, so a player can jump to each of them
    var clusters = []; F.forEach(function (f) { if (f.key || !clusters.length) clusters.push([]); clusters[clusters.length - 1].push(f); });
    var blobs = clusters.map(function (list) { var t0 = ms(list[0].us); return E(0x1f43b675, [E(0xe7, uint(t0, 4))].concat(list.map(function (f) { return E(0xa3, [0x81], uint(ms(f.us) - t0, 2), [f.key ? 0x80 : 0], f.data); }))); });
    function cues(at) { var pos = at; return E(0x1c53bb6b, clusters.map(function (list, i) { var q = E(0xbb, E(0xb3, uint(ms(list[0].us), 4)), E(0xb7, E(0xf7, [1]), E(0xf1, uint(pos, 6)))); pos += blobs[i].length; return q; })); }
    var head = info.length + tracks.length + cues(0).length;
    return join(E(0x1a45dfa3, E(0x4286, [1]), E(0x42f7, [1]), E(0x42f2, [4]), E(0x42f3, [8]), E(0x4282, 'webm'), E(0x4287, [4]), E(0x4285, [2])), E(0x18538067, [info, tracks, cues(head)].concat(blobs)));
  }
  function mp4(v) {
    var F = v.frames, RATE = 90000, ticks = function (us) { return Math.round(us * RATE / 1e6); }, last = F[F.length - 1], total = ticks(last.us + last.dus), c = colorOf(v.color);
    function B(name) { var body = join.apply(null, Array.prototype.slice.call(arguments, 1)); return join(uint(body.length + 8, 4), name, body); }
    function u32(x) { return uint(x, 4); }
    function u16(x) { return uint(x, 2); }
    var unit = join(u32(65536), u32(0), u32(0), u32(0), u32(65536), u32(0), u32(0), u32(0), u32(0x40000000));
    var stts = []; F.forEach(function (f, i) { var d = (i + 1 < F.length ? ticks(F[i + 1].us) : total) - ticks(f.us), z = stts[stts.length - 1]; if (z && z[1] === d) z[0]++; else stts.push([1, d]); });
    var keys = F.map(function (f, i) { return f.key ? i + 1 : 0; }).filter(Boolean), size = F.reduce(function (s, f) { return s + f.data.length; }, 0);
    var ftyp = B('ftyp', 'isom', u32(512), 'isomiso2avc1mp41');
    function moov(at) {
      var entry = B('avc1', new Uint8Array(6), u16(1), new Uint8Array(16), u16(v.width), u16(v.height), u32(0x480000), u32(0x480000), u32(0), u16(1), new Uint8Array(32), u16(24), u16(0xffff),
        B('avcC', v.description), c ? B('colr', 'nclx', u16(c.p), u16(c.t), u16(c.m), [c.full << 7]) : []);
      return B('moov',
        B('mvhd', u32(0), u32(0), u32(0), u32(RATE), u32(total), u32(65536), u16(256), new Uint8Array(10), unit, new Uint8Array(24), u32(2)),
        B('trak', B('tkhd', u32(3), u32(0), u32(0), u32(1), u32(0), u32(total), new Uint8Array(16), unit, u32(v.width * 65536), u32(v.height * 65536)),
          B('mdia', B('mdhd', u32(0), u32(0), u32(0), u32(RATE), u32(total), u16(0x55c4), u16(0)), B('hdlr', u32(0), u32(0), 'vide', new Uint8Array(12), 'Video\0'),
            B('minf', B('vmhd', u32(1), new Uint8Array(8)), B('dinf', B('dref', u32(0), u32(1), B('url ', u32(1)))),
              B('stbl', B('stsd', u32(0), u32(1), entry), B('stts', u32(0), u32(stts.length), stts.map(function (z) { return join(u32(z[0]), u32(z[1])); })), B('stss', u32(0), u32(keys.length), keys.map(u32)),
                B('stsc', u32(0), u32(1), u32(1), u32(F.length), u32(1)), B('stsz', u32(0), u32(0), u32(F.length), F.map(function (f) { return u32(f.data.length); })), B('stco', u32(0), u32(1), u32(at)))))));
    }
    return join(ftyp, moov(ftyp.length + moov(0).length + 8), u32(size + 8), 'mdat', F.map(function (f) { return f.data; }));
  }

  // ---- Inside the frame: runs before any library, reads the page back as pixels when the host asks
  function inFrame() {
    // Keep what WebGL drew, so it can be read after the frame is shown
    var get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (kind, o) { return get.call(this, kind, /webgl/.test(kind) ? Object.assign({}, o, { preserveDrawingBuffer: true }) : o); };
    var XH = 'http://www.w3.org/1999/xhtml', sheets = {};
    var none = /^(transparent|rgba\(0, 0, 0, 0\))$/;
    function dataUrl(blob) { return new Promise(function (ok, bad) { var r = new FileReader(); r.onload = function () { ok(r.result); }; r.onerror = bad; r.readAsDataURL(blob); }); }
    // A style sheet from another site: its rules cannot be read here, so fetch it and put its Latin fonts inside
    function fetched(href) {
      if (!sheets[href]) sheets[href] = fetch(href).then(function (r) { return r.text(); }).then(function (css) {
        var faces = css.match(/@font-face\s*{[^}]*}/g) || [], rest = css.replace(/@font-face\s*{[^}]*}/g, '');
        return Promise.all(faces.filter(function (f) { return !/unicode-range/.test(f) || /U\+0000-00FF/i.test(f); }).map(function (f) {
          var u = (f.match(/url\(["']?(https:[^"')]+)/) || [])[1];
          return u ? fetch(u).then(function (r) { return r.blob(); }).then(dataUrl).then(function (d) { return f.replace(u, d); }) : f;
        })).then(function (list) { return list.join('\n') + rest; });
      }).catch(function () { return ''; });
      return sheets[href];
    }
    function styles() {
      return Promise.all(Array.prototype.map.call(document.styleSheets, function (s) {
        try { return Array.prototype.map.call(s.cssRules, function (r) { return r.cssText; }).join('\n'); } catch (e) { return s.href ? fetched(s.href) : ''; }
      })).then(function (list) { return list.join('\n') + '\n*{animation:none!important;transition:none!important}'; });
    }
    function shown(n) { var b = n.getBoundingClientRect(); return b.width > 0 && b.height > 0 && getComputedStyle(n).visibility !== 'hidden'; }
    // Canvases with nothing drawn over them are copied as they are. Null when the page has more than that.
    function plain(root, cx) {
      var list = Array.prototype.filter.call(root.querySelectorAll('canvas'), shown);
      if (!list.length || root.textContent.trim() || Array.prototype.some.call(root.querySelectorAll('svg,img,video'), shown)) return false;
      for (var i = 0; i < list.length; i++) {
        var chain = []; for (var n = list[i]; n && n !== document.body; n = n.parentElement) chain.unshift(n);
        for (var k = 0; k < chain.length; k++) { var cs = getComputedStyle(chain[k]); if (cs.backgroundImage !== 'none' || cs.opacity !== '1' || cs.filter !== 'none' || parseFloat(cs.borderTopWidth) || cs.transform !== 'none') return false; }
        chain.forEach(function (m) { var c = getComputedStyle(m).backgroundColor, b = m.getBoundingClientRect(); if (!none.test(c)) { cx.fillStyle = c; cx.fillRect(b.left, b.top, b.width, b.height); } });
        var r = list[i].getBoundingClientRect(); cx.drawImage(list[i], r.left, r.top, r.width, r.height);
      }
      return true;
    }
    // Everything else: the page's own markup and styles as one SVG picture, with each canvas in its place as an image
    function picture(root, W, H) {
      var live = root.querySelectorAll('canvas'), copy = root.cloneNode(true), html = document.createElementNS(XH, 'html'), head = document.createElementNS(XH, 'head'), style = document.createElementNS(XH, 'style'), body = document.body.cloneNode(false);
      Array.prototype.forEach.call(copy.querySelectorAll('canvas'), function (c, i) {
        var cs = getComputedStyle(live[i]), img = document.createElementNS(XH, 'img'), url = ''; try { url = live[i].width && live[i].height ? live[i].toDataURL() : ''; } catch (e) {}
        if (!url) { c.remove(); return; }
        img.setAttribute('src', url); img.setAttribute('class', c.getAttribute('class') || '');
        img.setAttribute('style', ['position', 'left', 'top', 'width', 'height', 'margin', 'display', 'z-index', 'opacity', 'transform', 'transform-origin', 'background-color'].map(function (k) { return k + ':' + cs.getPropertyValue(k); }).join(';'));
        c.replaceWith(img);
      });
      copy.querySelectorAll('script').forEach(function (n) { n.remove(); });
      Array.prototype.forEach.call(document.documentElement.attributes, function (a) { html.setAttribute(a.name, a.value); });
      return styles().then(function (css) {
        style.textContent = css; head.append(style); body.append(copy); html.append(head, body);
        var xml = new XMLSerializer().serializeToString(html).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '');
        var img = new Image(W, H), done = new Promise(function (ok, bad) { img.onload = ok; img.onerror = function () { bad(new Error('the picture of this page could not be read')); }; });
        img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H + '"><foreignObject x="0" y="0" width="' + W + '" height="' + H + '">' + xml + '</foreignObject></svg>');
        return done.then(function () { return img.decode ? img.decode().catch(function () {}) : null; }).then(function () { return img; });
      });
    }
    function grab(d) {
      var W = innerWidth, H = innerHeight, k = d.scale || 1, cv = document.createElement('canvas'), root = document.getElementById('root'); cv.width = Math.round(W * k); cv.height = Math.round(H * k);
      var cx = get.call(cv, '2d', { willReadFrequently: true }), bg = getComputedStyle(document.body).backgroundColor;
      cx.scale(k, k); cx.imageSmoothingQuality = 'high'; cx.fillStyle = none.test(bg) ? '#fff' : bg; cx.fillRect(0, 0, W, H);
      return Promise.resolve(plain(root, cx) || picture(root, W, H).then(function (img) { cx.drawImage(img, 0, 0, W, H); })).then(function () {
        var px = cx.getImageData(0, 0, cv.width, cv.height);
        parent.postMessage({ __lab: 1, type: 'frame', n: d.n, width: cv.width, height: cv.height, data: px.data.buffer }, '*', [px.data.buffer]);
      });
    }
    addEventListener('message', function (e) {
      var d = e.data || {}; if (d.__host !== 1 || d.type !== 'capture') return;
      var go = function () { grab(d).catch(function (x) { parent.postMessage({ __lab: 1, type: 'frame', n: d.n, error: String(x && x.message || x) }, '*'); }); };
      // Two animation frames: a renderer that draws in its own loop has then drawn the new time
      requestAnimationFrame(function () { requestAnimationFrame(function () { document.fonts && document.fonts.ready ? document.fonts.ready.then(go) : go(); }); });
    });
  }

  // ---- On the page: one frame at a fixed size. grab(frac, scale) gives a canvas of the version at that moment.
  function stage(doc, width, height, parent) {
    var frame = document.createElement('iframe'), wait = {}, n = 0, wrong = '', settle, S;
    frame.setAttribute('sandbox', 'allow-scripts'); frame.title = 'The picture that will be saved'; frame.tabIndex = -1; frame.width = width; frame.height = height;
    var ready = new Promise(function (ok, bad) { settle = { ok: ok, bad: bad }; });
    function onMsg(e) {
      if (e.source !== frame.contentWindow) return;
      var d = e.data || {}; if (d.__lab !== 1) return;
      if (d.type === 'timeline') { S.timeline = d.on; S.duration = d.duration; }
      if (d.type === 'ready') { if (d.hasContent || !wrong) settle.ok(); else settle.bad(new Error(wrong)); }
      if (d.type === 'libload') settle.bad(new Error('its library could not be loaded'));
      if (d.type === 'error') wrong = d.message;
      if (d.type === 'frame' && wait[d.n]) { var w = wait[d.n]; delete wait[d.n]; clearTimeout(w.timer); if (d.error) w.bad(new Error(d.error)); else w.ok(d); }
    }
    addEventListener('message', onMsg);
    var late = setTimeout(function () { settle.bad(new Error('it did not start in time')); }, 30000);
    S = { frame: frame, timeline: false, duration: 0, ready: ready.finally(function () { clearTimeout(late); }),
      grab: function (frac, scale) {
        return S.ready.then(function () {
          if (S.timeline && frac != null) frame.contentWindow.postMessage({ __host: 1, type: 'seek', frac: frac }, '*');
          return new Promise(function (ok, bad) { var id = ++n; wait[id] = { ok: ok, bad: bad, timer: setTimeout(function () { delete wait[id]; bad(new Error('a frame took too long')); }, 20000) }; frame.contentWindow.postMessage({ __host: 1, type: 'capture', n: id, scale: scale || 1 }, '*'); });
        }).then(function (d) { return new ImageData(new Uint8ClampedArray(d.data), d.width, d.height); });
      },
      close: function () { removeEventListener('message', onMsg); clearTimeout(late); settle.bad(new Error('closed')); S.ready.catch(function () {}); frame.remove(); } };
    S.ready.catch(function () {});
    frame.srcdoc = doc.replace('<script>', function () { return '<script>(' + inFrame + ')();<\/script><script>'; });
    parent.append(frame);
    return S;
  }
  function canvasOf(px) { var c = document.createElement('canvas'); c.width = px.width; c.height = px.height; c.getContext('2d').putImageData(px, 0, 0); return c; }
  function png(px) { return new Promise(function (ok, bad) { canvasOf(px).toBlob(function (b) { if (b) ok(b); else bad(new Error('the picture is empty')); }, 'image/png'); }); }

  // What this browser can encode, best first: MP4 opens everywhere, WebM where H.264 is missing
  var VIDEO = [['mp4', 'avc1.64001f'], ['mp4', 'avc1.4d001f'], ['mp4', 'avc1.42001f'], ['mp4', 'avc1.640033'], ['webm', 'vp09.00.31.08'], ['webm', 'vp09.00.51.08'], ['webm', 'vp8']];
  function videoFormat(width, height, fps, skip) {
    if (typeof VideoEncoder === 'undefined') return Promise.resolve(null);
    return VIDEO.reduce(function (p, v) {
      return p.then(function (found) {
        if (found || v[0] === skip) return found;
        var config = { codec: v[1], width: width, height: height, framerate: fps, bitrate: Math.round(width * height * fps * 0.18), latencyMode: 'realtime' };
        if (v[0] === 'mp4') config.avc = { format: 'avc' };
        return VideoEncoder.isConfigSupported(config).then(function (r) { return r.supported ? { ext: v[0], config: config } : null; }, function () { return null; });
      });
    }, Promise.resolve(null));
  }
  var STOP = 'stopped';
  // One play-through: every frame at its own time, then the last one held for a second
  async function clip(S, o) {
    await S.ready;
    var fps = o.fps, n = Math.max(1, Math.ceil(S.duration * fps - 1e-6)), total = n + 1 + fps, w = S.frame.clientWidth, h = S.frame.clientHeight, at = function (i) { return Math.min(1, i / fps / S.duration); };
    var tell = function (i) { if (o.stopped && o.stopped()) throw new Error(STOP); if (o.progress) o.progress(i / total); }, i, px;
    if (o.format === 'gif') {
      var k = Math.min(1, 960 / w), gw = Math.round(w * k), gh = Math.round(h * k), G = gif(gw, gh), small = document.createElement('canvas'); small.width = gw; small.height = gh;
      var sx = small.getContext('2d', { willReadFrequently: true }); sx.imageSmoothingQuality = 'high';
      for (i = 0; i <= n; i++) { tell(i); px = await S.grab(at(i)); sx.drawImage(canvasOf(px), 0, 0, gw, gh); G.add(sx.getImageData(0, 0, gw, gh).data, Math.round(100 / fps) + (i === n ? 100 : 0)); }
      return { blob: new Blob([G.finish()], { type: 'image/gif' }), ext: 'gif', width: gw, height: gh };
    }
    var v = await videoFormat(w, h, fps, o.skip); if (!v) throw new Error('this browser cannot make a video; choose GIF');
    var frames = [], failed = null, first = null, step = 1e6 / fps;
    var enc = new VideoEncoder({ error: function (e) { failed = e; }, output: function (c, meta) {
      var data = new Uint8Array(c.byteLength); c.copyTo(data); if (meta && meta.decoderConfig) first = first || meta.decoderConfig;
      if (frames.length && c.timestamp <= frames[frames.length - 1].us) failed = new Error('frames came back out of order');
      frames.push({ data: data, key: c.type === 'key', us: c.timestamp, dus: step });
    } });
    try {
      enc.configure(v.config);
      for (i = 0; i < total; i++) {
        tell(i); if (failed) throw failed;
        if (i <= n) px = canvasOf(await S.grab(at(i)));
        var f = new VideoFrame(px, { timestamp: Math.round(i * step), duration: Math.round(step) });
        enc.encode(f, { keyFrame: i % (fps * 2) === 0 }); f.close();
        while (enc.encodeQueueSize > 6) await new Promise(function (r) { setTimeout(r, 4); });
      }
      await enc.flush(); if (failed) throw failed;
    } catch (e) { if (v.ext === 'mp4' && e.message !== STOP) return clip(S, Object.assign({}, o, { skip: 'mp4' })); throw e; }
    finally { if (enc.state !== 'closed') enc.close(); }
    var head = { width: w, height: h, frames: frames, color: first && first.colorSpace };
    if (v.ext === 'webm') return { blob: new Blob([webm(Object.assign(head, { codec: /^vp09/.test(v.config.codec) ? 'V_VP9' : 'V_VP8' }))], { type: 'video/webm' }), ext: 'webm', width: w, height: h };
    var desc = first && first.description; if (!desc) throw new Error('the video encoder gave no header');
    return { blob: new Blob([mp4(Object.assign(head, { description: ArrayBuffer.isView(desc) ? new Uint8Array(desc.buffer, desc.byteOffset, desc.byteLength) : new Uint8Array(desc) }))], { type: 'video/mp4' }), ext: 'mp4', width: w, height: h };
  }

  g.labClip = { gif: gif, webm: webm, mp4: mp4, stage: stage, png: png, clip: clip, videoFormat: videoFormat, STOP: STOP, frameSource: inFrame.toString() };
})(typeof window !== 'undefined' ? window : globalThis);
