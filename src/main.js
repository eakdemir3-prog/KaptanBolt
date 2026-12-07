// Kaptan Bolt 2 — Yeşil Vadi (20 bölüm, 2.5D platform)
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { loadRobotModel } from './game/robotModel.js';
import { makeRobot, SKINS } from './game/robot.js';
import { buildLevel, updateRafts } from './level.js';
import { LEVELS } from './levels.js';
import { rideBoard, rideStep, rideReset, P, stepPlayer, moveX, newPlayer, coinHit, applyFields } from './physics.js';
import { THEME, THEMES, applyTheme, makeSpore, makeCrumble, makeQuicksand, makeStorm, makeIce, makeIcicle, makeBelt, makeLaser, buildWorld, backdrop, seed, makeCoin, makeSpring, makePost, setPost, makeBeam, makePortal, makeCage2D, makeSprite, ASPECT, makeBridge, makeRaft, makeRail, makeThorns, makeTunnel, makeUnder, makeUnderKit, makeCorridor, makeCaveMouth, makeZone, makeHillPiece, makeMound, makeJungleInside, tunnelKit, makeArtInside, makeArtHill, makeCrystalGate, animUnder, glowSprite, makeBarrier, REVEAL, DEPTH, makeCrackBlock, makeChest, makeButton, makeDoor, makeLever, makeKey, makeStone, makeOrderSign, textTex } from './world.js';
import { hasChest } from './extras.js';
import { sfx, unlockAudio } from './audio.js';
import { clone as skClone } from 'three/addons/utils/SkeletonUtils.js';
import { makeWalker, kralRig } from './rigwalk.js';
import { makeTeleport, updateTeleport } from './teleport.js';
const TPV = +((location.hash.match(/tp=(\d)/) || [])[1] || 0);

const $ = (id) => document.getElementById(id);
const renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true, powerPreference: 'high-performance' });
renderer.localClippingEnabled = true; // yeraltına giren düşmanların toprak altı görünmesin
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x7cc8ff);
scene.fog = new THREE.Fog(THEME.fog, 30, 95);
const camera = new THREE.PerspectiveCamera(36, 16 / 9, 0.1, 400);
const hemi = new THREE.HemisphereLight(...THEME.hemi); scene.add(hemi); // güçlü ortam ışığı: gölgeler yumuşak
const sun = new THREE.DirectionalLight(...THEME.sun);
sun.position.set(6, 18, 12); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 12, bottom: -8, near: 1, far: 60 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.02; sun.shadow.radius = 4;
scene.add(sun, sun.target);
for (const l of scene.children) if (l.isLight) l.layers.enableAll();
sun.shadow.camera.layers.enableAll();
renderer.autoClear = false;
let BD = null; // arka plan katmanları
/** Dünya değişince doku, sis, ışık ve arka plan değişir */
function setWorldTheme(w) {
  if (!applyTheme(w) && BD) return;
  const T = THEME; scene.fog.color.setHex(T.fog);
  hemi.color.setHex(T.hemi[0]); hemi.groundColor.setHex(T.hemi[1]); hemi.intensity = T.hemi[2];
  sun.color.setHex(T.sun[0]); sun.intensity = T.sun[1];
  if (BD) scene.remove(BD.group);
  BD = backdrop(scene, 400);
}
const FORCE_W = +((location.hash.match(/theme=(\d)/) || [])[1] || 0); // önizleme: #theme=3
const worldOf = (n) => Math.ceil(n / 20);
/** Görsel tema: kale bölümleri (131–140) metal kale teması kullanır */
const themeOf = (n) => FORCE_W || (n > 130 && n <= 140 ? 8 : worldOf(n));
const WORLDS = [null,
  { name: 'Yeşil Vadi', icon: '🌿', tip: 'Böceklerin üstüne zıpla, kirpiden ve dikenlerden uzak dur!' },
  { name: 'Mantar Ormanı', icon: '🍄', tip: 'Mantarcıkların üstüne zıpla; salyangozu önce şimşekle vur!' },
  { name: 'Güneş Kanyonu', icon: '🏜️', tip: 'Akrebin üstüne zıpla; yılan kumdan çıkınca önce şimşekle vur!' },
  { name: 'Buzul Dağları', icon: '❄️', tip: 'Buz böceğinin üstüne zıpla; yetiyi önce şimşekle vur, kartoplarından kaç!' },
  { name: 'Volkan Adası', icon: '🌋', tip: 'Ateş yarasasına şimşek işlemez, üstüne zıpla; lavdan uzak dur!' },
  { name: 'Kristal Mağaralar', icon: '💎', tip: 'Örümceğin üstüne zıpla; köstebek yerden çıkınca önce şimşekle vur!' },
  { name: 'Bulut Kalesi', icon: '☁️', tip: 'Drone\'un üstüne zıpla; askerin kalkanını önce şimşekle kır!' },
];
const LAST = LEVELS.length;
// düşman kuralları (görünüme göre)
const SHELL = new Set(['salyangoz', 'lavsalyangoz', 'asker']); // üstüne basınca seker; önce şimşek
const HIDE = new Set(['yilan', 'kostebek']);                    // yerden çıkar/batar
const FLY = new Set(['atesyarasa', 'drone']);                    // havada süzülür, yaklaşınca dalış yapar
const FIREPROOF = new Set(['atesyarasa']);
const ROBOT = new Set(['asker', 'drone']);                        // ölünce vida/parça saçar                       // şimşek işlemez, ezilir
const lvLabel = (n) => `${worldOf(n)}-${n - (worldOf(n) - 1) * 20}`;
const ACTOR = 1; // karakter katmanı: zeminden sonra, derinlik temizlenerek çizilir
const toActor = (o) => { o.traverse((c) => c.layers.set(ACTOR)); return o; };
function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false); camera.aspect = w / h;
  camera.fov = w / h < 1.6 ? 42 : 36; camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize); resize();

// ---------- Modeller ----------
const gl = new GLTFLoader(); gl.setMeshoptDecoder(MeshoptDecoder);
const MODELS = {};
const SPEC = {
  bocek: { size: 1.25, fit: 'w', yaw: Math.PI / 2 },
  kirpi: { size: 1.3, fit: 'w', yaw: Math.PI / 2 },
  mantarcik: { size: 1.25, fit: 'h', yaw: Math.PI / 2, skin: true, face: 0.55, matte: true, h: 1.1 },
  kral: { size: 3.3, fit: 'h', yaw: Math.PI / 2, skin: true, face: 0.5, matte: true, anims: true },
  salyangoz: { size: 1.35, fit: 'w', yaw: Math.PI / 2, face: 0.35, matte: true },
  kus: { size: 0.85, fit: 'h', yaw: 0.35 },
  tilki: { size: 0.9, fit: 'h', yaw: 0.35 + Math.PI / 4 },
  maymun: { size: 0.95, fit: 'h', yaw: 0.35 },
  sincap: { size: 0.9, fit: 'h', yaw: 0.35 },
  tavsan: { size: 0.95, fit: 'h', yaw: 0.35 },
  geyik: { size: 1.0, fit: 'w', yaw: 0.35 },
  fennek: { size: 0.95, fit: 'h', yaw: 0.35 },
  deve: { size: 1.0, fit: 'h', yaw: 0.35 + Math.PI / 4 },
  kertenkele: { size: 0.95, fit: 'h', yaw: 0.35 },
  yilan: { size: 1.55, fit: 'h', yaw: Math.PI / 2, face: 0.45, matte: true, h: 1.15 },
  akrep: { size: 1.35, fit: 'w', yaw: Math.PI / 2, skin: true, face: 0.35, matte: true, h: 0.85 },
  penguen: { size: 0.95, fit: 'h', yaw: 0.35 },
  fok: { size: 1.0, fit: 'w', yaw: 0.35 },
  kutuptilki: { size: 0.95, fit: 'h', yaw: 0.35 },
  buzbocek: { size: 1.25, fit: 'w', yaw: Math.PI / 2, face: 0.4, matte: true, h: 0.85 },
  yeti: { size: 1.6, fit: 'h', yaw: Math.PI / 2, skin: true, face: 0.55, matte: true, h: 1.25 },
  papagan: { size: 0.95, fit: 'h', yaw: 0.35 },
  kaplumbaga: { size: 1.0, fit: 'w', yaw: 0.35 },
  kirmizipanda: { size: 1.0, fit: 'w', yaw: 0.35 },
  yarasayavru: { size: 0.95, fit: 'h', yaw: 0.35 },
  aksolotl: { size: 1.0, fit: 'w', yaw: 0.35 },
  armadillo: { size: 1.0, fit: 'w', yaw: 0.35 },
  kartal: { size: 1.0, fit: 'h', yaw: 0.35 },
  kugu: { size: 1.0, fit: 'h', yaw: 0.35 },
  alpaka: { size: 1.0, fit: 'h', yaw: 0.35 },
  lavsalyangoz: { size: 1.35, fit: 'w', yaw: Math.PI / 2, face: 0.35, matte: true },
  atesyarasa: { size: 1.5, fit: 'w', yaw: 0, matte: true, h: 0.8 },
  kristalorumcek: { size: 1.3, fit: 'w', yaw: Math.PI / 2, face: 0.4, matte: true, h: 0.8 },
  kostebek: { size: 1.3, fit: 'h', yaw: Math.PI / 2, face: 0.5, matte: true, h: 1.15 },
  drone: { size: 1.2, fit: 'w', yaw: 0, matte: true, h: 0.8 },
  asker: { size: 1.55, fit: 'h', yaw: Math.PI / 2, skin: true, face: 0.55, matte: true, h: 1.4 },
  lavejderi: { size: 3.6, fit: 'h', yaw: Math.PI / 2, skin: true, face: 0.5, matte: true },
  kristaldev: { size: 3.5, fit: 'h', yaw: Math.PI / 2, skin: true, face: 0.5, matte: true },
  amiral_rig: { size: 3.7, fit: 'h', yaw: Math.PI / 2, skin: true, face: 0.5, matte: true },
  golem: { size: 3.4, fit: 'h', yaw: Math.PI / 2, skin: true, face: 0.5, matte: true },
  devakrep: { size: 1.3, fit: 'w', yaw: Math.PI / 2, skin: true, matte: true },
  cage: { size: 2.2, fit: 'w', yaw: 0 },
  ship: { size: 4.6, fit: 'w', yaw: -0.25 },
};
function loadModel(n) {
  return new Promise((ok) => gl.load(`models/${n}.glb`, (g) => {
    const sp = SPEC[n], m = g.scene, wrap = new THREE.Group();
    m.rotation.y = sp.yaw; wrap.add(m); wrap.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(wrap), sz = b.getSize(new THREE.Vector3());
    const s = sp.size / (sp.fit === 'h' ? sz.y : Math.max(sz.x, sz.z));
    wrap.scale.setScalar(s); const c = b.getCenter(new THREE.Vector3());
    wrap.position.set(-c.x * s, -b.min.y * s, -c.z * s);
    m.traverse((o) => { if (o.isMesh) { o.geometry.userData.shared = true; o.castShadow = true; o.receiveShadow = true; if (o.material) { o.material.roughness = Math.max(0.45, o.material.roughness ?? 0.6); if (sp.matte) { o.material.metalness = Math.min(0.15, o.material.metalness ?? 0); o.receiveShadow = false; o.material.emissiveMap = o.material.map; o.material.emissive = new THREE.Color(0x8a8a8a); } } } });
    const holder = new THREE.Group(); holder.add(wrap); MODELS[n] = holder;
    // Meshy animasyonları: gövde/boyun/kafa izleri atılır (gövde tek omurga sanılıp eğiliyor); kollar ve bacaklar kalır
    if (sp.anims) holder.userData.clips = g.animations.map((c) => { const k = c.clone(); k.tracks = k.tracks.filter((t) => !/Spine|Neck|Head|Hips/.test(t.name)); return k; });
    ok();
  }, undefined, () => ok()));
}
const cloneM = (n) => (MODELS[n] ? (n === 'bocek' || n === 'kirpi' || SPEC[n]?.skin ? skClone(MODELS[n]) : MODELS[n].clone(true)) : new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.8, 0.8), new THREE.MeshStandardMaterial({ color: 0xff00ff })));

// ---------- Kayıt ----------
const SAVE_KEY = 'kb2.save';
let save = { unlocked: 1, best: {} };
try { const s = JSON.parse(localStorage.getItem(SAVE_KEY)); if (s && s.best) save = s; } catch { /* yok */ }
// TEST SÜRÜMÜ: bütün bölümler açık (yayın öncesi false yapılacak)
const TEST_UNLOCK = true;
if (TEST_UNLOCK || /unlock/.test(location.hash)) save.unlocked = LEVELS.length;
const store = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch { /* yok */ } };

// ---------- Oyun durumu ----------
const G = { t: 0, state: 'load', n: 1, coins: 0, coinsTotal: 0, cages: 0, hearts: 3, cp: null, inv: 0, star: false, won: false, end: 0 };
let L = null, player = null, levelRoot = null;
const ents = { lasers: [], lights: [], chase: null, icicles: [], iceb: [], crumbles: [], storms: [], spores: [], sballs: [], shots: [], glove: null, coins: [], enemies: [], cages: [], springs: [], posts: [], parts: [], crates: [], hearts: [], rafts: [], signs: [], star: null, end: null, boss: null, ship: null, flying: [], spikes: [], pets: [] };
const input = { left: false, right: false, jump: false, jumpPressed: false, fire: false };
const BOLT_S = 1.12 * 1.2;
let bolt, anim;

function clearLevel() {
  if (levelRoot) { scene.remove(levelRoot); levelRoot.traverse((o) => { if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose?.(); }); }
  for (const k of Object.keys(ents)) ents[k] = Array.isArray(ents[k]) ? [] : null;
  levelRoot = new THREE.Group(); scene.add(levelRoot);
  bossBar(null);
}
const add = (o) => { levelRoot.add(o); return o; };

function loadLevel(n) {
  setWorldTheme(themeOf(n));
  clearLevel(); seed(n);
  G.n = n; L = buildLevel(n);
  { const cols = L.cols.map((c, x) => L.vis[x] ?? c); // yeraltı geçitleri dışarıdan sıradan zemin görünür
    if (THEME.n <= 7) for (const z of L.zones) for (let x = z.x0 - 2; x < z.x1 + 2; x++) cols[x] = 0; // orman tüneli: içi tamamen çizimle (taş yol dahil)
    buildWorld(levelRoot, L.vis.length || L.zones.length ? { ...L, cols } : L); }
  for (const c of L.coins) { const m = add(makeCoin()); m.position.set(c.x, c.y, 0); ents.coins.push({ ...c, m, taken: false, ph: Math.random() * 6 }); }
  G.coinsTotal = L.coins.length + L.crates.size * 3;
  for (const e of L.enemies) {
    const holder = add(new THREE.Group()); const look = THEME.enemy?.[e.type] || e.type, em = cloneM(look); holder.add(em); toActor(holder);
    let ball = null;
    if (e.type === 'kirpi' && look !== 'kirpi') { ball = new THREE.Group(); ball.position.y = 0.5; ball.visible = false; holder.add(ball); const ring = new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.06, 8, 32), new THREE.MeshBasicMaterial({ color: 0xffd23a, toneMapped: false })); ball.add(ring); toActor(ring); ball.userData.ring = ring;
      const st = new THREE.Group(); for (let i = 0; i < 3; i++) { const s2 = makeSprite('star', 0.32, ASPECT.star); s2.position.set(Math.cos(i * 2.1) * 0.55, 0, Math.sin(i * 2.1) * 0.55); st.add(s2); } st.position.y = 0.7; ball.add(st); toActor(st); ball.userData.stars = st; }
    if (e.type === 'kirpi' && look === 'kirpi') { ball = new THREE.Mesh(new THREE.SphereGeometry(0.62, 20, 14), new THREE.MeshStandardMaterial({ color: 0x8a5a3a, roughness: 0.7 })); ball.position.y = 0.55; ball.scale.set(1.15, 0.95, 1); ball.visible = false; ball.castShadow = true; holder.add(ball); toActor(ball); const ring = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.06, 8, 32), new THREE.MeshBasicMaterial({ color: 0xffd23a, toneMapped: false })); ring.position.y = 0.55; ball.add(ring); ball.userData.ring = ring; }
    ball = null; // dönüşen top yok: düşman kendi şekliyle sersemler
    const emats = []; em.traverse((o) => { if (o.isMesh && o.material) { o.material = Array.isArray(o.material) ? o.material.map((q) => q.clone()) : o.material.clone(); for (const q of [].concat(o.material)) emats.push({ m: q, c: q.color ? q.color.clone() : null }); } });
    let hole = null, clip = null;
    let holes = null, bump = null;
    if (HIDE.has(look)) { // devriye yolunun iki ucunda sabit iki yuva; toprağın altından birinden öbürüne geçer
      clip = new THREE.Plane(new THREE.Vector3(0, 1, 0), -(e.t + 0.01)); for (const q of emats) q.m.clippingPlanes = [clip];
      const a = e.x0 + 0.9, b2 = e.x1 - 0.9, xs = b2 - a >= 2 ? [a, b2] : [(e.x0 + e.x1) / 2];
      holes = xs.map((x) => { const m = add(makeHole(THEME.n)); m.position.set(x, e.t, 0); return { x, m }; }); hole = holes[0].m; e.x = xs[0];
      bump = add(makeBump(THEME.n)); bump.visible = false; }
    ents.enemies.push({ emats, hole, holes, bump, hi: 0, hs: 'out', ht: Math.random() * 2, clip, ball, look, face: SPEC[look]?.face || 0, walker: makeWalker(em, look), type: e.type, x0: e.x0, x1: e.x1, x: e.x, y: e.t, vx: e.type === 'kirpi' ? -0.75 : -1.05, w: e.type === 'kirpi' ? 1.1 : 1.05, h: SPEC[look]?.h || (e.type === 'kirpi' ? 0.95 : 0.8), m: holder, alive: true, squash: 0, ph: Math.random() * 6 });
  }
  for (const c of L.cages) {
    const pl = L.plats.find((q) => c.x > q.x - 0.5 && c.x < q.x + q.w + 0.5 && Math.abs(c.y - (q.y + 1)) < 0.3); // yüzen ada: kafes adanın ortasına, taşmasın
    if (pl) { c.x = pl.x + pl.w / 2; } const g = add(makeCage2D()); g.position.set(c.x, c.y, 0); if (pl) g.scale.setScalar(Math.min(1, (pl.w + 0.2) / 2.25));
    const a = cloneM(THEME.animal?.[c.animal] || c.animal); a.position.set(0, 0.3, -0.02); a.scale.multiplyScalar(0.8); g.add(a);
    ents.cages.push({ x: c.x, y: c.y, kind: c.animal, m: g, animal: a, open: false, t: 0 });
  }
  for (const s of L.springs) { const m = add(makeSpring(s.kind)); m.position.set(s.x, s.y - 0.05, 0); ents.springs.push({ ...s, src: s, m, t: 1 }); }
  for (const c of L.crumbles) { const m = add(makeCrumble(c.w)); m.position.set(c.x, c.y, 0); ents.crumbles.push({ c, m, t: 0, st: 'ok' }); }
  for (const z of L.belts) { const m = add(makeBelt(z.x1 - z.x0, z.dir)); m.position.set(z.x0, z.y, 0); }
  G.ride = null; ents.rides = []; G.key = false; G.chest = false; G.opened = new Set(); G.laserOff = {}; G.pz = {};
  ents.unders = L.unders.map((u) => { const k = add(makeUnderKit(L, u, G.n * 977 + u.x0)); return { ...u, a: 0, glows: k.userData.glows, kit: k }; }); REVEAL.p.set(0, 0, 0, 0);
  for (const u of L.unders) if (!L.iceb.has(`${u.enter},${u.yTop - 2}`)) { const c = add(makeSprite(`kb/crack${THEME.n >= 7 ? 7 : THEME.n}`, 0.55, 1)); c.material = c.material.clone(); c.material.transparent = true; c.material.opacity = 0.35; c.position.set(u.enter + 0.45, u.yTop - 1.9, DEPTH / 2 + 0.03); const eu = ents.unders.find((q) => q.x0 === u.x0); if (eu) eu.crack = c; } // ince ipucu: küçük soluk çatlak
  ents.corr = []; if (G.zone) setZoneLook(null); G.zone = null; G.warp = null; $('flash').style.opacity = '0';
  if ([1, 2, 3, 4, 5, 7].includes(THEME.n)) { ents.mouths = []; for (const c of L.cliffs) { // orman: onaylı referanslardan tek parça tepe + kemer (giriş: tepe sağda; çıkış: aynası)
      c.camIn = c.x0 - 3.51; c.camOut = c.x1 + 3.51; const m = add(makeHillPiece(c.y, c.camIn, 1, THEME.n)); const out = c.finish ? null : add(makeHillPiece(c.y, c.camOut, -1, THEME.n));
      if (c.lock) m.userData.setLocked(true); const q = { c, hill: m, rise: -1, out }; q.m = { userData: { unlock: () => { q.rise = 0; } } }; ents.mouths.push(q); } }
  else if (THEME.n === 6) { ents.mouths = []; for (const c of L.cliffs) { // dünya dağı: giriş tepesi + aynası, iki eteğinde kemer (kristal: asansör/portal/kuyu)
      const m = add(THEME.n === 6 ? makeCrystalGate(c, tunnelKit(G.n), c.lock) : makeArtHill(c, THEME.n, c.lock)); if (c.lock) m.userData.setLocked(true); const q = { c, hill: m, rise: -1, out: null, full: true }; q.m = { userData: { unlock: () => { q.rise = 0; } } }; ents.mouths.push(q); } }
  else ents.mouths = L.cliffs.map((c) => { const jg = false;
    // Orman: giriş tepesinin düz sağ kenarı = yolun sonu (kamera ötesini göstermez); çıkış tepesi ayrı bir yerden başlıyormuş gibi (sol kenar = kamera sınırı)
    if (jg) { const W = 6.2 * (651 / 531) * 0.85; c.R = c.x0 + W * 0.56 - 0.04; c.Lx = c.x1 + 0.6 - W * 0.56; }
    const m = add(makeCaveMouth(jg ? c.R : c.x0 - 0.15, c.y, 1, c.lock)); const out = c.finish ? null : add(makeCaveMouth(jg ? c.Lx : c.x1 + 0.15, c.y, -1, null)); return { c, m, out }; });
  ents.zones = L.zones.map((z) => { const kit = tunnelKit(G.n); z.light = kit === 'k2'; const k = add(kit === 'zone' ? makeZone(L, z) : kit ? makeArtInside(z, kit) : makeJungleInside(z)); return { z, k, glows: k.userData.glows || [] }; });
  for (const t of L.tunnels) {
    if (THEME.n !== 1) { add(makeTunnel(t.x0, t.x1, t.y0, t.h)); continue; } // diğer dünyaların koridor çizimleri gelene kadar
    const lockD = L.doors.find((d) => d.x === t.x0 && d.id === 'key'), K = makeCorridor(t, !!lockD); add(K.ext); add(K.int); add(K.fr);
    const mats = (g) => { const r = []; g.traverse((o) => { if (o.material) { r.push(o.material); o.material.userData.base = o.material.opacity; } }); return r; };
    ents.corr.push({ t, K, lockD, a: 0, extM: mats(K.ext), frM: mats(K.fr), glows: K.int.children.filter((o) => o.userData.flick !== undefined) });
  }
  ents.chests = L.chests.map((c) => { const m = add(makeChest()); m.position.set(c.x, c.y, 0.1); const gl = glowSprite(2.2, 0xffd060); gl.position.set(0, 0.45, -0.05); m.add(gl); return { ...c, m, open: false, t: 0, gl }; }); // sandık parıltısı
  ents.sw = L.switches.map((w) => { const m = w.kind === 'button' ? makeButton() : w.kind === 'lever' ? makeLever(w.id.slice(-1)) : w.kind === 'key' ? makeKey() : makeStone(w.sym); add(m); m.position.set(w.x, w.y + (w.kind === 'key' ? 0.9 : 0), 0); toActor(m); /* hepsi oyuncu düzleminde: yürürken kaymaz */ return { ...w, m, on: false, inside: false }; });
  ents.doors = L.doors.map((d) => { if (d.cave) { const m = add(new THREE.Group()); return { d, m: Object.assign(m, { userData: { gate: new THREE.Group() } }), t: 0 }; } const inZ = THEME.n === 1 && L.zones.some((z) => d.x > z.x0 && d.x < z.x1); const bk = inZ ? tunnelKit(G.n) : null; const m = add(inZ && d.id !== 'key' ? makeBarrier(bk === 'on' ? 'on' : bk === 'ok' ? 'ok' : 'rock', d.h) : makeDoor(d.h, d.pillar, d.id === 'key', d.y0 + d.h)); m.position.set(d.x, d.y0, 0); toActor(m); return { d, m, t: 0 }; }); // Yeşil Vadi tüneli: kapı yerine tünele uygun engel
  ents.hidb = L.hidbridges.map((hb) => { const m = add(makeBridge(hb.x0, hb.x1, hb.y)); m.visible = false; return { hb, m }; });
  ents.bushes = L.bushes.map((bu) => { const m = add(makeSprite('bush1', 1.9, 679 / 275)); m.position.set(bu.x, bu.y - 0.08, 1.15); return { ...bu, m }; });
  if (!KEYLESS) { KEYLESS = makeSprite('kb/gate', 1, 1).material.map; }
  if (!qMark) { qMark = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.6), new THREE.MeshBasicMaterial({ map: textTex('?', '#ffe14a'), transparent: true, depthWrite: false, toneMapped: false })); toActor(qMark); } scene.add(qMark); qMark.visible = false; G.qT = 0;
  for (const R of L.rides) { const cart = add(makeRaft(R.w)); toActor(cart); const dep = 0.8 * ((R.w + 0.3) / (286 / 248)) - 0.12;
    for (const r of R.rails) add(makeRail(r.x0 - 0.2, r.x1 + 0.2, r.y - dep)); ents.rides.push({ R, cart }); }
  for (const z of L.lasers) { const m = add(makeLaser(z.h)); m.position.set(z.x, z.y, 0); toActor(m); ents.lasers.push({ ...z, m, on: true }); }
  for (const z of L.lights) { const m = add(makeSprite('w6/lightstone', 0.9, 326 / 317)); m.position.set(z.x, z.y - 0.03, 0); toActor(m); ents.lights.push({ ...z, m, lit: 0 }); }
  if (L.chase) { const m = add(makeSprite('w5/lavawall', 6, 446 / 222)); m.material = m.material.clone(); m.rotation.z = -Math.PI / 2; m.geometry = m.geometry.clone(); m.geometry.translate(0, -3, 0); toActor(m); ents.chase = { m, x: -14, on: false }; }
  G.light = 0; $('dark').classList.toggle('hidden', !L.dark);
  for (const z of L.ices) { const m = add(makeIce(z.x1 - z.x0)); m.position.set(z.x0, z.y, 0); }
  for (const c of L.icicles) { const m = add(makeIcicle()); m.position.set(c.x, c.top, 0); toActor(m); ents.icicles.push({ ...c, m, st: 'hang', t: 0, iy: 0 }); }
  for (const c of L.iceb.values()) { const m = add(c.crack ? makeCrackBlock() : makeSprite('w4/iceblock', 1.04, 340 / 322)); m.position.set(c.x + 0.5, c.y - 0.02, 0.35); ents.iceb.push({ ...c, m, hp: 1 }); }
  for (const z of L.sands) { const m = add(makeQuicksand(z.x1 - z.x0)); m.position.set(z.x0, z.y, 0); }
  for (const z of L.storms) { const m = add(makeStorm(z.x1 - z.x0)); m.position.set(z.x0, L.cols[Math.floor(z.x0)] || 2, 0); ents.storms.push({ z, m }); }
  for (const z of L.spores) { const m = add(makeSpore(z.x1 - z.x0, z.y1 - z.y0)); m.position.set(z.x0, z.y0, 0); ents.spores.push({ z, m }); }
  for (const c of L.checkpoints) { const m = add(makePost(false)); m.position.set(c.x, c.y, 0); ents.posts.push({ ...c, m, on: false }); }
  for (const c of L.crates.values()) { const m = add(makeSprite('crate', 1.02, ASPECT.crate)); m.position.set(c.x + 0.5, c.y - 0.01, 0.35); ents.crates.push({ ...c, m, broken: false }); }
  for (const h of L.hearts) { const m = add(makeSprite('heart', 0.62, ASPECT.heart)); m.geometry = m.geometry.clone(); m.geometry.translate(0, -0.31, 0); m.position.set(h.x, h.y, 0.2); ents.hearts.push({ ...h, m, taken: false }); }
  if (L.star) { const m = add(makeSprite('star', 0.8, ASPECT.star)); m.geometry = m.geometry.clone(); m.geometry.translate(0, -0.4, 0); m.position.set(L.star.x, L.star.y, 0.2); ents.star = { ...L.star, m, taken: false }; }
  for (const s of L.bridges) add(makeBridge(s.x0, s.x1, s.y));
  for (const t of L.thorns) { const m = add(makeThorns(t.x1 - t.x0)); m.position.set(t.x0, t.y, 0); }
  for (const r of L.rafts) { const m = add(makeRaft(r.w)); ents.rafts.push({ r, m });
    if (THEME.n === 6 && r.axis === 'x') { const ry = r.t - 0.8 * ((r.w + 0.3) / (286 / 248)) + 0.12; add(makeRail(r.x - 0.5, r.x + r.w + r.range + 0.5, ry)); m.userData.cart = true; } }
  for (const s of L.signs) { if (s.text.startsWith('order:')) { const m = add(makeOrderSign(s.text.slice(6).split(','))); m.position.set(s.x, s.y, 0); continue; } const m = add(makeSprite('sign', 1.3, ASPECT.sign)); m.position.set(s.x, s.y - 0.05, -0.7); ents.signs.push({ ...s, m, shown: false }); }
  for (const d of L.decos) { const m = add(makeSprite(d.kind, 1, ASPECT[d.kind])); m.position.set(d.x, d.y - 0.04, d.z); }
  if (L.end && !L.boss) { const m = add(makePortal()); m.position.set(L.end.x + 0.6, L.end.y, 0); ents.end = { ...L.end, m, px: L.end.x + 0.6 }; }
  if (L.boss) setupBoss();

  if (!bolt) {
    bolt = makeRobot(SKINS[1]); bolt.scale.setScalar(BOLT_S);
    bolt.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    if (bolt.userData.fill) bolt.userData.fill.intensity = 0.8;
    anim = bolt.userData.anim;
  }
  scene.add(toActor(bolt)); bolt.visible = true; bolt.scale.setScalar(BOLT_S); bolt.position.set(0, 0, 0);
  player = newPlayer(L.start.x, L.cols[2] || 2); player.ground = true; player.lastAnim = '';
  Object.assign(G, { coins: 0, cages: 0, hearts: 3, inv: 0, star: false, won: false, cp: { x: player.x, y: player.y }, state: 'play', end: 0, ch: 3, cd: 0, bossTip: false });
  G.gun = !!save.gun || n > 6;
  if (n === 6 && !save.gun) { // şimşek eldiveni: 6. bölümün başında gemiden düşer
    const g = add(new THREE.Group()); const orb = new THREE.Mesh(new THREE.SphereGeometry(0.28, 20, 14), new THREE.MeshStandardMaterial({ color: 0x8af0ff, emissive: 0x2ab8ff, emissiveIntensity: 1.6, roughness: 0.2 }));
    g.add(orb); const gl = makeSprite('star', 0.5, ASPECT.star); gl.position.set(0, -0.25, 0.3); g.add(gl); g.position.set(8.5, L.cols[8] + 1.0, 0.2); ents.glove = { m: g, x: 8.5, y: L.cols[8] + 1.0, taken: false };
  }
  $('bF').classList.toggle('hidden', !G.gun); updateCharges();
  Object.assign(input, { left: false, right: false, jump: false, jumpPressed: false });
  camSnap = true; updateCamera(0);
  updateHud(); showScreen(null);
  toast(n % 20 === 1 && n > 1 ? `${WORLDS[worldOf(n)].icon} ${WORLDS[worldOf(n)].name}! ${lvLabel(n)} • ${L.name}` : `${lvLabel(n)} • ${L.name}`);
}

// ---------- Oyuncu ----------
function playAnim(name, opts) { if (player.lastAnim === name) return; player.lastAnim = name; anim.play(name, opts); }
function hurt(fromX) {
  if (G.inv > 0 || G.state !== 'play') return;
  G.hearts--; G.inv = 1.6; sfx.hurt(); vibrate(60);
  player.vx = (player.x < fromX ? -1 : 1) * 6; player.vy = 9; player.ground = false; player.surf = null; player.noCut = true;
  updateHud();
  if (G.hearts <= 0) lose();
}
function fallDeath() {
  if (G.state !== 'play') return;
  G.hearts--; sfx.hurt(); vibrate(80); updateHud();
  if (G.hearts <= 0) return lose();
  let rx = G.cp.x, ry = G.cp.y; // güvenli dönüş: kontrol noktasının altında zemin yoksa (sal/köprü üstü) soldaki ilk sağlam zemine
  if (!L.solid(Math.floor(rx), Math.floor(ry - 0.5))) { let x = Math.floor(rx); while (x > 1 && !((L.cols[x] || 0) > 0 && (L.cols[x - 1] || 0) === L.cols[x])) x--; rx = x + 0.5; ry = L.cols[x] || ry; G.cp = { x: rx, y: ry }; }
  player.x = rx; player.y = ry + 0.2; player.vx = player.vy = 0; G.inv = 1.4; camSnap = true; G.ride = null; rideReset(L);
}
const dustGeo = new THREE.SphereGeometry(0.12, 8, 6); dustGeo.userData.shared = true; const _d0 = 0, dustMat = new THREE.MeshBasicMaterial({ color: 0xf3ead2, transparent: true, opacity: 0.8 });
function dust(x, y, n) { for (let i = 0; i < n; i++) { const m = add(new THREE.Mesh(dustGeo, dustMat)); m.position.set(x + (Math.random() - 0.5) * 0.5, y + 0.08, 0.4 + Math.random() * 0.3); ents.parts.push({ m, v: new THREE.Vector3((Math.random() - 0.5) * 3.5, 0.6 + Math.random() * 1.2, 0), t: 0, dust: true }); } }

function updatePlayer(dt) {
  const p = player, ev = [];
  p.prevY = p.y;
  if (G.ride) { // raylı vagon: vagon kendi gider, Bolt yalnızca zıplar
    const R = G.ride, wasAir = R.air, st = rideStep(L, R, p, input, dt);
    if (R.jumped) { R.jumped = false; sfx.jump(); }
    if (R.landed) { R.landed = false; sfx.land(); shake = Math.max(shake, 0.15); for (let k = 0; k < 6; k++) spark(R.cx + (Math.random() - 0.5) * 1.6, R.cy - 1.6, 0.5); }
    if (!R.air && Math.random() < 0.25) spark(R.cx - 0.8, R.cy - 1.65, 0.25);
    if (st === 'end') { G.ride = null; sfx.spring(); vibrate(40); shake = 0.3; for (let k = 0; k < 10; k++) spark(R.x1, R.cy - 0.5, 0.8); }
    else if (st === 'fall') { G.ride = null; fallDeath(); }
  } else {
    stepPlayer(L, p, input, dt, ev);
    const R = rideBoard(L, p); if (R) { G.ride = R; sfx.spring(); if (!G.rideTip) { G.rideTip = true; toast('🛤️ Vagon gidiyor! Ray bitince zıpla'); } }
  }
  const hs = applyFields(L, p, dt);
  if (hs) { const s = ents.springs.find((e) => e.src === hs); if (s) s.t = 0; sfx.spring(); vibrate(20); dust(hs.x, hs.y, 5); }
  for (const e of ev) {
    if (e === 'jump') { sfx.jump(); dust(p.x, p.y, 4); p.squash = -0.16; }
    else if (e === 'landHard') { sfx.land(); dust(p.x, p.y, 6); p.squash = Math.min(0.25, -p.landVy / 70); }
    else if (e === 'land') { p.squash = 0.08; }
    else if (e.bump) { sfx.bump(); hitCrate(e.bump.x, e.bump.y, false); }
    else if (e.landOn && L.crates.has(`${e.landOn.x},${e.landOn.y}`)) { hitCrate(e.landOn.x, e.landOn.y, true); p.vy = input.jump ? P.STOMP_HOLD : P.STOMP; p.ground = false; p.surf = null; p.noCut = true; }
  }
  if (p.y < -4) fallDeath();
  // dikenler
  for (const t of L.thorns) if (p.x + P.PW / 2 > t.x0 + 0.15 && p.x - P.PW / 2 < t.x1 - 0.15 && p.y < t.y + 0.55 && p.y + P.PH > t.y) hurt(p.x - p.face);
  // görünüm
  p.squash = (p.squash || 0) * Math.max(0, 1 - dt * 12);
  const sq = p.squash;
  bolt.position.set(p.x, p.y, 0); bolt.scale.set(BOLT_S * (1 + sq * 0.6), BOLT_S * (1 - sq), BOLT_S * (1 + sq * 0.6));
  const sp = Math.abs(p.vx);
  const lean = sp > 0.4 || !p.ground ? 0.35 : 0.8; // dururken kameraya daha dönük
  const targetRot = p.face * (Math.PI / 2 - lean);
  bolt.rotation.y += (targetRot - bolt.rotation.y) * Math.min(1, dt * 7); // dönüş ~0,3 sn, önce kameraya bakarak
  if (!p.ground) playAnim('idle', { fade: 0.12 }); // havada dik duruş + kodla bacak/kol pozu (aşağıda)
  else if (G.ride) playAnim('idle', { fade: 0.2 });
  else if (sp > P.RUN * 0.6) { playAnim('run', { fade: 0.12 }); anim.play('run', { speed: 0.75 + sp / P.RUN * 0.35 }); }
  else if (sp > 0.4) { playAnim('walk', { fade: 0.15 }); anim.play('walk', { speed: 0.9 + sp / P.RUN * 1.2 }); }
  else playAnim('idle', { fade: 0.25 });
  bolt.visible = G.inv <= 0 || Math.floor(G.t * 16) % 2 === 0;
  // duruş: dururken dik ve göğüs önde, yürürken biraz, koşarken ve havada doğal
  const T = !p.ground ? [0.06, -0.02, 0.06, 0.8] : sp > P.RUN * 0.6 ? [0.08, -0.04, 0.06, 0.9] : sp > 0.4 ? [0.12, 0.0, 0.12, 0.8] : [0.16, 0.2, 0.18, 0.65];
  const S = anim.st, k = Math.min(1, dt * 6);
  const ka = Math.min(1, dt * 14); S.air += ((p.ground ? 0 : 1) - S.air) * ka; S.fall += ((p.vy < -1 ? 1 : 0) - S.fall) * Math.min(1, dt * 6);
  if (!POSTURE_OFF) { S.spineBack += (T[0] - S.spineBack) * k; S.headUp += (T[1] - S.headUp) * k; S.armOut += (T[2] - S.armOut) * k; S.stanceK += (T[3] - S.stanceK) * k; }
}
let POSTURE_OFF = /noposture/.test(location.hash);
let qMark = null, KEYLESS = null;
/** Mağara ağzı / tünel çıkışı: flaşla başka alana geçiş (Mario borusu gibi) */
function setZoneLook(z) {
  const was = G.zone; G.zone = z; const outside = !z; if (player) player.gk = z && z.light ? 0.62 : 1; // ayna dünyası: hafif yerçekimi
  if (BD) for (const k of ['sky', 'far', 'mid', 'ceil']) if (BD[k]) (BD[k].group || BD[k]).visible = outside;
  if (z && !was) { G.bgSave = { bg: scene.background && scene.background.clone ? scene.background.clone() : scene.background, fog: scene.fog ? scene.fog.color.clone() : null }; scene.background = new THREE.Color(0x2a160a); if (scene.fog) scene.fog.color.set(0x2a160a); }
  if (!z && was && G.bgSave) { scene.background = G.bgSave.bg; if (scene.fog && G.bgSave.fog) scene.fog.color.copy(G.bgSave.fog); }
  const dk = $('dark'); if (dk) dk.style.visibility = z ? 'hidden' : '';
}
function updateWarp(dt) {
  const p = player, fl = $('flash');
  if (!G.warp) {
    if (G.state !== 'play') return false;
    const w = L.warpAt(p, G.opened); if (!w) { const c = L.cliffs.find((q) => q.lock && !G.opened.has(q.lock) && p.x > q.x0 - 0.9 && p.x < q.x0 && p.ground); if (c && !G.lockTip2) { G.lockTip2 = true; toast(c.lock === 'key' ? '🔒 Kilitli! Anahtarı bul' : '🔒 Kapalı! Düğmeyi bul'); } return false; }
    G.warp = { w, t: 0, done: false }; sfx.spring(); vibrate(30); return true;
  }
  const W = G.warp; W.t += dt; fl.style.opacity = String(W.t < 0.22 ? W.t / 0.22 : Math.max(0, 1 - (W.t - 0.32) / 0.3));
  if (W.t >= 0.22 && !W.done) { W.done = true; const w = W.w; p.x = w.to.x; p.y = w.to.y + 0.02; p.vx = p.vy = 0; p.face = 1; camSnap = true;
    const z = w.kind === 'in' || w.kind === 'reenter' ? L.zones.find((q) => q.id === w.zid) : null; p.face = w.to.face || 1; setZoneLook(z); G.cp = { x: p.x, y: p.y }; if (z && !G.zoneTip) { G.zoneTip = true; toast('🏮 Tünele girdin!'); } }
  if (W.t > 0.62) { fl.style.opacity = '0'; G.warp = null; }
  return true;
}
// ---------- Gizli geçitler ve bulmacalar ----------
function openId(id) {
  if (G.opened.has(id)) return; G.opened.add(id);
  for (const q of ents.mouths || []) if (q.c.lock === id) { q.m.userData.unlock(); for (let k = 0; k < 14; k++) spark(q.c.x0 - 0.2, q.c.y + 1.6, 0.9); burst(q.c.x0 - 0.2, q.c.y + 1.6, 0xffd23a, 16); sfx.spring(); shake = Math.max(shake, 0.25); toast(id === 'key' ? '🔓 Kilit açıldı! Mağaraya gir' : '🚪 Mağara kapısı açıldı!'); }
  for (const q of ents.doors) if (q.d.id === id && q.d.cave) q.d.open = true;
  for (const q of ents.doors) if (q.d.id === id && !q.d.cave) { q.d.open = true; sfx.spring(); shake = Math.max(shake, 0.25); toast(id === 'key' ? '🔓 Kilit açıldı!' : q.m.userData.kind ? '✨ Yol açıldı!' : '🚪 Kapı açıldı!'); }
  for (const h of ents.hidb) if (h.hb.id === id) { h.m.visible = true; L.oneway.push({ x0: h.hb.x0, x1: h.hb.x1, y: h.hb.y }); for (let x = h.hb.x0; x < h.hb.x1; x += 0.7) spark(x, h.hb.y, 0.6); sfx.checkpoint(); toast('✨ Köprü belirdi!'); }
}
function updateSecrets(dt) {
  const p = player;
  let inU = null; // yeraltı geçidi: Bolt içerdeyse toprak yalnızca çevresinde açılır
  for (const u of ents.unders) { const vis = L.vis[Math.floor(p.x)] ?? L.cols[Math.floor(p.x)]; if (p.x > u.x0 - 0.3 && p.x < u.x1 + 0.3 && p.y < vis - 0.25 && p.y > u.yBot - 1) inU = u; }
  for (const u of ents.unders) { u.a += ((u === inU ? 1 : 0) - u.a) * Math.min(1, dt * 5); if (u.crack) u.crack.visible = u.a < 0.2; if (u === inU && !u.found) { u.found = true; sfx.checkpoint(); toast('🤫 Gizli geçit buldun!'); }
    if ((u === inU) !== !!u.inside) { u.inside = u === inU; if (u.inside) { sfx.cave(); const fl = $('flash'); fl.style.transition = 'none'; fl.style.background = '#000'; fl.style.opacity = '0.55'; requestAnimationFrame(() => { fl.style.transition = 'opacity 0.45s'; fl.style.opacity = '0'; setTimeout(() => { fl.style.background = ''; fl.style.transition = ''; }, 500); }); } } // girişte kısa kararma + mağara sesi
    if (u.a > 0.05) animUnder(u.kit, G.t, dt, p.x, () => sfx.drip()); }
  const ua = ents.unders.reduce((m, u) => (u.a > m.a ? u : m), { a: 0 });
  if (ua.a > 0.01) { REVEAL.p.set(p.x, p.y + 0.7, 60, ua.a); REVEAL.r.set(ua.x0 - 0.02, ua.x1 + 0.02, ua.yBot - 4, ua.yTop - 0.05); } else REVEAL.p.w = 0; // girince tünelin tamamı görünür
  for (const u of ents.unders) for (const gl of u.glows || []) gl.material.opacity = 0.42 + Math.sin(G.t * 9 + gl.userData.flick) * 0.06 + Math.sin(G.t * 23 + gl.userData.flick) * 0.04;
  for (const c of ents.corr || []) { // koridor: içerdeyken dış cephe ve tepe saydamlaşır, içi (aydınlık maden) görünür
    const t = c.t, inside = p.x > t.x0 + 0.7 && p.x < t.x1 - 0.2 && p.y < t.y0 + t.h + 0.2;
    c.a += ((inside ? 1 : 0) - c.a) * Math.min(1, dt * 6);
    for (const m of c.extM) { m.opacity = m.userData.base * (1 - c.a); m.depthWrite = c.a < 0.05; }
    for (const m of c.frM) m.opacity = m.userData.base * c.a;
    for (const gl of c.glows) gl.material.opacity = (0.42 + Math.sin(G.t * 9 + gl.userData.flick) * 0.06) * Math.max(0.35, c.a);
    if (c.lockD) { const q = ents.doors.find((z) => z.d === c.lockD); if (q) { q.m.visible = false; if (c.lockD.open && !c.unl) { c.unl = true; c.K.setLocked(false); } } }
  }
  for (const bu of ents.bushes || []) { const k = (G.t + bu.x) % 5 < 0.5; bu.m.rotation.z = k ? Math.sin(G.t * 30) * 0.03 : 0; if (k && Math.random() < 0.04) dust(bu.x + (Math.random() - 0.5), bu.y + 0.9, 1); } // çalı arada kıpırdar
  for (const c of ents.chests) { const U = c.m.userData; if (c.gl) c.gl.material.opacity = c.open ? Math.max(0, c.gl.material.opacity - dt) : 0.32 + Math.sin(G.t * 3 + c.x) * 0.14;
    if (!c.open) { U.glow.material.opacity = 0.35 + Math.sin(G.t * 4) * 0.15;
      if (G.state === 'play' && Math.abs(p.x - c.x) < 0.9 && p.y > c.y - 0.5 && p.y < c.y + 1.2) { c.open = true; G.chest = true; sfx.cage(); vibrate(50); dropCoins(c.x, c.y + 0.9, 8); burst(c.x, c.y + 0.8, 0xffd23a, 22); toast('🎁 Hazine sandığı! +8 altın'); } }
    else { c.t += dt; if (!c.shown) { c.shown = true; U.setOpen(); } U.glow.material.opacity = Math.max(0, 0.9 - c.t); }
  }
  for (const w of ents.sw) {
    const near = G.state === 'play' && Math.abs(p.x - w.x) < 0.7 && p.y > w.y - 0.3 && p.y < w.y + 1.4, enter = near && !w.inside; w.inside = near; const U = w.m.userData;
    if (w.kind === 'button') { if (near && p.ground && !w.on) { w.on = true; U.press(); vibrate(30); openId(w.id); } }
    else if (w.kind === 'key') { if (!w.on) { w.m.rotation.y += dt * 2.2; w.m.position.y = w.y + 0.9 + Math.sin(G.t * 3) * 0.1; if (near) { w.on = true; w.m.visible = false; G.key = true; sfx.cage(); burst(w.x, w.y + 0.9, 0xffd23a, 14); toast('🗝️ Anahtar sende! Kilitli kapıya git'); } } }
    else if (w.kind === 'lever') { if (enter) { w.on = !w.on; for (const id of w.toggles) G.laserOff[id] = !G.laserOff[id]; sfx.bump(); vibrate(20); }
      U.set(w.on); }
    else if (w.kind === 'stone') {
      if (enter && !G.opened.has(w.id) && !w.on) { const grp = ents.sw.filter((z) => z.kind === 'stone' && z.id === w.id), lit = grp.filter((z) => z.on).length;
        if (w.order === lit) { w.on = true; sfx.checkpoint(); if (lit + 1 === grp.length) openId(w.id); }
        else { for (const z of grp) { z.on = false; z.bad = 0.6; } sfx.bump(); vibrate(40); toast('✖ Yanlış sıra: taşlar söndü, baştan dene'); } }
      w.bad = Math.max(0, (w.bad || 0) - dt); U.glow.material.color.setHex(w.bad > 0 ? 0xff3a3a : 0x7affea); U.glow.material.opacity = w.bad > 0 ? 0.8 : w.on ? 0.9 + Math.sin(G.t * 6) * 0.1 : 0;
    }
  }
  for (const q of ents.mouths || []) if (q.c.lock === 'key' && G.key && !G.opened.has('key') && Math.abs(p.x - q.c.x0) < 2.5) openId('key');
  for (const q of ents.mouths || []) if (q.hill && q.full) q.hill.visible = !G.zone; else if (q.hill) { q.hill.visible = !G.zone && p.x < q.c.x0 + 1; if (q.out) q.out.visible = !G.zone && p.x > q.c.x1 - 1; } // giriş ve çıkış tepeleri birbirinin üstüne binmesin
  for (const q of ents.mouths || []) if (q.rise >= 0 && q.rise < 1) { q.rise = Math.min(1, q.rise + dt / 1.1); const k = q.rise * q.rise * (3 - 2 * q.rise); q.hill.userData.raise(k); if (Math.random() < 0.5) dust(q.c.x0 - 1.1 + (Math.random() - 0.5) * 1.6, q.c.y + 0.1, 1); if (q.rise < 0.9) shake = Math.max(shake, 0.08); }
  for (const zq of ents.zones || []) for (const gl of zq.glows) gl.material.opacity = 0.42 + Math.sin(G.t * 9 + gl.userData.flick) * 0.06 + Math.sin(G.t * 23 + gl.userData.flick) * 0.04;
  for (const q of ents.doors) {
    if (q.m.userData.tick && !q.d.open) q.m.userData.tick(G.t);
    if (q.d.id === 'key' && !q.d.open && G.key && Math.abs(p.x - q.d.x) < 2.4) openId('key');
    if (q.d.cave) continue;
    if (q.d.open) { if (!q.t && q.d.id === 'key') { q.m.userData.sp.material.map = KEYLESS || q.m.userData.sp.material.map; for (let k = 0; k < 12; k++) spark(q.d.x + 0.5, q.d.y0 + q.d.h / 2, 0.8); burst(q.d.x + 0.5, q.d.y0 + q.d.h / 2, 0xffd23a, 14); } q.t += dt; if (q.m.userData.anim) { const k = Math.min(1, Math.max(0, q.t - 0.15) / 1.1); q.m.userData.anim(k); if (q.m.userData.kind === 'rock' && q.t > 0.15 && !q.boom) { q.boom = true; burst(q.d.x + 0.5, q.d.y0 + 0.8, 0xb09070, 22); shake = Math.max(shake, 0.4); sfx.stomp(); } } else q.m.userData.gate.position.y = Math.min(q.d.h + 0.2, Math.max(0, q.t - 0.25) * 2.6); if (q.t < 1.3 && Math.random() < 0.3) dust(q.d.x + 0.5, q.d.y0 + 0.2, 1); }
    else if (q.d.id === 'key' && !G.key && Math.abs(p.x - (q.d.x - 0.4)) < 0.9 && !G.lockTip) { G.lockTip = true; toast('🔒 Kilitli! Anahtar lazım'); }
  }
  // takılırsa: 30 sn sonra ipucu ve Bolt'un üstünde soru işareti
  let inPz = null;
  for (const z of L.puzzles) if (p.x > z.x0 && p.x < z.x1 && !G.opened.has(z.id) && !(z.id[0] === 'l' && [1, 2, 3].every((k) => G.laserOff[`${z.id}${k}`]))) inPz = z;
  if (inPz) { G.pz[inPz.id] = (G.pz[inPz.id] || 0) + dt; if (G.pz[inPz.id] > 30 && !inPz.hinted) { inPz.hinted = true; toast(inPz.hint); G.qT = 5; } }
  G.qT = Math.max(0, (G.qT || 0) - dt); if (qMark) { qMark.visible = G.qT > 0; qMark.position.set(p.x, p.y + 2.1 + Math.sin(G.t * 5) * 0.08, 0.5); }
}

// ---------- Sandık ----------
function hitCrate(x, y, fromTop) {
  const c = ents.crates.find((q) => !q.broken && q.x === x && q.y === y); if (!c) return;
  c.broken = true; L.crates.delete(`${x},${y}`);
  c.m.visible = false; sfx.stomp(); vibrate(25);
  burst(x + 0.5, y + 0.5, 0x9a5a2a, 12); burst(x + 0.5, y + 0.5, 0xd8b070, 8);
  for (let i = 0; i < 3; i++) { // 3 altın fışkırır ve sayaca uçar
    const m = add(makeCoin()); m.position.set(x + 0.5, y + 0.6, 0.4);
    ents.flying.push({ m, v: new THREE.Vector3((i - 1) * 2.2, 7 + Math.random() * 2, 0), t: -i * 0.06 });
  }
  if (fromTop) player.noCut = true;
}

// ---------- Düşmanlar ----------
const _gray = new THREE.Color(0x5a5a6e), _char = new THREE.Color(0x2a2220);
const robGeo = new THREE.BoxGeometry(0.16, 0.16, 0.16), robMats = [0x8a96a8, 0x4a5262, 0xd0a040].map((c) => new THREE.MeshStandardMaterial({ color: c, metalness: 0.6, roughness: 0.4 })); robGeo.userData.shared = true;
/** Yeraltı düşmanının yuvası: zeminde çukur, kenarında toprak/kum, içinde parlayan gözler */
function makeHole(theme) {
  const g = new THREE.Group(), pal = theme === 3 ? [0xc8964e, 0x3a2410] : theme === 6 ? [0x4a4070, 0x120c22] : [0x6a4a2a, 0x1e120a];
  const mound = new THREE.Group(); g.add(mound);
  if (theme === 3 || theme === 6) { const src = makeSprite(theme === 3 ? 'kb/hole_sand' : 'kb/hole_cave', 1, 1); const mat = src.material.clone(); mat.alphaTest = 0.05; mat.depthWrite = false; mat.transparent = true;
    const sp = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.2 / (theme === 3 ? 256 / 135 : 256 / 149)), mat); sp.rotation.x = -Math.PI / 2 + 0.45; sp.position.set(0, 0.04, 0.3); sp.renderOrder = 3; mound.add(sp); }
  else { const pit = new THREE.Mesh(new THREE.CircleGeometry(0.55, 24), new THREE.MeshBasicMaterial({ color: pal[1], toneMapped: false })); pit.rotation.x = -Math.PI / 2; pit.scale.set(1.25, 0.55, 1); pit.position.set(0, 0.02, 0.15); g.add(pit);
    for (let i = 0; i < 7; i++) { const a = (i / 6) * Math.PI; const r = new THREE.Mesh(new THREE.SphereGeometry(0.13 + Math.random() * 0.06, 8, 6), new THREE.MeshStandardMaterial({ color: pal[0], roughness: 1 })); r.position.set(Math.cos(a) * 0.7, Math.random() * 0.06, 0.45 + Math.sin(a) * 0.12); r.scale.y = 0.7; mound.add(r); } }
  const eyes = new THREE.Group(); for (const dx of [-0.13, 0.13]) { const e2 = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffe14a, toneMapped: false })); e2.position.set(dx, 0.12, 0.3); eyes.add(e2); } g.add(eyes);
  g.userData = { eyes, mound }; toActor(g); return g;
}
/** Toprak altında ilerleyen kabarma (yılan/köstebek bir yuvadan öbürüne giderken) */
function makeBump(theme) {
  const g = new THREE.Group(), col = theme === 3 ? 0xd8a860 : theme === 6 ? 0x5a4a80 : 0x7a5a3a;
  for (let i = 0; i < 4; i++) { const r = new THREE.Mesh(new THREE.SphereGeometry(0.2 - i * 0.03, 8, 6), new THREE.MeshStandardMaterial({ color: col, roughness: 1 })); r.position.set(-i * 0.28, 0.02, 0.3 + (i % 2) * 0.15); r.scale.y = 0.55; g.add(r); }
  return g;
}
/** İki vuruşluk düşman: ilk vuruşta şekil değişmez, sersemler (yıldızlar, sallanma, soluk renk) */
function stunLook(e, dt, end = false) {
  if (!e.stars) { e.stars = add(new THREE.Group()); for (let i = 0; i < 3; i++) { const st = makeSprite('star', 0.46, ASPECT.star); st.position.set(Math.cos(i * 2.1) * 0.6, 0, Math.sin(i * 2.1) * 0.6); e.stars.add(st); } toActor(e.stars); }
  if (end) { e.stars.visible = false; e.m.rotation.z = 0; for (const q of e.emats) if (q.c) q.m.color.copy(q.c); burst(e.x, e.y + e.h, 0xffffff, 6); return; }
  const left = e.curled / (e.stunMax || 2.5), blink = left < 0.3 ? Math.floor(G.t * 14) % 2 === 0 : true;
  e.stars.visible = blink; e.stars.position.set(e.x, e.y + (e.yo || 0) + e.h + 0.3, 0.2); e.starA = (e.starA || 0) + dt * (left < 0.3 ? 9 : 4.5); e.stars.children.forEach((st, i) => { const a = e.starA + i * 2.094; st.position.set(Math.cos(a) * 0.6, Math.sin(a * 2) * 0.05, Math.sin(a) * 0.35); });
  e.m.rotation.z = Math.sin(G.t * 7 + e.ph) * 0.12;
  for (const q of e.emats) if (q.c) q.m.color.copy(q.c).lerp(_gray, 0.65);
}
function showPips(e) {
  if (!e.pips) { e.pips = add(new THREE.Group()); for (const dx of [-0.17, 0.17]) { const d = new THREE.Mesh(new THREE.CircleGeometry(0.11, 16), new THREE.MeshBasicMaterial({ color: 0xff4a4a, toneMapped: false })); d.position.x = dx; const o = new THREE.Mesh(new THREE.RingGeometry(0.11, 0.15, 16), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false })); o.position.x = dx; e.pips.add(d, o); } toActor(e.pips); }
  e.pips.children[0].material = e.pips.children[0].material.clone(); e.pips.children[0].material.color.setHex(0x333333); e.pipT = 1.6;
}
function killEnemy(e, fire) {
  e.alive = false; e.squash = 0; e.burn = fire; if (e.holes) { e.hole = e.holes.reduce((m, h) => (Math.abs(h.x - e.x) < Math.abs(m.x - e.x) ? h : m)).m; e.bump.visible = false; } if (e.stars) e.stars.visible = false; if (e.pips) e.pips.visible = false;
  e.dk = ROBOT.has(e.look) ? 'parts' : HIDE.has(e.look) ? 'sink' : FLY.has(e.look) ? 'spin' : 'flip';
  e.flipDir = player.x < e.x ? -1 : 1;
}
/** Ölüm: Mario gibi ters dönüp düşer; robot parçalanır; uçan döne döne düşer; yeraltındaki yuvasına batar */
function dieAnim(e, dt) {
  e.squash += dt; const t = e.squash, m = e.m;
  if (e.burn && t < 0.45) for (const q of e.emats) if (q.c) q.m.color.copy(q.c).lerp(_char, Math.min(1, t * 4));
  if (e.dk === 'parts') {
    if (!e.pp) { m.visible = false; e.pp = []; const y0 = e.y + (e.yo || 0) + e.h * 0.5;
      for (let k = 0; k < 10; k++) { const c = add(new THREE.Mesh(robGeo, robMats[k % 3])); c.position.set(e.x, y0, 0.4); c.userData.v = new THREE.Vector3((Math.random() - 0.5) * 7, 3 + Math.random() * 5, (Math.random() - 0.5) * 2); c.userData.r = new THREE.Vector3(Math.random() * 12, Math.random() * 12, Math.random() * 12); toActor(c); e.pp.push(c); }
      for (let k = 0; k < 8; k++) spark(e.x, y0, 0.9); burst(e.x, y0, 0xffd060, 10); }
    for (const c of e.pp) { c.userData.v.y -= 22 * dt; c.position.addScaledVector(c.userData.v, dt); c.rotation.x += c.userData.r.x * dt; c.rotation.y += c.userData.r.y * dt; c.scale.setScalar(Math.max(0.01, 1 - Math.max(0, t - 0.8) * 1.6)); }
    if (t > 1.5) { for (const c of e.pp) levelRoot.remove(c); e.pp = []; e.gone = true; }
    return;
  }
  if (e.dk === 'sink') { // sersem yıldızlarla yuvasına geri düşer (toprak çizgisinde kesilir)
    if (!e.stars) stunLook(e, 0); e.stars.visible = t < 0.9; e.stars.position.set(e.x, e.y + e.h + 0.3 - Math.max(0, t - 0.3) * 2, 0.2); e.stars.children.forEach((st, i) => { const a = t * 9 + i * 2.094; st.position.set(Math.cos(a) * 0.6, 0, Math.sin(a) * 0.35); });
    m.rotation.z = Math.sin(t * 20) * 0.15 * Math.max(0, 1 - t); m.position.y = e.y - Math.max(0, t - 0.3) * 3.2;
    if (e.hole) { e.hole.userData.eyes.visible = false; if (t > 1.2) e.hole.scale.setScalar(Math.max(0.01, 1 - (t - 1.2) * 2)); }
    if (t > 1.8) { m.visible = false; if (e.hole) e.hole.visible = false; e.gone = true; }
    return;
  }
  if (e.dk === 'spin') { e.dvy = (e.dvy ?? 3) - 20 * dt; m.position.y += e.dvy * dt; m.position.x += e.flipDir * dt * 1.5; m.rotation.z += dt * 14; m.position.z = 0.7; if (Math.random() < 0.5) dust(m.position.x, m.position.y + 0.3, 1);
    if (t > 1.8) { m.visible = false; e.gone = true; } return; }
  // flip: kısa esneme, havaya sıçrar, ters döner ve aşağı düşüp gider
  if (t < 0.12) { m.scale.set(1.28, 0.7, 1.28); return; }
  if (e.dvy === undefined) { m.scale.set(1, 1, 1); e.dvy = 7; dust(e.x, e.y + 0.2, 6); }
  e.dvy -= 24 * dt; m.position.y += e.dvy * dt; m.position.x += e.flipDir * dt * 1.2; m.position.z = 0.9;
  m.rotation.z = Math.min(Math.PI, (t - 0.12) * 10) * e.flipDir;
  if (t > 1.9 || m.position.y < e.y - 10) { m.visible = false; e.gone = true; }
}
const groundUnder = (x, y) => L.solid(Math.floor(x), Math.floor(y - 0.5)) || L.oneway.some((s) => x >= s.x0 && x <= s.x1 && Math.abs(s.y - y) < 0.05);
function updateEnemies(dt) {
  for (const e of ents.enemies) {
    if (!e.alive) { if (!e.gone) dieAnim(e, dt); continue; }
    if (HIDE.has(e.look)) { // yuvadan çıkar, bekler, dalar, toprağın altından öbür yuvaya gider, uyarı verip çıkar
      const H = e.holes; let warn = false;
      if (!(e.curled > 0)) {
        e.ht += dt; const far = H.length > 1 ? Math.abs(H[1].x - H[0].x) : 0;
        const T = { out: 2.6, dive: 0.4, travel: H.length > 1 ? Math.max(0.6, far / 3) : 0.9, warn: 0.55, rise: 0.4 };
        if (e.ht > T[e.hs]) { e.ht = 0; e.hs = { out: 'dive', dive: 'travel', travel: 'warn', warn: 'rise', rise: 'out' }[e.hs]; if (e.hs === 'travel') { e.from = e.x; if (H.length > 1) e.hi = 1 - e.hi; } }
        const up = e.hs === 'out' ? 1 : e.hs === 'dive' ? 1 - e.ht / 0.4 : e.hs === 'rise' ? e.ht / 0.4 : 0;
        if (e.hs === 'travel') { const tx = H[e.hi].x, k = Math.min(1, e.ht / T.travel); e.x = e.from + (tx - e.from) * k; if (tx !== e.from) e.vx = Math.sign(tx - e.from) * Math.abs(e.vx); if (Math.random() < 0.4) dust(e.x, e.y + 0.05, 1); }
        e.bump.visible = e.hs === 'travel' && H.length > 1; e.bump.position.set(e.x, e.y, 0); e.bump.scale.x = Math.sign(e.vx) || 1;
        e.m.children[0].position.y = -(e.h + 0.5) * (1 - up); e.hidden = up < 0.35;
        if ((e.hs === 'dive' || e.hs === 'rise') && Math.random() < 0.5) dust(e.x, e.y + 0.1, 2);
        warn = e.hs === 'warn';
      } else { e.hidden = false; e.m.children[0].position.y = 0; e.bump.visible = false; }
      for (const h of H) { const U = h.m.userData, here = Math.abs(h.x - e.x) < 0.35;
        h.m.position.x = h.x + (warn && here ? Math.sin(G.t * 60) * 0.05 : 0);
        U.eyes.visible = here && e.hidden && e.hs !== 'travel' && !warn && Math.floor(G.t * 1.3 + e.ph) % 3 !== 0;
        U.mound.scale.y = warn && here ? 1.08 + Math.sin(G.t * 40) * 0.08 : 1; if (warn && here && Math.random() < 0.35) dust(h.x + (Math.random() - 0.5) * 0.8, e.y + 0.1, 1); }
    }
    const nx = e.x + e.vx * (HIDE.has(e.look) ? 0.5 : 1) * dt, front = nx + Math.sign(e.vx) * e.w / 2;
    let moving = 0;
    if (e.curled > 0) { e.curled -= dt; stunLook(e, dt); if (e.curled <= 0) stunLook(e, dt, true); }
    else if (HIDE.has(e.look)) { /* devriye yok: yuvalar arası toprağın altından gider */ }
    else if (e.ball) { /* sırt üstü böcek: kendi kayar */ }
    else if (e.wait > 0) { e.wait -= dt; if (e.wait <= 0) e.vx = -e.vx; } // kenarda kısa durup döner
    else if ((e.vx < 0 && nx <= e.x0) || (e.vx > 0 && nx >= e.x1) || L.solid(Math.floor(front), Math.floor(e.y + 0.3)) || !groundUnder(front, e.y)) e.wait = 0.35;
    else { e.x = nx; moving = e.vx; }
    if (FLY.has(e.look)) { // süzülme ve dalış
      const p0 = player; e.sw = Math.max(0, (e.sw || 0) - dt); e.swCd = Math.max(0, (e.swCd || 0) - dt);
      if (!e.sw && !e.swCd && Math.abs(p0.x - e.x) < 2.6 && p0.y < e.y + 1.2) { e.sw = 1.4; e.swCd = 3; }
      const k = e.sw > 0 ? (e.sw > 0.9 ? (1.4 - e.sw) / 0.5 : e.sw > 0.6 ? 1 : e.sw / 0.6) : 0;
      e.yo = (1.7 + Math.sin(G.t * 3 + e.ph) * 0.2) * (1 - k) + 0.1 * k; e.m.rotation.z = Math.sin(G.t * 14 + e.ph) * 0.08;
    }
    e.m.position.set(e.x, e.y + (e.yo || 0), 0); if (e.pips) { e.pipT = Math.max(0, (e.pipT || 0) - dt); e.pips.visible = e.pipT > 0; e.pips.position.set(e.x, e.y + (e.yo || 0) + e.h + 0.75, 0.5); }
    // kenarda beklerken yavaşça yeni yöne döner (görünür dönüş)
    const dirN = e.wait > 0 ? -e.vx : e.vx; e.m.rotation.y += ((dirN > 0 ? -e.face : Math.PI + e.face) - e.m.rotation.y) * Math.min(1, dt * (e.wait > 0 ? 7 : 12));
    if (e.walker) e.walker.update(dt, moving, G.t);
    const p = player;
    if (e.hidden) continue;
    if (e.look === 'yeti' && !(e.curled > 0) && G.state === 'play') { // kartopu atar
      e.throwT = (e.throwT ?? 1.5 + e.ph * 0.3) - dt;
      if (e.throwT <= 0 && Math.abs(p.x - e.x) < 9 && Math.abs(p.y - e.y) < 4) { e.throwT = 2.8; lob(e.x + Math.sign(p.x - e.x) * 0.5, e.y + 1.3, p.x, 'w4/snowball', 1); sfx.shot(); }
    }
    if (THEME.n === 1 && e.look === 'bocek' && e.ball) { // zırhlı böcek sırt üstü: kayar, çukura düşer, duvarda seker; süre dolunca döner ve kalkar
      const B = e.ball, c0 = e.m.children[0]; B.safe = Math.max(0, B.safe - dt);
      const flip = B.t > 0.45 ? 1 : B.t / 0.45; c0.rotation.z = Math.PI * flip; c0.position.y = e.h * 0.92 * flip; c0.rotation.x = 0;
      if (B.t > 0.7) { // kayma
        let nx2 = e.x + B.dir * 6 * dt; const fr = nx2 + B.dir * e.w / 2;
        if (L.solid(Math.floor(fr), Math.floor(e.y + 0.3))) { B.dir = -B.dir; nx2 = e.x; sfx.bump(); burst(e.x + B.dir * -0.4, e.y + 0.35, 0xd0702a, 6); } // duvar: sek ve devam
        e.x = nx2; c0.position.x = Math.sin(G.t * 40) * 0.025; if (B.vy === 0 && Math.random() < 0.35) dust(e.x - B.dir * 0.3, e.y + 0.05, 1);
        for (const o of ents.enemies) if (o !== e && o.alive && !o.hidden && Math.abs(o.x - e.x) < (o.w + e.w) / 2 && Math.abs(o.y - e.y) < 1) { killEnemy(o, true); sfx.stomp(); burst(o.x, o.y + 0.5, 0xffa040, 12); dropCoins(o.x, o.y + 0.6, 1); }
      } else c0.position.x = B.t > 0.45 ? Math.sin(G.t * 55) * 0.05 : 0; // durdu: titrer, döner
      if (!groundUnder(e.x, e.y) || B.vy < 0) { B.vy -= 30 * dt; e.y += B.vy * dt; const gy = Math.floor(e.y); if (B.vy < 0 && groundUnder(e.x, gy + 0.999) && e.y < gy + 1 && e.y > gy + 0.6) { e.y = gy + 1; B.vy = 0; } } // boşluk: düşer
      if (e.y < -3) { e.alive = false; e.m.visible = false; if (e.pips) e.pips.visible = false; continue; }
      B.t -= dt; if (B.t <= 0) { e.ball = null; c0.rotation.z = 0; c0.position.set(0, 0, 0); e.x0 = Math.min(e.x0, e.x - 0.5); e.x1 = Math.max(e.x1, e.x + 0.5); }
      e.m.position.set(e.x, e.y, 0);
    }
    if (THEME.n === 1 && e.look === 'kirpi' && G.state === 'play') { // kirpi: yaklaşınca kabarır (üstüne basılmaz), aralıklarla iki yana diken atar
      const dxp = Math.abs(p.x - e.x); e.puffCd = Math.max(0, (e.puffCd || 0) - dt);
      if (!(e.puff > 0) && !e.puffCd && dxp < 2.6 && Math.abs(p.y - e.y) < 2.5 && !(e.curled > 0)) { e.puff = 1.3; sfx.bump(); }
      if (e.puff > 0) { e.puff -= dt; if (e.puff <= 0) e.puffCd = 1.6; }
      const k = e.puff > 0 ? 1.32 + Math.sin(G.t * 30) * 0.03 : 1; const c0 = e.m.children[0]; c0.scale.x += (k - c0.scale.x) * Math.min(1, dt * 14); c0.scale.y = c0.scale.z = c0.scale.x;
      e.spT = (e.spT ?? 1.2 + e.ph) - dt; // düzenli aralıkla ok: önce kısa geri çekilme (işaret), sonra iki yana
      const pull = e.spT < 0.4 && e.spT > 0 ? Math.sin((0.4 - e.spT) / 0.4 * Math.PI) : 0; c0.position.y = -0.06 * pull; c0.scale.y = c0.scale.x * (1 - 0.12 * pull);
      if (e.spT <= 0) { e.spT = 2.5; if (dxp < 13 && Math.abs(p.y - e.y) < 4 && !(e.curled > 0)) { for (const d of [-1, 1]) spikeShot(e.x + d * 0.45, e.y + 0.42, d); sfx.shot(); } }
    }
    const ey = e.y + (e.yo || 0);
    if (G.state !== 'play' || Math.abs(p.x - e.x) > (P.PW + e.w) / 2 - 0.08 || Math.min(p.y, p.prevY ?? p.y) > ey + e.h || p.y + P.PH < ey + 0.1) continue;
    // ezme: önceki adımda ayaklar böceğin üst çizgisinde/üstündeyken bu adımda aşağı doğru geçtiyse
    const topY = ey + e.h, stomp = p.vy < 0 && (p.prevY ?? p.y) >= topY - 0.12 && p.y < (p.prevY ?? p.y);
    if (stomp && SHELL.has(e.look) && !(e.curled > 0)) { p.vy = P.STOMP; p.noCut = true; sfx.bump(); continue; } // kabuk sert: üstünden sekersin
    if (THEME.n === 1 && e.look === 'kirpi' && e.puff > 0) { if (stomp) { p.vy = P.STOMP; p.noCut = true; } hurt(e.x); continue; } // kabarık kirpi: dikenli, basılmaz
    if (THEME.n === 1 && e.look === 'kirpi' && stomp && !(e.curled > 0)) { killEnemy(e, false); p.vy = input.jump ? P.STOMP_HOLD : P.STOMP; p.noCut = true; sfx.stomp(); vibrate(30); burst(e.x, ey + 0.5, 0xffa040, 10); dropCoins(e.x, ey + 0.6, 2); continue; } // sönükken basılır
    if (THEME.n === 1 && e.look === 'bocek' && !(e.curled > 0)) { // zırhlı böcek: 1. basış sırt üstü çevirir ve kaydırır, 2. basış öldürür
      if (stomp && !e.ball) { e.ball = { dir: p.x < e.x ? 1 : -1, t: 5.6, safe: 0.6, vy: 0 }; p.vy = P.STOMP; p.noCut = true; G.inv = Math.max(G.inv, 0.25); sfx.bump(); vibrate(25); burst(e.x, ey + 0.5, 0xd0702a, 10); if (!G.ballTip) { G.ballTip = true; toast('🐞 Böcek ters döndü! Bir daha bas'); } continue; }
      if (stomp && e.ball) { killEnemy(e, false); p.vy = input.jump ? P.STOMP_HOLD : P.STOMP; p.noCut = true; sfx.stomp(); vibrate(30); burst(e.x, ey + 0.5, 0xffa040, 10); dropCoins(e.x, ey + 0.6, 3); continue; }
      if (e.ball && (e.ball.safe > 0 || e.ball.t <= 0.7)) continue; // yeni çevrilmiş ya da duran böcek: zarar vermez
      hurt(e.x); continue;
    }
    if (stomp && (e.type === 'bocek' || e.curled > 0)) { killEnemy(e, false); p.vy = input.jump ? P.STOMP_HOLD : P.STOMP; p.noCut = true; sfx.stomp(); vibrate(30); burst(e.x, ey + 0.5, 0xffa040, 10); dropCoins(e.x, ey + 0.6, 2); }
    else if (!(e.curled > 0)) hurt(e.x);
  }
}

// ---------- Şimşek atışı ----------
const shotGeo = new THREE.SphereGeometry(0.17, 16, 12); shotGeo.userData.shared = true;
const shotMat = new THREE.MeshBasicMaterial({ color: 0xbdf6ff, toneMapped: false });
function updateCharges() { const n = Math.floor(G.ch); $('fCh').querySelectorAll('i').forEach((i, k) => i.classList.toggle('on', k < n)); $('bF').classList.toggle('empty', n < 1); }
function dropCoins(x, y, n) { for (let i = 0; i < n; i++) { const m = add(makeCoin()); m.position.set(x, y, 0.4); ents.flying.push({ m, v: new THREE.Vector3((i - (n - 1) / 2) * 2, 6 + Math.random() * 2, 0), t: -i * 0.06 }); } }
let punchT = 0, punchSide = 1, eyeT = 0;
function punch(real) { punchT = 0.28; punchSide = -punchSide; anim.st.face = player.face; anim.st.punchSide = player.face; if (real) { eyeT = 0.18; player.squash = 0.1; } }
function updatePunch(dt) {
  punchT = Math.max(0, punchT - dt); const S = anim.st;
  const tgt = punchT > 0.18 ? 1 : punchT > 0 ? punchT / 0.18 : 0;
  S.punch += (tgt - S.punch) * Math.min(1, dt * (tgt > S.punch ? 40 : 12));
  eyeT = Math.max(0, eyeT - dt); const em = bolt.userData.mat;
  if (em && em.emissiveIntensity !== undefined) { em.userData.e0 ??= em.emissiveIntensity; em.emissiveIntensity = em.userData.e0 * (1 + eyeT * 10); }
  if (bolt.userData.fill) bolt.userData.fill.color.setHex(eyeT > 0 ? 0x9af0ff : 0xfff6ee);
}
function updateGun(dt) {
  updatePunch(dt);
  const p = player;
  const gv = ents.glove;
  if (gv && !gv.taken) {
    gv.m.position.y = gv.y + Math.sin(G.t * 3) * 0.12; gv.m.rotation.y += dt * 2;
    if (G.state === 'play' && Math.abs(p.x - gv.x) < 0.8 && gv.y > p.y - 0.4 && gv.y < p.y + P.PH + 0.6) {
      gv.taken = true; gv.m.visible = false; save.gun = true; store(); G.gun = true; G.ch = 3; $('bF').classList.remove('hidden'); updateCharges();
      sfx.cage(); for (let i = 0; i < 18; i++) spark(gv.x, gv.y, 1.3); toast('⚡ Şimşek eldiveni! Mavi tuşla şimşek fırlat');
    }
  }
  if (!G.gun) { input.fire = false; return; }
  const before = Math.floor(G.ch);
  G.ch = Math.min(3, G.ch + dt * (ents.boss && ents.boss.wallsUp ? 1.1 : 0.5)); $('bF').style.setProperty('--f', G.ch >= 3 ? 1 : G.ch % 1); G.cd = Math.max(0, G.cd - dt);
  if (input.fire) {
    input.fire = false;
    if (G.state === 'play' && G.cd <= 0 && G.ch < 1) { // şarj yok: kol uzanır, sönük kıvılcım
      G.cd = 0.3; punch(); sfx.empty(); for (let i = 0; i < 3; i++) spark(p.x + p.face * 0.7, p.y + 0.8, 0.2);
    } else if (G.state === 'play' && G.ch >= 1 && G.cd <= 0) {
      G.ch -= 1; G.cd = 0.3; punch(true);
      const m = add(new THREE.Group()); const fb = makeSprite('fireball', 0.62, 512 / 173); fb.geometry = fb.geometry.clone(); fb.geometry.translate(-0.62 * 512 / 173 * 0.36, -0.31, 0); fb.material = fb.material.clone(); fb.material.alphaTest = 0.08; fb.material.depthWrite = false; m.add(fb); m.scale.x = p.face; m.userData.fb = fb; toActor(m);
      m.position.set(p.x + p.face * 0.78, p.y + 0.82, 0.35);
      ents.shots.push({ m, x: m.position.x, y: m.position.y, vx: p.face * 11, t: 0 });
      sfx.shot(); vibrate(20); shake = Math.max(shake, 0.12); for (let i = 0; i < 8; i++) spark(m.position.x, m.position.y, 0.7);
      if (p.ground) p.vx -= p.face * 1.6; // geri tepme
    }
  }
  if (Math.floor(G.ch) !== before) updateCharges();
  for (let i = ents.shots.length - 1; i >= 0; i--) {
    const s = ents.shots[i]; s.t += dt; s.x += s.vx * dt; s.m.position.x = s.x; const fl = 1 + Math.sin(s.t * 40) * 0.08; s.m.userData.fb.scale.set(fl, 1 + Math.sin(s.t * 33) * 0.06, 1); s.m.position.y = s.y + Math.sin(s.t * 25) * 0.03;
    if (Math.random() < 0.5) spark(s.x - Math.sign(s.vx) * 0.9, s.y + (Math.random() - 0.5) * 0.3, 0.25);
    const ib = L.iceb.get(`${Math.floor(s.x)},${Math.floor(s.y)}`);
    if (ib && ib.crack) for (const o of [...L.iceb.values()]) if (o.crack && o.x === ib.x && o !== ib) { L.iceb.delete(`${o.x},${o.y}`); const q2 = ents.iceb.find((e) => e.x === o.x && e.y === o.y); if (q2) { q2.m.visible = false; burst(q2.x + 0.5, q2.y + 0.5, 0xc8a070, 14); } }
    if (ib) { const q = ents.iceb.find((e) => e.x === ib.x && e.y === ib.y); L.iceb.delete(`${ib.x},${ib.y}`); if (q) { q.m.visible = false; burst(q.x + 0.5, q.y + 0.5, 0xbfeaff, 16); for (let k = 0; k < 6; k++) spark(q.x + 0.5, q.y + 0.5, 0.8); } sfx.stomp(); if (ib.crack) { if (!G.crackTip) { G.crackTip = true; toast('💥 Çatlak duvar kırıldı!'); } } else if (!G.iceTip) { G.iceTip = true; toast('💧 Buz eridi!'); } }
    let hit = !!ib || s.t > 1.3 || L.solid(Math.floor(s.x), Math.floor(s.y));
    if (!hit) for (const e of ents.enemies) {
      const ey = e.y + (e.yo || 0);
      if (!e.alive || e.hidden || Math.abs(e.x - s.x) > e.w / 2 + 0.15 || s.y < ey - 0.1 || s.y > ey + e.h + 0.35) continue;
      hit = true;
      if (FIREPROOF.has(e.look)) { sfx.bump(); for (let k = 0; k < 6; k++) spark(s.x, s.y, 0.6); if (!G.fpTip) { G.fpTip = true; toast('🔥 Ateş yarasasına şimşek işlemez: üstüne zıpla!'); } break; }
      if (e.type === 'kirpi' && !(e.curled > 0)) { e.curled = SHELL.has(e.look) ? 3 : 2.2; e.stunMax = e.curled; showPips(e); sfx.bump(); burst(e.x, e.y + 0.5, 0x8af0ff, 8); if (SHELL.has(e.look) || HIDE.has(e.look)) burst(e.x, e.y + 0.7, 0xd0702a, 12); toast(e.look === 'asker' ? '💥 Kalkan kırıldı, asker sersemledi! Şimdi üstüne zıpla' : e.look === 'lavsalyangoz' ? '💥 Salyangoz soğudu! Şimdi üstüne zıpla' : e.look === 'kostebek' ? '💥 Köstebek sersemledi! Şimdi üstüne zıpla' : e.look === 'yilan' ? '💥 Yılan sersemledi! Şimdi üstüne zıpla' : e.look === 'salyangoz' ? '💥 Kabuk çatladı, salyangoz sersemledi! Şimdi üstüne zıpla' : 'Kirpi top oldu! Bir daha vur'); }
      else { killEnemy(e, true); sfx.stomp(); vibrate(25); burst(e.x, e.y + 0.5, 0x8af0ff, 14); dropCoins(e.x, e.y + 0.6, 1); }
      break;
    }
    const b = ents.boss;
    if (!hit && b && !b.dead && b.st !== 'wait' && Math.abs(b.x - s.x) < b.w / 2 + 0.2 && s.y > b.y + (b.yOff || 0) - 0.2 && s.y < b.y + (b.yOff || 0) + b.h + 0.2) { hit = true; bossShot(b, s); }
    if (hit) { for (let k = 0; k < 14; k++) spark(s.x, s.y, 1.1); burst(s.x, s.y, 0x7ae8ff, 8); levelRoot.remove(s.m); ents.shots.splice(i, 1); }
  }
}

// ---------- Boss: Dev Paslı Böcek ----------
function setupBoss() {
  if (BOSSES[LEVELS[G.n - 1].bossKind]) return setupKral();
  const B = L.boss;
  const AK = LEVELS[G.n - 1].bossKind === 'akrep', look = AK ? 'devakrep' : 'bocek';
  const m = add(new THREE.Group()); const body = cloneM(look); body.scale.setScalar(AK ? 3.2 : 3.0); m.add(body); const walker = makeWalker(body, look); toActor(m);
  body.traverse((o) => { if (o.isMesh && o.material) { o.material = o.material.clone(); o.material.color?.multiplyScalar(0.9); o.material.emissive = new THREE.Color(0x000000); } });
  const stars = add(new THREE.Group()); for (let i = 0; i < 4; i++) { const s = makeSprite('star', 0.4, ASPECT.star); s.position.set(Math.cos(i * 1.57) * 0.8, 0, Math.sin(i * 1.57) * 0.8); stars.add(s); } stars.visible = false;
  const walls = [B.x0 - 1, B.x1];
  const wallM = walls.map((wx) => { const g = add(new THREE.Group()); for (let i = 0; i < 6; i++) { const c = makeSprite('crate', 1.02, ASPECT.crate); c.position.set(0.5, i, 0.3); g.add(c); } g.position.set(wx, -8, 0); return g; });
  ents.boss = { ...B, name: AK ? 'Dev Akrep' : 'Dev Paslı Böcek', akrep: AK, stingCd: 3, m, body, walker, stars, x: B.x1 - 4, y: B.y, vx: 0, dir: -1, hp: BOSS_HP_BY[G.n] || BOSS_HP, max: BOSS_HP_BY[G.n] || BOSS_HP, si: 0, rage: false, mats: bossMats(body), dbl: false, st: 'wait', t: 0, w: 3.4, h: 1.9, wallX: walls, wallM, wallsUp: false, flash: 0, dead: false };
  const base = L.solid;
  L.solid = (x, y) => (ents.boss && ents.boss.wallsUp && ents.boss.wallX.includes(x) && y < 14) || base(x, y);
}
function updateBoss(dt) {
  const b = ents.boss; if (!b) return;
  if (b.kind === 'kral') return updateKral(dt);
  if (b.rage && !b.dead) dt *= 1.2;
  b.t += dt; const p = player;
  for (const [i, g] of b.wallM.entries()) g.position.y += ((b.wallsUp ? b.y : b.y - 8) - g.position.y) * Math.min(1, dt * 6) + (i ? 0 : 0);
  if (b.dead) {
    b.m.rotation.z += dt * 3; b.m.position.y += dt * (3 - b.t * 6); b.m.scale.setScalar(Math.max(0.01, 1 - b.t * 0.6));
    if (b.t > 1.6 && b.m.visible) { b.m.visible = false; landShip(); }
    return;
  }
  const fr = b.hp / b.max;
  if (b.st === 'wait') { if (p.x > b.x0 + 2) { b.wallsUp = true; b.st = 'roar'; b.t = 0; sfx.bump(); G.ch = Math.max(G.ch, 3); updateCharges(); toast(`⚠️ ${b.name}! Duvara çarpıp sersemleyince ateş et!`); } }
  else if (b.st === 'roar' || b.st === 'rage') { b.vx = 0; b.m.position.y = b.y + Math.abs(Math.sin(b.t * 20)) * 0.15; if (b.t > (b.st === 'rage' ? 1.4 : 1.2)) { b.st = 'walk'; b.t = 0; } }
  else if (b.st === 'walk') { // sabit döngü: arenanın ortasına yürür
    const cx = (b.x0 + b.x1) / 2; b.dir = cx < b.x ? -1 : 1; b.vx = b.dir * (1.6 + (1 - fr) * 1.0) * (b.rage ? 1.25 : 1);
    if (Math.abs(cx - b.x) < 0.3) { b.vx = 0; b.x = cx; if (b.akrep) { b.st = 'sting'; b.t = 0; b.fired = 0; } else { b.st = 'prep'; b.t = 0; b.dir = (b.si++ % 2) ? -1 : 1; } }
  } else if (b.st === 'sting') { // kuyruktan zehir: sabit iki noktaya; düşeceği yer işaretli
    b.vx = 0; if (b.walker) b.walker.sting = Math.min(1, b.t / 0.5);
    const vol = b.rage || (b.phase || 1) >= 2 ? 2 : 1;
    if (b.fired < vol && b.t > 0.6 + b.fired * 0.9) { b.fired++; throwSpore(b, 'w3/venom', bossTargets(b, b.fired)); sfx.shot(); }
    if (b.t > 1.1 + vol * 0.9) { b.st = 'prep'; b.t = 0; b.dir = (b.si++ % 2) ? -1 : 1; if (b.walker) b.walker.sting = 0; }
  } else if (b.st === 'prep') { b.vx = 0; b.m.position.x = b.x + Math.sin(b.t * 60) * 0.06; if (b.t > (b.dbl ? 0.55 : 0.8)) { b.st = 'charge'; b.t = 0; b.vx = b.dir * (6.5 + (1 - fr) * 2.0) * (b.rage ? 1.15 : 1); sfx.spring(); } }
  else if (b.st === 'charge') {
    const front = b.x + b.dir * b.w / 2;
    if ((b.dir < 0 && front <= b.x0 + 0.05) || (b.dir > 0 && front >= b.x1 - 0.05)) {
      sfx.stomp(); vibrate(60); burst(front, b.y + 1, 0xd8b070, 16); shake = 0.4; b.vx = 0;
      if (b.rage && !b.dbl) { b.dbl = true; b.dir = -b.dir; b.st = 'prep'; b.t = 0; } // öfke: peş peşe ikinci hücum
      else { b.dbl = false; b.st = 'stun'; b.t = 0; b.winHits = 0; b.tiredMax = b.rage ? 1.7 : 2.2; toast('⚡ Şimdi ateş et!'); }
    }
  } else if (b.st === 'stun') { b.vx = 0; b.stars.visible = true; b.stars.rotation.y += dt * 6; if (b.t > (b.tiredMax || 2.2)) { b.st = 'walk'; b.t = 0; b.stars.visible = false; } }
  b.x = Math.max(b.x0 + b.w / 2, Math.min(b.x1 - b.w / 2, b.x + b.vx * dt));
  if (b.st !== 'prep') b.m.position.x = b.x;
  b.m.position.set(b.m.position.x, b.st === 'roar' || b.st === 'rage' ? b.m.position.y : b.y, 0);
  b.m.rotation.y = b.dir > 0 ? 0 : Math.PI; b.m.rotation.z = b.st === 'stun' ? Math.sin(b.t * 8) * 0.06 : 0;
  b.stars.position.set(b.x, b.y + b.h + 0.4, 0);
  if (b.walker) b.walker.update(dt, b.st === 'stun' ? 0 : b.st === 'prep' ? 3 : b.vx * 0.6, G.t);
  bossGlow(b, dt);
  bossContact(b);
}
// ---------- Boss ortak: can, isabet, öfke, temas, can barı ----------
const BOSS_HP = 9;
const BOSS_HP_BY = { 20: 6, 40: 6, 60: 8, 80: 8, 100: 10, 120: 10, 140: 14 };
/** Sabit hareket döngüleri: boss Bolt'a göre karar vermez; sıra her turda aynıdır, öğrenilir.
 *  walk/leap hedefi: L sol, R sağ, C orta. Tek açık an: döngünün sonundaki 'tired'. */
const SCRIPTS = {
  kral: { p1: ['walk:R', 'shout', 'leap:L', 'punch', 'tired'], p2: ['walk:C', 'shout', 'leap:R', 'leap:L', 'punch', 'tired'] },
  golem: { p1: ['walk:R', 'rain', 'walk:L', 'punch', 'tired'], p2: ['rain', 'leap:R', 'shout', 'punch', 'tired'] },
  ejder: { p1: ['leap:R', 'rain', 'walk:C', 'shout', 'tired'], p2: ['leap:L', 'rain', 'leap:R', 'shout', 'punch', 'tired'] },
  dev: { p1: ['walk:C', 'rain', 'punch', 'tired'], p2: ['leap:R', 'rain', 'shout', 'leap:L', 'punch', 'tired'] },
  amiral: { p1: ['walk:R', 'shout', 'sweep', 'leap:C', 'punch', 'tired', 'walk:L', 'shout', 'sweep', 'leap:C', 'punch', 'tired'], p2: ['leap:C', 'sweep', 'shout', 'rain', 'punch', 'tired'], p3: ['sweep', 'leap:R', 'rain', 'sweep', 'shout', 'punch', 'tired'] },
};
function bossHeart(b) { // boss yarı canına inince arenada bir kez kalp belirir
  if (b.heartGiven) return; b.heartGiven = true; const x = (b.x0 + b.x1) / 2 + (b.x < (b.x0 + b.x1) / 2 ? 4 : -4), y = (L.cols[Math.floor(x)] || b.y) + 1.1;
  const m = add(makeSprite('heart', 0.62, ASPECT.heart)); m.geometry = m.geometry.clone(); m.geometry.translate(0, -0.31, 0); m.position.set(x, y, 0.2); ents.hearts.push({ x, y, m, taken: false }); burst(x, y, 0xff4a5a, 12); toast('❤ Arenada kalp belirdi!');
}
const BOSSES = {
  kral: { model: 'kral', name: 'Mantar Kral', proj: 'w2/sporeball' },
  golem: { model: 'golem', name: 'Buz Golemi', proj: 'w4/snowball' },
  ejder: { model: 'lavejderi', name: 'Lav Ejderi', proj: 'w5/fireball' },
  dev: { model: 'kristaldev', name: 'Kristal Dev', proj: 'w6/boulder' },
  amiral: { model: 'amiral_rig', name: 'Amiral', proj: 'w7/bolt', hp: 12, phases: true },
};
function bossMats(root) { const r = []; root.traverse((o) => { if (o.isMesh && o.material) { o.material = o.material.clone(); r.push({ m: o.material, e: o.material.emissive ? o.material.emissive.clone() : new THREE.Color(0) }); } }); return r; }
const _red = new THREE.Color(0xff1a10), _wh = new THREE.Color(0xffffff), _yel = new THREE.Color(0xffd21a);
/** Savunmasız an: sarı nabız + kısa "esneme" (vuruş anı açıkça görünsün) + üstte hedef halkası */
function bossGlow(b, dt) {
  b.flash = Math.max(0, (b.flash || 0) - dt);
  const v = !b.dead && bossVulnerable(b);
  if (v && !b.vWas) { b.vT = 0; sfx.coin(); for (let k = 0; k < 10; k++) spark(b.x, b.y + (b.yOff || 0) + b.h, 0.9); }
  b.vWas = v; b.vT = (b.vT || 0) + dt;
  const k = b.rage ? 0.65 + Math.sin(G.t * 9) * 0.25 : 0, ky = v ? 0.55 + Math.sin(G.t * 14) * 0.35 : 0;
  for (const q of b.mats) { if (!q.m.emissive) continue; q.m.emissive.copy(q.e).lerp(_red, k); if (ky) q.m.emissive.lerp(_yel, ky); if (b.flash > 0) q.m.emissive.lerp(_wh, Math.min(1, b.flash * 5)); }
  if (b.m && !b.dead) { const s = v && b.vT < 0.35 ? Math.sin((b.vT / 0.35) * Math.PI) * 0.12 : 0; b.m.scale.set(1 - s * 0.4, 1 + s, 1 - s * 0.4); }
  if (!b.vMark) { b.vMark = add(new THREE.Mesh(new THREE.RingGeometry(0.42, 0.6, 40), new THREE.MeshBasicMaterial({ color: 0xffe94a, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, toneMapped: false }))); toActor(b.vMark); }
  b.vMark.material.opacity = v ? 0.65 + Math.sin(G.t * 14) * 0.3 : 0;
  b.vMark.position.set(b.x, b.y + (b.yOff || 0) + b.h + 0.9 + Math.sin(G.t * 6) * 0.12, 0.6); b.vMark.rotation.z += dt * 3;
}
function bossVulnerable(b) { return b.kind === 'kral' ? b.st === 'tired' : b.st === 'stun'; }
function bossShot(b, s) {
  if (!bossVulnerable(b)) { sfx.bump(); for (let k = 0; k < 6; k++) spark(s.x, s.y, 0.6); if (!G.bossTip) { G.bossTip = true; toast(b.kind === 'kral' ? 'Zırhı sert! Yumruktan sonra yorulunca ateş et' : 'Zırhı sert! Duvara çarpıp sersemleyince ateş et'); } return; }
  b.hp = Math.max(0, b.hp - 1); b.flash = 0.25; b.winHits = (b.winHits || 0) + 1; if (b.winHits >= 2) b.tiredMax = Math.min(b.tiredMax || 9, b.t + 0.35); if (b.hp <= b.max * 0.5 && b.hp > 0) bossHeart(b); sfx.stomp(); vibrate(40); burst(s.x, s.y, b.kind === 'kral' ? 0xb8ff4a : 0xffa040, 14); shake = Math.max(shake, 0.2);
  if (b.hp <= 0) {
    b.dead = true; b.t = 0; b.wallsUp = false; b.stars.visible = false; if (b.ring) b.ring.material.opacity = 0;
    for (const s2 of ents.sballs) { levelRoot.remove(s2.m); if (s2.mk) levelRoot.remove(s2.mk); } ents.sballs = [];
    sfx.cage(); toast(`💥 ${b.name} yenildi!`); shake = 0.6; return;
  }
  if (b.hp > 0 && !b.phases && (b.phase || 1) === 1 && b.hp <= b.max * 0.66) { b.phase = 2; b.si = 0; }
  if (b.phases && b.phase === 1 && b.hp <= b.max * 0.66) { b.phase = 2; b.si = 0; b.st = 'rage'; b.t = 0; b.stars.visible = false; b.vx = 0; sfx.bump(); shake = 0.5; toast('⚙️ Amiral 2. aşamada: enerji topları çoğaldı!'); }
  if (!b.rage && b.hp <= b.max * 0.25) { b.rage = true; b.si = 0; b.st = 'rage'; b.t = 0; b.stars.visible = false; b.vx = 0; sfx.bump(); shake = 0.5; toast(`🔥 ${b.name} öfkelendi!`); }
}
/** Temas: üstten değmek kimseye zarar vermez (sekersin), yandan değmek can götürür */
function bossContact(b) {
  const p = player;
  if (G.state !== 'play' || b.st === 'wait' || b.dead) return;
  const by = b.y + (b.yOff || 0);
  if ((G.passT || 0) > G.t) return; // kafadan sekip üstünden geçerken yan temas sayılmaz
  if (Math.abs(p.x - b.x) < (P.PW + b.w) / 2 - 0.1 && p.y < by + b.h && p.y + P.PH > by + 0.1) {
    const top = p.vy < -1 && (p.prevY ?? p.y) > by + b.h * 0.55;
    if (top) { // kafadan sek: gittiğin yöne, boss'un üstünden aşarak öbür tarafa
      const dir = input.right ? 1 : input.left ? -1 : p.face || 1;
      p.vy = P.STOMP_HOLD * 1.05; p.noCut = true; p.vx = dir * P.RUN; p.face = dir; G.passT = G.t + 0.55; sfx.spring(); dust(p.x, by + b.h, 4);
    } else hurt(b.x);
  }
}
let barTrail = 1, barHold = 0, barShown = null;
function bossBar(b, dt = 0) {
  const el = $('bossBar');
  if (!b || (b.dead && b.t > 1.2) || b.st === 'wait') { if (barShown !== false) { el.classList.add('hidden'); barShown = false; barTrail = 1; } return; }
  if (!barShown) { el.classList.remove('hidden'); barShown = true; $('bossName').textContent = b.name; barTrail = b.hp / b.max; }
  const f = b.hp / b.max;
  if (barTrail > f) { barHold += dt; if (barHold > 0.45) barTrail = Math.max(f, barTrail - dt * 0.6); } else { barTrail = f; barHold = 0; }
  $('bossFill').style.width = `${f * 100}%`; $('bossTrail').style.width = `${barTrail * 100}%`;
  el.classList.toggle('rage', !!b.rage); el.classList.toggle('vuln', !b.dead && bossVulnerable(b));
}
// ---------- Boss: Mantar Kral ----------
// Yürür; uzaktaysa bağırıp spor topları atar (şimşek topları patlatır); yakındaysa yumruk kombosuyla yere vurur
// (yerdeysen can gider, zıpla!). Vuruştan sonra yorulur: o sırada kafasına zıpla. 3 can.
function setupKral() {
  const B = L.boss;
  const BK = BOSSES[LEVELS[G.n - 1].bossKind], GO = BK.model === 'golem';
  const m = add(new THREE.Group()); const body = cloneM(BK.model); m.add(body); toActor(m);
  body.traverse((o) => { if (o.isMesh && o.material) o.material = o.material.clone(); });
  const rig = kralRig(body);
  const stars = add(new THREE.Group()); for (let i = 0; i < 4; i++) { const st = makeSprite('star', 0.4, ASPECT.star); st.position.set(Math.cos(i * 1.57) * 0.9, 0, Math.sin(i * 1.57) * 0.9); stars.add(st); } stars.visible = false;
  const walls = [B.x0 - 1, B.x1];
  const wallM = walls.map((wx) => { const g = add(new THREE.Group()); for (let i = 0; i < 6; i++) { const c = makeSprite('crate', 1.02, ASPECT.crate); c.position.set(0.5, i, 0.3); g.add(c); } g.position.set(wx, -8, 0); return g; });
  const ring = add(new THREE.Mesh(new THREE.RingGeometry(0.36, 0.45, 48), new THREE.MeshBasicMaterial({ color: 0xb8ff4a, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, toneMapped: false }))); ring.rotation.x = -Math.PI / 2; toActor(ring);
  const shadow = add(new THREE.Mesh(new THREE.CircleGeometry(1, 32), new THREE.MeshBasicMaterial({ color: 0x1a0830, transparent: true, opacity: 0, depthWrite: false }))); shadow.rotation.x = -Math.PI / 2; shadow.scale.set(1.4, 0.5, 1); toActor(shadow);
  ents.boss = { ...B, kind: 'kral', golem: GO, proj: BK.proj, phases: !!BK.phases, phase: 1, name: BK.name, shadow, atk: 0, yOff: 0, lx0: 0, lx1: 0, dblLeap: false, mats: bossMats(body), rage: false, bk: LEVELS[G.n - 1].bossKind, si: 0, max: BOSS_HP_BY[G.n] || BK.hp || BOSS_HP, waveHit: false, m, body, rig, stars, ring, x: B.x1 - 4, y: B.y, vx: 0, dir: -1, hp: BOSS_HP_BY[G.n] || BK.hp || BOSS_HP, st: 'wait', t: 0, w: 2.3, h: 2.9, wallX: walls, wallM, wallsUp: false, flash: 0, dead: false, fired: 0, slammed: false, tipPunch: false };
  const base = L.solid;
  L.solid = (x, y) => (ents.boss && ents.boss.wallsUp && ents.boss.wallX.includes(x) && y < 14) || base(x, y);
}
/** Büyük Sıçrayış: çömelir (gölge iner), Bolt'un üstünden aşıp öbür tarafa atlar; altından koşarak geçilir */
function kralLeap(b, cornered) {
  const p = player, lo = b.x0 + b.w / 2 + 0.2, hi = b.x1 - b.w / 2 - 0.2;
  let tx = p.x + Math.sign(p.x - b.x || 1) * 4;               // oyuncunun öbür yanı
  if (cornered) tx = p.x - b.x0 < 3 ? hi - 1 : lo + 1;       // köşedeyse arenanın öbür ucuna: oyuncuya yer açar
  b.lx0 = b.x; b.lx1 = Math.max(lo, Math.min(hi, tx)); b.st = 'crouch'; b.t = 0;
  if (!b.tipLeap) { b.tipLeap = true; toast('🍄 Kral sıçrayacak: altından koş!'); }
}
/** Sabit atış noktaları: arenayı bölen iki farklı dizi dönüşümlü; aralarda her zaman güvenli yer kalır */
function bossTargets(b, k) { const W = b.x1 - b.x0, F = k % 2 ? [0.18, 0.5, 0.82] : [0.33, 0.66, 0.95]; return F.map((f) => b.x0 + W * f); }
function bossRain(b) { const W = b.x1 - b.x0, odd = (b.si % 2) === 1; const F = b.rage ? [0.08, 0.24, 0.4, 0.56, 0.72, 0.88] : odd ? [0.12, 0.37, 0.62, 0.87] : [0.25, 0.5, 0.75, 0.97]; return F.map((f) => b.x0 + W * f); }
function bossSweep(b) {
  if (!b.sw) { const g = add(new THREE.Group()); const bar = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 1.0), new THREE.MeshBasicMaterial({ color: 0xff2a2a, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); bar.position.y = 0.5; g.add(bar);
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.2), new THREE.MeshBasicMaterial({ map: glowTex2(), color: 0xff4a3a, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); gl.position.y = 0.55; g.add(gl); g.visible = false; toActor(g); b.sw = { m: g, x: 0, dir: 1 }; }
  return b.sw;
}
let _gt2 = null; function glowTex2() { if (_gt2) return _gt2; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); _gt2 = new THREE.CanvasTexture(c); return _gt2; }
function nextStep(b) {
  const go = (st) => { b.st = st; b.t = 0; }, sc = SCRIPTS[b.bk] || SCRIPTS.kral;
  const list = (b.rage && sc.p3) || ((b.phase || 1) >= 2 || b.hp <= b.max * 0.66 ? sc.p2 : sc.p1);
  const step = list[b.si % list.length]; b.si++;
  const [k, a] = step.split(':'), lo = b.x0 + b.w / 2 + 0.6, hi = b.x1 - b.w / 2 - 0.6, X = a === 'L' ? lo : a === 'R' ? hi : (lo + hi) / 2;
  if (k === 'walk') { b.tx = X; go(Math.abs(X - b.x) < 0.3 ? 'shout' : 'walk'); b.fired = 0; }
  else if (k === 'leap') { if (Math.abs(X - b.x) < 1) return nextStep(b); b.lx0 = b.x; b.lx1 = X; go('crouch'); if (!b.tipLeap) { b.tipLeap = true; toast('⚠️ Sıçrayacak: gölgeden uzak dur!'); } }
  else if (k === 'shout' || k === 'rain' || k === 'sweep') { go(k); b.fired = 0; if (k === 'sweep' && !b.tipSweep) { b.tipSweep = true; toast('🔴 Lazer duvarı geliyor: üstünden atla!'); } }
  else if (k === 'punch') { go('punch'); b.slammed = false; b.waveHit = false; if (!b.tipPunch) { b.tipPunch = true; toast('👊 Yere vuracak: halka gelince zıpla!'); } }
  else if (k === 'tired') { go('tired'); b.winHits = 0; b.tiredMax = b.rage ? 1.7 : 2.2; toast('⚡ Şimdi ateş et!'); }
}
/** Tek mermi: hedefe yay çizerek atılır, düşeceği yer yeşil/mavi işaretle gösterilir (spor topu güncellemesini kullanır) */
const arrowGeo = (() => { const sh = new THREE.CylinderGeometry(0.025, 0.025, 0.5, 6); sh.rotateZ(Math.PI / 2); const hd = new THREE.ConeGeometry(0.07, 0.16, 8); hd.rotateZ(-Math.PI / 2); hd.translate(0.31, 0, 0); return [sh, hd]; })();
const arrowMats = [new THREE.MeshStandardMaterial({ color: 0x7a4a22, roughness: 0.8 }), new THREE.MeshStandardMaterial({ color: 0x9aa3ad, roughness: 0.35, metalness: 0.6 }), new THREE.MeshStandardMaterial({ color: 0xe8e0d0, roughness: 0.9, side: THREE.DoubleSide })];
const fletchGeo = new THREE.PlaneGeometry(0.14, 0.09);
function spikeShot(x, y, dir) { // kirpi oku: ahşap gövde, metal uç, tüy
  const m = new THREE.Group(); m.add(new THREE.Mesh(arrowGeo[0], arrowMats[0]), new THREE.Mesh(arrowGeo[1], arrowMats[1]));
  for (const r of [0.6, -0.6]) { const f = new THREE.Mesh(fletchGeo, arrowMats[2]); f.position.x = -0.22; f.rotation.x = r; f.rotation.z = 0.25; m.add(f); }
  add(m); m.scale.x = dir; m.position.set(x, y, 0.3); toActor(m); (ents.spikes || (ents.spikes = [])).push({ m, x, y, vx: dir * 6.5, t: 0 }); }
function updateSpikes(dt) {
  const a = ents.spikes || []; for (let i = a.length - 1; i >= 0; i--) { const s = a[i]; s.t += dt; s.x += s.vx * dt; s.m.position.x = s.x;
    let gone = s.t > 1.6 || L.solid(Math.floor(s.x), Math.floor(s.y));
    const p = player; if (!gone && G.state === 'play' && Math.abs(p.x - s.x) < P.PW / 2 + 0.15 && s.y > p.y - 0.05 && s.y < p.y + P.PH) { hurt(s.x); gone = true; }
    if (gone) { levelRoot.remove(s.m); a.splice(i, 1); } }
}
function lob(fromX, fromY, tx, img, n = 1) {
  const gy = (L.cols[Math.floor(tx)] || 2) + 0.25, T = 1.0, vx = (tx - fromX) / T, vy = ((gy - fromY) + 0.5 * 16 * T * T) / T;
  const m = add(makeSprite(img, 0.55, 256 / 121)); m.geometry = m.geometry.clone(); m.geometry.translate(0, -0.27, 0); toActor(m);
  const mk = add(new THREE.Mesh(new THREE.CircleGeometry(0.4, 24), new THREE.MeshBasicMaterial({ color: 0x9ad8ff, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }))); mk.rotation.x = -Math.PI / 2; mk.scale.set(1.3, 0.55, 1); mk.position.set(tx, gy - 0.2, 0.4); toActor(mk);
  m.position.set(fromX, fromY, 0.5); ents.sballs.push({ m, mk, x: fromX, y: fromY, vx, vy, t: 0 });
}
function throwSpore(b, img = 'w2/sporeball', targets = null) {
  const p = player, fromX = b.x + b.dir * 0.8, fromY = b.y + (b.akrep ? 3.0 : 2.4);
  for (let i = 0; i < 3; i++) {
    const T = 0.95 + i * 0.25, tx = Math.max(b.x0 + 0.6, Math.min(b.x1 - 0.6, targets ? targets[i] : p.x + (i - 1) * 2.0)), gy = (L.cols[Math.floor(tx)] || b.y) + 0.25, vx = (tx - fromX) / T, vy = ((gy - fromY) + 0.5 * 16 * T * T) / T;
    const PS = { 'w3/venom': [0.6, 256 / 115], 'w4/snowball': [0.8, 256 / 121], 'w5/fireball': [0.75, 332 / 173], 'w6/boulder': [0.8, 176 / 233], 'w7/bolt': [0.6, 268 / 121] }[img] || [1.0, 256 / 198];
    const m = add(makeSprite(img, PS[0], PS[1])); m.geometry = m.geometry.clone(); m.geometry.translate(0, -0.5, 0); toActor(m);
    // düşeceği yer: yerde yeşil işaret (top inene kadar)
    const mk = add(new THREE.Mesh(new THREE.CircleGeometry(0.42, 24), new THREE.MeshBasicMaterial({ color: 0xb8ff4a, transparent: true, opacity: 0.0, depthWrite: false, toneMapped: false }))); mk.rotation.x = -Math.PI / 2; mk.scale.set(1.3, 0.55, 1); mk.position.set(tx, (L.cols[Math.floor(tx)] || b.y) + 0.05, 0.4); toActor(mk);
    m.position.set(fromX, fromY, 0.5); ents.sballs.push({ m, mk, x: fromX, y: fromY, vx, vy, t: -i * 0.12 });
  }
}
function updateSballs(dt) {
  const p = player;
  for (let i = ents.sballs.length - 1; i >= 0; i--) {
    const s = ents.sballs[i]; s.t += dt; if (s.mk) s.mk.material.opacity = 0.35 + Math.sin(G.t * 18) * 0.2; if (s.t < 0) { s.m.visible = false; continue; } s.m.visible = true;
    s.vy -= 16 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.m.position.set(s.x, s.y, 0.5); s.m.rotation.z += dt * 5; s.m.scale.x = s.vx < 0 ? 1 : -1;
    let pop = L.solid(Math.floor(s.x), Math.floor(s.y - 0.3)) || s.y < -3 || s.t > 4;
    for (const sh of ents.shots) if (Math.abs(sh.x - s.x) < 0.7 && Math.abs(sh.y - s.y) < 0.7) { pop = true; sh.t = 99; }
    if (!pop && G.state === 'play' && Math.abs(p.x - s.x) < 0.6 && s.y > p.y - 0.2 && s.y < p.y + P.PH + 0.3) { pop = true; hurt(s.x); }
    if (pop) { burst(s.x, s.y, 0xb8ff4a, 10); levelRoot.remove(s.m); if (s.mk) levelRoot.remove(s.mk); ents.sballs.splice(i, 1); }
  }
}
function updateKral(dt) {
  const b = ents.boss, p = player; if (b.rage && !b.dead) dt *= 1.25; b.t += dt;
  for (const g of b.wallM) g.position.y += ((b.wallsUp ? b.y : b.y - 8) - g.position.y) * Math.min(1, dt * 6);
  if (b.dead) {
    b.m.rotation.z += dt * 2.5; b.m.position.y += dt * (3 - b.t * 6); b.m.scale.setScalar(Math.max(0.01, 1 - b.t * 0.6));
    if (b.t > 1.6 && b.m.visible) { b.m.visible = false; landShip(); }
    return;
  }
  const toward = () => { b.dir = p.x < b.x ? -1 : 1; };
  const go = (st) => { b.st = st; b.t = 0; };
  const fr = b.hp / b.max;
  if (b.st === 'wait') { if (p.x > b.x0 + 2) { b.wallsUp = true; go('roar'); sfx.bump(); G.ch = Math.max(G.ch, 3); updateCharges(); toast(`⚠️ ${b.name}! Yumruktan sonra yorulunca ateş et!`); } }
  else if (b.st === 'roar' || b.st === 'rage') { toward(); b.vx = 0; if (b.t > (b.st === 'rage' ? 1.5 : 1.8)) nextStep(b); }
  else if (b.st === 'walk') { // döngüdeki sabit noktaya yürür
    b.dir = b.tx < b.x ? -1 : 1; b.vx = b.dir * (1.6 + (1 - fr) * 0.8);
    if (Math.abs(b.tx - b.x) < 0.25) { b.vx = 0; nextStep(b); }
  } else if (b.st === 'shout') {
    b.vx = 0; toward();
    const vol = b.rage ? 3 : 2, gap = b.rage ? 0.8 : 0.9;
    if (b.fired < vol && b.t > 0.7 + b.fired * gap) { b.fired++; throwSpore(b, b.proj, bossTargets(b, b.fired)); sfx.shot(); }
    if (b.t > 1.0 + vol * gap) nextStep(b);
  } else if (b.st === 'rain') { // tavandan yağmur: düşeceği yerler önceden işaretli, aralarında güvenli boşluk var
    b.vx = 0; const n = b.rage ? 6 : 4, xs = bossRain(b);
    if (b.fired < n && b.t > 0.5 + b.fired * 0.32) { lob(xs[b.fired], b.y + 9, xs[b.fired], b.proj); b.fired++; if (b.fired === 1) sfx.shot(); }
    if (b.t > 0.5 + n * 0.32 + 1.3) nextStep(b);
  } else if (b.st === 'sweep') { // yerde ilerleyen lazer duvarı: üstünden atla
    b.vx = 0; const S = bossSweep(b); const dir = S.dir, start = dir > 0 ? b.x0 + 0.5 : b.x1 - 0.5;
    if (b.t < 0.9) { S.m.visible = Math.floor(b.t * 10) % 2 === 0; S.x = start; } else { S.m.visible = true; S.x += dir * 7.5 * dt; }
    S.m.position.set(S.x, b.y, 0.4);
    if (b.t > 0.9 && G.state === 'play' && Math.abs(p.x - S.x) < 0.4 && p.y < b.y + 1.05) { hurt(S.x - dir); }
    if ((dir > 0 && S.x > b.x1) || (dir < 0 && S.x < b.x0)) { S.m.visible = false; S.dir = -dir; nextStep(b); }
  } else if (b.st === 'punch') {
    b.vx = 0;
    // yer dalgası: halkanın yarıçapı = hasar mesafesi; halka Bolt'un altından geçerken yerdeysen can gider
    const tSlam = 1.1, R0 = 0.45, rr = b.t < tSlam ? 1 : 1 + (b.t - tSlam) * 16, rad = R0 * rr;
    b.ring.material.opacity = b.t < tSlam ? 0.3 + Math.sin(b.t * 20) * 0.15 : rad < 7.5 ? 0.85 : Math.max(0, 0.85 - (rad - 7.5) * 0.5);
    b.ring.scale.setScalar(rr); b.ring.position.set(b.x, b.y + 0.06, 0);
    if (!b.slammed && b.t > tSlam) { b.slammed = true; sfx.stomp(); vibrate(80); shake = 0.5; dust(b.x - 1, b.y, 10); dust(b.x + 1, b.y, 10); }
    if (b.slammed && rad < 7.5) { if (Math.random() < 0.6) { dust(b.x - rad, b.y, 1); dust(b.x + rad, b.y, 1); }
      const d = Math.abs(p.x - b.x); if (!b.waveHit && G.state === 'play' && p.ground && d > rad - 0.7 && d < rad + 0.25) { b.waveHit = true; hurt(b.x); } }
    if (b.t > 2.0) { b.ring.material.opacity = 0; nextStep(b); }
  } else if (b.st === 'crouch') {
    b.vx = 0; b.shadow.material.opacity = Math.min(0.7, b.t * 1.4); b.shadow.position.set(b.lx1, b.y + 0.04, 0.3);
    if (b.t > 0.55) { go('leap'); sfx.spring(); dust(b.x, b.y, 8); }
  } else if (b.st === 'leap') {
    const T = 1.3, k = Math.min(1, b.t / T); b.x = b.lx0 + (b.lx1 - b.lx0) * k; b.yOff = Math.sin(k * Math.PI) * 2.9; b.vx = 0;
    b.dir = b.lx1 > b.lx0 ? 1 : -1; b.shadow.material.opacity = 0.7; b.shadow.position.set(b.lx1, b.y + 0.04, 0.3);
    if (k >= 1) { b.yOff = 0; go('land'); b.shadow.material.opacity = 0; sfx.stomp(); vibrate(70); shake = 0.45; dust(b.x - 1, b.y, 10); dust(b.x + 1, b.y, 10);
      if (G.state === "play" && Math.abs(p.x - b.x) < b.w / 2 + 0.2 && p.y < b.y + 1) hurt(b.x); }
  } else if (b.st === 'land') {
    b.vx = 0; if (b.t > 0.5) nextStep(b);
  } else if (b.st === 'tired') {
    b.vx = 0; b.stars.visible = true; b.stars.rotation.y += dt * 6;
    if (b.t > (b.tiredMax || 2.0)) { b.stars.visible = false; nextStep(b); }
  }
  b.x = Math.max(b.x0 + b.w / 2, Math.min(b.x1 - b.w / 2, b.x + b.vx * dt));
  if (b.st !== 'leap') b.x = Math.max(b.x0 + b.w / 2, Math.min(b.x1 - b.w / 2, b.x));
  b.m.position.set(b.x, b.y + b.yOff, 0);
  const tr = (b.dir > 0 ? -0.5 : Math.PI + 0.5); b.m.rotation.y += (tr - b.m.rotation.y) * Math.min(1, dt * 6);
  b.m.rotation.z = 0; b.rig.update(dt, b.st === 'rage' ? 'shout' : b.flash > 0 ? 'hit' : b.st, b.flash > 0 ? 0.25 - b.flash : b.t, b.vx);
  b.stars.position.set(b.x, b.y + b.yOff + b.h + 0.5, 0);
  bossGlow(b, dt);
  bossContact(b);
}
// gemi iner (20. bölüm sonu)
function landShip() {
  const s = add(cloneM('ship')); s.position.set(L.end.x, L.end.y + 14, -0.3);
  ents.ship = { m: s, st: 'land', t: 0, x: L.end.x, y: L.end.y };
  toast('🚀 Şimşek gemisi geldi! Gemiye bin!');
}
function updateShip(dt) {
  const s = ents.ship; if (!s) return; s.t += dt;
  if (s.st === 'land') { s.m.position.y += (s.y - s.m.position.y) * Math.min(1, dt * 2.2); s.m.rotation.z = Math.sin(s.t * 3) * 0.05; if (s.t > 2.4) { s.st = 'wait'; dust(s.x - 1.5, s.y, 8); dust(s.x + 1.5, s.y, 8); } }
  else if (s.st === 'wait') { s.m.position.y = s.y + Math.sin(s.t * 2) * 0.03; if (G.state === 'play' && player.x > s.x - 1.2) { s.st = 'board'; s.t = 0; win(); } }
  else if (s.st === 'board') {
    // hayvanlar ve Bolt gemiye koşar, sonra gemi havalanır
    bolt.position.x += (s.x - bolt.position.x) * Math.min(1, dt * 3); bolt.scale.setScalar(Math.max(0.01, BOLT_S * (1 - s.t * 0.7)));
    if (s.t > 1.4) { s.st = 'fly'; s.t = 0; bolt.visible = false; sfx.spring(); }
  } else if (s.st === 'fly') { s.m.position.y += dt * (2 + s.t * 10); s.m.position.x += dt * s.t * 6; s.m.rotation.z = -Math.min(0.5, s.t * 0.4); if (s.t < 1.5) dust(s.x + (Math.random() - 0.5) * 3, s.y, 1); }
}

// ---------- Para, kafes, mantar, direkler, can, yıldız ----------
const SIGN_TIP = { move: '◀ ▶ tuşlarıyla yürü', jump: 'Sarı tuş: zıpla! Basılı tutarsan daha yükseğe', stomp: 'Böceklerin üstüne zıpla, ez!', spike: 'Kirpinin üstüne zıplama, üstünden atla!', spring: 'Mantara bas, yükseğe fırla!', bounce: 'Renkli mantarlar: pembe az, turkuaz orta, altın çok zıplatır!', spore: 'Spor bulutuna gir: yukarı süzülürsün! Sonra yönünü seç', snail: 'Salyangozun kabuğu sert: önce şimşekle vur, sonra üstüne zıpla!', crumble: 'Çatlak kum kayaları basınca çöker: üstünde durma, hemen atla!', sand: 'Bataklık kumu seni yavaşlatır, zıplaman kısalır!', storm: 'Kum fırtınası seni geri iter: koşmaya devam et!', lava: 'Lava değme: can götürür!', magma: 'Magma kayası iner çıkar: tepedeyken atla!', bat: 'Ateş yarasası dalış yapar: şimşek işlemez, üstüne zıpla!', chase: '🌋 Lav geliyor! Durmadan koş!', rocks: 'Tavandan kaya düşer: altında durma!', cart: 'Maden arabasına bin, karşıya taşısın!', ride: '🛤️ Vagona bin: kendi gider! Ray bitince zıpla, ▶ hızlandırır ◀ yavaşlatır', crystal: 'Kristal köprü basınca çatlar: üstünde durma, hemen atla!', mole: 'Köstebek yerden çıkar: dışarıdayken şimşekle vur, sonra üstüne zıpla!', dark: '🔦 Karanlık! Parlayan kristallere dokun, etraf aydınlansın', cloud: 'Bulutlar basınca kaybolur: hızlı geç!', wind: 'Rüzgâr sütunu seni yukarı taşır!', drone: 'Drone dalış yapar: üstüne zıpla!', belt: 'Konveyör bant seni taşır!', laser: 'Lazer açılıp kapanır: kapalıyken geç!', asker: 'Askerin kalkanı sert: önce şimşekle vur, sonra üstüne zıpla!', ice: 'Buz kaygandır: erkenden yavaşla, kayarak düşme!', icicle: 'Sarkıtların altından hızlı geç: titreyince düşer!', iceblock: 'Buz blokları yolu kapatır: şimşekle erit!', yeti: 'Yeti kartopu atar: önce şimşekle vur, sonra üstüne zıpla!', snake: 'Yılan kumdan çıkıp batar: dışarıdayken şimşekle vur, sonra üstüne zıpla!', thorn: 'Dikenli çalılara değme!', bridge: 'İp köprüler sağlam, rahat geç', crate: 'Sandığın üstüne zıpla ya da alttan kafa at: altın çıkar!', raft: 'Sal gidip gelir: üstüne atla, taşısın', gun: 'Parlayan küreyi al: şimşek eldiveni!' };
function updateItems(dt) {
  const p = player;
  for (const c of ents.coins) {
    if (c.taken) { if (c.m.visible) { c.k += dt; c.m.position.y += dt * 5; c.m.scale.setScalar(Math.max(0, 1 - c.k * 3)); if (c.k > 0.35) c.m.visible = false; } continue; }
    c.m.userData.face.scale.x = Math.max(0.1, Math.abs(Math.cos(G.t * 2.6 + c.ph))); c.m.position.y = c.y + Math.sin(G.t * 3 + c.ph) * 0.05;
    if (coinHit(p, c)) { c.taken = true; c.k = 0; G.coins++; sfx.coin(); updateHud(); }
  }
  for (let i = ents.flying.length - 1; i >= 0; i--) { const f = ents.flying[i]; f.t += dt; if (f.t < 0) continue; f.v.y -= 22 * dt; f.m.position.addScaledVector(f.v, dt); f.m.userData.face.scale.x = Math.abs(Math.cos(f.t * 12)); if (f.t > 0.55) { levelRoot.remove(f.m); ents.flying.splice(i, 1); G.coins++; sfx.coin(); updateHud(); } }
  for (const s of ents.springs) {
    s.t = Math.min(1, s.t + dt * 4);
    const k = 1 - Math.sin(s.t * Math.PI) * 0.35; s.m.userData.spr.scale.set(1 + (1 - k) * 0.5, k, 1);
  }
  for (const k of ents.crumbles) {
    const U = k.m.userData, c = k.c;
    if (k.st === 'ok') { if (p.ground && p.surf === c.s) { k.st = 'shake'; k.t = 0; sfx.bump(); } }
    else { k.t += dt;
      if (k.st === 'shake') { k.m.position.x = c.x + Math.sin(k.t * 50) * 0.04; if (k.t > 0.35) { U.a.visible = false; U.b.visible = true; } if (k.t > 0.85) { k.st = 'fall'; k.t = 0; c.s.y = -999; dust(c.x + c.w / 2, c.y, 6); } }
      else if (k.st === 'fall') { k.m.position.y = c.y - k.t * k.t * 14; k.m.position.x = c.x; if (k.t > 3.2) { k.st = 'ok'; c.s.y = c.y; k.m.position.y = c.y; U.a.visible = true; U.b.visible = false; } }
    }
  }
  for (const c of ents.icicles) {
    const ic = c.m.userData.ic;
    if (c.st === 'hang') { if (Math.abs(p.x - c.x) < 1.6 && p.y < c.top) { c.st = 'shake'; c.t = 0; } }
    else { c.t += dt;
      if (c.st === 'shake') { ic.position.x = Math.sin(c.t * 60) * 0.05; if (c.t > 0.55) { c.st = 'fall'; c.t = 0; c.iy = 0; c.v = 0; } }
      else if (c.st === 'fall') { c.v += 30 * dt; c.iy += c.v * dt; ic.position.set(0, -0.05 - c.iy, 0.1);
        const tipY = c.top - 1.35 - c.iy;
        if (G.state === 'play' && Math.abs(p.x - c.x) < 0.5 && tipY < p.y + P.PH && tipY + 1.2 > p.y) { hurt(c.x); c.st = 'gone'; c.t = 0; ic.visible = false; burst(c.x, p.y + 1, 0xbfeaff, 10); }
        else if (tipY <= c.y) { c.st = 'gone'; c.t = 0; ic.visible = false; burst(c.x, c.y + 0.3, 0xbfeaff, 12); sfx.bump(); } }
      else if (c.st === 'gone' && c.t > 3.5) { c.st = 'hang'; ic.visible = true; ic.position.set(0, -0.05, 0.1); }
    }
  }
  for (const z of ents.lasers) { // 1,6 sn açık, 1,6 sn kapalı; kapanmadan önce yanıp söner
    const c = (G.t + z.ph) % 3.2, on = z.sid ? !G.laserOff[z.sid] : c < 1.6, warn = !z.sid && c > 2.8; z.on = on; const U = z.m.userData;
    U.beam.visible = on || (warn && Math.floor(G.t * 12) % 2 === 0); U.glow.visible = on; U.beam.material.opacity = on ? 0.9 : 0.35;
    if (on && G.state === 'play' && Math.abs(p.x - z.x) < 0.35 && p.y < z.y + z.h - 0.6 && p.y + P.PH > z.y + 0.1) hurt(z.x - (p.vx >= 0 ? 1 : -1));
  }
  for (const z of ents.lights) { z.m.scale.setScalar(1 + Math.sin(G.t * 3 + z.x) * 0.05); if (Math.abs(p.x - z.x) < 1.0 && Math.abs(p.y - z.y) < 1.5) { if (G.light < 7) { sfx.checkpoint(); burst(z.x, z.y + 0.6, 0x7aeaff, 10); } G.light = 9; } }
  if (ents.chase) { // arkadan gelen lav duvarı: kontrol noktasına dönersen geride başlar
    const c = ents.chase; if (!c.on && p.x > L.start.x + 4) { c.on = true; c.x = p.x - 14; toast('🌋 Lav geliyor! Koş!'); }
    if (c.on && G.state === 'play') { const end = L.end ? L.end.x - 8 : 1e9; c.x += dt * (p.x - c.x > 16 ? 6 : 3.1); c.x = Math.min(c.x, end);
      if (p.x < c.x + 0.4) { c.x = G.cp.x - 14; fallDeath(); }
    }
    c.m.position.set(c.x - 0.6, (L.cols[Math.max(0, Math.floor(c.x))] || 2) - 1.5, 0.6); c.m.visible = c.on;
  }
  for (const s of ents.storms) { for (const c of s.m.userData.clouds) { c.position.x -= c.userData.v * dt; if (c.position.x < -1) c.position.x += s.m.userData.w + 2; c.material.opacity = 0.75 + Math.sin(G.t * 3 + c.position.y) * 0.15; } }
  for (const s of ents.spores) {
    const U = s.m.userData; U.col.material.opacity = 0.65 + Math.sin(G.t * 3) * 0.12; U.cloud.scale.set((U.cloud.userData.sx || 1) * (1 + Math.sin(G.t * 2) * 0.04), 1 + Math.cos(G.t * 2.3) * 0.04, 1); U.cloud.rotation.z = Math.sin(G.t * 1.4) * 0.025;
    for (const d of U.dots) { d.position.y += d.userData.v * dt * (p.inSpore ? 1.6 : 1); if (d.position.y > U.h) d.position.y -= U.h; d.material.opacity = Math.min(1, (U.h - d.position.y) * 0.8, d.position.y * 2); }
  }
  for (const h of ents.hearts) {
    if (h.taken) continue; h.m.position.y = h.y + Math.sin(G.t * 3) * 0.08; h.m.scale.setScalar(1 + Math.sin(G.t * 6) * 0.05);
    if (Math.abs(p.x - h.x) < 0.75 && h.y > p.y - 0.4 && h.y < p.y + P.PH + 0.4) { h.taken = true; h.m.visible = false; G.hearts = Math.min(3, G.hearts + 1); sfx.checkpoint(); burst(h.x, h.y, 0xff4a5a, 10); updateHud(); toast('❤ +1 can'); }
  }
  const st = ents.star;
  if (st && !st.taken) {
    st.m.position.y = st.y + Math.sin(G.t * 2.4) * 0.1; st.m.rotation.z = Math.sin(G.t * 1.6) * 0.15;
    if (Math.abs(p.x - st.x) < P.PW / 2 + 0.45 && st.y > p.y - 0.5 && st.y < p.y + P.PH + 0.5) { st.taken = true; G.star = true; st.m.visible = false; sfx.cage(); burst(st.x, st.y, 0x7ad8ff, 22); updateHud(); toast('💎 Kristal yıldız bulundu!'); }
  }
  for (const c of ents.cages) {
    if (!c.open) {
      c.animal.rotation.y = Math.sin(G.t * 2 + c.x) * 0.4; c.animal.position.y = 0.3 + Math.abs(Math.sin(G.t * 4 + c.x)) * 0.05;
      if (Math.abs(p.x - c.x) < 1.0 && p.y > c.y - 1.2 && p.y < c.y + 3.2) openCage(c);
    } else {
      c.t += dt; const U = c.m.userData, t = c.t;
      // 0–0,3 kilit titrer; sonra düşer ve döner; 0,3–0,75 kapı menteşeden açılır; 0,8+ hayvan zıplayıp dışarı çıkar
      if (t < 0.3) { U.lock.rotation.z = Math.sin(t * 60) * 0.25; }
      else if (U.lock.visible) { const q = t - 0.3; U.lock.position.set(U.lock0.x + q * 1.2, U.lock0.y + q * 2.5 - q * q * 14, U.lock0.z + q * 0.5); U.lock.rotation.z = -q * 9; if (U.lock.position.y < -1.5) U.lock.visible = false; }
      const dq = Math.min(1, Math.max(0, (t - 0.3) / 0.45)); U.hinge.rotation.y = -(1 - Math.pow(1 - dq, 3)) * 1.0 + (dq >= 1 ? Math.sin((t - 0.75) * 14) * 0.06 * Math.max(0, 1 - (t - 0.75) * 3) : 0);
      const a = c.animal;
      if (t < 0.8) { a.position.y = 0.3 + Math.abs(Math.sin(t * 12)) * 0.12; }
      else if (t < 1.6) { const q = (t - 0.8) / 0.8; a.position.set(q * 0.4, 0.3 + Math.abs(Math.sin(q * Math.PI * 2)) * 0.7, q * 1.4); a.rotation.y = 0.2; }
      else if (!c.pet) { c.pet = adoptPet(c); }
    }
  }
  for (const s of ents.posts) {
    if (!s.on && p.x > s.x - 0.4 && p.x < s.x + 4 && Math.abs(p.y - s.y) < 3) { s.on = true; setPost(s.m, true); G.cp = { x: s.x, y: s.y }; sfx.checkpoint(); burst(s.x, s.y + 1.4, 0x8af4ff, 14); toast('⚡ Kontrol noktası'); }
    if (s.on) s.m.userData.glow.scale.setScalar(1.5 + Math.sin(G.t * 5) * 0.15);
  }
  for (const s of ents.signs) if (!s.shown && Math.abs(p.x - s.x) < 2.2) { s.shown = true; toast(SIGN_TIP[s.text] || ''); }
  for (const q of ents.rides || []) { const R = q.R; q.cart.position.set(R.s.x0, R.s.y + (R.on && !R.air ? Math.abs(Math.sin(G.t * 26)) * 0.03 : 0), 0); q.cart.rotation.z = R.on && R.air ? Math.max(-0.15, Math.min(0.15, R.vy * 0.02)) : 0; }
  for (const r of ents.rafts) { r.m.position.set(r.r.s.x0, r.r.s.y, 0); if (r.m.userData.cart) { const sp = Math.abs(r.r.s.dx || 0) / Math.max(dt, 1e-3); r.m.position.y += Math.abs(Math.sin(G.t * 22)) * 0.025 * Math.min(1, sp / 2); r.m.rotation.z = -(r.r.s.dx || 0) * 0.4; } }
  const e = ents.end;
  if (e) {
    const U = e.m.userData; U.swirl.rotation.z -= dt * (G.state === 'win' ? 2 + G.end * 9 : 1.6); U.glow.material.opacity = 0.3 + Math.sin(G.t * 3) * 0.08;
    if (G.state === 'play' && p.x > e.x - 0.4 && p.x < e.x + 4 && Math.abs(p.y - e.y) < 3) win();
    if (G.state === 'win') teleportFx(e, dt);
  }
}
// ---------- Kurtarılan dostlar: sevinir, Bolt'a sarılır, sonra bölüm sonuna kadar onu izler (Bolt'un yolunu gecikmeli takip eder) ----------
const PET_STYLE = { kus: 'fly', papagan: 'fly', tilki: 'hop', fennek: 'hop', kutuptilki: 'hop', tavsan: 'hop', maymun: 'bounce', sincap: 'bounce', kertenkele: 'scurry', penguen: 'waddle', fok: 'waddle', kaplumbaga: 'slow', deve: 'trot', geyik: 'trot' };
const petTrail = [];
function adoptPet(c) {
  const a = c.animal; levelRoot.attach(a); toActor(a);
  const kind = THEME.animal?.[c.kind] || c.kind, st = PET_STYLE[kind] || PET_STYLE[c.kind] || 'hop';
  const heart = add(makeSprite('heart', 0.42, ASPECT.heart)); heart.visible = false; toActor(heart);
  const q = { m: a, kind, st, phase: 'joy', t: 0, i: (ents.pets || (ents.pets = [])).length, heart, x: a.position.x, y: c.y, face: 1, base: a.scale.x };
  ents.pets.push(q); return q;
}
function trailAt(back) { if (!petTrail.length) return { x: player.x, y: player.y }; const T = G.t - back; for (let i = petTrail.length - 1; i >= 0; i--) if (petTrail[i].t <= T) return petTrail[i]; return petTrail[0]; }
function updatePets(dt) {
  const p = player; if (!ents.pets || !ents.pets.length) { petTrail.length = 0; return; }
  if (G.state === 'play') { petTrail.push({ t: G.t, x: p.x, y: p.y, g: p.ground }); while (petTrail.length && petTrail[0].t < G.t - 8) petTrail.shift(); }
  const e = ents.end;
  for (const q of ents.pets) { q.t += dt; const a = q.m; let tx, ty, moving = 0;
    if (q.phase === 'joy') { // sevinç: yerinde zıplar, döner, başında kalp
      tx = q.x; ty = q.y; a.rotation.y = q.t * 9; q.heart.visible = true; q.heart.position.set(q.x, q.y + 1.3 + q.t * 0.4, 0.3); q.heart.scale.setScalar(0.6 + Math.sin(q.t * 10) * 0.12);
      a.position.set(tx, ty + Math.abs(Math.sin(q.t * 9)) * 0.55, 0.15);
      if (q.t > 1.1) { q.phase = 'run'; q.t = 0; q.heart.visible = false; } continue; }
    if (q.phase === 'run') { // Bolt'a koşup sarılır
      const dx = p.x - q.face * 0.55 - q.x; q.face = Math.sign(p.x - q.x) || 1; q.x += Math.sign(dx) * Math.min(Math.abs(dx), dt * 7); q.y += (p.y - q.y) * Math.min(1, dt * 6); moving = 1;
      if (Math.abs(dx) < 0.15 || q.t > 2.2) { q.phase = 'hug'; q.t = 0; sfx.coin(); q.heart.visible = true; } }
    else if (q.phase === 'hug') { const k = Math.sin(Math.min(1, q.t / 0.5) * Math.PI); a.scale.set(q.base * (1 + k * 0.18), q.base * (1 - k * 0.12), q.base); q.heart.position.set(q.x, q.y + 1.4 + q.t, 0.3); q.heart.material.opacity = 1 - q.t / 0.8;
      if (q.t > 0.8) { q.phase = 'follow'; q.t = 0; q.heart.visible = false; q.heart.material.opacity = 1; a.scale.setScalar(q.base); } }
    else if (G.state === 'win' && e) { // bitiş: hepsi Bolt'un etrafında toplanıp kutlar
      const sl = [-1.3, 1.3, -2.2, 2.2, -3][q.i] || -1.3; tx = e.x + 1.5 + sl; ty = e.y; q.face = Math.sign(e.x + 1.5 - tx) || 1;
      q.x += (tx - q.x) * Math.min(1, dt * 4); q.y += (ty - q.y) * Math.min(1, dt * 4); a.position.set(q.x, q.y + Math.abs(Math.sin(G.t * 8 + q.i)) * 0.6, 0.2); a.rotation.y = G.t * 5 + q.i; continue; }
    else { // takip: Bolt'un izinden gecikmeli (zıplarsa zıplar, durursa oturur)
      const lag = 0.32 + q.i * 0.28 + (q.st === 'slow' ? 0.35 : 0), h = trailAt(lag); const nx = h.x - (q.st === 'fly' ? 0.4 : 0.15) * q.face;
      moving = Math.abs(nx - q.x) / Math.max(dt, 1e-3); if (Math.abs(nx - q.x) > 0.01) q.face = Math.sign(nx - q.x);
      if (Math.abs(nx - q.x) > 6) { q.x = nx; q.y = h.y; burst(q.x, q.y + 0.4, 0xffffff, 6); } // uzak kaldıysa (ışınlanma): yanında belirir
      q.x += (nx - q.x) * Math.min(1, dt * 10); q.y += (h.y - q.y) * Math.min(1, dt * 12); moving = Math.min(1, moving / 3); }
    // kişilik: hareket biçimi
    let oy = 0, rz = 0; const tt = G.t * (q.st === 'slow' ? 5 : 11) + q.i;
    if (q.st === 'fly') { oy = 0.9 + Math.sin(G.t * 4 + q.i) * 0.15; rz = Math.sin(G.t * 22) * 0.12; }
    else if (q.st === 'hop') oy = moving > 0.1 ? Math.abs(Math.sin(tt)) * 0.32 : 0;
    else if (q.st === 'bounce') oy = moving > 0.1 ? Math.abs(Math.sin(tt * 0.8)) * 0.5 : Math.abs(Math.sin(G.t * 3)) * 0.06;
    else if (q.st === 'waddle') rz = moving > 0.1 ? Math.sin(tt) * 0.18 : 0;
    else if (q.st === 'slow') rz = moving > 0.1 ? Math.sin(tt) * 0.05 : 0;
    else oy = moving > 0.1 ? Math.abs(Math.sin(tt)) * 0.12 : 0;
    a.position.set(q.x - q.face * (q.phase === 'follow' ? 0.45 : 0), q.y + oy, 0.15); a.rotation.z = rz;
    const fr = q.face > 0 ? Math.PI / 2 - 0.35 : -Math.PI / 2 + 0.35; a.rotation.y += (fr - a.rotation.y) * Math.min(1, dt * 10);
    if (q.phase === 'follow' && moving < 0.05 && q.st !== 'fly') a.scale.set(q.base, q.base * 0.92, q.base); else if (q.phase === 'follow') a.scale.setScalar(q.base); // dururken oturur
  }
}
function openCage(c) {
  c.open = true; c.t = 0;
  G.cages++; updateHud(); sfx.cage(); vibrate(50);
  burst(c.x + 0.6, c.y + 0.9, 0xffd23a, 10);
  const names = { kus: 'Mavi Kuş', tilki: 'Tilki', maymun: 'Maymun', sincap: 'Sincap', tavsan: 'Tavşan', geyik: 'Geyik Yavrusu', fennek: 'Fennek Tilkisi', deve: 'Deve Yavrusu', kertenkele: 'Kertenkele', penguen: 'Penguen', fok: 'Fok Yavrusu', kutuptilki: 'Kutup Tilkisi', papagan: 'Papağan', kaplumbaga: 'Kaplumbağa', kirmizipanda: 'Kırmızı Panda', yarasayavru: 'Yarasa Yavrusu', aksolotl: 'Aksolotl', armadillo: 'Armadillo', kartal: 'Kartal Yavrusu', kugu: 'Kuğu', alpaka: 'Alpaka' };
  toast(`🐾 ${names[THEME.animal?.[c.kind] || c.kind] || 'Dostun'} kurtarıldı! ${G.cages}/${ents.cages.length}`);
}

// ---------- Işınlanma ----------
function teleportFx(e, dt) {
  if (!TPV) { // portala atla, girdaba çekil
    const t = G.end, U = e.m.userData, cx = e.px, cy = e.y + U.cy;
    if (t < 0.25) { bolt.position.x += (cx - 0.9 - bolt.position.x) * Math.min(1, dt * 8); bolt.rotation.y += (Math.PI / 2 - bolt.rotation.y) * Math.min(1, dt * 10); }
    else if (t < 1.05) {
      const q = (t - 0.25) / 0.8, sx = e.sx ?? (e.sx = bolt.position.x), sy = e.sy ?? (e.sy = bolt.position.y);
      bolt.position.x = sx + (cx - sx) * q; bolt.position.y = sy + (cy - 0.5 - sy) * q + Math.sin(q * Math.PI) * 0.8; bolt.position.z = -0.3 * q;
      bolt.rotation.z = 0; bolt.scale.setScalar(BOLT_S * Math.max(0.01, 1 - q * q)); if (q > 0.97) bolt.visible = false;
      if (Math.random() < 0.6) spark(cx + (Math.random() - 0.5) * 1.6, cy + (Math.random() - 0.5) * 1.6, 0.3);
    } else if (!e.flashed) { e.flashed = true; bolt.visible = false; for (let i = 0; i < 24; i++) spark(cx + (Math.random() - 0.5) * 0.6, cy + (Math.random() - 0.5) * 0.6, 1.4); sfx.checkpoint(); }
    U.glow.material.opacity = 0.35 + (t > 0.9 && t < 1.5 ? Math.sin((t - 0.9) / 0.6 * Math.PI) * 0.6 : 0); U.glow.scale.setScalar(1 + (t > 0.9 && t < 1.5 ? Math.sin((t - 0.9) / 0.6 * Math.PI) * 0.4 : 0));
    return;
  }
  if (TPV) { if (!e.fx) { e.fx = makeTeleport(TPV, levelRoot, e.x, e.y); bolt.position.x = e.x; bolt.position.y = e.y; } updateTeleport(e.fx, bolt, BOLT_S, dt, spark); return; }
  const t = G.end, B = e.beam;
  B.beam.material.opacity = Math.min(0.85, t * 2.2) * (t > 1.35 ? Math.max(0, 1 - (t - 1.35) * 3) : 1);
  B.rings.forEach((r, i) => { const k = (t * 0.9 + i / 3) % 1; r.position.y = 0.15 + k * 3.4; r.scale.setScalar(1 - k * 0.35); r.material.opacity = (1 - k) * Math.min(1, t * 3) * (t > 1.35 ? 0 : 0.9); });
  bolt.position.x += (e.x - bolt.position.x) * Math.min(1, dt * 5);
  if (t < 0.35) { bolt.position.y = e.y + t * 0.6; }
  else if (t < 1.1) { // Bolt incelip uzar ve ışığa dönüşür
    const k = (t - 0.35) / 0.75; bolt.position.y = e.y + 0.2 + k * 1.6;
    bolt.scale.set(BOLT_S * (1 - k), BOLT_S * (1 + k * 0.8), BOLT_S * (1 - k)); bolt.visible = k < 0.98;
    if (Math.random() < 0.7) spark(e.x + (Math.random() - 0.5) * 0.6, bolt.position.y + Math.random() * 1.2);
  } else if (!B.flashed) { B.flashed = true; bolt.visible = false; for (let i = 0; i < 26; i++) spark(e.x + (Math.random() - 0.5) * 1.2, e.y + 1.5 + Math.random() * 1.5, 1.6); sfx.checkpoint(); }
  B.flash.material.opacity = t > 1.0 && t < 1.6 ? Math.sin((t - 1.0) / 0.6 * Math.PI) * 0.9 : 0; B.flash.scale.setScalar(2 + (t - 1) * 4);
}
const sparkGeo = new THREE.SphereGeometry(0.06, 6, 4); sparkGeo.userData.shared = true;
const sparkMat = new THREE.MeshBasicMaterial({ color: 0x9af6ff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
function spark(x, y, k = 1) { const m = add(new THREE.Mesh(sparkGeo, sparkMat)); m.position.set(x, y, 0.5); ents.parts.push({ m, v: new THREE.Vector3((Math.random() - 0.5) * 1.5 * k, (1.5 + Math.random() * 2.5) * k, 0), t: 0, spark: true }); }

// ---------- Parçacıklar ----------
const partGeo = new THREE.SphereGeometry(0.07, 6, 4); partGeo.userData.shared = true;
function burst(x, y, color, n) {
  const mat = new THREE.MeshBasicMaterial({ color });
  for (let i = 0; i < n; i++) { const m = add(new THREE.Mesh(partGeo, mat)); m.position.set(x, y, 0.3); ents.parts.push({ m, v: new THREE.Vector3((Math.random() - 0.5) * 6, 2 + Math.random() * 5, (Math.random() - 0.5) * 3), t: 0 }); }
}
function updateParts(dt) {
  for (let i = ents.parts.length - 1; i >= 0; i--) {
    const q = ents.parts[i]; q.t += dt; q.v.y -= (q.dust ? 1 : q.spark ? -1.5 : 14) * dt; if (q.dust) q.v.x *= 1 - dt * 3;
    q.m.position.addScaledVector(q.v, dt); q.m.scale.setScalar(Math.max(0, 1 - q.t * 1.4));
    if (q.t > 0.7) { levelRoot.remove(q.m); ents.parts.splice(i, 1); }
  }
}

/** Tünel çizimleri ZP düzleminde (oyuncudan 1.26 önde). Kamera kaydıkça z=0 ile aynı ekran hızında gitmeleri için
 *  konumları kameraya göre düzeltilir (paralaks kilidi): x = x0 + (kamX − refX)·k, k = 1.26/kameraZ. Referans: sol/sağ kemerin kamera sınırı */
function lockAllZones() { if (G.zone) for (const zq of ents.zones || []) if (zq.z === G.zone && zq.z.Xl !== undefined) lockZoneArt(zq); } // tünel çizimi oyuncu düzlemiyle aynı hızda kayar
function lockZoneArt(zq) {
  const z = zq.z, cz = camera.position.z, k = 1.26 / cz, hw = Math.tan((camera.fov * Math.PI) / 360) * (cz - 1.26) * camera.aspect;
  const cL = z.Xl + hw, cR = Math.max(cL, z.Xr - hw), cY = z.y + 1.7;
  for (const m of zq.k.children) { if (!m.userData.p0) m.userData.p0 = m.position.clone(); const ref = m.userData.ref === 'R' ? cR : cL;
    m.position.x = m.userData.p0.x + (camera.position.x - ref) * k; m.position.y = m.userData.p0.y + (camera.position.y - cY) * k; }
}
// ---------- Kamera ----------
const cam = { x: 0, y: 0, look: 0, dirT: 0, dir: 1 }; let camSnap = true, camBase = 2, shake = 0;
function updateCamera(dt) {
  const p = player; if (!p) return;
  // önden bakma: Bolt aynı yöne 0,4 sn yürüyünce yavaşça kayar; kısa ters basışlarda kamera kıpırdamaz
  const md = Math.abs(p.vx) > 1 ? Math.sign(p.vx) : 0;
  if (md && md !== cam.dir) { cam.dirT += dt; if (cam.dirT > 0.4) { cam.dir = md; cam.dirT = 0; } } else cam.dirT = 0;
  cam.look += (cam.dir * 1.6 - cam.look) * Math.min(1, dt * 1.3);
  let CX0 = G.zone ? G.zone.x0 + 6 : 7, CX1 = G.zone ? Math.max(G.zone.x0 + 6, G.zone.x1 - 6) : (L.mainW || L.w) - 7;
  if (!G.zone) { const halfW = Math.tan((camera.fov * Math.PI) / 360) * camera.position.z * camera.aspect; // tepe = yolun sonu: ekran tepenin düz kenarında biter
    for (const c of L.cliffs) { if (c.camIn !== undefined) { if (p.x < c.x0 + 0.5) CX1 = Math.min(CX1, c.camIn); if (!c.finish && p.x > c.x1 - 0.5) CX0 = Math.max(CX0, c.camOut); continue; }
      if (c.R !== undefined && p.x < c.x0 + 0.5) CX1 = Math.min(CX1, c.R - halfW); if (c.Lx !== undefined && !c.finish && p.x > c.x1 - 0.5) CX0 = Math.max(CX0, c.Lx + halfW); } }
  if (G.zone && G.zone.Xl !== undefined) { const hw = Math.tan((camera.fov * Math.PI) / 360) * (camera.position.z - 1.26) * camera.aspect; CX0 = G.zone.Xl + hw; CX1 = Math.max(CX0, G.zone.Xr - hw); } // tünel: ekran iki kemerin dış kenarında biter
  let tx = Math.max(CX0, Math.min(CX1, p.x + cam.look));
  const b = ents.boss; if (b && b.wallsUp) { const hw = Math.tan((camera.fov * Math.PI) / 360) * 13.5 * camera.aspect - 1.2, mid = (b.x0 + b.x1) / 2, span = Math.max(0, (b.x1 - b.x0) / 2 + 1 - hw); tx = Math.max(mid - span, Math.min(mid + span, p.x)); } // boss arenası: ekrana sığmazsa Bolt'u takip eder
  // dikey: yerdeyken basılan yüksekliğe oturur; havada yalnızca çok yükselince/düşünce takip eder
  if (p.ground || p.y < camBase - 1.2 || p.y > camBase + 1.6) camBase += (p.y - (p.ground ? 0 : 1.2) - camBase) * Math.min(1, dt * (p.ground ? 3 : 2.2));
  const ty = camBase + 1.6;
  if (camSnap) { camBase = p.y; cam.look = cam.dir * 1.6; tx = Math.max(CX0, Math.min(CX1, p.x + cam.look)); cam.x = tx; cam.y = camBase + 1.6; camSnap = false; }
  cam.x += (tx - cam.x) * Math.min(1, dt * 3.2); cam.y += (ty - cam.y) * Math.min(1, dt * 2.6);
  shake = Math.max(0, shake - dt); const sx = shake ? (Math.random() - 0.5) * shake * 0.5 : 0, sy = shake ? (Math.random() - 0.5) * shake * 0.5 : 0;
  const dist = b && b.wallsUp ? 13.5 : 11.2;
  camera.position.set(cam.x + sx, cam.y + 0.1 + sy, dist); camera.lookAt(cam.x + sx, cam.y - 0.15 + sy, 0);
  sun.position.set(cam.x + 6, 18, 12); sun.target.position.set(cam.x, 0, 0);
  if (BD && BD.ceil) BD.ceil.position.y = cam.y + sy;
  if (L.dark) { // karanlık: ışık halkası Bolt'un ekrandaki yerinde; ışık taşına dokununca genişler
    G.light = Math.max(0, (G.light || 0) - dt); const v = new THREE.Vector3(p.x, p.y + 0.7, 0).project(camera), el = $('dark');
    el.style.setProperty('--x', `${(v.x * 0.5 + 0.5) * 100}%`); el.style.setProperty('--y', `${(0.5 - v.y * 0.5) * 100}%`);
    const r = G.light > 0 ? 420 + Math.min(1, G.light) * 0 : 200; el._r = (el._r || 200) + (r - (el._r || 200)) * Math.min(1, dt * 3); el.style.setProperty('--r', `${el._r}px`);
  }
}

// ---------- Bitiş / kayıp ----------
function stars() { return 1 + (G.cages === ents.cages.length ? 1 : 0) + (G.coins >= Math.ceil(G.coinsTotal * 0.85) ? 1 : 0); }
function win() {
  if (G.won) return;
  G.won = true; G.state = 'win'; G.end = 0; sfx.win(); vibrate(120);
  player.vx = 0; player.lastAnim = ''; anim.play('cheer', { fade: 0.2 });
  const s = stars(), prev = save.best[G.n] || {};
  save.best[G.n] = { stars: Math.max(prev.stars || 0, s), coins: Math.max(prev.coins || 0, G.coins), star: !!(prev.star || G.star), cages: Math.max(prev.cages || 0, G.cages), chest: !!(prev.chest || G.chest) };
  save.unlocked = Math.max(save.unlocked, Math.min(LAST, G.n + 1)); store();
  setTimeout(() => {
    const last = G.n % 20 === 0;
    $('endTitle').textContent = G.n === LAST ? '🏆 Amiral yenildi! Bütün hayvanlar kurtarıldı!' : last ? `${WORLDS[worldOf(G.n)].name} Kurtarıldı!` : 'Bölüm Tamam!';
    $('endStars').innerHTML = [1, 2, 3].map((i) => `<span class="${i <= s ? 'on' : ''}">★</span>`).join('');
    $('endInfo').innerHTML = `<img class="ci" src="props/coin_ui.webp" alt=""> ${G.coins}/${G.coinsTotal} &nbsp; 🐾 ${G.cages}/${ents.cages.length} &nbsp; <img class="ci ${G.star ? '' : 'dim'}" src="props/star.webp" alt=""><small>⭐ Bitir ✔ • ⭐ Bütün hayvanlar ${G.cages >= ents.cages.length ? '✔' : '✘'} • ⭐ Altın: ${G.coins}/${Math.ceil(G.coinsTotal * 0.85)} gerekli ${G.coins >= Math.ceil(G.coinsTotal * 0.85) ? '✔' : '✘'}</small><small>(${G.coinsTotal} altının ${ents.crates.length * 3} tanesi sandıklardan çıkar)</small>${last && G.n < LAST ? `<small>${WORLDS[worldOf(G.n) + 1].icon} Yeni dünya açıldı: ${WORLDS[worldOf(G.n) + 1].name}!</small>` : ''}`;
    $('next').classList.toggle('hidden', G.n === LAST);
    showScreen('end');
  }, G.n % 20 === 0 ? 4200 : 1900);
}
function lose() {
  G.state = 'lose'; sfx.lose(); player.lastAnim = ''; anim.play('fall', { once: true, fade: 0.15 }); bolt.visible = true;
  setTimeout(() => {
    $('endTitle').textContent = 'Canın Bitti';
    $('endStars').innerHTML = '';
    $('endInfo').innerHTML = WORLDS[worldOf(G.n)].tip;
    $('next').classList.add('hidden');
    showScreen('end');
  }, 900);
}

// ---------- Arayüz ----------
function updateHud() {
  $('hearts').innerHTML = [0, 1, 2].map((i) => `<i class="${i < G.hearts ? '' : 'off'}">❤</i>`).join('');
  $('coins').textContent = G.coins;
  $('cages').textContent = `${G.cages}/${ents.cages.length || 3}`;
  $('hudStar').classList.toggle('dim', !G.star);
}
let toastT = 0;
function toast(t) { if (!t) return; const e = $('toast'); e.textContent = t; e.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('show'), 2200); }
function vibrate(ms) { try { if (navigator.vibrate) navigator.vibrate(ms); } catch { /* yok */ } }
function showScreen(id) {
  if (id === 'menu' || id === 'map') $('dark').classList.add('hidden');
  for (const s of ['menu', 'map', 'paused', 'end']) $(s).classList.toggle('hidden', s !== id);
  const inGame = !id || id === 'paused' || id === 'end';
  $('hud').classList.toggle('hidden', !inGame); $('pad').classList.toggle('hidden', !!id);
}
let mapWorld = 1;
function renderMap(w = null) {
  if (w) mapWorld = w; else mapWorld = G.n && L ? worldOf(G.n) : Math.min(WORLDS.length - 1, worldOf(save.unlocked));
  const o = (mapWorld - 1) * 20, best = (n) => save.best[n] || {};
  const ns = Array.from({ length: 20 }, (_, i) => o + i + 1);
  const totalStars = ns.reduce((a, n) => a + (best(n).stars || 0), 0), crystals = ns.filter((n) => best(n).star).length;
  $('mapTitle').textContent = `${WORLDS[mapWorld].icon} ${WORLDS[mapWorld].name}`;
  const chN = ns.filter((n) => hasChest(n)), chF = chN.filter((n) => best(n).chest).length;
  $('mapInfo').innerHTML = `⭐ ${totalStars}/60 &nbsp; <img class="ci" src="props/star.webp" alt=""> ${crystals}/20 &nbsp; 🎁 ${chF}/${chN.length}${chF === chN.length && chN.length ? ' 🏆' : ''}`;
  $('wtabs').innerHTML = WORLDS.slice(1).map((W, i) => `<button class="pill pbtn wt ${mapWorld === i + 1 ? 'on' : ''} ${save.unlocked < i * 20 + 1 ? 'lock' : ''}" data-w="${i + 1}">${W.icon}</button>`).join('');
  $('levels').className = `w${mapWorld}`;
  $('levels').innerHTML = ns.map((n) => {
    const d = LEVELS[n - 1], b = best(n), lock = n > save.unlocked;
    return `<button class="lv ${lock ? 'lock' : ''} ${d.boss ? 'boss' : ''}" data-lv="${n}" ${lock ? 'disabled' : ''}><b>${lock ? '🔒' : d.boss ? '👑' : n - o}</b><small>${d.name}</small><span class="st">${[1, 2, 3].map((k) => `<i class="${k <= (b.stars || 0) ? 'on' : ''}">★</i>`).join('')}${b.star ? '<img src="props/star.webp" alt="">' : ''}${hasChest(n) ? `<em class="chest ${b.chest ? 'on' : ''}">🎁</em>` : ''}</span></button>`;
  }).join('');
  showScreen('map');
}

function bindControls() {
  const btn = (id, on, off) => {
    const el = $(id); const ids = new Set();
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); unlockAudio(); ids.add(e.pointerId); el.classList.add('down'); on(); el.setPointerCapture?.(e.pointerId); });
    const up = (e) => { ids.delete(e.pointerId); if (!ids.size) { el.classList.remove('down'); off(); } };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('lostpointercapture', up);
  };
  btn('bL', () => (input.left = true), () => (input.left = false));
  btn('bR', () => (input.right = true), () => (input.right = false));
  btn('bJ', () => { input.jump = true; input.jumpPressed = true; }, () => (input.jump = false));
  btn('bF', () => { input.fire = true; }, () => {});
  const K = { ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right' };
  window.addEventListener('keydown', (e) => { if (K[e.key]) input[K[e.key]] = true; if ((e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w') && !e.repeat) { input.jump = true; input.jumpPressed = true; } if ((e.key === 'f' || e.key === 'x') && !e.repeat) input.fire = true; unlockAudio(); });
  window.addEventListener('keyup', (e) => { if (K[e.key]) input[K[e.key]] = false; if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w') input.jump = false; });
  const click = (id, f) => $(id).addEventListener('click', () => { unlockAudio(); f(); });
  click('play', () => renderMap());
  click('mapBack', () => showScreen('menu'));
  $('wtabs').addEventListener('click', (e) => { const t = e.target.closest('[data-w]'); if (!t) return; unlockAudio(); const w = +t.dataset.w; if (save.unlocked >= (w - 1) * 20 + 1) renderMap(w); else toast(`🔒 Önce ${WORLDS[w - 1].name}'ı kurtar`); });
  $('levels').addEventListener('click', (e) => { const b = e.target.closest('[data-lv]'); if (b && !b.disabled) { unlockAudio(); loadLevel(+b.dataset.lv); } });
  click('pause', () => { if (G.state === 'play') { G.state = 'pause'; showScreen('paused'); } });
  click('resume', () => { G.state = 'play'; showScreen(null); });
  click('restart', () => loadLevel(G.n));
  click('toMap', () => renderMap());
  click('again', () => loadLevel(G.n));
  click('next', () => loadLevel(Math.min(LAST, G.n + 1)));
  click('endMap', () => renderMap());
  document.addEventListener('visibilitychange', () => { if (document.hidden && G.state === 'play') { G.state = 'pause'; showScreen('paused'); } });
}

// ---------- Geliştirici modu (#dev): çarpışma kutuları, devriyeler, altın alanları, zıplama rotası ----------
const DEV = { on: /dev/.test(location.hash), g: null };
const devMat = (c) => new THREE.LineBasicMaterial({ color: c, depthTest: false, transparent: true });
function devBox(g, x0, y0, x1, y1, c) { const p = [x0, y0, 0.9, x1, y0, 0.9, x1, y0, 0.9, x1, y1, 0.9, x1, y1, 0.9, x0, y1, 0.9, x0, y1, 0.9, x0, y0, 0.9]; const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); const l = new THREE.LineSegments(geo, devMat(c)); l.renderOrder = 99; g.add(l); }
function devLine(g, pts, c) { const geo = new THREE.BufferGeometry().setFromPoints(pts.map(([x, y]) => new THREE.Vector3(x, y, 0.9))); const l = new THREE.Line(geo, devMat(c)); l.renderOrder = 99; g.add(l); }
function updateDev() {
  if (DEV.g) { scene.remove(DEV.g); DEV.g.traverse((o) => o.geometry?.dispose()); DEV.g = null; }
  if (!DEV.on || !L || !player) return;
  const g = DEV.g = new THREE.Group(); toActor(g); scene.add(g); const p = player;
  devBox(g, p.x - P.PW / 2, p.y, p.x + P.PW / 2, p.y + P.PH, 0x00ff66);
  for (const e of ents.enemies) if (e.alive) { devBox(g, e.x - e.w / 2, e.y, e.x + e.w / 2, e.y + e.h, 0xff3333); devLine(g, [[e.x0, e.y + 0.05], [e.x1, e.y + 0.05]], 0xffaa00); }
  for (const c of ents.coins) if (!c.taken && Math.abs(c.x - p.x) < 12) devBox(g, c.x - P.COIN_X - P.PW / 2, c.y - P.PH - P.COIN_UP, c.x + P.COIN_X + P.PW / 2, c.y + P.COIN_DOWN, 0xffee00);
  for (const t of L.thorns) devBox(g, t.x0 + 0.15, t.y, t.x1 - 0.15, t.y + 0.55, 0xff00ff);
  // zıplama rotası: kısa ve uzun zıplama (şu anki konum ve yönden)
  for (const [hold, col] of [[0.05, 0x66ccff], [9, 0x0066ff]]) {
    const q = { ...p, ground: true, coyote: 0.1, buffer: 0, vx: p.face * P.RUN, vy: 0 }; const inp = { left: p.face < 0, right: p.face > 0, jump: true, jumpPressed: true }; const pts = [[q.x, q.y]];
    for (let t = 0; t < 2; t += 1 / 60) { inp.jump = t < hold; stepPlayer(L, q, inp, 1 / 60); pts.push([q.x, q.y]); if (t > 0.1 && q.ground) break; }
    devLine(g, pts, col);
  }
}
const PH_C = P.PH + 0.4;
{ let taps = 0, tt = 0; document.getElementById('coins').parentElement.addEventListener('pointerdown', () => { const now = performance.now(); taps = now - tt < 600 ? taps + 1 : 1; tt = now; if (taps >= 5) { taps = 0; if (!DEV.on) { DEV.on = true; addDevBtn(); save.unlocked = 40; store(); } else DEV.show = !DEV.show; toast(DEV.show ? 'Geliştirici modu açık' : 'Geliştirici modu kapalı'); } }); }
function addDevBtn() { const b = document.createElement('button'); b.textContent = 'DEV'; b.style.cssText = 'position:fixed;top:60px;right:14px;z-index:9;padding:6px 10px;border-radius:10px;border:0;background:#ff0;font-weight:800'; b.onclick = () => { DEV.show = !DEV.show; }; DEV.show = true; document.body.appendChild(b); }
if (DEV.on) addDevBtn();

// ---------- Döngü ----------
const clock = new THREE.Clock();
function frame() {
  const dt = Math.min(clock.getDelta(), 1 / 30) * (window.__ts || 1);
  G.t += dt; G.inv = Math.max(0, G.inv - dt);
  if (L && (G.state === 'play' || G.state === 'win' || G.state === 'lose')) {
    updateRafts(L, G.t, dt);
    if (AUTO) autopilot();
    if (G.state === 'play' && !updateWarp(dt)) updatePlayer(dt);
    else if (G.state === 'win') G.end += dt;
    if (DEV.on) { const sh = DEV.show; DEV.on = sh; updateDev(); DEV.on = true; if (!sh && DEV.g) { scene.remove(DEV.g); DEV.g = null; } }
    updateGun(dt); updateEnemies(dt); updateSpikes(dt); updatePets(dt); updateSballs(dt); updateBoss(dt); bossBar(ents.boss, dt); updateShip(dt); updateItems(dt); updateSecrets(dt); updateParts(dt); updateCamera(dt); lockAllZones();
    anim.update(dt);
  } else if (G.state === 'menu') { menuCam(dt); }
  renderer.clear();
  camera.layers.set(0); renderer.render(scene, camera);
  renderer.clearDepth(); const bg = scene.background; scene.background = null;
  camera.layers.set(ACTOR); renderer.render(scene, camera); scene.background = bg;
  requestAnimationFrame(frame);
}
// menü arka planı: vadi üzerinde yavaş kayan kamera
function menuCam() { camera.position.set(20 + Math.sin(G.t * 0.1) * 12, 4.5, 11.2); camera.lookAt(camera.position.x, 3.4, 0); sun.position.set(camera.position.x + 6, 18, 12); sun.target.position.set(camera.position.x, 0, 0); }

// Otopilot (#auto): sağa koşar ve engellerde zıplar — tanıtım ve duman testi için
let autoHold = 0, AUTO = /auto/.test(location.hash);
function autopilot() {
  const p = player; if (!p || G.state !== 'play') return;
  input.right = true; input.left = false;
  const ahead = (d) => Math.floor(p.x + d);
  const groundAt = (d) => { for (let y = Math.floor(p.y) - 1; y >= Math.floor(p.y) - 2; y--) if (L.solid(ahead(d), y)) return true; return L.oneway.some((s) => p.x + d >= s.x0 && p.x + d <= s.x1 && Math.abs(s.y - p.y) < 1.5); };
  let jump = false;
  if (p.ground) {
    if (L.solid(ahead(0.9), Math.floor(p.y + 0.5))) jump = true;
    if (!groundAt(1.0)) jump = true;
    for (const e of ents.enemies) if (e.alive && e.x > p.x && e.x - p.x < 2.4 && Math.abs(e.y - p.y) < 1) jump = true;
    for (const t of L.thorns) if (t.x0 > p.x && t.x0 - p.x < 1.4 && Math.abs(t.y - p.y) < 1) jump = true;
  }
  if (jump && !input.jump) { input.jump = true; input.jumpPressed = true; autoHold = 0.4; }
  autoHold -= 1 / 60; if (autoHold <= 0 && p.vy < 6) input.jump = false;
}

window.KB2 = { REVEAL, cam: camera, root: () => levelRoot, tpTest(v, t) { const e = { x: L.end.x, y: L.end.y }; if (!window.__fx || window.__fx.kind !== v) { window.__fx = makeTeleport(v, levelRoot, e.x, e.y); bolt.position.set(e.x, e.y, 0); bolt.scale.setScalar(BOLT_S); bolt.visible = true; bolt.rotation.set(0, 0.8, 0); } const fx = window.__fx; while (fx.t < t) { updateTeleport(fx, bolt, BOLT_S, 1 / 60, spark); updateParts(1 / 60); } }, get anim() { return anim; }, G, input, ents, get L() { return L; }, get player() { return player; }, load: loadLevel, save, tp: (x) => { player.x = x; player.y = L.cols[Math.floor(x)] + 0.05; player.vx = player.vy = 0; camSnap = true; } };

(async function boot() {
  bindControls();
  await Promise.all([loadRobotModel(), ...Object.keys(SPEC).map(loadModel)]);
  setWorldTheme(1);
  // menü arka planı için 1. bölümün dünyasını kur
  clearLevel(); seed(1); L = buildLevel(1); buildWorld(levelRoot, L); L = null;
  renderer.compile(scene, camera);
  $('splash').classList.add('hide');
  const m = location.hash.match(/lv=(\d+)/);
  if (m) loadLevel(+m[1]); else { G.state = 'menu'; showScreen('menu'); }
  frame();
})();
