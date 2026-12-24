// A clear practice padlock. The key really drives the pins: every pin rides the key's cut profile,
// and the plug can only turn once all six sit on the shear line.
async function lockScene(canvas) {
  const { clamp, lerp, ease } = Stage;
  const s = Stage.create(canvas, { shadows: true, exposure: 1, cap: 1.75, tone: THREE.LinearToneMapping });
  const env = await Stage.lighting(s.renderer, .1);
  const { scene } = s; scene.environment = env; s.renderer.setClearColor('#12301f', 1);   // same green as the page: clear acrylic needs something behind it to refract
  const N = 6, GAP = .37, Y0 = -1.12, PR = .6, PX0 = -.42;           // pins, spacing, lowest pin, plug radius, plug centre
  const pinY = i => Y0 + i * GAP;                                    // 0 is the pin nearest the keyway
  const cut = [.02, .2, .1, .26, .06, .16];                          // height of the key under each pin, from the plug centre

  // ---- surface detail: fine brushing and handling marks
  const rough = (w, h, base, amp, along) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.fillStyle = `rgb(0,${base},0)`; g.fillRect(0, 0, w, h);
    let a = 11; const r = () => (a = (a * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 2600; i++) { const v = base + (r() - .5) * amp | 0; g.fillStyle = `rgba(0,${v},0,.35)`; const l = 20 + r() * 160; along ? g.fillRect(r() * w, r() * h, 1, l) : g.fillRect(r() * w, r() * h, l, 1); }
    g.lineWidth = .7; for (let i = 0; i < 60; i++) { g.strokeStyle = `rgba(0,${base + 70},0,.5)`; const x = r() * w, y = r() * h, t = r() * 6.3, l = 10 + r() * 50; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(t) * l, y + Math.sin(t) * l); g.stroke(); }
    const t = Stage.texture(c, false); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
  };
  const rA = rough(512, 512, 58, 26, true), rB = rough(512, 512, 50, 26, false); rA.repeat.set(.6, .6); rB.repeat.set(1, 1);
  const mill = (() => {                                              // milling lines and slight unevenness, as a normal map
    const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'); g.fillStyle = '#808080'; g.fillRect(0, 0, 512, 512); let a = 3; const r = () => (a = (a * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 60; i++) { const x = r() * 512, y = r() * 512, d = 60 + r() * 110, v = r() > .5 ? 255 : 0; for (const o of [-512, 0, 512]) for (const u of [-512, 0, 512]) { const q = g.createRadialGradient(x + o, y + u, 0, x + o, y + u, d); q.addColorStop(0, `rgba(${v},${v},${v},.3)`); q.addColorStop(1, `rgba(${v},${v},${v},0)`); g.fillStyle = q; g.fillRect(0, 0, 512, 512); } }
    for (let i = 0; i < 1400; i++) { g.fillStyle = `rgba(${r() > .5 ? 255 : 0},128,128,.03)`; const x = r() * 512 | 0, y = r() * 512, l = 60 + r() * 300; g.fillRect(x, y, 1, l); g.fillRect(x, y - 512, 1, l); }
    const t = Stage.relief(c, 5); t.repeat.set(.8, .5); return t;
  })();
  const brass = new THREE.MeshPhysicalMaterial({ color: 0xe2ba66, metalness: 1, roughness: 1, roughnessMap: rA, normalMap: mill, envMapIntensity: 1.15 });
  const keyMat = new THREE.MeshPhysicalMaterial({ color: 0xe9c270, metalness: 1, roughness: .9, roughnessMap: rA, normalMap: mill, envMapIntensity: 1.2 });
  const steel = new THREE.MeshPhysicalMaterial({ color: 0xd4d8da, metalness: 1, roughness: .85, roughnessMap: rB, envMapIntensity: 1 });
  const spring = new THREE.MeshPhysicalMaterial({ color: 0xc9cdd0, metalness: 1, roughness: .25, envMapIntensity: 1 });

  const rig = new THREE.Group(); scene.add(rig);

  // ---- acrylic body
  const rr = (w, h, r) => { const q = new THREE.Shape(), a = w / 2, b = h / 2; q.moveTo(-a + r, -b); q.lineTo(a - r, -b); q.absarc(a - r, -b + r, r, -Math.PI / 2, 0); q.lineTo(a, b - r); q.absarc(a - r, b - r, r, 0, Math.PI / 2); q.lineTo(-a + r, b); q.absarc(-a + r, b - r, r, Math.PI / 2, Math.PI); q.lineTo(-a, -b + r); q.absarc(-a + r, -b + r, r, Math.PI, Math.PI * 1.5); return q; };
  const bodyGeo = new THREE.ExtrudeGeometry(rr(2.96, 3.16, .3), { depth: 1.2, bevelEnabled: true, bevelThickness: .09, bevelSize: .09, bevelSegments: 8, curveSegments: 20 }); bodyGeo.translate(0, 0, -.6);
  const acrylic = new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 0, roughness: .03, transmission: 1, thickness: .35, ior: 1.36, attenuationColor: new THREE.Color(0xd4efe2), attenuationDistance: 3, clearcoat: .7, clearcoatRoughness: .02, envMapIntensity: .8 });
  const body = new THREE.Mesh(bodyGeo, acrylic); rig.add(body);

  // ---- shackle
  class U extends THREE.Curve { getPoint(t, o = new THREE.Vector3()) { const leg = 1.1, arc = Math.PI * 1.02, L = leg * 2 + arc, d = t * L; if (d < leg) return o.set(-1.02, 1 + d, 0); if (d < leg + arc) { const a = Math.PI - (d - leg) / 1.02; return o.set(Math.cos(a) * 1.02, 1 + leg + Math.sin(a) * 1.02, 0); } return o.set(1.02, 1 + leg - (d - leg - arc), 0); } }
  const shackle = new THREE.Group(); rig.add(shackle);
  shackle.add(new THREE.Mesh(new THREE.TubeGeometry(new U(), 120, .185, 28), steel));
  [-1, 1].forEach(k => { const c = new THREE.Mesh(new THREE.SphereGeometry(.185, 24, 12), steel); c.position.set(k * 1.02, 1, 0); c.scale.y = .35; shackle.add(c); });

  // ---- plug: brass, milled open at the front so the key and pins stay visible
  const plug = new THREE.Group(); plug.position.x = PX0; rig.add(plug);
  const D = new THREE.Shape(), zc = -.1, ac = Math.asin(-zc / PR); D.absarc(0, 0, PR, ac, Math.PI - ac, false); D.closePath();
  const half = new THREE.ExtrudeGeometry(D, { depth: 2.5, bevelEnabled: true, bevelThickness: .015, bevelSize: .012, bevelOffset: -.012, bevelSegments: 3, curveSegments: 40 }); half.rotateX(-Math.PI / 2); half.translate(0, -1.32, 0);
  plug.add(new THREE.Mesh(half, brass));
  const disc = keyway => { const q = new THREE.Shape(); q.absarc(0, 0, PR, 0, Math.PI * 2); if (keyway) { const h = new THREE.Path(); h.moveTo(-.44, -.1); h.lineTo(-.44, .1); h.lineTo(.36, .1); h.lineTo(.36, -.1); h.closePath(); q.holes.push(h); } const g = new THREE.ExtrudeGeometry(q, { depth: .1, bevelEnabled: true, bevelThickness: .018, bevelSize: .015, bevelOffset: -.015, bevelSegments: 3, curveSegments: 48 }); g.rotateX(-Math.PI / 2); return new THREE.Mesh(g, brass); };
  const low = disc(true), high = disc(false); low.position.y = -1.6; high.position.y = 1.2; plug.add(low, high);
  // rim that seats the plug in the body
  const rim = new THREE.Mesh(new THREE.TorusGeometry(PR + .05, .045, 16, 64), steel); rim.rotation.x = Math.PI / 2; rim.position.set(PX0, -1.66, 0); rig.add(rim);

  // ---- key (local y = 0 is where the blade meets the shoulder; the tip is at the top)
  const LEN = 2.81, SEAT = -1.66, back = -.4, top = i => cut[i];
  const prof = y => {                                               // right-hand edge of the blade at local height y
    if (y > LEN - .3) return lerp(.02, back + .1, clamp((y - (LEN - .3)) / .3) ** .9);
    let v = .3; for (let i = 0; i < N; i++) { const c = pinY(i) - SEAT, d = Math.abs(y - c); v = Math.min(v, top(i) + Math.max(0, d - .05) * 1.15); } return v;
  };
  const key = new THREE.Group(); plug.add(key);
  const blade = new THREE.Shape(); blade.moveTo(back, -.25); blade.lineTo(.33, -.25); blade.lineTo(.33, .1); for (let y = .12; y <= LEN; y += .012) blade.lineTo(prof(y), y); blade.lineTo(back, LEN - .1); blade.closePath();
  const ex = (shape, d, b) => { const g = new THREE.ExtrudeGeometry(shape, { depth: d - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b * .8, bevelOffset: -b * .8, bevelSegments: 3, curveSegments: 40 }); g.translate(0, 0, -d / 2 + b); return new THREE.Mesh(g, keyMat); };
  key.add(ex(blade, .1, .012));
  const bar = (x0, x1, y1) => { const q = new THREE.Shape(); q.moveTo(x0, -.25); q.lineTo(x1, -.25); q.lineTo(x1, y1); q.lineTo((x0 + x1) / 2, y1 + .06); q.lineTo(x0, y1); q.closePath(); return ex(q, .17, .014); };
  key.add(bar(back + .005, -.27, LEN - .2), bar(-.17, -.04, LEN - .3));
  const BY = -1.02, bow = new THREE.Shape(); bow.absellipse(-.03, BY, .8, .74, 0, Math.PI * 2); const eye = new THREE.Path(); eye.absarc(-.03, BY - .43, .16, 0, Math.PI * 2, true); bow.holes.push(eye);
  key.add(ex(bow, .2, .035));
  const sh = new THREE.Shape(); sh.moveTo(-.5, -.42); sh.lineTo(.44, -.42); sh.lineTo(.44, -.06); sh.lineTo(-.5, -.06); sh.closePath(); key.add(ex(sh, .2, .03));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(.5, .035, 14, 80), steel); ring.position.set(-.03, BY - .85, 0); ring.rotation.y = .5; key.add(ring);
  const tag = Stage.word('NEEREJ', GLYPHS, .05), tg = new THREE.ExtrudeGeometry(tag.shapes, { depth: .02, bevelEnabled: true, bevelThickness: .012, bevelSize: .006, bevelSegments: 2, curveSegments: 6 });
  tg.translate(-tag.width / 2, -CAP / 2, 0); tg.scale(.31, .31, 1); const nm = new THREE.Mesh(tg, keyMat); nm.position.set(-.03, BY + .12, .098); key.add(nm);

  // ---- pins and springs
  const lathe = pts => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), 28).rotateZ(-Math.PI / 2);   // axis along +x
  const PRAD = .118, SHEAR = PR, lens = cut.map(c => SHEAR - c), WALL = 1.52 - PX0;
  const kp = [], dp = [], sp = [], hot = [];
  class Coil extends THREE.Curve { getPoint(t, o = new THREE.Vector3()) { const a = t * Math.PI * 2 * 8; return o.set(t, Math.cos(a) * .085, Math.sin(a) * .085); } }
  const coil = new THREE.TubeGeometry(new Coil(), 220, .014, 7);
  for (let i = 0; i < N; i++) {
    const L = lens[i], m = brass.clone(); m.normalMap = null; m.emissive = new THREE.Color(0xff8a1e); m.emissiveIntensity = 0; hot.push(m);
    const k = new THREE.Mesh(lathe([[.0001, 0], [.035, .012], [PRAD, .11], [PRAD, L - .03], [PRAD - .025, L], [.0001, L]]), m); k.position.y = pinY(i); plug.add(k); kp.push(k);
    const d = new THREE.Mesh(lathe([[.0001, 0], [PRAD - .02, 0], [PRAD, .02], [PRAD, .1], [PRAD - .04, .13], [PRAD - .04, .24], [PRAD, .27], [PRAD, .36], [PRAD - .02, .38], [.0001, .38]]), steel); d.position.set(PX0, pinY(i), 0); rig.add(d); dp.push(d);
    const q = new THREE.Mesh(coil, spring); q.position.set(PX0, pinY(i), 0); rig.add(q); sp.push(q);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(.15, .15, .06, 28).rotateZ(Math.PI / 2), brass); cap.position.set(1.4, pinY(i), 0); rig.add(cap);
  }
  rig.traverse(o => { if (o.isMesh && o !== body) o.castShadow = true; });

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshBasicMaterial({ color: '#12301f', toneMapped: false })); ground.position.z = -1.3; scene.add(ground);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: .42, color: 0x04110b })); wall.position.z = -1.25; wall.receiveShadow = true; scene.add(wall);
  const sun = new THREE.DirectionalLight(0xffeecb, 1.6); sun.position.set(-4, 5, 7); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 6, bottom: -6, near: 1, far: 20 }); sun.shadow.radius = 10; sun.shadow.blurSamples = 18; sun.shadow.bias = -.0005; scene.add(sun);
  const fill = new THREE.DirectionalLight(0xbfe6d4, .7); fill.position.set(5, -1, 5); scene.add(fill);

  const turn = Stage.turner(canvas), pushed = new Array(N).fill(0);
  let goal = 0, pos = 0;                                             // 0 out, 1..6 pins set, 7 turned and open
  s.go = v => { goal = v; }; s.at = v => { goal = pos = v; };
  // How far the key hangs below its seat: at whole number v the tip has just lifted pin v; at 6 it is home.
  const stops = [-(LEN + .7), ...Array.from({ length: N }, (_, i) => Math.min(0, pinY(i) + .36 - (SEAT + LEN)))]; stops[N] = 0;
  const travel = v => lerp(stops[Math.floor(v)], stops[Math.min(N, Math.floor(v) + 1)], v % 1);
  s.resize = a => {
    const tall = a < 1.05, visH = Math.max(tall ? 7.3 : 6.2, 3.9 / a), cy = tall ? -.1 : .12;
    s.camera.fov = 2 * Math.atan(visH / 2 / 13) * 180 / Math.PI; s.camera.position.set(0, cy, 13); s.camera.lookAt(0, cy, 0);
  };
  s.frame = (dt, t) => {
    turn.tick(dt); pos += (goal - pos) * (Stage.calm ? 1 : 1 - Math.exp(-dt * 5));
    const inn = clamp(pos / N), open = clamp(pos - N);
    const off = travel(clamp(pos, 0, N)); key.position.y = SEAT + off;
    const rot = ease(clamp(open * 1.8)), pop = ease(clamp(open * 2.4 - 1.4));
    plug.rotation.y = -rot * .95; shackle.position.y = pop * .42;
    for (let i = 0; i < N; i++) {
      let x = -.16; for (let k = -4; k <= 4; k++) { const ly = pinY(i) + k * .012 - key.position.y; if (ly < LEN) x = Math.max(x, prof(Math.max(ly, .12))); }
      if (pinY(i) - key.position.y > LEN) x = -.16;
      pushed[i] = x; kp[i].position.x = x; const out = x + lens[i]; dp[i].position.x = PX0 + out + .004;
      const a = PX0 + out + .39; sp[i].position.x = a; sp[i].scale.x = Math.max(.12, 1.37 - a);
      const now = pos > .3 && pos < N + .15 && Math.round(clamp(pos, 0, N) - .6) === i ? 1 : 0; hot[i].emissiveIntensity = lerp(hot[i].emissiveIntensity, now * .55, 1 - Math.exp(-dt * 7));
    }
    const idle = Stage.calm ? 0 : 1; rig.rotation.y = -.3 + turn.x * .55 + Math.sin(t * .5) * .06 * idle; rig.rotation.x = .1 + turn.y * .2;
  };
  s.start();
  return s;
}
