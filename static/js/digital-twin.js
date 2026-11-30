/* ═══════════════════════════════════════════════════════════════════
   digital-twin.js — Interactive 6-DOF WebGL Voyager Hexacopter Lab
   Features: High-detail airframe, 2-axis stabilized gimbal, live 3D
   thrust vectors, rotor downwash plumes, 3D waypoint mission + trail,
   LiDAR ground scan cone, wind gust rejection, CAD wireframe mode,
   damped camera presets, and real-time thrust sparkline telemetry.
   ═══════════════════════════════════════════════════════════════════ */

(function () {
  'use strict';

  const container = document.getElementById('digital-twin-container');
  const canvas = document.getElementById('twin-canvas');
  if (!container || !canvas || typeof THREE === 'undefined') return;

  // ── Physics & Vehicle Constants (Voyager 37.291 kg Hexacopter) ───
  const TOW_KG = 37.291;
  const GRAVITY = 9.80665;
  const HOVER_THRUST_TOTAL = TOW_KG * GRAVITY; // ~365.7 N
  const ARM_RADIUS = 2.45;
  const N_ROTORS = 6;
  const ROTOR_ANGLES = [0, 60, 120, 180, 240, 300].map(deg => (deg * Math.PI) / 180);
  const ROTOR_SPINS = [-1, 1, -1, 1, -1, 1]; // -1=CW, 1=CCW
  const GROUND_Y = -2.45;

  // ── Simulation State ─────────────────────────────────────────────
  let targetRoll = 0;
  let targetPitch = 0;
  let targetYaw = 0;
  let targetAlt = 2.5;
  let targetX = 0;
  let targetZ = 0;

  let currentRoll = 0;
  let currentPitch = 0;
  let currentYaw = 0;
  let currentAlt = 2.5;
  let currentX = 0;
  let currentZ = 0;

  // Disturbance (Wind Gust) spring-damper state
  let gustRoll = 0, gustRollVel = 0;
  let gustPitch = 0, gustPitchVel = 0;
  let gustX = 0, gustXVel = 0;
  let gustZ = 0, gustZVel = 0;

  let motor4Failed = false;
  let autoPatrol = false;
  let showVectors = true;
  let showScan = true;
  let blueprintMode = false;
  let isOrbiting = false;
  let userInteractedRecently = 0;
  let isRunning = true;

  // ── Three.js Scene & Renderer ────────────────────────────────────
  const scene = new THREE.Scene();
  const initW = canvas.clientWidth || 700;
  const initH = canvas.clientHeight || 490;

  const camera = new THREE.PerspectiveCamera(44, initW / initH, 0.1, 120);

  // Damped spherical camera targets
  const CAM_PRESETS = [
    { name: 'Orbit', radius: 8.8, theta: Math.PI / 4, phi: Math.PI / 3.1 },
    { name: 'Top',   radius: 10.5, theta: Math.PI / 4, phi: 0.22 },
    { name: 'Low',   radius: 7.2, theta: Math.PI / 5, phi: Math.PI / 2.25 },
  ];
  let camPresetIdx = 0;
  let targetCamRadius = CAM_PRESETS[0].radius;
  let targetCamTheta = CAM_PRESETS[0].theta;
  let targetCamPhi = CAM_PRESETS[0].phi;
  let camRadius = targetCamRadius;
  let camTheta = targetCamTheta;
  let camPhi = targetCamPhi;
  const camLookAt = new THREE.Vector3(0, 0.1, 0);

  const renderer = new THREE.WebGLRenderer({
    canvas: canvas,
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance'
  });
  renderer.setSize(initW, initH, false);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  // ── Studio Aerospace Lighting ────────────────────────────────────
  const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x0f172a, 0.75);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xffffff, 1.05);
  keyLight.position.set(10, 16, 10);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.width = 1024;
  keyLight.shadow.mapSize.height = 1024;
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.55);
  rimLight.position.set(-10, 6, -10);
  scene.add(rimLight);

  const underLight = new THREE.PointLight(0x38bdf8, 1.1, 16);
  underLight.position.set(0, -1.2, 0);
  scene.add(underLight);

  // ── Flight Arena Environment ─────────────────────────────────────
  const gridHelper = new THREE.GridHelper(26, 26, 0x38bdf8, 0x1e293b);
  gridHelper.position.y = GROUND_Y;
  gridHelper.material.transparent = true;
  gridHelper.material.opacity = 0.42;
  scene.add(gridHelper);

  // Precision landing pad rings
  const padMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.22,
    side: THREE.DoubleSide
  });
  [1.4, 2.8, 5.2].forEach((r, idx) => {
    const ring = new THREE.Mesh(new THREE.RingGeometry(r, r + 0.035, 64), padMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = GROUND_Y + 0.01 + idx * 0.002;
    scene.add(ring);
  });

  // Ground shadow + altitude plumb line + scan ring
  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x000000,
    transparent: true,
    opacity: 0.34,
    depthWrite: false
  });
  const groundShadow = new THREE.Mesh(new THREE.CircleGeometry(2.1, 32), shadowMat);
  groundShadow.rotation.x = -Math.PI / 2;
  groundShadow.position.y = GROUND_Y + 0.015;
  scene.add(groundShadow);

  const scanRingMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.45,
    side: THREE.DoubleSide,
    depthWrite: false
  });
  const groundScanRing = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.04, 48), scanRingMat);
  groundScanRing.rotation.x = -Math.PI / 2;
  groundScanRing.position.y = GROUND_Y + 0.025;
  scene.add(groundScanRing);

  // Vertical altitude telemetry drop-line
  const plumbGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, GROUND_Y, 0),
    new THREE.Vector3(0, 0, 0)
  ]);
  const plumbMat = new THREE.LineDashedMaterial({
    color: 0x38bdf8,
    dashSize: 0.18,
    gapSize: 0.14,
    transparent: true,
    opacity: 0.35
  });
  const plumbLine = new THREE.Line(plumbGeo, plumbMat);
  plumbLine.computeLineDistances();
  scene.add(plumbLine);

  // ── 3D Waypoint Mission Beacons & Live Flight Trail ──────────────
  const waypointGroup = new THREE.Group();
  const WAYPOINTS = [
    new THREE.Vector3(2.8, 0.35, 1.6),
    new THREE.Vector3(0.0, 0.85, -2.2),
    new THREE.Vector3(-2.8, 0.35, 1.6),
    new THREE.Vector3(0.0, -0.1, 2.2),
  ];
  const wpRings = [];
  WAYPOINTS.forEach((wp) => {
    const wpRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.32, 0.02, 10, 32),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.55 })
    );
    wpRing.position.copy(wp);
    wpRing.rotation.x = Math.PI / 2;
    waypointGroup.add(wpRing);
    wpRings.push(wpRing);

    const wpStemGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(wp.x, GROUND_Y, wp.z),
      wp.clone()
    ]);
    const wpStem = new THREE.Line(
      wpStemGeo,
      new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.18 })
    );
    waypointGroup.add(wpStem);
  });
  waypointGroup.visible = false;
  scene.add(waypointGroup);

  // Live Flight Path Ribbon (BufferGeometry trail)
  const TRAIL_LEN = 110;
  const trailPositions = new Float32Array(TRAIL_LEN * 3);
  const trailGeo = new THREE.BufferGeometry();
  trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPositions, 3));
  const trailMat = new THREE.LineBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.65
  });
  const flightTrail = new THREE.Line(trailGeo, trailMat);
  flightTrail.frustumCulled = false;
  scene.add(flightTrail);

  function resetTrail(x, y, z) {
    for (let i = 0; i < TRAIL_LEN; i++) {
      trailPositions[i * 3] = x;
      trailPositions[i * 3 + 1] = y;
      trailPositions[i * 3 + 2] = z;
    }
    trailGeo.attributes.position.needsUpdate = true;
  }

  // ── High-Detail Voyager Hexacopter Airframe ──────────────────────
  const droneGroup = new THREE.Group();
  scene.add(droneGroup);

  const solidMaterials = [];
  function trackMat(mat) {
    solidMaterials.push(mat);
    return mat;
  }

  const carbonMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0x161d2b,
    roughness: 0.34,
    metalness: 0.78
  }));
  const carbonDeckMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0x222d42,
    roughness: 0.38,
    metalness: 0.72
  }));
  const titaniumMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0x64748b,
    roughness: 0.25,
    metalness: 0.9
  }));
  const accentMetalMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0x0284c7,
    roughness: 0.28,
    metalness: 0.85,
    emissive: 0x0369a1,
    emissiveIntensity: 0.2
  }));
  const propMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0x0e141f,
    roughness: 0.22,
    metalness: 0.88
  }));
  const batteryMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.45,
    metalness: 0.6
  }));

  const ledRedMat = new THREE.MeshBasicMaterial({ color: 0xf43f5e });
  const ledGreenMat = new THREE.MeshBasicMaterial({ color: 0x10b981 });
  const ledCyanMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const strobeMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

  // 1. Twin-Plate Hexagonal Central Hub + Standoffs
  const lowerPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.96, 0.08, 6), carbonMat);
  lowerPlate.position.y = -0.14;
  lowerPlate.castShadow = true;
  droneGroup.add(lowerPlate);

  const upperPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.92, 0.08, 6), carbonDeckMat);
  upperPlate.position.y = 0.16;
  upperPlate.castShadow = true;
  droneGroup.add(upperPlate);

  // Avionics core + 6 metallic standoffs
  const coreMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.72, 0.24, 6), carbonMat);
  coreMesh.position.y = 0.01;
  droneGroup.add(coreMesh);

  for (let i = 0; i < 6; i++) {
    const a = ROTOR_ANGLES[i] + Math.PI / 6;
    const standoff = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.3, 8), titaniumMat);
    standoff.position.set(0.76 * Math.cos(a), 0.01, 0.76 * Math.sin(a));
    droneGroup.add(standoff);
  }

  // Aerodynamic Top Canopy + Dual GPS Mast & Strobe
  const canopyMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.68, 0.18, 6), carbonDeckMat);
  canopyMesh.position.y = 0.28;
  droneGroup.add(canopyMesh);

  const gpsMast = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, 0.32, 8), titaniumMat);
  gpsMast.position.set(0, 0.5, -0.15);
  droneGroup.add(gpsMast);

  const gpsPuck = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.17, 0.06, 16), accentMetalMat);
  gpsPuck.position.set(0, 0.67, -0.15);
  droneGroup.add(gpsPuck);

  const strobeBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 12), strobeMat);
  strobeBeacon.position.set(0, 0.72, -0.15);
  droneGroup.add(strobeBeacon);

  // Underslung Semi-Solid-State Battery Pack (350 Wh/kg Nexfly)
  const batteryBay = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.34, 1.15), batteryMat);
  batteryBay.position.set(0, -0.36, -0.05);
  droneGroup.add(batteryBay);

  const batteryBand = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.06, 1.17), accentMetalMat);
  batteryBand.position.set(0, -0.36, -0.05);
  droneGroup.add(batteryBand);

  // 2. Front 2-Axis Actively Stabilized Optical Gimbal + Scan Cone
  const gimbalMount = new THREE.Group();
  gimbalMount.position.set(0, -0.34, 0.72);
  droneGroup.add(gimbalMount);

  const gimbalBody = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 16), carbonDeckMat);
  gimbalMount.add(gimbalBody);

  const lensBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.14, 16), titaniumMat);
  lensBarrel.rotation.x = Math.PI / 2;
  lensBarrel.position.z = 0.14;
  gimbalMount.add(lensBarrel);

  const lensRing = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.014, 8, 24), ledCyanMat);
  lensRing.position.z = 0.21;
  gimbalMount.add(lensRing);

  // Volumetric Optical/LiDAR Ground Scan Cone attached to gimbal
  const scanConeHeight = 3.2;
  const scanConeGeo = new THREE.ConeGeometry(1.15, scanConeHeight, 32, 1, true);
  scanConeGeo.translate(0, -scanConeHeight / 2, 0);
  const scanConeMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.09,
    side: THREE.DoubleSide,
    depthWrite: false
  });
  const scanCone = new THREE.Mesh(scanConeGeo, scanConeMat);
  scanCone.position.set(0, -0.1, 0.08);
  gimbalMount.add(scanCone);

  // 3. Landing Gear Skids
  const skidAngles = [Math.PI / 4, (3 * Math.PI) / 4, (5 * Math.PI) / 4, (7 * Math.PI) / 4];
  skidAngles.forEach((ang) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.92, 8), carbonMat);
    leg.position.set(0.68 * Math.cos(ang), -0.56, 0.68 * Math.sin(ang));
    leg.rotation.z = 0.24 * Math.cos(ang);
    leg.rotation.x = -0.24 * Math.sin(ang);
    droneGroup.add(leg);
  });
  [-0.72, 0.72].forEach((xOff) => {
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 1.95, 10), titaniumMat);
    tube.rotation.x = Math.PI / 2;
    tube.position.set(xOff, -0.95, 0);
    droneGroup.add(tube);
  });

  // 4. 6 Booms, Motor Pods, LEDs, Propellers & Live 3D Thrust Vectors
  const propBlades = [];
  const propDiscs = [];
  const thrustArrows = [];
  const motorLedMeshes = [];

  for (let i = 0; i < N_ROTORS; i++) {
    const angle = ROTOR_ANGLES[i];
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);

    // Tapered Carbon Boom
    const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.056, ARM_RADIUS, 10), carbonMat);
    boom.position.set((ARM_RADIUS / 2) * cosA, 0.04, (ARM_RADIUS / 2) * sinA);
    boom.rotation.z = Math.PI / 2;
    boom.rotation.y = -angle;
    droneGroup.add(boom);

    // Motor Pod Assembly
    const motorPod = new THREE.Group();
    motorPod.position.set(ARM_RADIUS * cosA, 0.09, ARM_RADIUS * sinA);

    const bellMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.21, 18), carbonDeckMat);
    motorPod.add(bellMesh);

    const statorRing = new THREE.Mesh(new THREE.CylinderGeometry(0.198, 0.198, 0.05, 18), accentMetalMat);
    statorRing.position.y = 0.01;
    motorPod.add(statorRing);

    // Aviation Nav LED Ring
    let baseLedMat = ledCyanMat.clone();
    if (i === 4 || i === 5) baseLedMat = ledRedMat.clone();
    if (i === 1 || i === 2) baseLedMat = ledGreenMat.clone();
    const ledMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.145, 0.04, 16), baseLedMat);
    ledMesh.position.y = -0.125;
    motorPod.add(ledMesh);
    motorLedMeshes.push({ mesh: ledMesh, origColor: baseLedMat.color.getHex() });

    // Dual-blade Propeller + Motion Blur Disc
    const propGroup = new THREE.Group();
    propGroup.position.y = 0.14;

    const bladeMesh = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.018, 0.11), propMat);
    bladeMesh.rotation.y = Math.PI / 6;
    propGroup.add(bladeMesh);

    const hubCap = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.05, 12), titaniumMat);
    hubCap.position.y = 0.02;
    propGroup.add(hubCap);

    const discMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    const discMesh = new THREE.Mesh(new THREE.CircleGeometry(0.75, 28), discMat);
    discMesh.rotation.x = -Math.PI / 2;
    propGroup.add(discMesh);

    motorPod.add(propGroup);

    // Live 3D Thrust Vector Shaft + Cone
    const vectorGroup = new THREE.Group();
    vectorGroup.position.y = 0.22;

    const shaftMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.72,
      depthWrite: false
    });
    const shaftGeo = new THREE.CylinderGeometry(0.022, 0.032, 1.0, 10);
    shaftGeo.translate(0, 0.5, 0);
    const shaftMesh = new THREE.Mesh(shaftGeo, shaftMat);
    vectorGroup.add(shaftMesh);

    const headGeo = new THREE.ConeGeometry(0.085, 0.22, 12);
    headGeo.translate(0, 0.11, 0);
    const headMesh = new THREE.Mesh(headGeo, shaftMat);
    headMesh.position.y = 1.0;
    vectorGroup.add(headMesh);

    motorPod.add(vectorGroup);
    droneGroup.add(motorPod);

    propBlades.push(propGroup);
    propDiscs.push(discMesh);
    thrustArrows.push({ group: vectorGroup, shaft: shaftMesh, head: headMesh, mat: shaftMat });
  }

  // Body-Frame Coordinate Triad (CG)
  const axesGroup = new THREE.Group();
  axesGroup.position.set(0, 0.42, 0);
  axesGroup.add(new THREE.ArrowHelper(new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, 0), 0.75, 0xf43f5e, 0.16, 0.08));
  axesGroup.add(new THREE.ArrowHelper(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 0, 0), 0.75, 0x10b981, 0.16, 0.08));
  axesGroup.add(new THREE.ArrowHelper(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 0), 0.75, 0x38bdf8, 0.16, 0.08));
  droneGroup.add(axesGroup);

  // ── Aerodynamic Rotor Downwash Particle Plumes ───────────────────
  const PARTICLES_PER_ROTOR = 36;
  const TOTAL_PARTICLES = N_ROTORS * PARTICLES_PER_ROTOR;
  const downwashPos = new Float32Array(TOTAL_PARTICLES * 3);
  const downwashAge = new Float32Array(TOTAL_PARTICLES);
  const downwashMeta = [];

  for (let i = 0; i < TOTAL_PARTICLES; i++) {
    const rotorIdx = Math.floor(i / PARTICLES_PER_ROTOR);
    downwashAge[i] = Math.random();
    downwashMeta.push({
      rotorIdx: rotorIdx,
      ang: Math.random() * Math.PI * 2,
      rad: 0.12 + Math.random() * 0.56
    });
  }

  const downwashGeo = new THREE.BufferGeometry();
  downwashGeo.setAttribute('position', new THREE.BufferAttribute(downwashPos, 3));
  const downwashMat = new THREE.PointsMaterial({
    color: 0x38bdf8,
    size: 0.065,
    transparent: true,
    opacity: 0.48,
    depthWrite: false
  });
  const downwashPoints = new THREE.Points(downwashGeo, downwashMat);
  downwashPoints.frustumCulled = false;
  scene.add(downwashPoints);

  // ── Camera Orbit & Interaction ───────────────────────────────────
  function clampCameraTargets() {
    targetCamPhi = Math.max(0.14, Math.min(Math.PI / 2 - 0.06, targetCamPhi));
    targetCamRadius = Math.max(4.4, Math.min(16.0, targetCamRadius));
  }

  let prevMouseX = 0;
  let prevMouseY = 0;
  canvas.addEventListener('mousedown', (e) => {
    isOrbiting = true;
    userInteractedRecently = 6.0;
    prevMouseX = e.clientX;
    prevMouseY = e.clientY;
  });
  window.addEventListener('mouseup', () => { isOrbiting = false; });
  window.addEventListener('mousemove', (e) => {
    if (!isOrbiting) return;
    targetCamTheta -= (e.clientX - prevMouseX) * 0.008;
    targetCamPhi -= (e.clientY - prevMouseY) * 0.008;
    prevMouseX = e.clientX;
    prevMouseY = e.clientY;
    clampCameraTargets();
  });

  canvas.addEventListener('touchstart', (e) => {
    if (e.touches.length === 1) {
      isOrbiting = true;
      userInteractedRecently = 6.0;
      prevMouseX = e.touches[0].clientX;
      prevMouseY = e.touches[0].clientY;
    }
  }, { passive: true });
  window.addEventListener('touchend', () => { isOrbiting = false; });
  window.addEventListener('touchmove', (e) => {
    if (!isOrbiting || e.touches.length !== 1) return;
    targetCamTheta -= (e.touches[0].clientX - prevMouseX) * 0.008;
    targetCamPhi -= (e.touches[0].clientY - prevMouseY) * 0.008;
    prevMouseX = e.touches[0].clientX;
    prevMouseY = e.touches[0].clientY;
    clampCameraTargets();
  }, { passive: true });

  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    userInteractedRecently = 5.0;
    targetCamRadius += e.deltaY * 0.008;
    clampCameraTargets();
  }, { passive: false });

  // ── Viewport Toolbar Controls ────────────────────────────────────
  const btnVectors = document.getElementById('twin-btn-vectors');
  const btnScan = document.getElementById('twin-btn-scan');
  const btnBlueprint = document.getElementById('twin-btn-blueprint');
  const btnCamMode = document.getElementById('twin-btn-cam-mode');
  const resetCamBtn = document.getElementById('twin-btn-reset-cam');

  if (btnVectors) {
    btnVectors.addEventListener('click', () => {
      showVectors = !showVectors;
      btnVectors.classList.toggle('is-active', showVectors);
      btnVectors.setAttribute('aria-pressed', String(showVectors));
      thrustArrows.forEach((a) => { a.group.visible = showVectors; });
    });
  }

  if (btnScan) {
    btnScan.addEventListener('click', () => {
      showScan = !showScan;
      btnScan.classList.toggle('is-active', showScan);
      btnScan.setAttribute('aria-pressed', String(showScan));
      scanCone.visible = showScan;
      groundScanRing.visible = showScan;
    });
  }

  if (btnBlueprint) {
    btnBlueprint.addEventListener('click', () => {
      blueprintMode = !blueprintMode;
      btnBlueprint.classList.toggle('is-active', blueprintMode);
      btnBlueprint.setAttribute('aria-pressed', String(blueprintMode));
      solidMaterials.forEach((m) => {
        m.wireframe = blueprintMode;
        if (blueprintMode) {
          m._origEmissive = m.emissive ? m.emissive.getHex() : 0;
          if (m.emissive) {
            m.emissive.setHex(0x0284c7);
            m.emissiveIntensity = 0.45;
          }
        } else if (m.emissive) {
          m.emissive.setHex(m._origEmissive || 0);
          m.emissiveIntensity = m === accentMetalMat ? 0.2 : 0;
        }
      });
    });
  }

  if (btnCamMode) {
    btnCamMode.addEventListener('click', () => {
      camPresetIdx = (camPresetIdx + 1) % CAM_PRESETS.length;
      const p = CAM_PRESETS[camPresetIdx];
      targetCamRadius = p.radius;
      targetCamTheta = p.theta;
      targetCamPhi = p.phi;
      userInteractedRecently = 4.0;
      btnCamMode.textContent = 'Cam: ' + p.name;
    });
  }

  if (resetCamBtn) {
    resetCamBtn.addEventListener('click', () => {
      camPresetIdx = 0;
      targetCamRadius = CAM_PRESETS[0].radius;
      targetCamTheta = CAM_PRESETS[0].theta;
      targetCamPhi = CAM_PRESETS[0].phi;
      userInteractedRecently = 0;
      if (btnCamMode) btnCamMode.textContent = 'Cam: Orbit';
    });
  }

  // ── HUD & Control Deck Bindings ──────────────────────────────────
  const badgeRoll = document.getElementById('twin-hud-roll');
  const badgePitch = document.getElementById('twin-hud-pitch');
  const badgeYaw = document.getElementById('twin-hud-yaw');
  const badgeAlt = document.getElementById('twin-hud-alt');
  const badgeThrust = document.getElementById('twin-hud-thrust');
  const badgePower = document.getElementById('twin-hud-power');
  const horizonBar = document.getElementById('twin-horizon-bar');
  const horizonPitchLadder = document.getElementById('twin-horizon-ladder');

  const sliderRoll = document.getElementById('slider-roll');
  const sliderPitch = document.getElementById('slider-pitch');
  const sliderYaw = document.getElementById('slider-yaw');
  const sliderAlt = document.getElementById('slider-alt');

  const valRoll = document.getElementById('val-roll');
  const valPitch = document.getElementById('val-pitch');
  const valYaw = document.getElementById('val-yaw');
  const valAlt = document.getElementById('val-alt');

  const btnHover = document.getElementById('preset-hover');
  const btnClimb = document.getElementById('preset-climb');
  const btnBank = document.getElementById('preset-bank');
  const btnPatrol = document.getElementById('preset-patrol');
  const btnGust = document.getElementById('preset-gust');
  const btnMotorFail = document.getElementById('preset-motor-fail');

  function setActiveModeButton(activeBtn) {
    [btnHover, btnClimb, btnBank, btnPatrol].forEach((b) => {
      if (b) b.classList.toggle('is-active', b === activeBtn);
    });
  }

  function setSliders(rDeg, pDeg, yDeg, aM) {
    targetRoll = (rDeg * Math.PI) / 180;
    targetPitch = (pDeg * Math.PI) / 180;
    targetYaw = (yDeg * Math.PI) / 180;
    targetAlt = aM;

    if (sliderRoll) sliderRoll.value = rDeg;
    if (sliderPitch) sliderPitch.value = pDeg;
    if (sliderYaw) sliderYaw.value = yDeg;
    if (sliderAlt) sliderAlt.value = aM;

    if (valRoll) valRoll.textContent = rDeg + '°';
    if (valPitch) valPitch.textContent = pDeg + '°';
    if (valYaw) valYaw.textContent = yDeg + '°';
    if (valAlt) valAlt.textContent = aM.toFixed(1) + ' m';
  }

  if (sliderRoll) {
    sliderRoll.addEventListener('input', (e) => {
      targetRoll = (parseFloat(e.target.value) * Math.PI) / 180;
      if (valRoll) valRoll.textContent = e.target.value + '°';
      autoPatrol = false;
      waypointGroup.visible = false;
      setActiveModeButton(null);
    });
  }
  if (sliderPitch) {
    sliderPitch.addEventListener('input', (e) => {
      targetPitch = (parseFloat(e.target.value) * Math.PI) / 180;
      if (valPitch) valPitch.textContent = e.target.value + '°';
      autoPatrol = false;
      waypointGroup.visible = false;
      setActiveModeButton(null);
    });
  }
  if (sliderYaw) {
    sliderYaw.addEventListener('input', (e) => {
      targetYaw = (parseFloat(e.target.value) * Math.PI) / 180;
      if (valYaw) valYaw.textContent = e.target.value + '°';
      autoPatrol = false;
      waypointGroup.visible = false;
      setActiveModeButton(null);
    });
  }
  if (sliderAlt) {
    sliderAlt.addEventListener('input', (e) => {
      targetAlt = parseFloat(e.target.value);
      if (valAlt) valAlt.textContent = targetAlt.toFixed(1) + ' m';
      autoPatrol = false;
      waypointGroup.visible = false;
      setActiveModeButton(null);
    });
  }

  if (btnHover) {
    btnHover.addEventListener('click', () => {
      motor4Failed = false;
      autoPatrol = false;
      waypointGroup.visible = false;
      targetX = 0; targetZ = 0;
      setSliders(0, 0, 0, 2.5);
      setActiveModeButton(btnHover);
      updateMotorStatusUI();
    });
  }

  if (btnClimb) {
    btnClimb.addEventListener('click', () => {
      motor4Failed = false;
      autoPatrol = false;
      waypointGroup.visible = false;
      targetX = 0; targetZ = 0;
      setSliders(5, -14, 24, 6.2);
      setActiveModeButton(btnClimb);
      updateMotorStatusUI();
    });
  }

  if (btnBank) {
    btnBank.addEventListener('click', () => {
      motor4Failed = false;
      autoPatrol = false;
      waypointGroup.visible = false;
      targetX = 0; targetZ = 0;
      setSliders(22, -8, 65, 3.6);
      setActiveModeButton(btnBank);
      updateMotorStatusUI();
    });
  }

  if (btnPatrol) {
    btnPatrol.addEventListener('click', () => {
      autoPatrol = !autoPatrol;
      motor4Failed = false;
      waypointGroup.visible = autoPatrol;
      if (!autoPatrol) {
        targetX = 0; targetZ = 0;
        setActiveModeButton(btnHover);
      } else {
        setActiveModeButton(btnPatrol);
      }
      updateMotorStatusUI();
    });
  }

  if (btnGust) {
    btnGust.addEventListener('click', () => {
      const dir = Math.random() > 0.5 ? 1 : -1;
      gustRollVel += dir * 2.4;
      gustPitchVel += (Math.random() - 0.5) * 2.2;
      gustXVel += dir * 3.6;
      gustZVel += (Math.random() - 0.5) * 2.8;
    });
  }

  if (btnMotorFail) {
    btnMotorFail.addEventListener('click', () => {
      motor4Failed = !motor4Failed;
      if (motor4Failed) {
        gustRollVel -= 1.2;
        gustPitchVel += 0.9;
      }
      updateMotorStatusUI();
    });
  }

  function updateMotorStatusUI() {
    const m4Badge = document.getElementById('m4-badge');
    const failBtnText = document.getElementById('fail-btn-text');
    if (m4Badge) {
      if (motor4Failed) {
        m4Badge.textContent = 'M4: OFFLINE · RECOVERY ACTIVE';
        m4Badge.classList.add('badge--danger');
      } else {
        m4Badge.textContent = 'M4: NOMINAL';
        m4Badge.classList.remove('badge--danger');
      }
    }
    if (failBtnText) {
      failBtnText.textContent = motor4Failed ? 'Restore Motor 4' : 'Simulate M4 Failure';
    }
    if (btnMotorFail) {
      btnMotorFail.classList.toggle('is-active', motor4Failed);
    }
  }

  // ── Live Thrust Sparkline Renderer ───────────────────────────────
  const sparkCanvas = document.getElementById('twin-sparkline');
  const sparkCtx = sparkCanvas ? sparkCanvas.getContext('2d') : null;
  const SPARK_SAMPLES = 90;
  const sparkHistory = new Array(SPARK_SAMPLES).fill(HOVER_THRUST_TOTAL);

  function drawSparkline(currentThrust) {
    if (!sparkCtx || !sparkCanvas) return;
    sparkHistory.push(currentThrust);
    if (sparkHistory.length > SPARK_SAMPLES) sparkHistory.shift();

    const w = sparkCanvas.width;
    const h = sparkCanvas.height;
    sparkCtx.clearRect(0, 0, w, h);

    const isLight = document.documentElement.getAttribute('data-theme') === 'light';
    const lineCol = motor4Failed ? '#f43f5e' : (isLight ? '#0284c7' : '#38bdf8');
    const refCol = isLight ? 'rgba(15, 23, 42, 0.14)' : 'rgba(255, 255, 255, 0.12)';

    // Hover reference dashed line (365.7 N)
    const minT = 280;
    const maxT = 480;
    const mapY = (val) => h - 5 - ((Math.max(minT, Math.min(maxT, val)) - minT) / (maxT - minT)) * (h - 10);

    sparkCtx.strokeStyle = refCol;
    sparkCtx.lineWidth = 1;
    sparkCtx.setLineDash([3, 3]);
    const hoverY = mapY(HOVER_THRUST_TOTAL);
    sparkCtx.beginPath();
    sparkCtx.moveTo(0, hoverY);
    sparkCtx.lineTo(w, hoverY);
    sparkCtx.stroke();
    sparkCtx.setLineDash([]);

    // Waveform path
    sparkCtx.strokeStyle = lineCol;
    sparkCtx.lineWidth = 1.75;
    sparkCtx.beginPath();
    for (let i = 0; i < sparkHistory.length; i++) {
      const x = (i / (SPARK_SAMPLES - 1)) * w;
      const y = mapY(sparkHistory[i]);
      if (i === 0) sparkCtx.moveTo(x, y);
      else sparkCtx.lineTo(x, y);
    }
    sparkCtx.stroke();

    // Subtle gradient fill
    sparkCtx.lineTo(w, h);
    sparkCtx.lineTo(0, h);
    sparkCtx.closePath();
    const grad = sparkCtx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, motor4Failed ? 'rgba(244, 63, 94, 0.22)' : 'rgba(56, 189, 248, 0.22)');
    grad.addColorStop(1, 'rgba(56, 189, 248, 0.0)');
    sparkCtx.fillStyle = grad;
    sparkCtx.fill();
  }

  // ── Main 60 FPS Simulation & Render Loop ─────────────────────────
  const clock = new THREE.Clock();
  let time = 0;
  let trailTick = 0;
  const rotorWorldPos = new THREE.Vector3();
  const rotorDownVec = new THREE.Vector3();
  const quatTmp = new THREE.Quaternion();

  resetTrail(0, -1.5 + (currentAlt / 10.0) * 3.3, 0);

  function animate() {
    if (!isRunning) return;
    requestAnimationFrame(animate);

    const delta = Math.min(clock.getDelta(), 0.05);
    time += delta;

    // 1. 3D Waypoint Mission Trajectory (Figure-8 / Lemniscate)
    if (autoPatrol) {
      const t = time * 0.65;
      targetX = Math.sin(t) * 2.85;
      targetZ = Math.sin(t * 2) * 1.45;
      targetAlt = 3.2 + Math.cos(t) * 1.1;

      // Compute velocity vector for realistic banked turn attitude
      const vx = Math.cos(t) * 2.85 * 0.65;
      const vz = Math.cos(t * 2) * 1.45 * 1.3;
      targetYaw = Math.atan2(vx, vz);
      targetPitch = -0.18;
      targetRoll = Math.sin(t * 2) * 0.26;

      const rD = Math.round((targetRoll * 180) / Math.PI);
      const pD = Math.round((targetPitch * 180) / Math.PI);
      const yD = Math.round((((targetYaw * 180) / Math.PI) % 360 + 360) % 360);
      if (sliderRoll) sliderRoll.value = rD;
      if (sliderPitch) sliderPitch.value = pD;
      if (sliderYaw) sliderYaw.value = yD > 180 ? yD - 360 : yD;
      if (sliderAlt) sliderAlt.value = targetAlt.toFixed(1);
      if (valRoll) valRoll.textContent = rD + '°';
      if (valPitch) valPitch.textContent = pD + '°';
      if (valYaw) valYaw.textContent = yD + '°';
      if (valAlt) valAlt.textContent = targetAlt.toFixed(1) + ' m';

      wpRings.forEach((r, idx) => {
        r.rotation.z = time * (idx % 2 === 0 ? 1.2 : -1.2);
      });
    } else {
      targetX = 0;
      targetZ = 0;
    }

    // 2. Wind Gust Second-Order Spring-Damper Controller Recovery
    const kStiff = 18.0;
    const cDamp = 4.2;
    gustRollVel += (-kStiff * gustRoll - cDamp * gustRollVel) * delta;
    gustRoll += gustRollVel * delta;
    gustPitchVel += (-kStiff * gustPitch - cDamp * gustPitchVel) * delta;
    gustPitch += gustPitchVel * delta;
    gustXVel += (-10.0 * gustX - 3.6 * gustXVel) * delta;
    gustX += gustXVel * delta;
    gustZVel += (-10.0 * gustZ - 3.6 * gustZVel) * delta;
    gustZ += gustZVel * delta;

    // 3. Smooth State Interpolation + Subtle Hover Micro-Turbulence
    currentRoll += (targetRoll - currentRoll) * 0.1;
    currentPitch += (targetPitch - currentPitch) * 0.1;
    currentYaw += (targetYaw - currentYaw) * 0.1;
    currentAlt += (targetAlt - currentAlt) * 0.09;
    currentX += (targetX - currentX) * 0.08;
    currentZ += (targetZ - currentZ) * 0.08;

    const effRoll = currentRoll + gustRoll + Math.sin(time * 2.1) * 0.008;
    const effPitch = currentPitch + gustPitch + Math.cos(time * 1.7) * 0.008;
    const hoverBob = Math.sin(time * 2.6) * 0.045;

    const yPos = -1.45 + (currentAlt / 10.0) * 3.4 + hoverBob;
    const xPos = currentX + gustX;
    const zPos = currentZ + gustZ;

    droneGroup.position.set(xPos, yPos, zPos);
    droneGroup.rotation.order = 'ZYX';
    droneGroup.rotation.y = currentYaw;
    droneGroup.rotation.x = effPitch;
    droneGroup.rotation.z = -effRoll;

    // 4. Actively Stabilized 2-Axis Optical Gimbal (counter-rotates roll & pitch!)
    gimbalMount.rotation.x = -effPitch * 0.92;
    gimbalMount.rotation.z = effRoll * 0.92;

    // Aviation strobe blink (1.2 Hz double flash)
    const strobePhase = time % 1.2;
    strobeMat.color.setHex((strobePhase < 0.08 || (strobePhase > 0.16 && strobePhase < 0.24)) ? 0xffffff : 0x1e293b);

    // 5. Ground Shadow, Altitude Plumb Line & Expanding Optical Scan Ring
    groundShadow.position.x = xPos;
    groundShadow.position.z = zPos;
    const shadowScale = Math.max(0.55, 2.35 - (currentAlt / 10.0) * 1.15);
    groundShadow.scale.set(shadowScale, shadowScale, 1);
    shadowMat.opacity = Math.max(0.1, 0.42 - (currentAlt / 10.0) * 0.26);

    const pAttr = plumbLine.geometry.attributes.position;
    pAttr.setXYZ(0, xPos, GROUND_Y, zPos);
    pAttr.setXYZ(1, xPos, yPos - 0.5, zPos);
    pAttr.needsUpdate = true;
    plumbLine.computeLineDistances();

    groundScanRing.position.x = xPos;
    groundScanRing.position.z = zPos;
    const pulseScale = 0.65 + ((time * 0.75) % 1.0) * 1.25;
    groundScanRing.scale.set(pulseScale, pulseScale, 1);
    scanRingMat.opacity = Math.max(0, 0.52 * (1 - ((time * 0.75) % 1.0)));

    // 6. Live Flight Path Trail
    trailTick++;
    if (trailTick % 2 === 0) {
      for (let i = 0; i < TRAIL_LEN - 1; i++) {
        trailPositions[i * 3] = trailPositions[(i + 1) * 3];
        trailPositions[i * 3 + 1] = trailPositions[(i + 1) * 3 + 1];
        trailPositions[i * 3 + 2] = trailPositions[(i + 1) * 3 + 2];
      }
      trailPositions[(TRAIL_LEN - 1) * 3] = xPos;
      trailPositions[(TRAIL_LEN - 1) * 3 + 1] = yPos;
      trailPositions[(TRAIL_LEN - 1) * 3 + 2] = zPos;
      trailGeo.attributes.position.needsUpdate = true;
    }
    flightTrail.visible = autoPatrol || Math.abs(gustX) > 0.05 || Math.abs(gustZ) > 0.05;

    // 7. Differential 6-Rotor Thrust Mixer + 3D Thrust Vectors
    let totalThrust = 0;
    const altThrustDelta = (targetAlt - currentAlt) * 14.0;
    const baseRotorThrust = (motor4Failed ? (HOVER_THRUST_TOTAL / 5) : (HOVER_THRUST_TOTAL / 6)) + altThrustDelta;
    const rotorThrusts = new Array(N_ROTORS);

    for (let i = 0; i < N_ROTORS; i++) {
      const angle = ROTOR_ANGLES[i];
      const spin = ROTOR_SPINS[i];
      const rx = ARM_RADIUS * Math.cos(angle);
      const ry = ARM_RADIUS * Math.sin(angle);

      const dPitch = -effPitch * (rx / ARM_RADIUS) * 24.0;
      const dRoll = effRoll * (ry / ARM_RADIUS) * 24.0;
      const dYaw = spin * (targetYaw - currentYaw) * 10.0;

      let thrust = baseRotorThrust + dPitch + dRoll + dYaw;

      if (motor4Failed && i === 3) {
        thrust = 0;
      } else if (motor4Failed) {
        thrust *= 1.18;
      }

      thrust = Math.max(0, Math.min(125, thrust));
      rotorThrusts[i] = thrust;
      totalThrust += thrust;

      // Spin propellers & modulate motion blur disc
      const rpmFactor = thrust > 0 ? thrust / 60.97 : 0;
      propBlades[i].rotation.y += spin * rpmFactor * 0.78;
      propDiscs[i].material.opacity = Math.min(0.36, rpmFactor * 0.2);

      // Dynamic 3D Thrust Vector Arrow
      const vec = thrustArrows[i];
      const normLen = Math.max(0.05, (thrust / 75.0) * 1.15);
      vec.shaft.scale.set(1, normLen, 1);
      vec.head.position.y = normLen;
      vec.head.visible = thrust > 1;

      if (motor4Failed && i === 3) {
        vec.mat.color.setHex(0xf43f5e);
        vec.mat.opacity = 0.25;
        motorLedMeshes[i].mesh.material.color.setHex((Math.floor(time * 8) % 2 === 0) ? 0xf43f5e : 0x331018);
      } else if (thrust > 82) {
        vec.mat.color.setHex(0xf59e0b);
        vec.mat.opacity = 0.82;
        motorLedMeshes[i].mesh.material.color.setHex(motorLedMeshes[i].origColor);
      } else {
        vec.mat.color.setHex(0x38bdf8);
        vec.mat.opacity = 0.68;
        motorLedMeshes[i].mesh.material.color.setHex(motorLedMeshes[i].origColor);
      }

      // Update Control Deck Motor Gauges
      const barEl = document.getElementById('m-bar-' + (i + 1));
      const valEl = document.getElementById('m-val-' + (i + 1));
      if (barEl) {
        barEl.style.width = Math.min(100, (thrust / 120) * 100) + '%';
        if (motor4Failed && i === 3) barEl.style.background = '#f43f5e';
        else if (thrust > 82) barEl.style.background = '#f59e0b';
        else barEl.style.background = 'var(--accent)';
      }
      if (valEl) valEl.textContent = thrust.toFixed(1) + ' N';
    }

    // 8. Update Aerodynamic Rotor Downwash Particle Plumes
    droneGroup.updateMatrixWorld();
    droneGroup.getWorldQuaternion(quatTmp);
    rotorDownVec.set(0, -1, 0).applyQuaternion(quatTmp);

    for (let i = 0; i < TOTAL_PARTICLES; i++) {
      const meta = downwashMeta[i];
      const rThrust = rotorThrusts[meta.rotorIdx];
      const speed = (rThrust / 60.97) * 1.45;
      downwashAge[i] += delta * (speed > 0.05 ? speed : 0.15);

      if (downwashAge[i] >= 1.0) {
        downwashAge[i] -= 1.0;
        meta.ang = Math.random() * Math.PI * 2;
        meta.rad = 0.1 + Math.random() * 0.54;
      }

      const age = downwashAge[i];
      const angle = ROTOR_ANGLES[meta.rotorIdx];
      rotorWorldPos.set(ARM_RADIUS * Math.cos(angle), 0.05, ARM_RADIUS * Math.sin(angle));
      droneGroup.localToWorld(rotorWorldPos);

      if (rThrust < 1.0) {
        downwashPos[i * 3] = 999;
        downwashPos[i * 3 + 1] = 999;
        downwashPos[i * 3 + 2] = 999;
        continue;
      }

      const dropDist = age * (1.7 + (rThrust / 80) * 0.7);
      const flare = 1.0 + age * 0.65;
      let px = rotorWorldPos.x + rotorDownVec.x * dropDist + Math.cos(meta.ang + age * 3) * meta.rad * flare;
      let py = rotorWorldPos.y + rotorDownVec.y * dropDist;
      let pz = rotorWorldPos.z + rotorDownVec.z * dropDist + Math.sin(meta.ang + age * 3) * meta.rad * flare;

      // Ground-effect radial outwash clamp
      if (py < GROUND_Y + 0.06) {
        const excess = (GROUND_Y + 0.06) - py;
        py = GROUND_Y + 0.06;
        px += Math.cos(meta.ang) * excess * 1.1;
        pz += Math.sin(meta.ang) * excess * 1.1;
      }

      downwashPos[i * 3] = px;
      downwashPos[i * 3 + 1] = py;
      downwashPos[i * 3 + 2] = pz;
    }
    downwashGeo.attributes.position.needsUpdate = true;

    // 9. Smooth Damped Camera + Gentle Cinematic Idle Orbit
    if (userInteractedRecently > 0) {
      userInteractedRecently = Math.max(0, userInteractedRecently - delta);
    } else if (!isOrbiting && camPresetIdx === 0) {
      targetCamTheta += delta * 0.14;
    }

    camRadius += (targetCamRadius - camRadius) * 0.08;
    camTheta += (targetCamTheta - camTheta) * 0.08;
    camPhi += (targetCamPhi - camPhi) * 0.08;

    camLookAt.x += (xPos * 0.35 - camLookAt.x) * 0.06;
    camLookAt.y += (Math.max(-0.5, yPos * 0.35) - camLookAt.y) * 0.06;
    camLookAt.z += (zPos * 0.35 - camLookAt.z) * 0.06;

    camera.position.x = camLookAt.x + camRadius * Math.sin(camPhi) * Math.cos(camTheta);
    camera.position.y = camLookAt.y + camRadius * Math.cos(camPhi);
    camera.position.z = camLookAt.z + camRadius * Math.sin(camPhi) * Math.sin(camTheta);
    camera.lookAt(camLookAt);

    // 10. HUD Telemetry & Sparkline Updates
    const rollDeg = ((effRoll * 180) / Math.PI).toFixed(1);
    const pitchDeg = ((effPitch * 180) / Math.PI).toFixed(1);
    const yawDeg = ((((currentYaw * 180) / Math.PI) % 360) + 360) % 360;

    if (badgeRoll) badgeRoll.textContent = rollDeg + '°';
    if (badgePitch) badgePitch.textContent = pitchDeg + '°';
    if (badgeYaw) badgeYaw.textContent = yawDeg.toFixed(1) + '°';
    if (badgeAlt) badgeAlt.textContent = currentAlt.toFixed(2) + ' m';
    if (badgeThrust) badgeThrust.textContent = totalThrust.toFixed(1) + ' N';

    const powerWatts = Math.round(totalThrust * 13.8 + Math.abs(effPitch) * 260 + Math.abs(effRoll) * 220);
    if (badgePower) badgePower.textContent = powerWatts + ' W';

    if (horizonBar) {
      horizonBar.style.transform = 'rotate(' + (-rollDeg) + 'deg) translateY(' + (pitchDeg * 1.8) + 'px)';
    }
    if (horizonPitchLadder) {
      horizonPitchLadder.style.transform = 'translateY(' + (pitchDeg * 2.2) + 'px)';
    }

    drawSparkline(totalThrust);
    renderer.render(scene, camera);
  }

  // ── Responsive Resize & Visibility Lifecycle ─────────────────────
  function handleResize() {
    const newW = canvas.clientWidth;
    const newH = canvas.clientHeight;
    if (newW > 0 && newH > 0) {
      camera.aspect = newW / newH;
      camera.updateProjectionMatrix();
      renderer.setSize(newW, newH, false);
    }
  }
  window.addEventListener('resize', handleResize);

  container.addEventListener('contentvisibilityautostatechange', (e) => {
    if (e.skipped) {
      isRunning = false;
    } else if (!isRunning) {
      isRunning = true;
      clock.start();
      animate();
    }
  });

  const visObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        if (!isRunning) {
          isRunning = true;
          clock.start();
          animate();
        }
      } else {
        isRunning = false;
      }
    });
  }, { rootMargin: '150px' });
  visObserver.observe(container);

  animate();
})();
