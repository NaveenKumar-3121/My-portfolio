// ==========================================================
// PORTFOLIO - hero3d.js  (Step 2 v2: big cyberpunk background cube)
// A huge cube of small blocks fixed behind the whole page.
//  - It spins slowly, and the blocks hover in place.
//  - Page scroll turns the cube further.
//  - While you scroll, the blocks drift apart; when you stop,
//    they float back together.
// Needs Three.js (loaded in index.html before this file).
// ==========================================================
(function () {
  const container = document.getElementById("bg3d");
  if (!container) return;

  // If Three.js did not load (for example, no internet), the page still works.
  if (typeof THREE === "undefined") {
    console.warn("Three.js not loaded - 3D background skipped.");
    return;
  }

  // ---------- Settings you can play with ----------
  const isSmall = window.matchMedia("(max-width: 768px)").matches;
  const N = isSmall ? 7 : 10;          // blocks per side (phones get fewer = faster)
  const SIDE = 5;                      // size of the whole cube
  const SPACING = SIDE / N;            // distance between block centres
  const SIZE = SPACING * 0.88;         // block size (a small gap shows between blocks)
  const HOVER = 0.05;                  // how far blocks float around their spot when idle
  const MAX_SPREAD = 2.6;              // how far blocks fly apart while scrolling
  const SPIN_IDLE = 0.0035;            // slow automatic spin (radians per frame)
  const SCROLL_TURNS = 2;              // full turns the cube makes from page top to bottom
  const DIM_MIN = isSmall ? 0.22 : 0.3; // cube brightness behind sections (1 = full)
  const PALETTE = ["#9ad46a", "#b6e388", "#8b5cf6", "#a78bfa"]; // pista green and purple neon
  const ACCENT = "#c084fc";            // purple accent colour
  const ACCENT_CHANCE = 0.08;          // 8% of the blocks use the accent
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ---------- Scene, camera, renderer ----------
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: !isSmall, alpha: true }); // alpha = see-through background
  } catch (err) {
    console.warn("WebGL not available - 3D background skipped.", err);
    return;
  }
  let pixelRatio = Math.min(window.devicePixelRatio, isSmall ? 1.5 : 2);
  renderer.setPixelRatio(pixelRatio);
  container.appendChild(renderer.domElement);

  // ---------- The cyberpunk block "skin" (a small shader) ----------
  // Each block face = dark metal + faint circuit grid + moving scanline + glowing neon edges.
  const vertexShader = `
    attribute vec3 aColor;
    attribute float aPhase;
    varying vec2 vUv;
    varying vec3 vNormalV;
    varying vec3 vViewPos;
    varying vec3 vColor;
    varying float vPhase;
    void main() {
      vUv = uv;
      vColor = aColor;
      vPhase = aPhase;
      mat4 mv = modelViewMatrix * instanceMatrix;
      vec4 viewPos = mv * vec4(position, 1.0);
      vViewPos = viewPos.xyz;
      vNormalV = normalize(mat3(mv) * normal);
      gl_Position = projectionMatrix * viewPos;
    }
  `;

  const fragmentShader = `
    uniform float uTime;
    varying vec2 vUv;
    varying vec3 vNormalV;
    varying vec3 vViewPos;
    varying vec3 vColor;
    varying float vPhase;
    void main() {
      vec3 n = normalize(vNormalV);
      vec3 lightDir = normalize(vec3(0.5, 0.8, 0.6));
      float diff = max(dot(n, lightDir), 0.0);
      float rim = pow(1.0 - max(dot(n, normalize(-vViewPos)), 0.0), 2.5);

      // dark metal base
      vec3 col = vec3(0.06, 0.03, 0.12) + vec3(0.04, 0.03, 0.09) * diff;

      // faint circuit grid (3x3 cells on every face)
      vec2 g = abs(fract(vUv * 3.0) - 0.5);
      float grid = smoothstep(0.46, 0.5, max(g.x, g.y));
      col += vColor * grid * 0.12;

      // slow scanline moving over the face
      float scan = 0.5 + 0.5 * sin(vUv.y * 40.0 - uTime * 2.0 + vPhase * 6.2831);
      col += vColor * scan * 0.03;

      // glowing neon edges that pulse a little
      float e = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
      float edge = smoothstep(0.09, 0.0, e);
      float pulse = 0.65 + 0.35 * sin(uTime * 1.6 + vPhase * 6.2831);
      col += vColor * edge * 1.6 * pulse;

      // soft glow along the silhouette
      col += vColor * rim * 0.45;

      gl_FragColor = vec4(col, 1.0);
    }
  `;

  // ---------- Build the blocks ----------
  const count = N * N * N;
  const geometry = new THREE.BoxGeometry(SIZE, SIZE, SIZE);

  const home = new Float32Array(count * 3);   // where each block belongs
  const dir = new Float32Array(count * 3);    // direction it drifts when you scroll
  const spin = new Float32Array(count * 3);   // how much it tumbles when it drifts
  const mult = new Float32Array(count);       // each block drifts a different distance
  const phase = new Float32Array(count);      // random start for hovering and pulsing
  const colorArr = new Float32Array(count * 3);
  const color = new THREE.Color();
  const offset = (N - 1) / 2;

  let i = 0;
  for (let x = 0; x < N; x++) {
    for (let y = 0; y < N; y++) {
      for (let z = 0; z < N; z++) {
        const k = i * 3;
        const hx = (x - offset) * SPACING;
        const hy = (y - offset) * SPACING;
        const hz = (z - offset) * SPACING;
        home[k] = hx; home[k + 1] = hy; home[k + 2] = hz;

        // drift direction = mostly outward from the centre, with some randomness
        let dx = (hx / SIDE) * 2 + (Math.random() - 0.5) * 1.2;
        let dy = (hy / SIDE) * 2 + (Math.random() - 0.5) * 1.2;
        let dz = (hz / SIDE) * 2 + (Math.random() - 0.5) * 1.2;
        let len = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
        dir[k] = dx / len; dir[k + 1] = dy / len; dir[k + 2] = dz / len;

        spin[k] = (Math.random() - 0.5) * 6;
        spin[k + 1] = (Math.random() - 0.5) * 6;
        spin[k + 2] = (Math.random() - 0.5) * 6;
        mult[i] = 0.4 + Math.random() * 0.8;
        phase[i] = Math.random();

        const hex = Math.random() < ACCENT_CHANCE ? ACCENT : PALETTE[Math.floor(Math.random() * PALETTE.length)];
        color.set(hex);
        colorArr[k] = color.r; colorArr[k + 1] = color.g; colorArr[k + 2] = color.b;
        i++;
      }
    }
  }
  geometry.setAttribute("aColor", new THREE.InstancedBufferAttribute(colorArr, 3));
  geometry.setAttribute("aPhase", new THREE.InstancedBufferAttribute(phase, 1));

  const material = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader,
    fragmentShader,
  });
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.frustumCulled = false;
  scene.add(mesh);

  // ---------- Animation state ----------
  const dummy = new THREE.Object3D();
  let lastY = window.scrollY;
  let spread = 0;        // 0 = blocks at home, 1 = blocks fully drifted
  let idleY = 0.6;       // automatic spin angle
  let scrollRot = 0;     // extra spin that follows the page scroll (smoothed)
  let tilt = 0;          // extra tilt that follows the page scroll (smoothed)
  let running = false;
  let frameId = 0;

  // Auto quality: if the device is slow, drop to normal resolution once
  let lastFrame = 0;
  let framesSeen = 0;
  let slowFrames = 0;
  let qualityChecked = false;

  function animate() {
    if (!running) return;
    frameId = requestAnimationFrame(animate);
    const now = performance.now();
    const t = now / 1000;

    // --- check speed during the first couple of seconds ---
    if (!qualityChecked && lastFrame) {
      framesSeen++;
      if (framesSeen > 30) {                       // ignore the first 30 frames (page still loading)
        if (now - lastFrame > 34) slowFrames++;    // slower than about 30 fps
        if (framesSeen >= 120) {
          qualityChecked = true;
          if (slowFrames > 45 && pixelRatio > 1) { // slow in more than half of the frames
            pixelRatio = 1;
            renderer.setPixelRatio(1);
            resize();
          }
        }
      }
    }
    lastFrame = now;
    material.uniforms.uTime.value = t;

    // --- read the page scroll ---
    const y = window.scrollY;
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const progress = Math.min(1, Math.max(0, y / maxScroll)); // 0 at top, 1 at bottom
    const speed = Math.abs(y - lastY);                         // pixels scrolled this frame
    lastY = y;

    // Fast scroll = blocks drift apart quickly; when you stop they float back slowly
    const target = Math.min(speed / 25, 1);
    spread += (target - spread) * (target > spread ? 0.12 : 0.05);

    // --- spin the whole cube ---
    if (!reduceMotion) idleY += SPIN_IDLE;
    scrollRot += (progress * Math.PI * 2 * SCROLL_TURNS - scrollRot) * 0.06;
    tilt += (progress * 1.0 - tilt) * 0.06;
    mesh.rotation.set(0.45 + tilt, idleY + scrollRot, 0.1);

    // --- full brightness in the hero, dimmer behind the other sections ---
    const fade = Math.min(1, y / (window.innerHeight * 0.7));
    renderer.domElement.style.opacity = (1 - fade * (1 - DIM_MIN)).toFixed(3);

    // --- place every block ---
    const hov = reduceMotion ? 0 : HOVER;
    for (let b = 0; b < count; b++) {
      const k = b * 3;
      const ph = phase[b] * 6.2831;
      const drift = spread * MAX_SPREAD * mult[b];
      dummy.position.set(
        home[k] + dir[k] * drift + Math.sin(t * 0.8 + ph) * hov,
        home[k + 1] + dir[k + 1] * drift + Math.sin(t * 1.0 + ph * 0.7 + 1.3) * hov,
        home[k + 2] + dir[k + 2] * drift + Math.sin(t * 0.7 + ph * 1.3 + 2.1) * hov
      );
      const s = spread * mult[b];
      dummy.rotation.set(spin[k] * s, spin[k + 1] * s, spin[k + 2] * s);
      dummy.scale.setScalar(1 - 0.35 * s);
      dummy.updateMatrix();
      mesh.setMatrixAt(b, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;

    renderer.render(scene, camera);
  }

  // ---------- Resize: keep the cube big and nicely placed ----------
  function resize() {
    const w = container.clientWidth;
    const h = container.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false); // false = CSS controls the canvas size
    camera.aspect = w / h;
    const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const radius = 4.3 * 0.9; // half the cube's diagonal; the 0.9 makes it slightly bigger than the screen height
    camera.position.z = radius / (half * Math.min(1, camera.aspect * 1.1));
    camera.updateProjectionMatrix();
    // On wide screens, move the cube to the right so the hero text stays readable on the left
    mesh.position.x = camera.aspect > 1.1 ? half * camera.position.z * camera.aspect * 0.38 : 0;
  }
  new ResizeObserver(resize).observe(container);
  resize();

  // ---------- Save battery: pause when the tab is hidden ----------
  function update() {
    if (!document.hidden && !running) {
      running = true;
      lastFrame = 0;  // forget the old time so a hidden tab is not counted as slow
      animate();
    } else if (document.hidden && running) {
      running = false;
      cancelAnimationFrame(frameId);
    }
  }
  document.addEventListener("visibilitychange", update);
  update();
})();