// Opening scene: one photograph rebuilt as three depths (hills, gold name, Neerej).
async function heroScene(canvas) {
  const { clamp, lerp } = Stage;
  const s = Stage.create(canvas, { exposure: 1.05 });
  const [hills, body, depthImg, env] = await Promise.all([
    Stage.image('assets/hills.webp', 224584), Stage.image('assets/neerej.webp', 166596),
    Stage.image('assets/neerej-depth.png', 111793), Stage.lighting(s.renderer, .16)]);
  const PX = 553, X = px => (px - 829.5) / PX, Y = py => (1106 - py) / PX, DIST = 9;   // photo pixels to scene units
  const rest = { value: new THREE.Vector3(0, 0, DIST) };
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

  // Each layer is pushed in depth, then scaled so the resting view is exactly the photograph.
  const vert = `attribute float z; attribute vec3 nrm; uniform vec3 rest; varying vec2 vUv; varying vec3 vN;
    void main(){ vUv = uv; vN = normalize(mat3(modelMatrix) * nrm); vec3 p = position;
      float k = (rest.z - z) / rest.z; p.xy = rest.xy + (p.xy - rest.xy) * k; p.z = z;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`;
  function layer(tex, x0, y0, x1, y1, nx, ny, zAt, frag, uniforms = {}) {
    const g = new THREE.PlaneGeometry(1, 1, nx, ny), p = g.attributes.position, n = p.count, zs = new Float32Array(n), nr = new Float32Array(n * 3);
    const at = [];
    for (let i = 0; i < n; i++) {
      const u = p.getX(i) + .5, v = .5 - p.getY(i), px = lerp(x0, x1, u), py = lerp(y0, y1, v);
      p.setXY(i, X(px), Y(py)); zs[i] = zAt(px, py, u, v); at.push(px, py);
    }
    const row = nx + 1;
    for (let i = 0; i < n; i++) {
      const l = i % row ? i - 1 : i, r = i % row < nx ? i + 1 : i, a = i >= row ? i - row : i, b = i + row < n ? i + row : i;
      const v = new THREE.Vector3(-(zs[r] - zs[l]) / Math.max(1e-4, p.getX(r) - p.getX(l)), -(zs[a] - zs[b]) / Math.max(1e-4, p.getY(a) - p.getY(b)), 1).normalize();
      nr.set([v.x, v.y, v.z], i * 3);
    }
    g.setAttribute('z', new THREE.BufferAttribute(zs, 1)); g.setAttribute('nrm', new THREE.BufferAttribute(nr, 3));
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: frag, uniforms: { map: { value: tex }, rest, ...uniforms }, toneMapped: false }));
    m.frustumCulled = false; s.scene.add(m); return m;
  }

  const far = layer(Stage.texture(hills), -1000, -760, 2079, 2412, 74, 120, (px, py) => {
    const wall = lerp(1090, 1360, smooth(560, 1290, px));
    return lerp(-6, -.8, smooth(wall - 90, wall + 40, py)) + .45 * smooth(1500, 2300, py);
  }, `uniform sampler2D map; varying vec2 vUv;
    void main(){ gl_FragColor = texture2D(map, vUv);
      #include <colorspace_fragment>
    }`);
  far.renderOrder = 0;

  const D = Stage.pixels(depthImg), dAt = (u, v) => {
    const x = clamp(u, 0, 1) * (D.width - 1), y = clamp(v, 0, 1) * (D.height - 1), i = x | 0, j = y | 0, fx = x - i, fy = y - j;
    const q = (a, b) => D.data[(Math.min(b, D.height - 1) * D.width + Math.min(a, D.width - 1)) * 4] / 255;
    return lerp(lerp(q(i, j), q(i + 1, j), fx), lerp(q(i, j + 1), q(i + 1, j + 1), fx), fy);
  };
  const key = { value: new THREE.Vector3(0, 0, 1) }, key0 = new THREE.Vector3(-.25, .5, .83).normalize();
  const map = Stage.texture(body); map.premultiplyAlpha = false;
  const man = layer(map, 500, 380, 1380, 2212, 150, 300, (px, py, u, v) => dAt(u, v) * .52 - .3, `
    uniform sampler2D map; uniform vec3 key, key0; varying vec2 vUv; varying vec3 vN;
    void main(){ vec4 c = texture2D(map, vUv); if (c.a < .01) discard; vec3 n = normalize(vN);
      float turn = dot(n, key) - dot(n, key0); c.rgb *= 1. + clamp(turn, -.35, .5) * .42;
      gl_FragColor = c;
      #include <colorspace_fragment>
    }`, { key, key0: { value: key0 } });
  man.material.transparent = true; man.renderOrder = 3;
  const pivot = new THREE.Vector3(X(930), 0, -.1);
  const spin = new THREE.Group(); spin.position.copy(pivot); man.position.copy(pivot).negate(); spin.add(man); s.scene.add(spin);

  // The name in satin gold, lit by a real daylight capture.
  const w = Stage.word('NEEREJ', GLYPHS, .045);
  const geo = new THREE.ExtrudeGeometry(w.shapes, { depth: .1, bevelEnabled: true, bevelThickness: .02, bevelSize: .02, bevelOffset: -.012, bevelSegments: 4, curveSegments: 16 });
  geo.translate(-w.width / 2, -CAP / 2, 0);
  // Hand-finished metal is never perfectly flat: slow ripples plus fine brushing break up the reflections.
  const grain = document.createElement('canvas'); grain.width = grain.height = 512; const gg = grain.getContext('2d'); gg.fillStyle = '#808080'; gg.fillRect(0, 0, 512, 512);
  let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 90; i++) { const x = rnd() * 512, y = rnd() * 512, r = 40 + rnd() * 90, v = rnd() > .5 ? 255 : 0; for (const ox of [-512, 0, 512]) for (const oy of [-512, 0, 512]) { const q = gg.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r); q.addColorStop(0, `rgba(${v},${v},${v},.22)`); q.addColorStop(1, `rgba(${v},${v},${v},0)`); gg.fillStyle = q; gg.fillRect(0, 0, 512, 512); } }
  for (let i = 0; i < 1500; i++) { gg.fillStyle = `rgba(${rnd() > .5 ? 255 : 0},128,128,.03)`; const x = rnd() * 512, y = rnd() * 512 | 0, l = 60 + rnd() * 240; gg.fillRect(x, y, l, 1); gg.fillRect(x - 512, y, l, 1); }
  const dents = Stage.relief(grain, 5); dents.repeat.set(1.3, 1.3);
  const gold = new THREE.MeshPhysicalMaterial({ color: 0xe0ad52, metalness: 1, roughness: .2, envMap: env, envMapIntensity: 1.15, normalMap: dents, normalScale: new THREE.Vector2(1, 1) });
  const name = new THREE.Mesh(geo, gold); name.renderOrder = 1; s.scene.add(name);
  const sun = new THREE.DirectionalLight(0xfff0d0, 2.2); sun.position.set(-3, 5, 6); s.scene.add(sun);

  const turn = Stage.turner(canvas), look = new THREE.Vector3(), c0 = new THREE.Vector3();
  let nameY = 0;
  s.resize = a => {
    const visW = a < .75 ? 4 * a : lerp(3, 4, clamp((a - .75) / 1.03)), visH = visW / a;
    const wide = clamp((a - .62) / .9), topPx = lerp(-190, 90, wide);
    c0.set(lerp(X(890), X(930) - .125 * visW, wide), Y(topPx) - visH / 2, 0);
    s.camera.fov = 2 * Math.atan(visH / 2 / DIST) * 180 / Math.PI;
    rest.value.set(c0.x, c0.y, DIST);
    const z = -1.1, k = (DIST - z) / DIST, width = Math.min(visW * .9, 2.42), cx = lerp(c0.x, X(905), wide);
    const size = width / w.width * k;
    name.scale.setScalar(size); nameY = c0.y + (Y(lerp(345, 392, wide)) - c0.y) * k;
    name.position.set(c0.x + (cx - c0.x) * k, nameY, z);
  };
  s.frame = (dt, t) => {
    turn.tick(dt);
    const idle = Stage.calm ? 0 : 1, mx = turn.x + Math.sin(t * .42) * .32 * idle, my = turn.y * .7 + Math.sin(t * .31 + 1) * .2 * idle;
    const out = clamp(scrollY / (innerHeight || 1));
    s.camera.position.set(c0.x + mx * .42, c0.y - my * .16 - out * .12, DIST - out * 1.1);
    s.camera.lookAt(look.set(c0.x + mx * .05, c0.y - out * .12, -.4));
    spin.rotation.set(my * .035, mx * .15, 0);
    key.value.set(-.25 + mx * .75, .5 - my * .3, .83).normalize();
    name.rotation.set(-.05 + my * .06, mx * .2, 0); name.position.y = nameY + out * .22;
  };
  s.start();
  return s;
}
