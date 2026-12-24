// The pass: a PVC card on a kasavu lanyard. It turns over each time a new role comes into view.
async function passScene(canvas, roles) {
  const { clamp, lerp } = Stage;
  const s = Stage.create(canvas, { shadows: true, exposure: 1.06, tone: THREE.LinearToneMapping });
  const [face, env] = await Promise.all([Stage.image('assets/headshot.webp'), Stage.lighting(s.renderer, .13, .08),
    document.fonts.load('600 80px "Anek Latin"'), document.fonts.load('500 40px "Anek Latin"')]);
  const { scene } = s; scene.environment = env;
  const W = 2.1, H = 3.3, R = .15, TW = 1024, TH = Math.round(TW * H / W);
  const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
  const rnd = (() => { let a = 7; return () => (a = (a * 16807) % 2147483647) / 2147483647; })();

  // ---- kasavu cloth: cotton weave with a zari (metal thread) border
  const [cloth, cg] = cv(256, 512), [cORM, og] = cv(256, 512), [cB, bg] = cv(256, 512);
  const zari = x => (x > 26 && x < 104) || (x > 122 && x < 130);
  const CI = cg.createImageData(256, 512), OI = og.createImageData(256, 512), BI = bg.createImageData(256, 512);
  for (let y = 0; y < 512; y++) for (let x = 0; x < 256; x++) {
    const i = (y * 256 + x) * 4, over = ((x >> 1) + (y >> 1)) % 2, g = zari(x), n = rnd() * 14 - 7;
    const twill = g ? ((x + y) >> 2) % 3 : over, th = Math.sin((x % 2 + .5) * 1.57) * (over ? 1 : .6);
    const c = g ? [206 + n, 164 + n - (twill === 2 ? 24 : 0), 84 + n] : [240 + n - over * 12, 238 + n - over * 12, 228 + n - over * 12];
    CI.data.set([c[0], c[1], c[2], 255], i); OI.data.set([255, g ? 88 + twill * 26 : 225, g ? 235 : 0, 255], i);
    const b = 110 + th * 60 + (g ? twill * 28 : 0); BI.data.set([b, b, b, 255], i);
  }
  cg.putImageData(CI, 0, 0); og.putImageData(OI, 0, 0); bg.putImageData(BI, 0, 0);
  const rep = (c, srgb) => { const t = Stage.texture(c, srgb); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 5); return t; };
  const orm = rep(cORM, false);
  const fabric = new THREE.MeshPhysicalMaterial({ map: rep(cloth, true), metalnessMap: orm, roughnessMap: orm, metalness: 1, roughness: 1, bumpMap: rep(cB, false), bumpScale: 1.6, side: THREE.DoubleSide, sheen: .35, sheenRoughness: .6, sheenColor: 0xfff6dd });

  // ---- printed faces
  const [front, fg] = cv(TW, TH), [foil, lg] = cv(TW, TH), [back, kg] = cv(TW, TH), [backFoil, blg] = cv(TW, TH);
  const fit = (g, text, font, size, max) => { do { g.font = font.replace('$', size); size -= 2; } while (g.measureText(text).width > max && size > 20); };
  const wrap = (g, text, max) => { const out = []; let l = ''; for (const w of text.split(' ')) { const t = l ? l + ' ' + w : w; if (g.measureText(t).width > max && l) { out.push(l); l = w; } else l = t; } out.push(l); return out; };
  function stripe(g, l, x) {
    const gr = g.createLinearGradient(0, 0, 0, TH); gr.addColorStop(0, '#e9b955'); gr.addColorStop(.5, '#d59a31'); gr.addColorStop(1, '#efc566');
    g.fillStyle = gr; g.fillRect(x, 0, 74, TH); g.fillRect(x + 92, 0, 9, TH);
    l.fillStyle = 'rgb(255,66,255)'; l.fillRect(x, 0, 74, TH); l.fillRect(x + 92, 0, 9, TH);
    l.fillStyle = 'rgb(255,110,255)'; for (let y = 0; y < TH; y += 14) { l.beginPath(); l.moveTo(x, y); l.lineTo(x + 37, y + 7); l.lineTo(x + 74, y); l.lineTo(x + 74, y + 5); l.lineTo(x + 37, y + 12); l.lineTo(x, y + 5); l.fill(); }
  }
  function plain(g, l) { g.fillStyle = '#f5f5f0'; g.fillRect(0, 0, TW, TH); l.fillStyle = 'rgb(255,120,0)'; l.fillRect(0, 0, TW, TH); }
  function print(role) {
    plain(fg, lg);
    const top = 210, hgt = 850;
    const sky = fg.createLinearGradient(0, top, 0, top + hgt); sky.addColorStop(0, '#1d4a37'); sky.addColorStop(1, '#12301f'); fg.fillStyle = sky; fg.fillRect(0, top, TW, hgt);
    const fw = 1010, fh = fw * face.naturalHeight / face.naturalWidth; fg.save(); fg.beginPath(); fg.rect(0, top, TW, hgt); fg.clip(); fg.drawImage(face, 34, top + hgt - fh + 34, fw, fh); fg.restore();
    stripe(fg, lg, 0);
    fg.fillStyle = '#143226'; fg.textBaseline = 'alphabetic'; const x = 150, max = TW - x - 60;
    fit(fg, 'Neerej S Suresan', '600 $px "Anek Latin"', 112, max); fg.fillText('Neerej S Suresan', x, 1190);
    fg.font = '500 60px "Anek Latin"'; let y = 1284; for (const l of wrap(fg, role.title, max)) { fg.fillText(l, x, y); y += 68; }
    fg.fillStyle = '#8c5d0f'; fg.font = '500 54px "Anek Latin"'; fg.fillText(role.when, x, TH - 80);
  }
  plain(kg, blg); stripe(kg, blg, TW - 101);
  kg.fillStyle = '#143226'; kg.font = '600 104px "Anek Latin"'; ['Neerej', 'S Suresan'].forEach((l, i) => kg.fillText(l, 90, 560 + i * 108));
  kg.font = '500 46px "Anek Latin"'; ['Portfolio pass', 'neerej.suresan.s@gmail.com', 'Kozhikode, Kerala'].forEach((l, i) => kg.fillText(l, 90, 800 + i * 66));

  const tidy = t => { t.repeat.set(1 / W, 1 / H); t.offset.set(.5, .5); return t; };
  const card = new THREE.Group(), shape = new THREE.Shape(), a = W / 2, b = H / 2;
  shape.moveTo(-a + R, -b); shape.lineTo(a - R, -b); shape.quadraticCurveTo(a, -b, a, -b + R); shape.lineTo(a, b - R); shape.quadraticCurveTo(a, b, a - R, b); shape.lineTo(-a + R, b); shape.quadraticCurveTo(-a, b, -a, b - R); shape.lineTo(-a, -b + R); shape.quadraticCurveTo(-a, -b, -a + R, -b);
  const slot = new THREE.Path(), sy = b - .2, sw = .24, sh = .055; slot.absarc(-sw, sy, sh, Math.PI / 2, Math.PI * 1.5); slot.absarc(sw, sy, sh, -Math.PI / 2, Math.PI / 2); slot.closePath(); shape.holes.push(slot);
  const bodyGeo = new THREE.ExtrudeGeometry(shape, { depth: .04, bevelEnabled: true, bevelThickness: .014, bevelSize: .012, bevelOffset: -.012, bevelSegments: 4, curveSegments: 20 }); bodyGeo.translate(0, 0, -.02);
  const core = new THREE.Mesh(bodyGeo, new THREE.MeshPhysicalMaterial({ color: 0xf2f2ec, roughness: .35, clearcoat: .6 })); core.castShadow = true; card.add(core);
  const T = { f: tidy(Stage.texture(front)), l: tidy(Stage.texture(foil, false)), k: tidy(Stage.texture(back)), m: tidy(Stage.texture(backFoil, false)) };
  const pvc = (map, orm) => new THREE.MeshPhysicalMaterial({ map, metalnessMap: orm, roughnessMap: orm, metalness: 1, roughness: 1, clearcoat: 1, clearcoatRoughness: .07, envMapIntensity: .8 });
  const faceGeo = new THREE.ShapeGeometry(shape, 20);
  const F = new THREE.Mesh(faceGeo, pvc(T.f, T.l)), K = new THREE.Mesh(faceGeo, pvc(T.k, T.m)); F.position.z = .0345; K.position.z = -.0345; K.rotation.y = Math.PI; card.add(F, K);

  // ---- metal fittings
  const steel = new THREE.MeshPhysicalMaterial({ color: 0xd9dadb, metalness: 1, roughness: .22 }), brass = new THREE.MeshPhysicalMaterial({ color: 0xe0a744, metalness: 1, roughness: .24 });
  const fittings = new THREE.Group();
  const loop = new THREE.CatmullRomCurve3([[0, -.2, 0], [.1, -.14, .02], [.13, .06, .03], [.1, .26, .03], [0, .33, .03], [-.1, .26, .03], [-.13, .06, .03], [-.1, -.14, .02]].map(p => new THREE.Vector3(...p)), true);
  const hook = new THREE.Mesh(new THREE.TubeGeometry(loop, 80, .034, 14, true), steel);
  const lever = new THREE.Mesh(new THREE.CapsuleGeometry(.03, .1, 6, 12), steel); lever.position.set(.18, .04, .03); lever.rotation.z = -.9;
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(.07, .085, .12, 28), steel); neck.position.y = .39;
  const ball = new THREE.Mesh(new THREE.SphereGeometry(.075, 28, 20), steel); ball.position.y = .48;
  const rs = (w, h, r) => { const q = new THREE.Shape(); q.moveTo(-w / 2 + r, -h / 2); q.lineTo(w / 2 - r, -h / 2); q.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r); q.lineTo(w / 2, h / 2 - r); q.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2); q.lineTo(-w / 2 + r, h / 2); q.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r); q.lineTo(-w / 2, -h / 2 + r); q.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2); return q; };
  const crimpGeo = new THREE.ExtrudeGeometry(rs(.46, .18, .04), { depth: .05, bevelEnabled: true, bevelThickness: .05, bevelSize: .055, bevelSegments: 8 }); crimpGeo.translate(0, 0, -.025);
  const crimp = new THREE.Mesh(crimpGeo, brass); crimp.position.y = .66;
  fittings.add(hook, lever, neck, ball, crimp); fittings.traverse(o => { o.castShadow = true; });

  const rig = new THREE.Group(), swing = new THREE.Group(); rig.add(swing); scene.add(rig);
  swing.add(fittings, card); card.position.y = -b + .04; fittings.position.y = .02;     // hook passes through the slot
  // ---- two ribbons, rebuilt every frame between the crimp and the hook on the wall
  const SEG = 44, ribbons = [-1, 1].map(side => {
    const g = new THREE.BufferGeometry(), pos = new Float32Array((SEG + 1) * 6), uv = new Float32Array((SEG + 1) * 4), idx = [];
    for (let i = 0; i <= SEG; i++) { uv.set([side > 0 ? 1 : 0, i / SEG, side > 0 ? 0 : 1, i / SEG], i * 4); if (i < SEG) { const q = i * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx);
    const m = new THREE.Mesh(g, fabric); m.castShadow = true; m.frustumCulled = false; scene.add(m); return { m, g, pos, side };
  });
  const p0 = new THREE.Vector3(), c1 = new THREE.Vector3(), c2 = new THREE.Vector3(), p1 = new THREE.Vector3(), P = new THREE.Vector3(), Q = new THREE.Vector3(), Tn = new THREE.Vector3(), Wd = new THREE.Vector3();
  const bez = (t, o) => { const u = 1 - t; return o.set(0, 0, 0).addScaledVector(p0, u * u * u).addScaledVector(c1, 3 * u * u * t).addScaledVector(c2, 3 * u * t * t).addScaledVector(p1, t * t * t); };
  function drape(r) {
    p0.set(r.side * .02, .62, r.side * .022); swing.localToWorld(p0);
    p1.set(r.side * .95, 5.2, -.25); c1.set(r.side * .05, 1.7, r.side * .05); swing.localToWorld(c1); c2.set(r.side * .62, 3.5, .1 * r.side);
    for (let i = 0; i <= SEG; i++) {
      const t = i / SEG; bez(t, P); bez(Math.min(1, t + .01), Q); if (t > .985) { bez(t - .01, Q); Tn.subVectors(P, Q); } else Tn.subVectors(Q, P); Tn.normalize();
      const tw = r.side * (.1 + .5 * t); Wd.set(Math.cos(tw), 0, Math.sin(tw)); Wd.addScaledVector(Tn, -Wd.dot(Tn)).normalize().multiplyScalar(.23);
      r.pos.set([P.x - Wd.x, P.y - Wd.y, P.z - Wd.z, P.x + Wd.x, P.y + Wd.y, P.z + Wd.z], i * 6);
    }
    r.g.attributes.position.needsUpdate = true; r.g.computeVertexNormals();
  }

  const wall = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.ShadowMaterial({ opacity: .2, color: 0x0c2016 })); wall.position.z = -.75; wall.receiveShadow = true; scene.add(wall);
  const sun = new THREE.DirectionalLight(0xfff2da, 1.5); sun.position.set(-3.2, 4.2, 6.5); sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 5, bottom: -5, near: 1, far: 16 }); sun.shadow.radius = 14; sun.shadow.blurSamples = 22; sun.shadow.bias = -.0004; scene.add(sun);

  let shown = -1, want = 0, yaw = -.25, yawTo = -.25, vy = 0, ang = 0, va = 0, tilt = 0;
  const flush = () => { T.f.needsUpdate = T.l.needsUpdate = true; };
  const turn = Stage.turner(canvas);
  s.role = i => { if (i === want) return; want = i; yawTo += Math.PI * 2 * (i > shown ? 1 : -1); va += (i > shown ? 1 : -1) * .5; if (Stage.calm) { yaw = yawTo; } };
  s.resize = asp => {
    const tall = asp > .95, visH = Math.max(tall ? 5 : 6.1, 2.8 / asp), cy = tall ? -.6 : -.5;
    s.camera.fov = 2 * Math.atan(visH / 2 / 11) * 180 / Math.PI; s.camera.position.set(0, cy, 11); s.camera.lookAt(0, cy, 0);
  };
  s.frame = (dt, t) => {
    turn.tick(dt); const n = 4, h = dt / n;
    for (let i = 0; i < n; i++) {
      vy += ((yawTo - yaw) * 26 - vy * 5.2) * h; yaw += vy * h;
      const pull = turn.held ? turn.dx * 1.6 : 0; va += ((pull - ang) * 22 - va * 1.7) * h; ang += va * h;
    }
    if (shown !== want && (shown < 0 || Math.cos(yaw + .25) < -.2 || Math.abs(yawTo - yaw) < .4)) { shown = want; print(roles[shown]); flush(); }
    const idle = Stage.calm ? 0 : 1; tilt = lerp(tilt, turn.y * .12, 1 - Math.exp(-dt * 4));
    rig.position.set(Math.sin(ang) * 1.4, .55 + (1 - Math.cos(ang)) * .5, 0);
    swing.rotation.z = ang * .55 + Math.sin(t * .9) * .012 * idle; swing.rotation.x = tilt;
    swing.rotation.y = 0; const y = yaw + turn.x * .5 + Math.sin(t * .6) * .09 * idle; card.rotation.y = y; fittings.rotation.y = y * 1; 
    // the crimp stays with the ribbons while the swivel below it turns
    crimp.rotation.y = -y; scene.updateMatrixWorld(); ribbons.forEach(drape);
  };
  print(roles[0]); shown = 0; flush();
  s.start();
  return s;
}
