/* 네온 스네이크 3D — Google AI Studio(Gemini API) + Three.js 3D 네온 아레나 스네이크 vs AI 봇
 * 서버 없이 브라우저에서 Gemini REST API를 직접 호출합니다(BYOK). 키가 없으면 기본 라이벌과 플레이. */
import * as THREE from "three";

const $ = (s) => document.querySelector(s);
const API = "https://generativelanguage.googleapis.com/v1beta/models/";
const Q = new URLSearchParams(location.search);
const DEMO = Q.has("demo");
const MODELS = ["gemini-4-neon", "gemini-4-carbon", "gemini-helium"];
const state = {
  lang: Q.get("lang") || localStorage.getItem("snake.lang") || "ko",
  key: localStorage.getItem("snake.key") || "",
  model: localStorage.getItem("snake.model") || "gemini-4-neon",
  sound: localStorage.getItem("snake.sound") !== "off",
};
const L = () => I18N[state.lang];
const t = (k, v = {}) => String(L()[k] ?? k).replace(/\{(\w+)\}/g, (_, x) => v[x] ?? "");
const esc = (s = "") => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const tx = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v[state.lang] ?? v.ko : v);
function toast(msg) { const el = $("#toast"); el.textContent = msg; el.classList.add("on"); clearTimeout(toast.h); toast.h = setTimeout(() => el.classList.remove("on"), 2800); }
function pop(msg) { const el = $("#pop"); el.textContent = msg; el.classList.remove("on"); void el.offsetWidth; el.classList.add("on"); }

/* ---------- Gemini ---------- */
async function gemini(text, schema, temperature = 0.9) {
  if (!state.key) throw new Error(t("needKey"));
  const body = { contents: [{ role: "user", parts: [{ text }] }], generationConfig: { temperature } };
  if (schema) Object.assign(body.generationConfig, { responseMimeType: "application/json", responseSchema: schema });
  const r = await fetch(API + encodeURIComponent(state.model) + ":generateContent", {
    method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": state.key }, body: JSON.stringify(body),
  });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error?.message || r.statusText);
  const out = j.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("") || "";
  return schema ? JSON.parse(out) : out;
}

/* ---------- 라이벌·아레나 ---------- */
const N = 40;
const DEFAULT = {
  arena: { ko: "기본 아레나 · 네 기둥", en: "Default arena · four pillars" },
  obstacles: [{ x: 11, y: 11, w: 3, h: 3 }, { x: 26, y: 11, w: 3, h: 3 }, { x: 11, y: 26, w: 3, h: 3 }, { x: 26, y: 26, w: 3, h: 3 }],
  bots: [
    { name: { ko: "볼트", en: "Volt" }, color: "#ff3df2", aggression: 0.85, greed: 0.4, caution: 0.35, style: { ko: "진로 차단형 · 머리 앞을 끊는다", en: "Cutter · slices across your path" },
      taunts: { ko: ["길 막았지롱!", "그 방향, 내가 먼저야.", "번쩍! 끝."], en: ["Lane closed!", "That way's mine.", "Zap. Done."] }, death: { ko: "으악, 과속했다…", en: "Argh, too fast…" } },
    { name: { ko: "큐브릭", en: "Qubrick" }, color: "#ffd23d", aggression: 0.3, greed: 0.95, caution: 0.5, style: { ko: "먹보형 · 먹이만 보면 직진", en: "Glutton · beelines for food" },
      taunts: { ko: ["냠냠, 고마워!", "그건 내 간식이었어.", "배부르다~"], en: ["Yum, thanks!", "That was my snack.", "So full~"] }, death: { ko: "먹이에 눈이 멀었어…", en: "Blinded by snacks…" } },
    { name: { ko: "섀도", en: "Shade" }, color: "#3d8bff", aggression: 0.45, greed: 0.45, caution: 0.95, style: { ko: "외곽 생존형 · 공간을 먼저 본다", en: "Survivor · reads open space first" },
      taunts: { ko: ["공간 계산 완료.", "넌 이미 갇혔어.", "조용히, 길게."], en: ["Space computed.", "You're already boxed in.", "Quiet and long."] }, death: { ko: "계산 착오…", en: "Miscalculated…" } },
  ],
};
const DEMO_AI = {
  arena: { ko: "네온 고속도로 교차로", en: "Neon Highway Interchange" }, demo: true,
  obstacles: [{ x: 18, y: 6, w: 4, h: 8 }, { x: 18, y: 26, w: 4, h: 8 }, { x: 6, y: 18, w: 8, h: 4 }, { x: 26, y: 18, w: 8, h: 4 }],
  bots: [
    { name: { ko: "레드라인", en: "Redline" }, color: "#ff3d5a", aggression: 0.95, greed: 0.35, caution: 0.25, style: { ko: "폭주족 리더 · 무조건 정면 돌파", en: "Gang leader · always charges head-on" },
      taunts: { ko: ["브레이크? 그게 뭔데.", "차선 변경 금지!", "다음 랩에서 보자."], en: ["Brakes? Never heard of 'em.", "No lane changes!", "See you next lap."] }, death: { ko: "엔진 과열…!", en: "Engine overheated…!" } },
    { name: { ko: "니트로", en: "Nitro" }, color: "#39ffd8", aggression: 0.55, greed: 0.85, caution: 0.45, style: { ko: "연료 수집가 · 먹이 루트를 꿰고 있다", en: "Fuel collector · knows every food route" },
      taunts: { ko: ["연료 만땅!", "그 캔은 내 거야.", "가속 준비 완료."], en: ["Tank's full!", "That can is mine.", "Ready to boost."] }, death: { ko: "연료가 떨어졌어…", en: "Out of fuel…" } },
    { name: { ko: "헤일로", en: "Halo" }, color: "#b98cff", aggression: 0.35, greed: 0.5, caution: 0.95, style: { ko: "방어 운전 · 교차로 외곽을 크게 돈다", en: "Defensive driver · loops the outer ring" },
      taunts: { ko: ["안전 운전이 최고지.", "교차로는 위험해.", "천천히, 끝까지."], en: ["Safety first.", "Intersections are dangerous.", "Slow and steady."] }, death: { ko: "사각지대였어…", en: "Blind spot…" } },
  ],
};
let roster = DEFAULT, rosterSrc = "base";

/* ---------- 사운드 ---------- */
let AC = null;
function tone(f0, f1, dur, vol = 0.1, type = "square", delay = 0) {
  if (!state.sound) return;
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    const o = AC.createOscillator(), g = AC.createGain(), t0 = AC.currentTime + delay;
    o.type = type; o.frequency.setValueAtTime(f0, t0); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(AC.destination); o.start(t0); o.stop(t0 + dur + 0.05);
  } catch { /* */ }
}
const sfx = { eat: () => tone(660, 990, 0.07, 0.06), kill: () => { tone(220, 880, 0.15, 0.1, "sawtooth"); tone(880, 1320, 0.2, 0.08, "square", 0.12); }, die: () => tone(400, 60, 0.5, 0.12, "sawtooth"), power: () => [523, 784, 1046].forEach((f, i) => tone(f, f, 0.1, 0.07, "triangle", i * 0.07)), turn: () => tone(300, 280, 0.03, 0.03) };

/* ---------- Three.js ---------- */
const canvas = $("#cv");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
const scene = new THREE.Scene();
scene.background = new THREE.Color("#03040c");
scene.fog = new THREE.Fog("#03040c", 30, 85);
const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 300);
scene.add(new THREE.AmbientLight(0x6070a0, 0.6));
const dl = new THREE.DirectionalLight(0xffffff, 0.6); dl.position.set(10, 30, 10); scene.add(dl);
const W = (x, y, h = 0) => new THREE.Vector3(x - N / 2 + 0.5, h, y - N / 2 + 0.5);
// 바닥
const floor = new THREE.Mesh(new THREE.PlaneGeometry(N, N), new THREE.MeshStandardMaterial({ color: 0x070b1d, roughness: 0.6, metalness: 0.3 }));
floor.rotation.x = -Math.PI / 2; scene.add(floor);
const grid = new THREE.GridHelper(N, N, 0x00e5ff, 0x0d3a5a); grid.position.y = 0.01; grid.material.transparent = true; grid.material.opacity = 0.35; scene.add(grid);
const outer = new THREE.GridHelper(220, 44, 0x3a2290, 0x241668); outer.position.y = -0.4; scene.add(outer);
// 벽
const wallMat = new THREE.MeshStandardMaterial({ color: 0x00e5ff, emissive: 0x00a8c0, emissiveIntensity: 1.2, transparent: true, opacity: 0.85 });
for (const [x, z, w, d] of [[0, -N / 2 - 0.25, N + 1, 0.5], [0, N / 2 + 0.25, N + 1, 0.5], [-N / 2 - 0.25, 0, 0.5, N + 1], [N / 2 + 0.25, 0, 0.5, N + 1]]) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, 1.2, d), wallMat); m.position.set(x, 0.6, z); scene.add(m);
}
let obsGroup = new THREE.Group(); scene.add(obsGroup);
const MAXSEG = 260;
const segGeo = new THREE.BoxGeometry(0.84, 0.7, 0.84), glowGeo = new THREE.BoxGeometry(1.15, 1, 1.15);
const foodMesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.28, 0), new THREE.MeshStandardMaterial({ color: 0xc8ff5a, emissive: 0x8dff3a, emissiveIntensity: 1.6 }), 80);
foodMesh.frustumCulled = false; scene.add(foodMesh);
const puMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.55), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 1 })); scene.add(puMesh);
const burst = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ size: 0.25, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
const BURST = 600; const bPos = new Float32Array(BURST * 3), bCol = new Float32Array(BURST * 3), bVel = new Float32Array(BURST * 3), bLife = new Float32Array(BURST);
burst.geometry.setAttribute("position", new THREE.BufferAttribute(bPos, 3)); burst.geometry.setAttribute("color", new THREE.BufferAttribute(bCol, 3)); scene.add(burst);
let bIdx = 0;
function explode(x, y, color, n = 60) {
  const c = new THREE.Color(color), p = W(x, y, 0.4);
  for (let k = 0; k < n; k++) { const i = bIdx++ % BURST; bPos.set([p.x, p.y, p.z], i * 3); bCol.set([c.r, c.g, c.b], i * 3); const a = Math.random() * 6.28, s = 2 + Math.random() * 6; bVel.set([Math.cos(a) * s, 2 + Math.random() * 6, Math.sin(a) * s], i * 3); bLife[i] = 1; }
}
function label(text, color) {
  const c = document.createElement("canvas"); c.width = 256; c.height = 64; const g = c.getContext("2d");
  g.font = "800 34px system-ui, sans-serif"; g.textAlign = "center"; g.shadowColor = color; g.shadowBlur = 12; g.fillStyle = "#fff"; g.fillText(text, 128, 44);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthTest: false })); s.scale.set(4, 1, 1); s.renderOrder = 10; return s;
}

/* ---------- 게임 상태 ---------- */
const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
const G = { phase: "menu", snakes: [], food: [], pu: null, puT: 0, time: 120, lives: 3, occ: new Int16Array(N * N), feedQ: [], cam: "chase", autopilot: Q.has("autopilot"), boostHeld: false, stats: { food: 0 } };
const SPAWNS = [[7, 20, 0], [32, 20, 2], [20, 7, 1], [20, 32, 3]];
let seed = 1; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

function makeSnake(i, def) {
  const mat = new THREE.MeshStandardMaterial({ color: def.color, emissive: def.color, emissiveIntensity: 0.9, roughness: 0.3 });
  const gm = new THREE.MeshBasicMaterial({ color: def.color, transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false });
  const body = new THREE.InstancedMesh(segGeo, mat, MAXSEG), glow = new THREE.InstancedMesh(glowGeo, gm, MAXSEG);
  body.count = glow.count = 0; body.frustumCulled = glow.frustumCulled = false; scene.add(body, glow);
  const head = new THREE.Mesh(new THREE.BoxGeometry(1, 0.85, 1), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: def.color, emissiveIntensity: 1.4 }));
  const eyeM = new THREE.MeshBasicMaterial({ color: 0x05060f });
  for (const s of [-0.22, 0.22]) { const e = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.16), eyeM); e.position.set(0.45, 0.2, s); head.add(e); }
  scene.add(head);
  const lab = label(def.name, def.color); scene.add(lab);
  return { i, def, name: def.name, color: def.color, body, glow, head, lab, cells: [], prev: [], dir: 0, acc: 0, grow: 0, alive: false, respawn: 0, score: 0, kills: 0, deaths: 0, maxLen: 0, boost: 0, boostCharge: 0, ghost: 0, turnQ: [], boostCost: 0 };
}
function clearSnakes() { for (const s of G.snakes) { for (const o of [s.body, s.glow, s.head, s.lab]) { scene.remove(o); } } G.snakes = []; }
function buildObstacles() {
  scene.remove(obsGroup); obsGroup = new THREE.Group(); scene.add(obsGroup);
  const m = new THREE.MeshStandardMaterial({ color: 0x1a0830, emissive: 0xff3df2, emissiveIntensity: 0.35 });
  const em = new THREE.LineBasicMaterial({ color: 0xff3df2 });
  for (const o of roster.obstacles) {
    const g = new THREE.BoxGeometry(o.w, 1.6, o.h), mesh = new THREE.Mesh(g, m), c = W(o.x + o.w / 2 - 0.5, o.y + o.h / 2 - 0.5, 0.8);
    mesh.position.copy(c); obsGroup.add(mesh);
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(g), em); edges.position.copy(c); obsGroup.add(edges);
  }
}
const isObs = (x, y) => roster.obstacles.some((o) => x >= o.x && x < o.x + o.w && y >= o.y && y < o.y + o.h);
function rebuildOcc() {
  G.occ.fill(0);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (isObs(x, y)) G.occ[y * N + x] = -1;
  for (const s of G.snakes) if (s.alive) for (const [x, y] of s.cells) G.occ[y * N + x] = s.i + 1;
}
function spawnSnake(s, k) {
  let sp = SPAWNS[k];
  // 안전한 스폰 찾기
  for (let tries = 0; tries < 30; tries++) {
    const [x, y, d] = sp; let ok = true;
    for (let j = -2; j < 6 && ok; j++) { const cx = x + DIRS[d][0] * j, cy = y + DIRS[d][1] * j; if (cx < 1 || cy < 1 || cx > N - 2 || cy > N - 2 || G.occ[cy * N + cx]) ok = false; }
    if (ok) break;
    sp = [3 + Math.floor(rnd() * (N - 6)), 3 + Math.floor(rnd() * (N - 6)), Math.floor(rnd() * 4)];
  }
  const [x, y, d] = sp;
  s.cells = []; for (let j = 0; j < 4; j++) s.cells.push([x - DIRS[d][0] * j, y - DIRS[d][1] * j]);
  s.prev = s.cells.map((c) => [...c]); s.dir = d; s.alive = true; s.grow = 0; s.acc = 0; s.ghost = 1.5; s.turnQ = [];
  rebuildOcc();
}
function placeFood(n = 1) {
  for (let k = 0; k < n; k++) for (let tries = 0; tries < 50; tries++) {
    const x = 1 + Math.floor(rnd() * (N - 2)), y = 1 + Math.floor(rnd() * (N - 2));
    if (!G.occ[y * N + x] && !G.food.some((f) => f[0] === x && f[1] === y)) { G.food.push([x, y, rnd() * 6]); break; }
  }
}

function newMatch() {
  seed = Q.has("seed") ? +Q.get("seed") : (Date.now() % 100000) + 1;
  clearSnakes(); buildObstacles();
  const me = { name: t("you"), color: "#39ff88" };
  G.snakes = [makeSnake(0, me), ...roster.bots.map((b, k) => makeSnake(k + 1, { ...b, name: tx(b.name) }))];
  G.food = []; G.pu = null; G.puT = 6; G.time = 120; G.lives = 3; G.stats = { food: 0 }; G.feedQ = []; $("#feed").innerHTML = "";
  rebuildOcc();
  G.snakes.forEach((s, k) => spawnSnake(s, k));
  placeFood(26);
  G.phase = "play"; camInit = true;
  $("#startScr").hidden = true; $("#endScr").hidden = true; $("#hud").hidden = false;
  hud();
}

/* ---------- 봇 두뇌 ---------- */
function blocked(x, y, s) {
  if (x < 0 || y < 0 || x >= N || y >= N) return true;
  const o = G.occ[y * N + x];
  if (o === -1) return true;
  if (o > 0) { if (s.ghost > 0 && o !== s.i + 1) return false; const own = G.snakes[o - 1]; const tail = own.cells[own.cells.length - 1]; if (own.grow === 0 && tail[0] === x && tail[1] === y) return false; return true; }
  return false;
}
function flood(x0, y0, s, limit = 140) {
  const seen = new Set([y0 * N + x0]), q = [[x0, y0]]; let n = 0;
  while (q.length && n < limit) { const [x, y] = q.shift(); n++; for (const [dx, dy] of DIRS) { const nx = x + dx, ny = y + dy, k = ny * N + nx; if (seen.has(k) || blocked(nx, ny, s)) continue; seen.add(k); q.push([nx, ny]); } }
  return n;
}
function think(s) {
  if (s.forceStraight > 0) { s.forceStraight--; return; }
  const p = s.def, [hx, hy] = s.cells[0];
  // 가끔 실수: 공간 계산을 건너뛴다(신중할수록 덜함)
  if (s.i > 0 && rnd() < 0.012 * (1.2 - (p.caution ?? 0.5))) s.blind = 6;
  const blind = s.blind > 0; if (blind) s.blind--;
  let best = null;
  for (const turn of [0, -1, 1]) {
    const d = (s.dir + turn + 4) % 4, nx = hx + DIRS[d][0], ny = hy + DIRS[d][1];
    if (blocked(nx, ny, s)) continue;
    const space = blind ? 0.6 : flood(nx, ny, s, 150) / 150;
    let sc = space < 0.25 ? -5 + space * 10 : (p.caution ?? 0.5) * space * 4;
    // 다른 머리 옆 칸은 위험
    for (const o of G.snakes) if (o !== s && o.alive) { const [ox, oy] = o.cells[0]; const md = Math.abs(ox - nx) + Math.abs(oy - ny); if (md <= 1) sc -= 3 * (1.2 - (p.aggression ?? 0.5)); }
    // 먹이
    let fd = 99; for (const f of G.food) fd = Math.min(fd, Math.abs(f[0] - nx) + Math.abs(f[1] - ny));
    if (G.pu) fd = Math.min(fd, Math.abs(G.pu.x - nx) + Math.abs(G.pu.y - ny) - 2);
    sc += (p.greed ?? 0.5) * (3 - Math.min(fd, 30) / 10);
    // 공격: 상대 머리 앞 2~4칸을 가로지르기
    for (const o of G.snakes) if (o !== s && o.alive) {
      const [ox, oy] = o.cells[0];
      for (let k = 2; k <= 4; k++) { const ax = ox + DIRS[o.dir][0] * k, ay = oy + DIRS[o.dir][1] * k; if (Math.abs(ax - nx) + Math.abs(ay - ny) <= 1) sc += (p.aggression ?? 0.5) * (o.i === 0 ? 2.2 : 1.4); }
    }
    sc += turn === 0 ? 0.25 : 0; sc += rnd() * 0.35;
    if (!best || sc > best.sc) best = { d, sc };
  }
  if (best) s.dir = best.d;
}

/* ---------- 이동·충돌 ---------- */
function stepSnake(s) {
  if (s.i === 0 && !G.autopilot) { if (s.turnQ.length) { s.dir = (s.dir + s.turnQ.shift() + 4) % 4; } } else think(s);
  const [hx, hy] = s.cells[0], nx = hx + DIRS[s.dir][0], ny = hy + DIRS[s.dir][1];
  s.prev = s.cells.map((c) => [...c]);
  // 충돌 판정
  let hitBy = null, dead = false;
  if (nx < 0 || ny < 0 || nx >= N || ny >= N || isObs(nx, ny)) dead = true;
  else {
    const o = G.occ[ny * N + nx];
    if (o > 0) {
      const own = G.snakes[o - 1], tail = own.cells[own.cells.length - 1], isTail = own.grow === 0 && tail[0] === nx && tail[1] === ny;
      const isHead = own.cells[0][0] === nx && own.cells[0][1] === ny;
      if (!isTail && !(s.ghost > 0 && own !== s)) { dead = true; if (own !== s) hitBy = own; if (isHead && own !== s) killSnake(own, s); }
    }
  }
  if (dead) { killSnake(s, hitBy); return; }
  s.cells.unshift([nx, ny]);
  G.occ[ny * N + nx] = s.i + 1;
  if (s.grow > 0) s.grow--; else { const tl = s.cells.pop(); if (G.occ[tl[1] * N + tl[0]] === s.i + 1) G.occ[tl[1] * N + tl[0]] = 0; s.prev.pop(); }
  // 먹이
  const fi = G.food.findIndex((f) => f[0] === nx && f[1] === ny);
  if (fi >= 0) { G.food.splice(fi, 1); s.grow += 1; s.score += 1; if (s.i === 0) { G.stats.food++; sfx.eat(); } placeFood(G.food.length < 24 ? 1 : 0); }
  if (G.pu && G.pu.x === nx && G.pu.y === ny) {
    if (G.pu.k === "boost") { s.boostCharge = 4; if (s.i === 0) toast(t("gotBoost")); } else { s.ghost = 5; if (s.i === 0) toast(t("gotGhost")); }
    if (s.i === 0) sfx.power(); G.pu = null; G.puT = 10;
  }
  s.maxLen = Math.max(s.maxLen, s.cells.length);
}
function killSnake(s, killer) {
  if (!s.alive) return;
  s.alive = false; s.deaths++; s.respawn = s.i === 0 ? 2 : 3;
  explode(s.cells[0][0], s.cells[0][1], s.color, 90);
  // 몸통 → 먹이
  s.cells.forEach((c, k) => { if (k % 2 === 0 && c[0] >= 0 && c[1] >= 0 && c[0] < N && c[1] < N) G.food.push([c[0], c[1], rnd() * 6]); });
  s.cells = []; s.prev = []; rebuildOcc();
  if (killer && killer !== s) {
    killer.kills++; killer.score += 10;
    feed(t("killFeed", { a: esc(killer.name), b: esc(s.name), c1: killer.color, c2: s.color }) + (killer.i > 0 ? ` <i>“${esc(pick(tx(killer.def.taunts)))}”</i>` : ""));
    if (killer.i === 0) { pop(t("youKill")); sfx.kill(); }
  } else feed(t("crash", { a: esc(s.name), c: s.color }) + (s.i > 0 ? ` <i>“${esc(tx(s.def.death))}”</i>` : ""));
  if (s.i === 0) { G.lives--; sfx.die(); pop(t("youDied")); if (G.lives <= 0) setTimeout(endMatch, 1200); }
  hud();
}
const pick = (a) => (Array.isArray(a) && a.length ? a[Math.floor(rnd() * a.length)] : "");
function feed(html) {
  const el = document.createElement("div"); el.innerHTML = html; $("#feed").prepend(el);
  while ($("#feed").children.length > 4) $("#feed").lastChild.remove();
  setTimeout(() => el.remove(), 6000);
}

function update(dt) {
  if (G.phase !== "play") return;
  G.time -= dt; if (G.time <= 0) { G.time = 0; endMatch(); return; }
  for (const s of G.snakes) {
    if (!s.alive) { s.respawn -= dt; if (s.respawn <= 0 && (s.i > 0 || G.lives > 0)) { spawnSnake(s, s.i); if (s.i === 0) toast(t("respawn")); } continue; }
    s.ghost = Math.max(0, s.ghost - dt);
    let speed = 8;
    const boosting = (s.i === 0 && !G.autopilot ? G.boostHeld : s.def.aggression > 0.7 && rnd() < 0.02 ? true : s.botBoost > 0) && (s.cells.length > 5 || s.boostCharge > 0);
    if (s.i > 0) { if (s.botBoost > 0) s.botBoost -= dt; else if (rnd() < dt * 0.15 * (s.def.aggression ?? 0.5)) s.botBoost = 0.8; }
    if (boosting || s.boostCharge > 0) {
      speed = 13;
      if (s.boostCharge > 0) s.boostCharge -= dt;
      else { s.boostCost += dt; if (s.boostCost > 0.5) { s.boostCost = 0; const tl = s.cells.pop(); s.prev.pop(); if (tl) { G.occ[tl[1] * N + tl[0]] = 0; } s.score = Math.max(0, s.score - 0); } }
    }
    s.speed = speed;
    s.acc += dt * speed;
    let guard = 0;
    while (s.acc >= 1 && s.alive && guard++ < 3) { s.acc -= 1; stepSnake(s); }
  }
  // 아이템
  G.puT -= dt;
  if (!G.pu && G.puT <= 0) { for (let k = 0; k < 40; k++) { const x = 3 + Math.floor(rnd() * (N - 6)), y = 3 + Math.floor(rnd() * (N - 6)); if (!G.occ[y * N + x]) { G.pu = { x, y, k: rnd() < 0.5 ? "boost" : "ghost" }; break; } } }
  while (G.food.length < 18) placeFood(1);
  hudTick();
}
function endMatch() {
  if (G.phase !== "play") return;
  G.phase = "end";
  const rows = [...G.snakes].sort((a, b) => b.score - a.score);
  const rk = rows.findIndex((s) => s.i === 0) + 1;
  $("#endTitle").textContent = t("rankN", { n: rk });
  $("#ranks").innerHTML = `<tr><th>#</th><th>${t("thName")}</th><th>${t("thScore")}</th><th>${t("thKills")}</th><th>${t("thDeaths")}</th><th>${t("thMax")}</th></tr>` +
    rows.map((s, k) => `<tr class="${s.i === 0 ? "me" : ""}"><td>${k + 1}</td><td><span style="color:${s.color}">■</span> ${esc(s.name)}</td><td>${s.score}</td><td>${s.kills}</td><td>${s.deaths}</td><td>${s.maxLen}</td></tr>`).join("");
  const me = G.snakes[0];
  $("#endKpis").innerHTML = [[t("kScore"), me.score], [t("kKills"), me.kills], [t("kMax"), me.maxLen], [t("kFood"), G.stats.food]].map(([k, v]) => `<div class="kpi"><span>${k}</span><b>${v}</b></div>`).join("");
  $("#report").className = "muted"; $("#report").innerHTML = t("reportEmpty");
  $("#endScr").hidden = false;
}

/* ---------- AI 라이벌 설계 ---------- */
const ROSTER_SCHEMA = {
  type: "OBJECT",
  properties: {
    arenaName: { type: "STRING" },
    obstacles: { type: "ARRAY", description: "40x40 격자 안의 직사각형 장애물 2~6개(합계 120칸 이하). 가장자리 3칸과 중앙선(x=20 또는 y=20) 주변 스폰 지점은 비울 것", items: { type: "OBJECT", properties: { x: { type: "INTEGER" }, y: { type: "INTEGER" }, w: { type: "INTEGER" }, h: { type: "INTEGER" } }, required: ["x", "y", "w", "h"] } },
    bots: { type: "ARRAY", description: "정확히 3마리", items: { type: "OBJECT", properties: {
      name: { type: "STRING", description: "짧은 별명(8자 이내)" }, color: { type: "STRING", description: "#RRGGBB 네온 색(초록 #39ff88 제외)" },
      aggression: { type: "NUMBER", description: "0~1 상대 진로 차단 성향" }, greed: { type: "NUMBER", description: "0~1 먹이 집착" }, caution: { type: "NUMBER", description: "0~1 빈 공간 확보 성향" },
      style: { type: "STRING", description: "플레이 스타일 한 줄" }, taunts: { type: "ARRAY", items: { type: "STRING" }, description: "킬했을 때 대사 3개(15자 이내)" }, death: { type: "STRING", description: "탈락할 때 대사" } },
      required: ["name", "color", "aggression", "greed", "caution", "style", "taunts", "death"] } },
  },
  required: ["arenaName", "obstacles", "bots"],
};
function validRoster(r) {
  const bots = (r.bots || []).slice(0, 3).map((b, k) => ({
    name: String(b.name || "BOT" + (k + 1)).slice(0, 10), color: /^#[0-9a-f]{6}$/i.test(b.color) && b.color.toLowerCase() !== "#39ff88" ? b.color : ["#ff3df2", "#ffd23d", "#3d8bff"][k],
    aggression: clamp(+b.aggression || 0.5, 0, 1), greed: clamp(+b.greed || 0.5, 0, 1), caution: clamp(+b.caution || 0.5, 0, 1),
    style: String(b.style || "").slice(0, 60), taunts: (b.taunts || []).slice(0, 4).map((s) => String(s).slice(0, 30)), death: String(b.death || "").slice(0, 30),
  }));
  while (bots.length < 3) bots.push(DEFAULT.bots[bots.length]);
  let area = 0; const obstacles = [];
  for (const o of r.obstacles || []) {
    const x = clamp(Math.round(+o.x || 0), 3, N - 5), y = clamp(Math.round(+o.y || 0), 3, N - 5), w = clamp(Math.round(+o.w || 2), 1, 10), h = clamp(Math.round(+o.h || 2), 1, 10);
    const ob = { x, y, w: Math.min(w, N - 3 - x), h: Math.min(h, N - 3 - y) };
    const hitsSpawn = SPAWNS.some(([sx, sy, d]) => { for (let j = -3; j < 7; j++) { const cx = sx + DIRS[d][0] * j, cy = sy + DIRS[d][1] * j; if (cx >= ob.x - 1 && cx < ob.x + ob.w + 1 && cy >= ob.y - 1 && cy < ob.y + ob.h + 1) return true; } return false; });
    if (hitsSpawn || area + ob.w * ob.h > 130) continue;
    area += ob.w * ob.h; obstacles.push(ob);
  }
  return { arena: String(r.arenaName || "AI Arena").slice(0, 40), obstacles: obstacles.length ? obstacles : DEFAULT.obstacles, bots };
}
async function genRoster() {
  if (DEMO) { roster = DEMO_AI; rosterSrc = "demo"; renderRoster(); toast(t("genDone", { a: tx(roster.arena) })); return; }
  if (!state.key) { toast(t("needKey")); openKey(); return; }
  const btn = $("#genBtn"); btn.disabled = true; $("#arenaTxt").textContent = t("genning");
  try {
    const theme = $("#themeIn").value.trim() || (state.lang === "ko" ? "네온 사이버 레이서" : "neon cyber racers");
    const r = await gemini(`당신은 3D 네온 스네이크 게임의 레벨 디자이너입니다. 테마 "${theme}"에 맞춰 플레이어와 겨룰 AI 봇 스네이크 3마리의 성격과 40x40 아레나 장애물을 설계하세요.
- 세 봇은 서로 확실히 다른 전략(공격성·식탐·신중함 조합)이어야 합니다.
- 스폰 지점: (7,20) (32,20) (20,7) (20,32) — 이 주변과 그 진행 방향은 비워 두세요.
- 실존 인물·브랜드 이름은 쓰지 마세요. 모든 텍스트는 ${t("lang")}로.`, ROSTER_SCHEMA, 1.0);
    roster = validRoster(r); rosterSrc = "ai"; renderRoster(); toast(t("genDone", { a: roster.arena }));
  } catch (e) { toast(`${t("fail")}: ${e.message}`); $("#arenaTxt").textContent = ""; }
  btn.disabled = false;
}
function renderRoster() {
  $("#roster").innerHTML = roster.bots.map((b) => `<div class="bot" style="color:${b.color}"><b><i style="background:${b.color}"></i><span style="color:var(--ink)">${esc(tx(b.name))}</span></b><small>${esc(tx(b.style))}</small>
    <div class="bars"><small>${t("aggression")}</small><span><i style="width:${b.aggression * 100}%"></i></span><small>${t("greed")}</small><span><i style="width:${b.greed * 100}%"></i></span><small>${t("caution")}</small><span><i style="width:${b.caution * 100}%"></i></span></div></div>`).join("");
  $("#arenaTxt").textContent = "🏟️ " + tx(roster.arena);
  $("#srcTag").textContent = rosterSrc === "ai" ? t("srcAI") : rosterSrc === "demo" ? t("srcDemoAI") : t("srcBase");
  buildObstacles(); previewArena();
}
function summary() {
  const rows = [...G.snakes].sort((a, b) => b.score - a.score);
  return { arena: tx(roster.arena), durationSec: 120, standings: rows.map((s, k) => ({ rank: k + 1, name: s.name, player: s.i === 0, score: s.score, kills: s.kills, deaths: s.deaths, maxLength: s.maxLen, style: s.i ? tx(s.def.style) : "human" })), playerFood: G.stats.food, livesLeft: G.lives };
}
async function genReport() {
  const box = $("#report"), s = summary();
  if (DEMO || !state.key) {
    if (!DEMO) { toast(t("needKey")); openKey(); return; }
    const me = s.standings.find((x) => x.player), top = s.standings[0], bestBot = [...s.standings].filter((x) => !x.player).sort((a, b) => b.kills - a.kills)[0];
    box.className = ""; box.innerHTML = esc(t("demoReport", { winner: top.name, top: top.score, rank: me.rank, kills: me.kills, max: me.maxLength, bestBot: bestBot.name })).replace(/\n/g, "<br>"); return;
  }
  $("#reportBtn").disabled = true; box.className = "muted"; box.textContent = t("reporting");
  try {
    const text = await gemini(`당신은 e스포츠 캐스터입니다. 3D 네온 스네이크 2분 경기 결과(JSON)를 ${t("lang")}로 생동감 있게 해설하세요.
형식: 마크다운 없이 짧은 문단 3개 — ① 결과 헤드라인 ② 각 봇의 스타일이 경기에 어떻게 드러났는지와 플레이어의 플레이 분석(숫자 인용) ③ 플레이어를 위한 다음 경기 전술 팁 3가지.
결과: ${JSON.stringify(s)}`, null, 0.8);
    box.className = ""; box.innerHTML = esc(text).replace(/\n/g, "<br>");
  } catch (e) { box.textContent = `${t("fail")}: ${e.message}`; }
  $("#reportBtn").disabled = false;
}

/* ---------- HUD ---------- */
function hud() {
  if (!G.snakes.length) return;
  const me = G.snakes[0];
  $("#hLen").textContent = me.cells.length || 0; $("#hScore").textContent = me.score;
  $("#hLives").textContent = "❤".repeat(Math.max(0, G.lives)) + "♡".repeat(Math.max(0, 3 - G.lives));
  const rows = [...G.snakes].sort((a, b) => b.score - a.score);
  $("#board").innerHTML = rows.map((s, k) => `<div class="r ${s.i === 0 ? "me" : ""} ${s.alive ? "" : "dead"}"><span>${k + 1}</span><i style="background:${s.color};box-shadow:0 0 6px ${s.color}"></i><span>${esc(s.name)}</span><em>${s.score}</em></div>`).join("");
}
let hudT = 0;
function hudTick() {
  const m = Math.floor(G.time / 60), s = Math.floor(G.time % 60);
  $("#hTime").textContent = `${m}:${String(s).padStart(2, "0")}`;
  hudT += 1; if (hudT % 10 === 0) hud();
  const me = G.snakes[0], pw = [];
  if (me.boostCharge > 0 || (G.boostHeld && me.alive)) pw.push(`<span style="color:#ffd23d">${t("boost")}</span>`);
  if (me.ghost > 0 && me.alive) pw.push(`<span style="color:#b98cff">${t("ghost")} ${me.ghost.toFixed(1)}</span>`);
  $("#power").innerHTML = pw.join("");
}
const mini = $("#mini"), mctx = mini.getContext("2d");
function drawMini() {
  const s = mini.width / N; mctx.fillStyle = "#050816"; mctx.fillRect(0, 0, mini.width, mini.height);
  mctx.fillStyle = "#ff3df2"; for (const o of roster.obstacles) mctx.fillRect(o.x * s, o.y * s, o.w * s, o.h * s);
  mctx.fillStyle = "#c8ff5a"; for (const f of G.food) mctx.fillRect(f[0] * s + 1, f[1] * s + 1, s - 2, s - 2);
  for (const sn of G.snakes) { if (!sn.alive) continue; mctx.fillStyle = sn.color; for (const c of sn.cells) mctx.fillRect(c[0] * s, c[1] * s, s, s); mctx.fillStyle = "#fff"; mctx.fillRect(sn.cells[0][0] * s, sn.cells[0][1] * s, s, s); }
  if (G.pu) { mctx.fillStyle = "#fff"; mctx.beginPath(); mctx.arc((G.pu.x + 0.5) * s, (G.pu.y + 0.5) * s, s, 0, 7); mctx.fill(); }
}

/* ---------- 렌더 ---------- */
const mtx = new THREE.Matrix4(), qt = new THREE.Quaternion(), sc1 = new THREE.Vector3(1, 1, 1), tmp = new THREE.Vector3();
let camInit = true, camYaw = 0, clock = 0;
const camPos = new THREE.Vector3(), camLook = new THREE.Vector3();
function drawSnakes() {
  for (const s of G.snakes) {
    if (!s.alive || !s.cells.length) { s.body.count = s.glow.count = 0; s.head.visible = s.lab.visible = false; continue; }
    const f = clamp(s.acc, 0, 1), n = Math.min(s.cells.length, MAXSEG);
    const pos = (k) => { const c = s.cells[k], p = s.prev[k] || s.prev[s.prev.length - 1] || c; return [p[0] + (c[0] - p[0]) * f, p[1] + (c[1] - p[1]) * f]; };
    const ghostA = s.ghost > 0 && Math.floor(clock * 10) % 2;
    for (let k = 1; k < n; k++) {
      const [x, y] = pos(k), w = W(x, y, 0.38), sz = 1 - (k / n) * 0.35;
      sc1.set(sz, sz, sz); mtx.compose(w, qt.identity(), sc1); s.body.setMatrixAt(k - 1, mtx); s.glow.setMatrixAt(k - 1, mtx);
    }
    s.body.count = s.glow.count = n - 1; s.body.instanceMatrix.needsUpdate = s.glow.instanceMatrix.needsUpdate = true;
    s.body.material.opacity = ghostA ? 0.4 : 1; s.body.material.transparent = s.ghost > 0;
    const [hx, hy] = pos(0); s.head.visible = s.lab.visible = true; s.head.position.copy(W(hx, hy, 0.45));
    s.head.rotation.y = -Math.atan2(DIRS[s.dir][1], DIRS[s.dir][0]);
    s.lab.position.copy(W(hx, hy, 1.9)); s.lab.visible = s.i > 0 || G.cam === "top";
  }
}
function updateCamera(dt) {
  const me = G.snakes[0];
  let target = new THREE.Vector3(), look = new THREE.Vector3();
  if (G.cam === "top" || !me?.alive) {
    const c = me?.alive ? me.head.position : new THREE.Vector3(0, 0, 0);
    target.set(c.x * 0.4, 46, c.z * 0.4 + 22); look.set(c.x * 0.4, 0, c.z * 0.4);
  } else {
    const yawT = Math.atan2(DIRS[me.dir][1], DIRS[me.dir][0]);
    let d = yawT - camYaw; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
    camYaw += d * (camInit ? 1 : 1 - Math.exp(-dt * 5));
    const h = me.head.position, ln = Math.min(me.cells.length, 30), back = 9 + ln * 0.12;
    target.set(h.x - Math.cos(camYaw) * back, 15 + ln * 0.15, h.z - Math.sin(camYaw) * back);
    look.set(h.x + Math.cos(camYaw) * 5, 0, h.z + Math.sin(camYaw) * 5);
  }
  const k = camInit ? 1 : 1 - Math.exp(-dt * 4);
  camPos.lerp(target, k); camLook.lerp(look, k); camInit = false;
  camera.position.copy(camPos); camera.lookAt(camLook);
}
function previewArena() { if (G.phase === "play") return; }
function render(dt) {
  clock += dt;
  if (G.phase === "play" || G.phase === "end") { drawSnakes(); updateCamera(dt); drawMini(); }
  else { const a = clock * 0.12; camera.position.set(Math.cos(a) * 34, 26, Math.sin(a) * 34); camera.lookAt(0, 0, 0); }
  // 먹이
  let fi = 0;
  for (const f of G.food) { if (fi >= 80) break; const w = W(f[0], f[1], 0.45 + Math.sin(clock * 3 + f[2]) * 0.12); qt.setFromEuler(new THREE.Euler(clock + f[2], clock * 1.3, 0)); sc1.set(1, 1, 1); mtx.compose(w, qt, sc1); foodMesh.setMatrixAt(fi++, mtx); }
  foodMesh.count = fi; foodMesh.instanceMatrix.needsUpdate = true;
  puMesh.visible = !!G.pu;
  if (G.pu) { puMesh.position.copy(W(G.pu.x, G.pu.y, 0.8 + Math.sin(clock * 4) * 0.2)); puMesh.rotation.y = clock * 2; const c = G.pu.k === "boost" ? 0xffd23d : 0xb98cff; puMesh.material.color.setHex(c); puMesh.material.emissive.setHex(c); }
  // 파티클
  for (let i = 0; i < BURST; i++) { if (bLife[i] <= 0) { bPos[i * 3 + 1] = -50; continue; } bLife[i] -= dt * 1.2; bVel[i * 3 + 1] -= 12 * dt; for (let a = 0; a < 3; a++) bPos[i * 3 + a] += bVel[i * 3 + a] * dt; if (bPos[i * 3 + 1] < 0.05) { bPos[i * 3 + 1] = 0.05; bVel[i * 3 + 1] *= -0.4; } }
  burst.geometry.attributes.position.needsUpdate = true;
  renderer.render(scene, camera);
}

/* ---------- 입력 ---------- */
function turn(d) { const me = G.snakes[0]; if (G.phase !== "play" || !me?.alive || G.autopilot) return; if (me.turnQ.length < 2) { me.turnQ.push(d); sfx.turn(); } }
addEventListener("keydown", (e) => {
  if (e.target.closest?.("input,select,dialog")) return;
  if (G.phase !== "play") return;
  if (["ArrowLeft", "ArrowRight", "Space", "ArrowUp", "ArrowDown"].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  if (e.code === "ArrowLeft" || e.code === "KeyA") turn(-1);
  if (e.code === "ArrowRight" || e.code === "KeyD") turn(1);
  if (e.code === "Space") G.boostHeld = true;
  if (e.code === "KeyV") { G.cam = G.cam === "top" ? "chase" : "top"; }
});
addEventListener("keyup", (e) => { if (e.code === "Space") G.boostHeld = false; });
document.querySelectorAll("#pad [data-t]").forEach((b) => b.addEventListener("pointerdown", (e) => { e.preventDefault(); turn(+b.dataset.t); }));

/* ---------- 메뉴 ---------- */
$("#startBtn").onclick = newMatch;
$("#againBtn").onclick = newMatch;
$("#menuBtn").onclick = () => { $("#endScr").hidden = true; $("#hud").hidden = true; $("#startScr").hidden = false; G.phase = "menu"; clearSnakes(); G.food = []; G.pu = null; };
$("#genBtn").onclick = genRoster;
$("#reportBtn").onclick = genReport;
function applyLang() {
  document.documentElement.lang = state.lang;
  document.querySelectorAll("[data-i18n]").forEach((el) => { el.innerHTML = t(el.dataset.i18n); });
  document.querySelectorAll("[data-i18n-ph]").forEach((el) => { el.placeholder = t(el.dataset.i18nPh); });
  $("#langBtn").textContent = state.lang === "ko" ? "EN" : "한국어";
  $("#soundBtn").textContent = state.sound ? "🔊" : "🔇";
  renderRoster();
  if (G.snakes.length) { G.snakes[0].name = t("you"); hud(); }
}
function openKey() {
  $("#keyIn").value = state.key;
  const known = MODELS.includes(state.model);
  $("#modelSel").value = known ? state.model : "custom"; $("#modelCustom").hidden = known; $("#modelCustom").value = known ? "" : state.model;
  $("#keyDlg").showModal();
}
$("#modelSel").onchange = () => { $("#modelCustom").hidden = $("#modelSel").value !== "custom"; };
$("#keyBtn").onclick = openKey;
$("#keySave").onclick = () => {
  state.key = $("#keyIn").value.trim();
  const v = $("#modelSel").value; state.model = v === "custom" ? $("#modelCustom").value.trim() || "gemini-4-neon" : v;
  localStorage.setItem("snake.key", state.key); localStorage.setItem("snake.model", state.model); toast(t("saved"));
};
$("#langBtn").onclick = () => { state.lang = state.lang === "ko" ? "en" : "ko"; localStorage.setItem("snake.lang", state.lang); applyLang(); };
$("#soundBtn").onclick = () => { state.sound = !state.sound; localStorage.setItem("snake.sound", state.sound ? "on" : "off"); applyLang(); };

function resize() {
  const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w < h ? 75 : 60; camera.updateProjectionMatrix();
  document.body.classList.toggle("touch", matchMedia("(pointer:coarse)").matches || w < 760);
}
addEventListener("resize", resize);
let last = performance.now();
function loop(ts) { const dt = Math.min(0.05, (ts - last) / 1000); last = ts; update(dt); render(dt); requestAnimationFrame(loop); }

function setupKill(bi = 1) {
  const me = G.snakes[0], b = G.snakes[bi]; if (!me?.alive || !b) return;
  const [hx, hy] = me.cells[0], d = me.dir, px = -DIRS[d][1], py = DIRS[d][0];
  me.grow += 8;
  // 봇: 내 머리 뒤 3칸 몸통을 옆에서 4칸 떨어져 향하도록
  const tx = hx - DIRS[d][0] * 2, ty = hy - DIRS[d][1] * 2, sx = clamp(tx + px * 5, 1, N - 2), sy = clamp(ty + py * 5, 1, N - 2);
  const bd = DIRS.findIndex(([dx, dy]) => dx === Math.sign(tx - sx) && dy === Math.sign(ty - sy));
  if (bd < 0) return;
  b.cells = []; for (let j = 0; j < 6; j++) b.cells.push([sx - DIRS[bd][0] * j, sy - DIRS[bd][1] * j]);
  b.prev = b.cells.map((c) => [...c]); b.dir = bd; b.alive = true; b.ghost = 0; b.forceStraight = 8; b.acc = 0; rebuildOcc();
}
window.__snake = { G, setupKill, newMatch, endMatch, genRoster, turn, set autopilot(v) { G.autopilot = v; }, get roster() { return roster; }, hud };
if (DEMO) { $("#demoBadge").hidden = false; toast(t("demoLoaded")); }
resize(); applyLang();
requestAnimationFrame(loop);
