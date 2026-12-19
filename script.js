
const container = document.getElementById("universe");

if (!window.THREE) {
  container.innerHTML =
    '<div style="color:white;text-align:center;padding:40px">Для запуска нужна интернет-связь. Обнови страницу.</div>';
  throw new Error("Three.js не загрузился");
}

const THREE = window.THREE;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x020008);

const camera = new THREE.PerspectiveCamera(
  45,
  window.innerWidth / window.innerHeight,
  0.1,
  100
);

camera.position.set(0, 0, 6.2);

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  alpha: false,
  powerPreference: "high-performance"
});

renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);

container.appendChild(renderer.domElement);

// =================================
// КОСМИЧЕСКИЙ ФОН
// =================================

const starGeometry = new THREE.BufferGeometry();
const starCount = 900;
const starPositions = new Float32Array(starCount * 3);
const starSizes = new Float32Array(starCount);

for (let i = 0; i < starCount; i++) {
  starPositions[i * 3] = (Math.random() - 0.5) * 18;
  starPositions[i * 3 + 1] = (Math.random() - 0.5) * 12;
  starPositions[i * 3 + 2] = -Math.random() * 8 - 2;
  starSizes[i] = Math.random() * 1.5 + 0.4;
}

starGeometry.setAttribute(
  "position",
  new THREE.BufferAttribute(starPositions, 3)
);

starGeometry.setAttribute(
  "size",
  new THREE.BufferAttribute(starSizes, 1)
);

const starMaterial = new THREE.PointsMaterial({
  color: 0xd8b9ff,
  size: 0.025,
  transparent: true,
  opacity: 0.75,
  sizeAttenuation: true
});

const stars = new THREE.Points(starGeometry, starMaterial);
scene.add(stars);

// =================================
// ГЕНЕРАЦИЯ СЕРДЦА
// =================================

const mobile = window.innerWidth < 600;
const COUNT = mobile ? 2800 : 4800;

const positions = new Float32Array(COUNT * 3);
const starts = new Float32Array(COUNT * 3);
const sizes = new Float32Array(COUNT);
const colors = new Float32Array(COUNT * 3);
const phases = new Float32Array(COUNT);

const pink = new THREE.Color(0xff319c);
const white = new THREE.Color(0xffe5f5);
const purple = new THREE.Color(0xb92aff);

function heartInside(x, y) {
  const a = x * x + y * y - 1;
  return a * a * a - x * x * y * y * y <= 0;
}

function createHeart() {
  let created = 0;
  let attempts = 0;

  while (created < COUNT && attempts < COUNT * 30) {
    attempts++;

    const x = (Math.random() * 2.5) - 1.25;
    const y = (Math.random() * 2.5) - 1.25;

    if (!heartInside(x, y)) continue;

    const i = created * 3;

    // Конечная форма сердца
    positions[i] = x * 1.35;
    positions[i + 1] = y * 1.35;
    positions[i + 2] = (Math.random() - 0.5) * 0.48;

    // Начальное хаотичное положение
    starts[i] = (Math.random() - 0.5) * 8;
    starts[i + 1] = (Math.random() - 0.5) * 7;
    starts[i + 2] = (Math.random() - 0.5) * 5;

    sizes[created] = 1.3 + Math.random() * 2.3;
    phases[created] = Math.random() * Math.PI * 2;

    const colorRandom = Math.random();
    let color;

    if (colorRandom > 0.91) {
      color = white;
    } else if (colorRandom > 0.72) {
      color = purple;
    } else {
      color = pink;
    }

    colors[i] = color.r;
    colors[i + 1] = color.g;
    colors[i + 2] = color.b;

    created++;
  }
}

createHeart();

// =================================
// SHADER — СБОРКА И СВЕЧЕНИЕ
// =================================

const geometry = new THREE.BufferGeometry();

geometry.setAttribute(
  "position",
  new THREE.BufferAttribute(starts, 3)
);

geometry.setAttribute(
  "aStart",
  new THREE.BufferAttribute(starts, 3)
);

geometry.setAttribute(
  "aTarget",
  new THREE.BufferAttribute(positions, 3)
);

geometry.setAttribute(
  "aSize",
  new THREE.BufferAttribute(sizes, 1)
);

geometry.setAttribute(
  "aColor",
  new THREE.BufferAttribute(colors, 3)
);

geometry.setAttribute(
  "aPhase",
  new THREE.BufferAttribute(phases, 1)
);

const uniforms = {
  uTime: { value: 0 },
  uProgress: { value: 0 },
  uBeat: { value: 0 },
  uRotation: { value: 0 }
};

const vertexShader = `
uniform float uTime;
uniform float uProgress;
uniform float uBeat;
uniform float uRotation;

attribute vec3 aStart;
attribute vec3 aTarget;
attribute float aSize;
attribute vec3 aColor;
attribute float aPhase;

varying vec3 vColor;
varying float vAlpha;

void main() {
  float progress = smoothstep(0.0, 1.0, uProgress);

  vec3 pos = mix(aStart, aTarget, progress);

  // Движение частиц внутри сердца
  float movement = progress;

  pos.x += sin(uTime * 1.2 + aPhase) * 0.012 * movement;
  pos.y += cos(uTime * 1.1 + aPhase) * 0.012 * movement;
  pos.z += sin(uTime * 0.9 + aPhase) * 0.015 * movement;

  // Лёгкое сердцебиение
  float beatScale = 1.0 + uBeat * 0.025;
  pos *= beatScale;

  // 3D-вращение вокруг вертикальной оси
  float angle = uRotation;

  float c = cos(angle);
  float s = sin(angle);

  vec3 rotated;

  rotated.x = pos.x * c - pos.z * s;
  rotated.y = pos.y;
  rotated.z = pos.x * s + pos.z * c;

  vec4 mvPosition = modelViewMatrix * vec4(rotated, 1.0);

  gl_Position = projectionMatrix * mvPosition;

  gl_PointSize = aSize * (230.0 / -mvPosition.z);

  gl_PointSize = clamp(gl_PointSize, 1.0, 7.0);

  vColor = aColor;

  vAlpha = progress * (0.76 + uBeat * 0.24);
}
`;

const fragmentShader = `
varying vec3 vColor;
varying float vAlpha;

void main() {
  vec2 uv = gl_PointCoord - vec2(0.5);

  float d = length(uv);

  if (d > 0.5) discard;

  // Мягкий светящийся ореол
  float glow = exp(-d * 12.0);

  // Яркое ядро
  float core = smoothstep(0.22, 0.02, d);

  vec3 color = vColor * (glow * 0.9 + core * 1.7);

  float alpha = (glow * 0.55 + core) * vAlpha;

  gl_FragColor = vec4(color, alpha);
}
`;

const material = new THREE.ShaderMaterial({
  uniforms,
  vertexShader,
  fragmentShader,
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending
});

const heart = new THREE.Points(geometry, material);
scene.add(heart);

// =================================
// СЕРДЦЕБИЕНИЕ
// =================================

function heartbeat(time) {
  const cycle = (time % 0.83) / 0.83;

  const first = Math.exp(
    -Math.pow((cycle - 0.08) / 0.045, 2)
  );

  const second = Math.exp(
    -Math.pow((cycle - 0.29) / 0.055, 2)
  );

  return Math.min(1, first + second * 0.72);
}

// =================================
// ГЛАВНАЯ АНИМАЦИЯ
// =================================

const clock = new THREE.Clock();

let elapsed = 0;

function animate() {
  requestAnimationFrame(animate);

  const delta = Math.min(clock.getDelta(), 0.04);
  elapsed += delta;

  // Первые 4 секунды — сборка сердца
  const progress = Math.min(elapsed / 4, 1);

  uniforms.uTime.value = elapsed;
  uniforms.uProgress.value = progress;

  // Двойное сердцебиение
  uniforms.uBeat.value = heartbeat(elapsed);

  // После сборки начинается вращение
  if (progress >= 1) {
    uniforms.uRotation.value = (elapsed - 4) * 0.45;
  }

  // Звёзды остаются на фоне
  stars.rotation.y = Math.sin(elapsed * 0.04) * 0.015;

  renderer.render(scene, camera);
}

animate();

// =================================
// АДАПТАЦИЯ ПОД ЭКРАН
// =================================

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();

  renderer.setPixelRatio(
    Math.min(window.devicePixelRatio, 1.5)
  );

  renderer.setSize(
    window.innerWidth,
    window.innerHeight
  );
});
