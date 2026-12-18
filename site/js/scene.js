/* Course coordinates are right-handed metres throughout. Z is up. */
(() => {
  'use strict';
  if (!Q.state) return;
  const { state: s, markers, screen, install } = Q;
  const { xyz, gates, panels, nominal } = LAP;
  const ring = (i) => i === 0 || i === 2 || i === 3;
  function place(i, x, y, show = true) {
    const m = markers[i];
    m.hidden =
      !s.labels || !show || x < 10 || x > screen.clientWidth - 10 || y < 21 || y > screen.clientHeight - 31;
    // Keep the wider start/return label inside the viewport at narrow widths.
    m.style.left = i === 5 ? `clamp(5.5em, ${x}px, 100% - 5.5em)` : x + 'px';
    m.style.top = y + 'px';
  }
  // An equal-scale orthographic XY projection shares the same playhead.
  function flat() {
    const canvas = document.createElement('canvas'),
      ctx = canvas.getContext('2d');
    screen.replaceChildren(canvas);
    let w, h;
    function resize() {
      const d = Math.min(2, devicePixelRatio);
      w = screen.clientWidth;
      h = screen.clientHeight;
      canvas.width = w * d;
      canvas.height = h * d;
      ctx.setTransform(d, 0, 0, d, 0, 0);
      draw();
    }
    function draw() {
      if (!w || !h) return;
      const k = Math.min(w / 6.4, (h - 100) / 3.8);
      const X = (x) => w / 2 + (x - 1.9) * k,
        Y = (y) => h * 0.485 - (y - 0.7) * k;
      function path(points, color, width, dash = []) {
        ctx.beginPath();
        ctx.setLineDash(dash);
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        points.forEach(([x, y]) => ctx.lineTo(X(x), Y(y)));
        ctx.stroke();
      }
      ctx.clearRect(0, 0, w, h);
      if (s.grid) {
        for (let i = -2; i <= 6; i += 0.25)
          path(
            [
              [i, -1.2],
              [i, 2.7],
            ],
            '#304563',
            0.6,
          );
        for (let i = -1; i <= 2.5; i += 0.25)
          path(
            [
              [-2, i],
              [6, i],
            ],
            '#304563',
            0.6,
          );
      }
      if (s.walls)
        panels.forEach(([x, y], i) =>
          path(
            i === 4
              ? [
                  [x, y - 0.5],
                  [x, y + 0.5],
                ]
              : [
                  [x - 0.5, y],
                  [x + 0.5, y],
                ],
            '#dc837f',
            4,
          ),
        );
      gates.forEach(([x, y], i) => {
        path(
          [
            [x - 0.5, y],
            [x + 0.5, y],
          ],
          i < s.n ? '#7aebbe' : '#d7e7ff',
          4,
        );
        place(i, X(x), Y(y) - 6);
      });
      ctx.strokeStyle = '#80daba';
      ctx.strokeRect(X(-0.1), Y(0.1), k * 0.2, k * 0.2);
      if (s.reference)
        path(
          nominal.map((row) => row.slice(1)),
          '#f5f8ff',
          1.5,
          [5, 4],
        );
      if (s.route) path(xyz, '#548dff', 2.5);
      path([...xyz.slice(0, Math.floor(s.time * 100) + 1), s.p], '#82ddff', 3);
      place(5, X(0), Y(0) + 14);
      ctx.fillStyle = 'white';
      ctx.beginPath();
      ctx.arc(X(s.p[0]), Y(s.p[1]), 5, 0, Math.PI * 2);
      ctx.fill();
    }
    install({ flat: true, draw, resize });
  }
  const canvas = document.createElement('canvas');
  let gl;
  try {
    gl = canvas.getContext('webgl2', { antialias: true, alpha: true, powerPreference: 'low-power' });
  } catch {}
  if (!gl) {
    flat();
    return;
  }
  const script = document.createElement('script');
  script.src = 'vendor/three.min.js';
  script.onerror = flat;
  script.onload = () => {
    try {
      init(window.THREE);
    } catch (error) {
      console.warn('Using 2D replay', error);
      flat();
    }
  };
  document.head.append(script);

  function init(T) {
    const renderer = new T.WebGLRenderer({ canvas, context: gl, antialias: true, alpha: true });
    screen.replaceChildren(canvas);
    const scene = new T.Scene(),
      perspective = new T.PerspectiveCamera(32, 1, 0.06, 70);
    const ortho = new T.OrthographicCamera(-3, 3, 2, -2, 0.06, 70);
    const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
    const basic = (color, extra = {}) => new T.MeshBasicMaterial({ color, ...extra });
    const metal = (color, m = 0.28, r = 0.48) =>
      new T.MeshStandardMaterial({ color, metalness: m, roughness: r });
    const group = (parent = scene) => {
      const g = new T.Group();
      parent.add(g);
      return g;
    };
    function mesh(g, m, parent, x = 0, y = 0, z = 0) {
      const obj = new T.Mesh(g, m);
      obj.position.set(x, y, z);
      parent.add(obj);
      return obj;
    }
    const block = (parent, m, x, y, z, a, b, c) => mesh(new T.BoxGeometry(a, b, c), m, parent, x, y, z);
    function cylinder(parent, m, x, y, z, r, h) {
      const c = mesh(new T.CylinderGeometry(r, r, h, 32), m, parent, x, y, z);
      c.rotation.x = Math.PI / 2;
      return c;
    }
    function line(parent, points, color, opacity = 1, dash = 0) {
      const args = { color, opacity, transparent: opacity < 1, depthWrite: false };
      const mat = dash
        ? new T.LineDashedMaterial({ ...args, dashSize: dash, gapSize: dash * 0.65 })
        : new T.LineBasicMaterial(args);
      const l = new T.Line(new T.BufferGeometry().setFromPoints(points.map((p) => V(...p))), mat);
      if (dash) l.computeLineDistances();
      parent.add(l);
      return l;
    }
    function outline(obj, color, opacity = 1) {
      const edges = new T.LineSegments(
        new T.EdgesGeometry(obj.geometry),
        new T.LineBasicMaterial({ color, opacity, transparent: true, depthWrite: false }),
      );
      obj.add(edges);
    }
    scene.add(new T.HemisphereLight(0xe5f0ff, 0x6a81ad, 2.15));
    const key = new T.DirectionalLight(0xf6fbff, 2.5);
    key.position.set(-3, -5, 8);
    scene.add(key);
    const fill = new T.DirectionalLight(0x90bbff, 2.25);
    fill.position.set(2, 5, 3);
    scene.add(fill);
    const ground = group(),
      walls = group(),
      shadows = group();
    const grid = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      vertexShader:
        'varying vec2 v;void main(){v=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
      fragmentShader: `varying vec2 v;
        float grid(vec2 p){vec2 g=abs(fract(p-.5)-.5)/max(fwidth(p),vec2(.0001));return 1.-min(min(g.x,g.y),1.);}
        void main(){
          float fade=1.-smoothstep(1.1,4.9,length((v-vec2(1.9,.75))*vec2(.84,1.18)));
          float k=(.16*grid(v*4.)+.21*grid(v))*fade;
          gl_FragColor=vec4(.38,.60,.88,k);
        }`,
    });
    mesh(new T.PlaneGeometry(32, 32), grid, ground, 0, 0, -0.015).renderOrder = -5;
    // Soft contact shadows give depth without a continuously updated shadow map.
    const shadeCanvas = document.createElement('canvas');
    shadeCanvas.width = shadeCanvas.height = 128;
    const ctx = shadeCanvas.getContext('2d'),
      grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, 'rgba(0,5,18,.85)');
    grad.addColorStop(1, 'rgba(0,5,18,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
    const shadeMap = new T.CanvasTexture(shadeCanvas);
    function shadow(parent, x, y, a, b, amount = 0.8) {
      const m = basic(0xffffff, { map: shadeMap, transparent: true, opacity: amount, depthWrite: false });
      const o = mesh(new T.PlaneGeometry(a, b), m, parent, x, y, -0.006);
      o.renderOrder = -4;
      return o;
    }
    const silver = metal(0xc9ddfa, 0.36),
      blue = metal(0x386dd2, 0.2);
    const frames = gates.map(([x, y, z], i) => {
      const base = group();
      base.position.set(x, y, z);
      const rim = metal(0xdceaff, 0.18, 0.34);
      shadow(shadows, x, y, 1.68, 0.34);
      if (ring(i)) {
        mesh(new T.TorusGeometry(0.5, 0.034, 16, 96), rim, base).rotation.x = Math.PI / 2;
        for (let j = 0; j < 4; j++) {
          const a = mesh(new T.TorusGeometry(0.5, 0.036, 12, 12, 0.22), blue, base);
          a.rotation.x = Math.PI / 2;
          a.rotation.z = (Math.PI * j) / 2 - 0.11;
        }
      } else {
        for (const u of [-0.5, 0.5]) {
          block(base, rim, u, 0, 0, 0.055, 0.065, 1.055);
          block(base, rim, 0, 0, u, 1, 0.065, 0.055);
          for (const v of [-0.5, 0.5]) {
            block(base, blue, u, 0, v * 0.94, 0.061, 0.069, 0.115);
            block(base, blue, u * 0.94, 0, v, 0.115, 0.069, 0.061);
          }
        }
      }
      return rim;
    });
    panels.forEach(([x, y, z], i) => {
      const g = group(walls);
      g.position.set(x, y, z);
      if (i === 4) g.rotation.z = Math.PI / 2;
      const panel = block(
        g,
        basic(0xd75f66, { transparent: true, opacity: 0.26, depthWrite: false }),
        0,
        0,
        0,
        1,
        0.012,
        1,
      );
      outline(panel, 0xff9994, 0.9);
      for (let a = -0.9; a < 1; a += 0.13) {
        const b = Math.max(-0.5, a - 0.5),
          c = Math.min(0.5, a + 0.5);
        line(
          g,
          [
            [b, -0.007, b - a],
            [c, -0.007, c - a],
          ],
          0xffb1a7,
          0.18,
        );
      }
      for (const u of [-0.5, 0.5])
        block(g, basic(0xf69391, { transparent: true, opacity: 0.8 }), 0, 0, u, 1, 0.018, 0.012);
      const sh = shadow(walls, x, y, 1.5, 0.36);
      if (i === 4) sh.rotation.z = Math.PI / 2;
    });
    const home = block(
      scene,
      basic(0x37c6a3, { transparent: true, opacity: 0.28, depthWrite: false }),
      0,
      0,
      0.05,
      0.2,
      0.2,
      0.1,
    );
    outline(home, 0x8fffe1);
    const pad = mesh(new T.TorusGeometry(0.26, 0.008, 8, 64), basic(0x6bdeba), scene, 0, 0, 0.002);
    line(
      scene,
      nominal.map((row) => row.slice(1)),
      0xf5f9ff,
      1,
      0.074,
    ).name = 'reference';
    const reference = scene.getObjectByName('reference');

    // Connected circular sections at the log vertices, with no curve fitting.
    function trail(radius, color, opacity) {
      const pos = [],
        indices = [],
        sides = 8;
      let normal = V(1, 0, 0);
      for (let i = 0; i < xyz.length; i++) {
        const p = V(...xyz[i]);
        const tangent = V(...xyz[Math.min(i + 1, xyz.length - 1)])
          .sub(V(...xyz[Math.max(0, i - 1)]))
          .normalize();
        const binormal = tangent.clone().cross(normal).normalize();
        normal = binormal.clone().cross(tangent).normalize();
        for (let j = 0; j < sides; j++) {
          const angle = (2 * Math.PI * j) / sides;
          pos.push(
            ...p
              .clone()
              .addScaledVector(normal, Math.cos(angle) * radius)
              .addScaledVector(binormal, Math.sin(angle) * radius)
              .toArray(),
          );
          if (i > 0) {
            const a = (i - 1) * sides + j,
              b = (i - 1) * sides + ((j + 1) % sides);
            indices.push(a, b, a + sides, b, b + sides, a + sides);
          }
        }
      }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      g.setIndex(indices);
      return mesh(
        g,
        basic(color, { side: T.DoubleSide, transparent: opacity < 1, opacity, depthWrite: opacity === 1 }),
        scene,
      );
    }
    const path = trail(0.018, 0x649aff, 1),
      halo = trail(0.035, 0x3472f9, 0.17),
      progress = trail(0.022, 0x8fe8ff, 1);
    const arrows = group();
    for (const i of [72, 138, 232, 323, 381, 469, 533, 609]) {
      const p = V(...xyz[i]),
        v = V(...xyz[i + 2])
          .sub(V(...xyz[i - 2]))
          .normalize();
      const arrow = mesh(new T.ConeGeometry(0.044, 0.125, 12), basic(0xbad8ff), arrows, ...p.toArray());
      arrow.quaternion.setFromUnitVectors(V(0, 1, 0), v);
    }
    const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
    const drone = group(),
      dark = metal(0x0b1526, 0.32),
      white = metal(0xeaf2ff, 0.12),
      rotors = [];
    const shadowDrone = shadow(scene, 0, 0, 0.67, 0.49);
    const body = mesh(new T.SphereGeometry(0.115, 24, 16), white, drone, 0, 0, 0.044);
    body.scale.set(0.88, 1.38, 0.54);
    const glass = mesh(new T.SphereGeometry(0.078, 20, 12), dark, drone, 0, 0.075, 0.043);
    glass.scale.set(1, 1.18, 0.6);
    block(drone, blue, 0, -0.038, 0.103, 0.05, 0.095, 0.009);
    for (const u of [-1, 1])
      for (const v of [-1, 1]) {
        const x = u * 0.178,
          y = v * 0.169;
        const arm = block(drone, white, x / 2, y / 2, 0.032, 0.255, 0.043, 0.04);
        arm.rotation.z = Math.atan2(y, x);
        cylinder(drone, dark, x, y, 0.05, 0.036, 0.08);
        cylinder(drone, blue, x, y, 0.085, 0.034, 0.019);
        cylinder(
          drone,
          basic(0xaaccff, { transparent: true, opacity: 0.24, depthWrite: false }),
          x,
          y,
          0.107,
          0.123,
          0.005,
        );
        mesh(new T.TorusGeometry(0.126, 0.009, 9, 32), silver, drone, x, y, 0.1);
        const rotor = group(drone);
        rotor.position.set(x, y, 0.11);
        rotors.push(rotor);
        for (const angle of [0, Math.PI / 2]) {
          const blade = block(rotor, dark, 0, 0, 0, 0.235, 0.021, 0.009);
          blade.rotation.z = angle;
        }
        cylinder(drone, white, x, y, 0.12, 0.023, 0.019);
        cylinder(drone, basic(v > 0 ? 0x71ffd3 : 0xff9794), x, y, 0.009, 0.025, 0.01);
      }
    let w,
      h,
      camera,
      yaw,
      elev,
      zoom,
      disposed = false;
    function reset() {
      yaw = 0.33;
      elev = 0.855;
      zoom = 1;
    }
    reset();
    const fit = [];
    for (const [i, [x, y]] of [...gates, ...panels].entries()) {
      for (const u of [-0.5, 0.5])
        for (const z of [0, 1]) fit.push(V(x + (i === 9 ? 0 : u), y + (i === 9 ? u : 0), z));
    }
    for (let i = 0; i < 800; i += 4) fit.push(V(...xyz[i]));
    fit.push(V(-0.3, -0.3, 0), V(0.3, -0.3, 0));
    function aim() {
      camera = s.top ? ortho : perspective;
      const center = s.follow ? V(...s.p) : V(1.88, 0.75, 0.44);
      if (s.top) {
        ortho.left = -3;
        ortho.right = 3;
        ortho.top = (3 * h) / w;
        ortho.bottom = -ortho.top;
        camera.up.set(0, 1, 0);
        camera.position.copy(center).add(V(0, 0, 10));
      } else {
        perspective.aspect = w / h;
        camera.up.set(0, 0, 1);
        camera.position
          .copy(center)
          .addScaledVector(
            V(Math.sin(yaw) * Math.cos(elev), -Math.cos(yaw) * Math.cos(elev), Math.sin(elev)),
            10,
          );
      }
      camera.lookAt(center);
      camera.updateMatrixWorld();
      camera.zoom = 1;
      camera.updateProjectionMatrix();
      const pts = fit.map((point) => point.clone().project(camera));
      const xs = pts.map((p) => p.x),
        ys = pts.map((p) => p.y);
      const l = Math.min(...xs),
        r = Math.max(...xs),
        a = Math.min(...ys),
        b = Math.max(...ys);
      const topRoom = Math.min(0.32, (w > 540 ? 85 : 63) / h),
        bottomRoom = Math.min(0.32, (w > 540 ? 96 : 78) / h);
      const scale = Math.min(1.83 / (r - l), (2 * (1 - topRoom - bottomRoom)) / (b - a));
      camera.zoom = s.follow ? Math.min(w / h, 1.6) * 2.3 * zoom : scale * zoom;
      camera.updateProjectionMatrix();
      if (!s.follow) {
        const dx = (-(l + r) * scale) / 2,
          dy = (-(a + b) * scale) / 2 + bottomRoom - topRoom;
        const m = camera.projectionMatrix.elements;
        if (s.top) {
          m[12] = dx;
          m[13] = dy;
        } else {
          m[8] = -dx;
          m[9] = -dy;
        }
      }
    }
    function draw() {
      if (!w || !h || disposed) return;
      aim();
      walls.visible = s.walls;
      ground.visible = s.grid;
      reference.visible = s.reference;
      path.visible = halo.visible = arrows.visible = s.route;
      progress.geometry.setDrawRange(0, Math.floor(100 * s.time) * 48);
      drone.position.set(...s.p);
      shadowDrone.position.set(s.p[0], s.p[1], -0.006);
      shadowDrone.material.opacity = 0.9 - 0.75 * s.p[2];
      pad.material.color.setHex(s.ok ? 0xabffdc : 0x6bdeba);
      rotors.forEach(
        (r, i) => (r.rotation.z = i * 0.82 + (i % 2 ? 1 : -1) * (reduceMotion.matches ? 0 : s.time * 18)),
      );
      const project = (p) => {
        const v = V(...p).project(camera);
        return [((v.x + 1) * w) / 2, ((1 - v.y) * h) / 2];
      };
      frames.forEach((mat, i) => {
        mat.color.setHex(i < s.n ? 0x57edb5 : 0xdceaff);
        const [x, y] = project([gates[i][0], gates[i][1], 1]);
        place(i, x, y - (s.top ? 9 : 6), !s.follow || Math.hypot(x - w / 2, y - h / 2) > 40);
      });
      const [x, y] = project([0, 0, 0]);
      place(5, Math.max(45, x), y + Math.min(29, w * 0.045), !s.follow);
      renderer.render(scene, camera);
    }
    function resize() {
      w = screen.clientWidth;
      h = screen.clientHeight;
      renderer.setPixelRatio(Math.min(2, devicePixelRatio));
      renderer.setSize(w, h, false);
      draw();
    }
    function orbit(a, b) {
      if (s.top) {
        s.top = false;
        Q.actions();
      }
      yaw += a;
      elev = Math.max(0.08, Math.min(1.51, elev + b));
      draw();
    }
    function magnify(factor) {
      zoom = Math.max(0.62, Math.min(4, zoom * factor));
      draw();
    }
    const fingers = new Map();
    const spacing = () => {
      const [a, b] = [...fingers.values()];
      return Math.hypot(a.x - b.x, a.y - b.y);
    };
    canvas.onpointerdown = (e) => {
      canvas.setPointerCapture(e.pointerId);
      fingers.set(e.pointerId, e);
    };
    canvas.onpointermove = (e) => {
      const prior = fingers.get(e.pointerId);
      if (!prior) return;
      const before = fingers.size === 2 ? spacing() : 0;
      fingers.set(e.pointerId, e);
      if (before > 0) magnify(spacing() / before);
      else if (fingers.size === 1) orbit((prior.x - e.x) * 0.008, (e.y - prior.y) * 0.008);
    };
    canvas.onlostpointercapture =
      canvas.onpointercancel =
      canvas.onpointerup =
        (e) => fingers.delete(e.pointerId);
    canvas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        magnify(Math.exp(-e.deltaY * 0.0012));
      },
      { passive: false },
    );
    screen.addEventListener('keydown', (e) => {
      const fn = {
        ArrowLeft: () => orbit(-0.1, 0),
        ArrowRight: () => orbit(0.1, 0),
        ArrowUp: () => orbit(0, 0.09),
        ArrowDown: () => orbit(0, -0.09),
        '+': () => magnify(1.15),
        '=': () => magnify(1.15),
        '-': () => magnify(0.87),
      }[e.key];
      if (fn) {
        e.preventDefault();
        fn();
      }
    });
    canvas.addEventListener(
      'webglcontextlost',
      () => {
        disposed = true;
        flat();
      },
      { once: true },
    );
    install({ draw, reset, resize });
  }
})();
