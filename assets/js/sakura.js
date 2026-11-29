// Portada: cerezo en 3D (low-poly, lavado con niebla para que no robe protagonismo) que suelta
// pétalos. Cada pétalo que cae se deshace en 10 partículas rosa claro que flotan por toda la
// página y se apartan del mouse.
import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js";

const stage = document.querySelector("[data-sakura]");
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

if (stage) initSakura(stage);

function initSakura(host) {
  const BG = 0xfbf7f4;
  const canvas = document.createElement("canvas");
  canvas.className = "sakura__tree";
  canvas.setAttribute("aria-hidden", "true");
  host.append(canvas);

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  } catch (e) {
    canvas.remove();
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  // La niebla del color del fondo aclara el árbol: se ve, pero no compite con el nombre
  scene.fog = new THREE.Fog(BG, 9, 19);
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
  camera.position.set(0, 3.2, 12.5);
  camera.lookAt(0, 3, 0);

  scene.add(new THREE.HemisphereLight(0xfff4f6, 0xd9c6c2, 1.6));
  const sun = new THREE.DirectionalLight(0xffffff, 1.3);
  sun.position.set(4, 8, 6);
  scene.add(sun);

  const rand = mulberry32(1224);
  const tree = new THREE.Group();
  scene.add(tree);

  // ---------- Ramas: crecen de forma recursiva, con una curva suave hacia la izquierda ----------
  const barkMat = new THREE.MeshStandardMaterial({ color: 0x9d827d, roughness: 0.95, flatShading: true });
  const tips = [];
  const up = new THREE.Vector3(0, 1, 0);

  function grow(start, dir, length, radius, depth) {
    const end = start.clone().addScaledVector(dir, length);
    const geo = new THREE.CylinderGeometry(radius * 0.68, radius, length, 6, 1);
    const mesh = new THREE.Mesh(geo, barkMat);
    mesh.position.copy(start).addScaledVector(dir, length / 2);
    mesh.quaternion.setFromUnitVectors(up, dir);
    tree.add(mesh);
    // Nudo para que las uniones no se vean cortadas
    const knot = new THREE.Mesh(new THREE.IcosahedronGeometry(radius * 0.7, 0), barkMat);
    knot.position.copy(end);
    tree.add(knot);

    // Las puntas y las ramas finas llevan flores, así la copa se ve llena y redonda
    if (depth <= 2) tips.push(end);
    if (depth === 0) return;
    // Copa ancha y abierta, como un cerezo: las ramas se abren hacia los lados y se curvan arriba
    const kids = 2 + (rand() < 0.45 ? 1 : 0);
    const yaw0 = rand() * Math.PI * 2;
    for (let i = 0; i < kids; i++) {
      const yaw = yaw0 + (i / kids) * Math.PI * 2 + (rand() - 0.5) * 0.8;
      const out = new THREE.Vector3(Math.cos(yaw), 0, Math.sin(yaw));
      const lift = depth > 2 ? 0.9 + rand() * 0.5 : 0.5 + rand() * 0.45;
      const child = dir.clone().multiplyScalar(0.6).add(out).add(new THREE.Vector3(0, lift, 0)).normalize();
      grow(end, child, (depth === 5 ? 1.05 : length) * (0.76 + rand() * 0.14), radius * 0.64, depth - 1);
    }
  }

  // Tronco en dos tramos, ligeramente torcido
  const trunkA = new THREE.Vector3(0, 0, 0);
  const dirA = new THREE.Vector3(0.22, 1, 0.05).normalize();
  const midTrunk = trunkA.clone().addScaledVector(dirA, 0.9);
  grow(trunkA, dirA, 0.9, 0.3, 0);
  tips.pop();
  grow(midTrunk, new THREE.Vector3(-0.25, 1, -0.04).normalize(), 0.8, 0.25, 5);

  // ---------- Copa: nubes de flores low-poly en las puntas ----------
  const blossomGeo = new THREE.IcosahedronGeometry(1, 1);
  const blossomMat = new THREE.MeshStandardMaterial({ roughness: 0.85, flatShading: true });
  const pinks = [0xf7dbe2, 0xf3cad5, 0xefbccb, 0xf9e6ea, 0xeab0c1].map((c) => new THREE.Color(c));
  const perTip = 7;
  const blossoms = new THREE.InstancedMesh(blossomGeo, blossomMat, tips.length * perTip);
  const blossomPoints = [];
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  let n = 0;
  tips.forEach((tip) => {
    for (let i = 0; i < perTip; i++) {
      const p = tip
        .clone()
        .add(new THREE.Vector3((rand() - 0.5) * 1.1, (rand() - 0.4) * 0.7, (rand() - 0.5) * 1.1));
      const s = 0.24 + rand() * 0.24;
      q.setFromEuler(new THREE.Euler(rand() * 3, rand() * 3, rand() * 3));
      m.compose(p, q, new THREE.Vector3(s, s * 0.8, s));
      blossoms.setMatrixAt(n, m);
      blossoms.setColorAt(n, pinks[Math.floor(rand() * pinks.length)]);
      blossomPoints.push(p);
      n++;
    }
  });
  tree.add(blossoms);

  // Sombra suave en el piso en lugar de una base
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(1.6, 32),
    new THREE.MeshBasicMaterial({ color: 0xc9b3b0, transparent: true, opacity: 0.14 })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.set(1.4, 0.6, 1);
  shadow.position.y = 0.01;
  tree.add(shadow);

  // Centra el árbol en el encuadre
  const box = new THREE.Box3().setFromObject(tree);
  const center = box.getCenter(new THREE.Vector3());
  tree.position.set(-center.x, -box.min.y, -center.z);
  tree.rotation.y = 0.6;
  const treeHeight = box.max.y - box.min.y;
  // Radio horizontal: el árbol gira, así que se usa el más ancho de los dos ejes
  const treeRadius = Math.max(box.max.x - box.min.x, box.max.z - box.min.z) / 2;
  let camDist = 12;
  const fitCamera = () => {
    const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    camDist = Math.max((treeHeight * 0.54) / tan, (treeRadius * 1.05) / (tan * camera.aspect)) + treeRadius * 0.6;
    camera.position.set(0, treeHeight * 0.5, camDist);
    camera.lookAt(0, treeHeight * 0.5, 0);
    scene.fog.near = camDist - treeRadius * 0.6;
    scene.fog.far = camDist + treeRadius * 5;
  };
  fitCamera();

  // ---------- Pétalos 3D ----------
  const petalShape = new THREE.Shape();
  petalShape.moveTo(0, 0);
  petalShape.bezierCurveTo(0.09, 0.05, 0.1, 0.16, 0.03, 0.22);
  petalShape.lineTo(0, 0.19);
  petalShape.lineTo(-0.03, 0.22);
  petalShape.bezierCurveTo(-0.1, 0.16, -0.09, 0.05, 0, 0);
  const petalGeo = new THREE.ShapeGeometry(petalShape);
  const petalMat = new THREE.MeshStandardMaterial({ color: 0xf6c9d5, side: THREE.DoubleSide, roughness: 0.8 });
  const MAX_PETALS = 14;
  const petalMesh = new THREE.InstancedMesh(petalGeo, petalMat, MAX_PETALS);
  petalMesh.frustumCulled = false;
  scene.add(petalMesh);
  const petals = [];
  const hidden = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < MAX_PETALS; i++) petalMesh.setMatrixAt(i, hidden);

  const particles = createParticleLayer();

  // ---------- Tamaño, visibilidad e interacción ----------
  let width = 0;
  let height = 0;
  const resize = () => {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    fitCamera();
  };
  new ResizeObserver(resize).observe(canvas);
  resize();

  let visible = true;
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) kick();
  }).observe(host);

  let mx = 0;
  let my = 0;
  window.addEventListener(
    "pointermove",
    (e) => {
      mx = (e.clientX / window.innerWidth) * 2 - 1;
      my = (e.clientY / window.innerHeight) * 2 - 1;
    },
    { passive: true }
  );

  if (reduceMotion) {
    renderer.render(scene, camera);
    return;
  }

  // ---------- Bucle ----------
  const clock = new THREE.Clock();
  let spawnTimer = 0.4;
  let frame = 0;
  const world = new THREE.Vector3();
  const euler = new THREE.Euler();
  const one = new THREE.Vector3(1, 1, 1);

  function spawnPetal() {
    if (petals.length >= MAX_PETALS) return;
    const from = blossomPoints[Math.floor(Math.random() * blossomPoints.length)];
    const pos = from.clone().applyMatrix4(tree.matrixWorld);
    petals.push({
      pos,
      vel: new THREE.Vector3((Math.random() - 0.3) * 0.25, -0.35 - Math.random() * 0.25, (Math.random() - 0.5) * 0.2),
      rot: new THREE.Vector3(Math.random() * 6, Math.random() * 6, Math.random() * 6),
      spin: new THREE.Vector3((Math.random() - 0.5) * 3, (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 3),
      phase: Math.random() * 6,
      life: 0,
      ttl: 2.2 + Math.random() * 2.2,
    });
  }

  // Convierte la posición 3D del pétalo a pixeles de la ventana
  function toViewport(v) {
    world.copy(v).project(camera);
    const r = canvas.getBoundingClientRect();
    return { x: r.left + ((world.x + 1) / 2) * r.width, y: r.top + ((1 - world.y) / 2) * r.height };
  }

  function tick() {
    frame = 0;
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;

    if (visible) {
      // El árbol se mece apenas y gira un poco con el mouse
      tree.rotation.y += (0.6 + mx * 0.35 + Math.sin(t * 0.3) * 0.06 - tree.rotation.y) * 0.04;
      tree.rotation.z = Math.sin(t * 0.7) * 0.012;
      camera.position.x += (-mx * 0.6 - camera.position.x) * 0.03;
      camera.lookAt(0, treeHeight * 0.5 + my * 0.15, 0);
      tree.updateMatrixWorld();

      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        spawnPetal();
        spawnTimer = 0.45 + Math.random() * 0.6;
      }
    }

    for (let i = petals.length - 1; i >= 0; i--) {
      const p = petals[i];
      p.life += dt;
      p.vel.x += Math.sin(t * 1.6 + p.phase) * 0.35 * dt;
      p.pos.addScaledVector(p.vel, dt);
      p.rot.addScaledVector(p.spin, dt);
      if (p.life >= p.ttl) {
        const { x, y } = toViewport(p.pos);
        particles.burst(x, y, 10);
        petals.splice(i, 1);
      }
    }
    for (let i = 0; i < MAX_PETALS; i++) {
      const p = petals[i];
      if (!p) {
        petalMesh.setMatrixAt(i, hidden);
        continue;
      }
      const fade = Math.min(1, p.life * 4, (p.ttl - p.life) * 3);
      q.setFromEuler(euler.set(p.rot.x, p.rot.y, p.rot.z));
      m.compose(p.pos, q, one.set(fade, fade, fade));
      petalMesh.setMatrixAt(i, m);
    }
    petalMesh.instanceMatrix.needsUpdate = true;

    if (visible) renderer.render(scene, camera);
    if (visible || petals.length) kick();
  }

  function kick() {
    if (!frame) frame = requestAnimationFrame(tick);
  }
  kick();
}

// Capa fija sobre toda la página: las partículas flotan, caen muy despacio y se apartan del mouse
function createParticleLayer() {
  const canvas = document.createElement("canvas");
  canvas.className = "sakura__particles";
  canvas.setAttribute("aria-hidden", "true");
  document.body.append(canvas);
  const ctx = canvas.getContext("2d");
  const colors = ["#f8d7e0", "#f5c6d3", "#fbe4ea", "#f2b8c8"];
  const MAX = 360;
  const list = [];
  let w = 0;
  let h = 0;
  let dpr = 1;
  let frame = 0;
  let last = performance.now();
  const mouse = { x: -9999, y: -9999, vx: 0, vy: 0 };
  let lastScroll = window.scrollY;

  const resize = () => {
    dpr = Math.min(window.devicePixelRatio, 2);
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
  };
  resize();
  window.addEventListener("resize", resize);

  window.addEventListener(
    "pointermove",
    (e) => {
      const fresh = mouse.x < -9000;
      mouse.vx = fresh ? 0 : e.clientX - mouse.x;
      mouse.vy = fresh ? 0 : e.clientY - mouse.y;
      mouse.x = e.clientX;
      mouse.y = e.clientY;
    },
    { passive: true }
  );
  document.documentElement.addEventListener("pointerleave", () => {
    mouse.x = mouse.y = -9999;
  });
  // Al hacer scroll se desplazan un poco, como si estuvieran en el aire delante de la página
  window.addEventListener(
    "scroll",
    () => {
      const dy = window.scrollY - lastScroll;
      lastScroll = window.scrollY;
      list.forEach((p) => (p.y -= dy * p.depth));
    },
    { passive: true }
  );

  function burst(x, y, count) {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.6;
      const speed = 20 + Math.random() * 40;
      list.push({
        x,
        y,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed - 10,
        r: 1.4 + Math.random() * 2,
        depth: 0.25 + Math.random() * 0.5,
        color: colors[Math.floor(Math.random() * colors.length)],
        phase: Math.random() * 6.28,
        age: 0,
        ttl: 25 + Math.random() * 25,
      });
    }
    // Las más viejas se van apagando cuando hay demasiadas
    const extra = list.length - MAX;
    for (let i = 0; i < extra; i++) list[i].ttl = Math.min(list[i].ttl, list[i].age + 1.5);
    if (!frame) {
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }
  }

  function tick(now) {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const R = 120;

    for (let i = list.length - 1; i >= 0; i--) {
      const p = list[i];
      p.age += dt;
      if (p.age >= p.ttl) {
        list.splice(i, 1);
        continue;
      }
      // Deriva suave: algo de viento, gravedad mínima
      p.vx += (Math.sin(now * 0.0006 + p.phase) * 6 + 2) * dt;
      p.vy += (Math.cos(now * 0.0005 + p.phase * 1.3) * 5 + 4) * dt;

      // Repulsión y arrastre del mouse
      const dx = p.x - mouse.x;
      const dy = p.y - mouse.y;
      const d2 = dx * dx + dy * dy;
      if (d2 < R * R) {
        const d = Math.sqrt(d2) || 1;
        const f = (1 - d / R) ** 2;
        p.vx += (dx / d) * f * 900 * dt + mouse.vx * f * 0.6;
        p.vy += (dy / d) * f * 900 * dt + mouse.vy * f * 0.6;
      }

      p.vx *= 1 - 1.6 * dt;
      p.vy *= 1 - 1.6 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      if (p.x < -10) p.x = w + 10;
      else if (p.x > w + 10) p.x = -10;
      if (p.y > h + 10) p.y = -10;
      else if (p.y < -40) p.y = h + 10;

      const alpha = Math.min(1, p.age * 3, (p.ttl - p.age) / 2) * 0.9;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    mouse.vx *= 0.8;
    mouse.vy *= 0.8;
    frame = list.length ? requestAnimationFrame(tick) : 0;
  }

  return { burst };
}

// Aleatorio con semilla: el árbol siempre tiene la misma forma
function mulberry32(a) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
