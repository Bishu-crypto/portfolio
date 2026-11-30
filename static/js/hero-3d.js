/* ═══════════════════════════════════════════════════════════════════
   hero-3d.js — Interactive 3D WebGL Aerospace Topography & Flight Field
   Continuous forward-flight 3D terrain mesh, floating orbital telemetry
   rings, and cursor ("joystick") reactive camera parallax + elevation wave.
   ═══════════════════════════════════════════════════════════════════ */

(function () {
  'use strict';

  const hero = document.getElementById('hero');
  const canvas = document.getElementById('hero-3d-canvas');
  if (!hero || !canvas || typeof THREE === 'undefined') return;

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ── Renderer & Scene Setup ───────────────────────────────────────
  let width = hero.clientWidth || window.innerWidth;
  let height = hero.clientHeight || 680;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(48, width / height, 0.1, 120);
  camera.position.set(0, 4.4, 11.5);
  camera.lookAt(0, 0.2, -6);

  const renderer = new THREE.WebGLRenderer({
    canvas: canvas,
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance'
  });
  renderer.setSize(width, height, false);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

  // ── 1. 3D Sculpted Aerospace Topography Mesh (Wireframe + Nodes) ─
  const SEG_X = 48;
  const SEG_Z = 36;
  const PLANE_W = 34;
  const PLANE_D = 26;

  const terrainGeo = new THREE.PlaneGeometry(PLANE_W, PLANE_D, SEG_X, SEG_Z);
  terrainGeo.rotateX(-Math.PI / 2);

  // Store base XZ coordinates for fast real-time wave displacement
  const posAttr = terrainGeo.attributes.position;
  const vertCount = posAttr.count;
  const baseX = new Float32Array(vertCount);
  const baseZ = new Float32Array(vertCount);
  for (let i = 0; i < vertCount; i++) {
    baseX[i] = posAttr.getX(i);
    baseZ[i] = posAttr.getZ(i);
  }

  const wireMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    wireframe: true,
    transparent: true,
    opacity: 0.17
  });
  const terrainMesh = new THREE.Mesh(terrainGeo, wireMat);
  terrainMesh.position.set(0, -2.15, -3.5);
  scene.add(terrainMesh);

  // Luminous Elevation Nodes perched on terrain vertices
  const nodeMat = new THREE.PointsMaterial({
    color: 0x7dd3fc,
    size: 0.085,
    transparent: true,
    opacity: 0.58,
    depthWrite: false
  });
  const terrainNodes = new THREE.Points(terrainGeo, nodeMat);
  terrainNodes.position.copy(terrainMesh.position);
  scene.add(terrainNodes);

  // ── 2. Upper-Sky 3D Gyro / Orbital Telemetry Rings ───────────────
  const skyGroup = new THREE.Group();
  skyGroup.position.set(3.2, 1.3, -6.5);
  scene.add(skyGroup);

  const ringMat1 = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.14,
    side: THREE.DoubleSide
  });
  const ringMat2 = new THREE.MeshBasicMaterial({
    color: 0x818cf8,
    transparent: true,
    opacity: 0.12,
    side: THREE.DoubleSide
  });

  const outerRing = new THREE.Mesh(new THREE.RingGeometry(4.2, 4.24, 96), ringMat1);
  outerRing.rotation.x = Math.PI / 2.4;
  outerRing.rotation.y = 0.25;
  skyGroup.add(outerRing);

  const innerRing = new THREE.Mesh(new THREE.RingGeometry(2.8, 2.835, 80), ringMat2);
  innerRing.rotation.x = Math.PI / 1.8;
  innerRing.rotation.z = -0.35;
  skyGroup.add(innerRing);

  // ── 3. Ambient 3D Starfield / Atmospheric Air-Data Dust ──────────
  const DUST_COUNT = 140;
  const dustPos = new Float32Array(DUST_COUNT * 3);
  for (let i = 0; i < DUST_COUNT; i++) {
    dustPos[i * 3] = (Math.random() - 0.5) * 30;
    dustPos[i * 3 + 1] = Math.random() * 8 - 1.0;
    dustPos[i * 3 + 2] = (Math.random() - 0.5) * 24 - 4;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dustMat = new THREE.PointsMaterial({
    color: 0x38bdf8,
    size: 0.06,
    transparent: true,
    opacity: 0.42,
    depthWrite: false
  });
  const dustField = new THREE.Points(dustGeo, dustMat);
  scene.add(dustField);

  // ── Theme-Aware Palette Sync ─────────────────────────────────────
  function syncThemeColors() {
    const isLight = document.documentElement.getAttribute('data-theme') === 'light';
    if (isLight) {
      wireMat.color.setHex(0x0284c7);
      wireMat.opacity = 0.16;
      nodeMat.color.setHex(0x0369a1);
      nodeMat.opacity = 0.42;
      ringMat1.color.setHex(0x0284c7);
      ringMat1.opacity = 0.14;
      ringMat2.color.setHex(0x4f46e5);
      ringMat2.opacity = 0.11;
      dustMat.color.setHex(0x0284c7);
      dustMat.opacity = 0.35;
    } else {
      wireMat.color.setHex(0x38bdf8);
      wireMat.opacity = 0.18;
      nodeMat.color.setHex(0x7dd3fc);
      nodeMat.opacity = 0.62;
      ringMat1.color.setHex(0x38bdf8);
      ringMat1.opacity = 0.16;
      ringMat2.color.setHex(0x818cf8);
      ringMat2.opacity = 0.13;
      dustMat.color.setHex(0x7dd3fc);
      dustMat.opacity = 0.45;
    }
  }
  syncThemeColors();

  const themeObserver = new MutationObserver(syncThemeColors);
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  // ── Cursor ("Joystick") Interactive Control ──────────────────────
  const stickTarget = { x: 0, y: 0 }; // Normalized [-1, 1]
  const stickCurrent = { x: 0, y: 0 };
  let pointerActive = 0;

  function onPointerMove(e) {
    const rect = hero.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    stickTarget.x = Math.max(-1, Math.min(1, nx));
    stickTarget.y = Math.max(-1, Math.min(1, ny));
    pointerActive = 1;
  }

  function onPointerLeave() {
    stickTarget.x = 0;
    stickTarget.y = 0;
    pointerActive = 0;
  }

  hero.addEventListener('pointermove', onPointerMove, { passive: true });
  hero.addEventListener('pointerleave', onPointerLeave, { passive: true });

  // ── Motion Pause / Play Control (WCAG 2.2.2) ─────────────────────
  let isPaused = prefersReducedMotion;
  let isVisible = true;
  const motionBtn = document.getElementById('hero-motion-toggle');
  const motionLabel = document.getElementById('hero-motion-label');

  function updateMotionBtn() {
    if (!motionBtn || !motionLabel) return;
    motionLabel.textContent = isPaused ? 'Play 3D Field' : 'Pause 3D Field';
  }
  updateMotionBtn();

  if (motionBtn) {
    motionBtn.addEventListener('click', () => {
      isPaused = !isPaused;
      updateMotionBtn();
      if (!isPaused && isVisible) {
        clock.start();
        animate();
      }
    });
  }

  // ── Terrain Elevation & Frame Renderer ───────────────────────────
  const clock = new THREE.Clock();
  let simTime = 0;

  function renderFrame(dt) {
    simTime += dt;

    // Smooth joystick damping
    stickCurrent.x += (stickTarget.x - stickCurrent.x) * 0.065;
    stickCurrent.y += (stickTarget.y - stickCurrent.y) * 0.065;

    // Map cursor to world XZ hotspot on terrain
    const hotX = stickCurrent.x * 9.5;
    const hotZ = stickCurrent.y * 6.0;

    // Sculpt undulating 3D topography + interactive cursor elevation wave
    for (let i = 0; i < vertCount; i++) {
      const x = baseX[i];
      const z = baseZ[i];
      const zScroll = z - simTime * 1.35;

      let y =
        Math.sin(x * 0.28 + simTime * 0.45) * 0.55 +
        Math.cos(zScroll * 0.32) * 0.55 +
        Math.sin((x + zScroll) * 0.18) * 0.42;

      // Cursor ("joystick") local elevation & ripple response
      const dx = x - hotX;
      const dz = z - hotZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < 36) {
        const dist = Math.sqrt(distSq);
        const falloff = Math.exp(-distSq * 0.095);
        y += falloff * (1.25 + Math.sin(dist * 1.4 - simTime * 4.5) * 0.25) * (0.45 + 0.55 * pointerActive);
      }

      posAttr.setY(i, y);
    }
    posAttr.needsUpdate = true;

    // Gentle forward-flight drift on ambient air-data dust
    const dAttr = dustGeo.attributes.position;
    for (let i = 0; i < DUST_COUNT; i++) {
      let dz = dAttr.getZ(i) + dt * 1.6;
      if (dz > 8) dz = -16;
      dAttr.setZ(i, dz);
    }
    dAttr.needsUpdate = true;

    // Rotate 3D gyro telemetry rings & react to joystick
    outerRing.rotation.z = simTime * 0.18 + stickCurrent.x * 0.35;
    innerRing.rotation.y = -simTime * 0.24 + stickCurrent.y * 0.35;
    skyGroup.rotation.x = stickCurrent.y * 0.22;
    skyGroup.rotation.y = stickCurrent.x * 0.28;

    // Camera 3D flight-stick parallax (banks & shifts smoothly)
    camera.position.x = stickCurrent.x * 2.1;
    camera.position.y = 4.35 - stickCurrent.y * 0.95;
    camera.position.z = 11.4 + stickCurrent.y * 0.55;
    camera.lookAt(stickCurrent.x * 0.65, 0.15 - stickCurrent.y * 0.35, -5.5);
    camera.rotation.z = -stickCurrent.x * 0.045; // Subtle aerospace roll bank

    renderer.render(scene, camera);
  }

  function animate() {
    if (isPaused || !isVisible) return;
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);
    renderFrame(dt);
  }

  // Render at least one static 3D frame immediately (even under reduced-motion)
  renderFrame(0.016);
  if (!isPaused) {
    animate();
  }

  // ── Resize & Viewport Visibility Optimization ────────────────────
  function handleResize() {
    width = hero.clientWidth || window.innerWidth;
    height = hero.clientHeight || 680;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    if (isPaused) renderFrame(0);
  }
  window.addEventListener('resize', handleResize);

  const visObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      isVisible = entry.isIntersecting;
      if (isVisible && !isPaused) {
        clock.start();
        animate();
      }
    });
  }, { rootMargin: '100px' });
  visObserver.observe(hero);
})();
