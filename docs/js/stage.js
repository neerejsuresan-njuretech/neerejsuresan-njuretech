// Shared helpers for the three 3D scenes: loading, real-world lighting, and a render loop
// that only runs while its canvas is on screen.
const Stage = (() => {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = t => t * t * (3 - 2 * t);
  const cache = {};
  const progress = { done: 0, total: 0, on: null };

  // Fetch an image as bytes, so progress is real and WebGL can read the pixels.
  function image(url, size = 0) {
    return cache[url] ||= (async () => {
      progress.total += size;
      const res = await fetch(url);
      if (!res.ok) throw new Error(url + ' ' + res.status);
      const parts = [], rd = res.body.getReader();
      let seen = 0;
      for (;;) {
        const { done, value } = await rd.read();
        if (done) break;
        parts.push(value); seen += value.length;
        if (size) { progress.done += Math.min(value.length, Math.max(0, size - seen + value.length)); progress.on?.(clamp(progress.done / progress.total)); }
      }
      const img = new Image();
      img.src = URL.createObjectURL(new Blob(parts, { type: res.headers.get('content-type') || 'image/webp' }));
      await img.decode();
      return img;
    })();
  }
  function pixels(img) {
    const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
    const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
    return g.getImageData(0, 0, c.width, c.height);
  }
  function texture(src, srgb = true) {
    const t = src instanceof HTMLCanvasElement ? new THREE.CanvasTexture(src) : new THREE.Texture(src);
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.anisotropy = 8; t.needsUpdate = true;
    return t;
  }
  // A real sunlit room (Poly Haven, CC0), stored log-encoded in a small JPEG; 20 is its brightest value.
  // shift slides the room around the object, as a fraction of a full turn; tint keeps that share of its warm colour.
  async function lighting(renderer, shift = 0, tint = .2) {
    const peak = 20;
    const { data, width, height } = pixels(await image('assets/light-apartment.jpg'));
    const out = new Uint16Array(width * height * 4), k = Math.log2(1 + 8 * peak), lut = [];
    for (let i = 0; i < 256; i++) lut[i] = (2 ** (i / 255 * k) - 1) / 8;
    const half = THREE.DataUtils.toHalfFloat, one = half(1);
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const s = (y * width + (x + Math.round((1 + shift) * width)) % width) * 4, d = ((height - 1 - y) * width + x) * 4;
      const r = lut[data[s]], g = lut[data[s + 1]], b = lut[data[s + 2]], l = .3 * r + .59 * g + .11 * b;
      out[d] = half(lerp(l, r, tint)); out[d + 1] = half(lerp(l, g, tint)); out[d + 2] = half(lerp(l, b, tint)); out[d + 3] = one;
    }
    const t = new THREE.DataTexture(out, width, height, THREE.RGBAFormat, THREE.HalfFloatType);
    t.mapping = THREE.EquirectangularReflectionMapping; t.minFilter = t.magFilter = THREE.LinearFilter;
    t.colorSpace = THREE.LinearSRGBColorSpace; t.needsUpdate = true;
    const gen = new THREE.PMREMGenerator(renderer), env = gen.fromEquirectangular(t).texture;
    gen.dispose(); t.dispose();
    return env;
  }
  function create(canvas, { shadows = false, exposure = 1, cap = 2, tone = THREE.ACESFilmicToneMapping } = {}) {
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.toneMapping = tone; renderer.toneMappingExposure = exposure;
    renderer.setClearColor(0, 0);
    if (shadows) { renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.VSMShadowMap; }
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, .1, 60);
    const s = { renderer, scene, camera, canvas, ready: false, seen: true, frame: null, resize: null, w: 0, h: 0, t: 0 };
    s.fit = () => {
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h || (w === s.w && h === s.h)) return;
      s.w = w; s.h = h;
      renderer.setPixelRatio(Math.min(devicePixelRatio || 1, cap)); renderer.setSize(w, h, false);
      camera.aspect = w / h; s.resize?.(w / h, w, h); camera.updateProjectionMatrix();
    };
    s.step = dt => { if (!s.ready) return; s.fit(); s.t += dt; s.frame?.(dt, s.t); renderer.render(scene, camera); };
    let last = 0, raf = 0, slow = 0, n = 0;
    const loop = now => {
      raf = 0; if (!s.seen || self.__still) return;
      const gap = now - last; s.step(Math.min(.05, gap / 1000 || .016)); last = now;
      // On a slower phone, trade a little sharpness for smooth motion.
      slow += gap > 27 && gap < 250 ? 1 : 0; if (++n === 45) { if (slow > 25 && cap > 1) { cap = Math.max(1, Math.min(cap, devicePixelRatio) - .4); s.w = 0; } slow = n = 0; }
      raf = requestAnimationFrame(loop);
    };
    s.wake = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(loop); } };
    const io = new IntersectionObserver(([e]) => { s.seen = e.isIntersecting; if (s.seen) s.wake(); });
    io.observe(canvas);
    s.start = () => { s.ready = true; s.w = 0; canvas.classList.add('on'); s.step(0); s.wake(); };
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); s.ready = false; });
    canvas.addEventListener('webglcontextrestored', () => { s.ready = true; s.wake(); });
    (Stage.all ||= {})[canvas.id] = s;
    return s;
  }
  // Height drawing to normal map, so surface detail looks the same at every screen size.
  function relief(canvas, strength) {
    const w = canvas.width, h = canvas.height, g = canvas.getContext('2d'), src = g.getImageData(0, 0, w, h).data, out = g.createImageData(w, h);
    const at = (x, y) => src[(((y + h) % h) * w + (x + w) % w) * 4] / 255;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const nx = (at(x - 1, y) - at(x + 1, y)) * strength, ny = (at(x, y + 1) - at(x, y - 1)) * strength, l = 1 / Math.hypot(nx, ny, 1), i = (y * w + x) * 4;
      out.data[i] = (nx * l * .5 + .5) * 255; out.data[i + 1] = (ny * l * .5 + .5) * 255; out.data[i + 2] = (l * .5 + .5) * 255; out.data[i + 3] = 255;
    }
    g.putImageData(out, 0, 0); const t = texture(canvas, false); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
  }
  // Pointer turn: mouse position on desktop, sideways drag on touch. Values run -1 to 1.
  function turner(el) {
    const p = { x: 0, y: 0, tx: 0, ty: 0, held: false, dx: 0, dy: 0 };
    let sx = 0, sy = 0;
    el.addEventListener('pointerdown', e => { p.held = true; sx = e.clientX; sy = e.clientY; p.bx = p.tx; p.by = p.ty; if (e.pointerType !== 'mouse') return; el.setPointerCapture?.(e.pointerId); });
    addEventListener('pointermove', e => {
      const r = el.getBoundingClientRect();
      if (p.held) { p.dx = (e.clientX - sx) / r.width; p.dy = (e.clientY - sy) / r.height; p.tx = clamp(p.bx + p.dx * 2.4, -1, 1); if (e.pointerType === 'mouse') p.ty = clamp(p.by + p.dy * 2, -1, 1); }
      else if (e.pointerType === 'mouse' && e.clientY > r.top && e.clientY < r.bottom) { p.tx = clamp((e.clientX - r.left) / r.width * 2 - 1, -1, 1); p.ty = clamp((e.clientY - r.top) / r.height * 2 - 1, -1, 1); }
    }, { passive: true });
    const up = () => { p.held = false; p.dx = p.dy = 0; };
    addEventListener('pointerup', up); addEventListener('pointercancel', up);
    p.tick = dt => { const k = 1 - Math.exp(-dt * 5); p.x += (p.tx - p.x) * k; p.y += (p.ty - p.y) * k; };
    return p;
  }
  // Letter outlines (Anek Latin Bold) for the solid gold name.
  function word(text, glyphs, gap = 0) {
    const shapes = []; let x = 0;
    for (const ch of text) {
      const path = new THREE.ShapePath(); let first = true;
      for (const [c, ...v] of glyphs[ch].p) {
        const q = v.map((n, i) => i % 2 ? n : n + x);
        if (c === 'M') path.moveTo(...q); else if (c === 'L') path.lineTo(...q);
        else if (c === 'Q') path.quadraticCurveTo(...q); else path.bezierCurveTo(...q);
        first = false;
      }
      shapes.push(path.toShapes(false).concat()); x += glyphs[ch].w + gap;
    }
    return { shapes: shapes.flat(), width: x - gap };
  }
  return { image, pixels, texture, relief, lighting, create, turner, word, clamp, lerp, ease, calm, progress, all: {} };
})();
