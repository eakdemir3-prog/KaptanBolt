// Yeşil Vadi görselleri: çimenli toprak blokları, yüzen kayalar, çalılar, çiçekler, arka plan katmanları,
// kafes, bayraklar, para ve zıplatan mantar. Hepsi koddan modellenir (karakterler hariç).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const DEPTH = 2.4; // zeminin derinliği (z yönünde)
/** Yeraltı geçidi görünümü: Bolt içerdeyken toprağın ön yüzü yalnızca onun çevresinde (yumuşak, titreşimli kenarla) açılır */
export const REVEAL = { p: new THREE.Vector4(0, 0, 0, 0), r: new THREE.Vector4(0, 0, 0, 0) };
function addReveal(m) {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uRevP = { value: REVEAL.p }; sh.uniforms.uRevR = { value: REVEAL.r };
    sh.vertexShader = 'varying vec3 vRevW;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vRevW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = 'uniform vec4 uRevP; uniform vec4 uRevR; varying vec3 vRevW;\n' + sh.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      if (uRevP.w > 0.01 && vRevW.z > 0.3 && vRevW.x > uRevR.x && vRevW.x < uRevR.y && vRevW.y > uRevR.z && vRevW.y < uRevR.w) {
        float n = fract(sin(dot(floor(gl_FragCoord.xy / 3.0), vec2(12.9898, 78.233))) * 43758.5453);
        if (distance(vRevW.xy, uRevP.xy) < uRevP.z * uRevP.w - 0.55 * n) discard; }`);
  };
  m.customProgramCacheKey = () => 'reveal'; return m;
}
const KBI = () => (THEME.n >= 7 ? 7 : THEME.n || 1);
export function seed(n) { rnd = 12345 + n * 7919; }
let rnd = 12345; const R = () => ((rnd = (rnd * 16807) % 2147483647) / 2147483647);

function canvasTex(w, h, draw, repeat = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
/** Toprak dokusu: sıcak kahve, içinde yuvarlak taşlar ve kökler */
function dirtTex() {
  return canvasTex(256, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#a5672f'); gr.addColorStop(1, '#7b4720'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${60 + R() * 60},${30 + R() * 30},10,${0.08 + R() * 0.1})`; g.fillRect(R() * w, R() * h, 2 + R() * 4, 2 + R() * 4); }
    for (let i = 0; i < 14; i++) { // taşlar
      const x = R() * w, y = R() * h, r = 7 + R() * 13;
      g.fillStyle = 'rgba(70,40,18,0.55)'; g.beginPath(); g.ellipse(x + 2, y + 3, r, r * 0.75, 0, 0, 7); g.fill();
      const sg = g.createRadialGradient(x - r * 0.3, y - r * 0.3, 1, x, y, r); sg.addColorStop(0, '#d9b48a'); sg.addColorStop(1, '#9a7350');
      g.fillStyle = sg; g.beginPath(); g.ellipse(x, y, r, r * 0.75, 0, 0, 7); g.fill();
    }
    g.strokeStyle = 'rgba(60,30,10,0.35)'; g.lineWidth = 3;
    for (let i = 0; i < 5; i++) { g.beginPath(); let x = R() * w, y = R() * h * 0.4; g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += (R() - 0.5) * 40; y += 18 + R() * 20; g.lineTo(x, y); } g.stroke(); }
  });
}
function grassTex() {
  return canvasTex(256, 128, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#8fe35a'); gr.addColorStop(1, '#4cb33a'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 700; i++) { g.fillStyle = R() < 0.5 ? 'rgba(40,120,30,0.25)' : 'rgba(200,255,150,0.25)'; g.fillRect(R() * w, R() * h, 2, 5 + R() * 6); }
  });
}
function rockTex() {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#8d8578'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 1200; i++) { const v = 100 + R() * 70; g.fillStyle = `rgba(${v},${v - 6},${v - 14},0.35)`; g.fillRect(R() * w, R() * h, 3 + R() * 6, 3 + R() * 6); }
    g.strokeStyle = 'rgba(50,45,40,0.45)'; g.lineWidth = 2;
    for (let i = 0; i < 10; i++) { g.beginPath(); let x = R() * w, y = R() * h; g.moveTo(x, y); for (let k = 0; k < 3; k++) { x += (R() - 0.5) * 50; y += (R() - 0.5) * 50; g.lineTo(x, y); } g.stroke(); }
    for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(90,150,60,0.45)'; g.beginPath(); g.arc(R() * w, R() * h * 0.35, 4 + R() * 10, 0, 7); g.fill(); }
  });
}

const TL = new THREE.TextureLoader();
const TEX = {};
/** Dünya teması: doku ve arka plan dosyaları (ilk kurulumdan önce seçilir) */
export const THEMES = {
  1: { n: 1, name: 'Yeşil Vadi', ground: 'props/ground.webp', soil: 'soil', bg: 'vadi', far: [0xf4fbff, 0x3f8f73], mid: [0xe8f4e0, 0x3a7330], fog: 0xbfe6ff, hemi: [0xe6f6ff, 0x7a8a4a, 1.9], sun: [0xfff1d6, 2.1] },
  2: { n: 2, name: 'Mantar Ormanı', ground: 'props/w2/ground.webp', soil: 'w2/soil', bg: 'mantar',
    spr: { bush1: ['w2/bush1', 400 / 293], bush2: ['w2/bush2', 400 / 278], bush3: ['w2/bush3', 400 / 285], flower1: ['w2/flower1', 400 / 315], flower2: ['w2/flower2', 394 / 239], flower3: ['w2/flower3', 400 / 210], flower4: ['w2/flower1', 400 / 315], flower5: ['w2/flower2', 394 / 239], flower6: ['w2/flower3', 400 / 210], stump: ['w2/stump', 350 / 283], rocks: ['w2/rocks', 400 / 245], log: ['w2/log', 1024 / 270], mushrooms: ['w2/flower3', 400 / 210], vines: ['w2/vines', 126 / 800], sign: ['w2/sign', 355 / 400] }, far: [0xffffff, 0x5a4f86], mid: [0xffffff, 0x1f5a4a], fog: 0xb9a3e0, enemy: { bocek: 'mantarcik', kirpi: 'salyangoz' }, animal: { kus: 'sincap', tilki: 'tavsan', maymun: 'geyik' }, hemi: [0xe4d8ff, 0x5a4a7a, 1.85], sun: [0xffe6f2, 1.9] },
};
THEMES[3] = { n: 3, name: 'Güneş Kanyonu', ground: 'props/w3/ground.webp', soil: 'w3/soil', bg: 'kanyon', top: ['#e8b54a', 'rgba(200,130,40,0.35)', 'rgba(255,225,140,0.35)'],
  spr: { bush1: ['w3/tumble', 256 / 204], bush2: ['w3/cactus3', 236 / 181], bush3: ['w3/aloe', 257 / 182], flower1: ['w3/grass', 277 / 198], flower2: ['w3/cactus2', 264 / 239], flower3: ['w3/grass', 277 / 198], flower4: ['w3/aloe', 257 / 182], flower5: ['w3/cactus3', 236 / 181], flower6: ['w3/grass', 277 / 198], stump: ['w3/cactus1', 238 / 323], rocks: ['w3/rocks', 297 / 189], log: ['w3/skull', 276 / 194], mushrooms: ['w3/stump', 294 / 194], vines: ['w3/rope', 48 / 333], sign: ['w3/sign', 263 / 242] },
  far: [0xffffff, 0xc98a6a], mid: [0xffffff, 0xb8542a], enemy: { bocek: 'akrep', kirpi: 'yilan' }, animal: { kus: 'fennek', tilki: 'deve', maymun: 'kertenkele' }, fog: 0xf6d6a8, hemi: [0xfff2d8, 0x9a6a3a, 1.95], sun: [0xffe6c0, 2.2] };
THEMES[4] = { n: 4, name: 'Buzul Dağları', ground: 'props/w4/ground.webp', soil: 'w4/soil', bg: 'buzul', top: ['#f2f8ff', 'rgba(190,215,240,0.45)', 'rgba(255,255,255,0.6)'],
  spr: { bush1: ['w4/bush', 269 / 187], bush2: ['w4/pine', 250 / 293], bush3: ['w4/crystal', 289 / 255], flower1: ['w4/frostgrass', 255 / 185], flower2: ['w4/frostgrass', 255 / 185], flower3: ['w4/crystal', 289 / 255], flower4: ['w4/frostgrass', 255 / 185], flower5: ['w4/bush', 269 / 187], flower6: ['w4/frostgrass', 255 / 185], stump: ['w4/snowman', 223 / 258], rocks: ['w4/rocks', 307 / 202], log: ['w4/sled', 380 / 170], mushrooms: ['w4/barrel', 184 / 223], vines: ['w4/vine', 114 / 422], sign: ['w4/sign', 264 / 219] },
  far: [0xffffff, 0x9aa8d8], mid: [0xffffff, 0xdfeaf6], enemy: { bocek: 'buzbocek', kirpi: 'yeti' }, animal: { kus: 'penguen', tilki: 'fok', maymun: 'kutuptilki' }, fog: 0xd6e6ff, hemi: [0xeaf4ff, 0x6a7a9a, 1.9], sun: [0xfff4e8, 2.1] };
const S5 = { bush1: ['w5/firebush', 242 / 216], bush2: ['w5/fern', 312 / 193], bush3: ['w5/crystal', 232 / 227], flower1: ['w5/fern', 312 / 193], flower2: ['w5/firebush', 242 / 216], flower3: ['w5/vent', 197 / 250], flower4: ['w5/fern', 312 / 193], flower5: ['w5/crystal', 232 / 227], flower6: ['w5/firebush', 242 / 216], stump: ['w5/palm', 241 / 267], rocks: ['w5/rocks', 255 / 185], log: ['w5/tiki', 228 / 256], mushrooms: ['w5/pot', 187 / 179], vines: ['w5/vine', 98 / 329], sign: ['w5/sign', 255 / 192] };
const S6 = { bush1: ['w6/mushroom', 198 / 205], bush2: ['w6/fern', 279 / 191], bush3: ['w6/pinkcrystal', 158 / 159], flower1: ['w6/fern', 279 / 191], flower2: ['w6/pinkcrystal', 158 / 159], flower3: ['w6/mushroom', 198 / 205], flower4: ['w6/gold', 221 / 113], flower5: ['w6/stalagmite', 169 / 194], flower6: ['w6/fern', 279 / 191], stump: ['w6/lantern', 185 / 233], rocks: ['w6/rocks', 248 / 166], log: ['w6/toolbox', 225 / 224], mushrooms: ['w6/pickaxe', 205 / 212], vines: ['w6/root', 104 / 306], sign: ['w6/sign', 215 / 178] };
const S7 = { bush1: ['w7/flowerbush', 261 / 169], bush2: ['w7/dandelion', 250 / 176], bush3: ['w7/goldcrystal', 234 / 211], flower1: ['w7/dandelion', 250 / 176], flower2: ['w7/flowerbush', 261 / 169], flower3: ['w7/goldcrystal', 234 / 211], flower4: ['w7/dandelion', 250 / 176], flower5: ['w7/flowerbush', 261 / 169], flower6: ['w7/dandelion', 250 / 176], stump: ['w7/tree', 245 / 250], rocks: ['w7/birdbath', 181 / 212], log: ['w7/windmill', 235 / 290], mushrooms: ['w7/tree', 245 / 250], vines: ['w7/chain', 62 / 335], sign: ['w7/sign', 247 / 196] };
const S8 = { bush1: ['w7/gears', 246 / 170], bush2: ['w7/barrel', 159 / 226], bush3: ['w7/dish', 175 / 229], flower1: ['w7/gears', 246 / 170], flower2: ['w7/barrel', 159 / 226], flower3: ['w7/gears', 246 / 170], flower4: ['w7/dish', 175 / 229], flower5: ['w7/gears', 246 / 170], flower6: ['w7/barrel', 159 / 226], stump: ['w7/dish', 175 / 229], rocks: ['w7/gears', 246 / 170], log: ['w7/barrel', 159 / 226], mushrooms: ['w7/gears', 246 / 170], vines: ['w7/chain', 62 / 335], sign: ['w7/sign', 247 / 196] };
THEMES[5] = { n: 5, name: 'Volkan Adası', ground: 'props/w5/ground.webp', soil: 'w5/soil', bg: 'volkan', top: ['#4a4040', 'rgba(90,70,60,0.5)', 'rgba(70,90,50,0.35)'], spr: S5,
  far: [0xffffff, 0x5a4458], mid: [0xffffff, 0x2a1c1c], fog: 0xd07a4a, enemy: { bocek: 'atesyarasa', kirpi: 'lavsalyangoz' }, animal: { kus: 'papagan', tilki: 'kaplumbaga', maymun: 'kirmizipanda' }, hemi: [0xffe0c8, 0x6a3a2a, 1.85], sun: [0xffc890, 2.1] };
THEMES[6] = { n: 6, name: 'Kristal Mağaralar', ground: 'props/w6/ground.webp', soil: 'w6/soil', bg: 'magara', top: ['#1e2a6a', 'rgba(40,200,220,0.35)', 'rgba(60,40,140,0.4)'], spr: S6, ceil: 'w6/ceiling',
  far: [0xffffff, 0x3a3a7a], mid: [0xffffff, 0x1a1a4a], fog: 0x3a3a7a, enemy: { bocek: 'kristalorumcek', kirpi: 'kostebek' }, animal: { kus: 'yarasayavru', tilki: 'aksolotl', maymun: 'armadillo' }, hemi: [0xc8d8ff, 0x2a2a5a, 1.6], sun: [0xd8e0ff, 1.6] };
THEMES[7] = { n: 7, name: 'Bulut Kalesi', ground: 'props/w7/ground.webp', soil: 'w7/soil', bg: 'bulut', top: ['#7ac83a', 'rgba(60,150,30,0.35)', 'rgba(200,250,120,0.35)'], spr: S7,
  far: [0xffffff, 0xd8d0f0], mid: [0xffffff, 0xf0d0e8], fog: 0xf8e0f0, enemy: { bocek: 'drone', kirpi: 'asker' }, animal: { kus: 'kartal', tilki: 'kugu', maymun: 'alpaka' }, hemi: [0xfff8ff, 0x8a7a9a, 1.95], sun: [0xfff0e0, 2.1] };
THEMES[8] = { ...THEMES[7], n: 8, name: 'Amiral\'in Kalesi', ground: 'props/w8/ground.webp', soil: 'w8/soil', bg: 'kale', top: ['#6a6a78', 'rgba(40,40,50,0.4)', 'rgba(220,180,40,0.35)'], spr: S8, far: null, mid: null, fog: 0x3a3440, hemi: [0xffe8d8, 0x3a3040, 1.8], sun: [0xffd8b0, 1.9] };
export let THEME = THEMES[1];
/** Dünya değişince zemin dokuları yeniden yüklenir (süs resimleri adlarıyla önbellekte kalır). Değiştiyse true. */
export function applyTheme(n) {
  const T = THEMES[n] || THEMES[1]; if (T === THEME) return false;
  THEME = T; TALL = DIRT = SOIL = LIP = null; if (M.dirt) M.top = topMat(); delete M.cap; delete M.side; delete M.soilM; delete M.lipM;
  return true;
}
function tex(name, setup) {
  if (TEX[name]) return TEX[name];
  const t = TL.load(`props/${name}.webp`); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (setup) setup(t);
  return (TEX[name] = t);
}
// Zemin dokusu (1024x682): üst %15 düz çimen, %15-20 sarkan yapraklar, altı toprak ve taş
const GROUND_TW = 3.6, GROUND_TH = GROUND_TW * 682 / 1024;
const spriteMat = (name) => new THREE.MeshBasicMaterial({ map: tex(name), transparent: true, alphaTest: 0.35, depthWrite: true, toneMapped: false, side: THREE.DoubleSide });
const SPR = {};
function sprite(name, h, aspect) {
  const o = THEME.spr?.[name]; if (o) { name = o[0]; aspect = o[1]; if (name === 'w2/vines') h *= 1.6; }
  const geo = new THREE.PlaneGeometry(h * aspect, h); geo.translate(0, h / 2, 0);
  const m = new THREE.Mesh(geo, SPR[name] || (SPR[name] = spriteMat(name)));
  return m;
}
const BUSH = [[1, 679 / 275], [2, 562 / 384], [3, 628 / 384]];
const FLOWER_A = [273 / 200, 275 / 200, 264 / 200, 265 / 200, 258 / 200, 260 / 200];

const M = {};
/** Zemin üstü (çimen/kum) yüzeyi: temanın renkleriyle */
function topMat() {
  const [c0, c1, c2] = THEME.top || ['#86c602', 'rgba(60,140,0,0.35)', 'rgba(190,240,60,0.35)'];
  return new THREE.MeshStandardMaterial({ map: canvasTex(128, 128, (g, w, h) => { g.fillStyle = c0; g.fillRect(0, 0, w, h); for (let i = 0; i < 500; i++) { g.fillStyle = R() < 0.5 ? c1 : c2; g.beginPath(); g.ellipse(R() * w, R() * h, 2 + R() * 4, 1 + R() * 2, R() * 3, 0, 7); g.fill(); } }), roughness: 0.85 });
}
function mats() {
  if (M.dirt) return M;
  M.dirt = new THREE.MeshStandardMaterial({ map: dirtTex(), roughness: 0.95 });
  M.lip = tex('ground', (t) => { t.wrapS = THREE.RepeatWrapping; });
  M.soil = tex('ground', (t) => { t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.MirroredRepeatWrapping; });
  M.soilColor = new THREE.MeshStandardMaterial({ color: 0x9a4a1c, roughness: 0.95 });
  M.underside = new THREE.MeshStandardMaterial({ color: 0xb8622a, roughness: 0.95, emissive: 0x4a1e08, emissiveIntensity: 0.5 });
  M.top = topMat();
  M.grass = new THREE.MeshStandardMaterial({ map: grassTex(), roughness: 0.8 });
  M.rock = new THREE.MeshStandardMaterial({ map: rockTex(), roughness: 0.9 });
  M.leaf = new THREE.MeshStandardMaterial({ color: 0x46b53a, roughness: 0.75 });
  M.leaf2 = new THREE.MeshStandardMaterial({ color: 0x6fd24a, roughness: 0.75 });
  M.leaf3 = new THREE.MeshStandardMaterial({ color: 0x2e9442, roughness: 0.8 });
  M.trunk = new THREE.MeshStandardMaterial({ color: 0x8a5228, roughness: 0.9 });
  M.blade = new THREE.MeshStandardMaterial({ color: 0x5fc842, roughness: 0.7, side: THREE.DoubleSide });
  M.gold = new THREE.MeshStandardMaterial({ color: 0xffc928, metalness: 0.55, roughness: 0.28, emissive: 0x7a4a00, emissiveIntensity: 0.55 });
  M.iron = new THREE.MeshStandardMaterial({ color: 0x8a6a4a, metalness: 0.7, roughness: 0.45 });
  M.rust = new THREE.MeshStandardMaterial({ color: 0xa8532a, metalness: 0.4, roughness: 0.6 });
  M.white = new THREE.MeshStandardMaterial({ color: 0xf2efe6, roughness: 0.6 });
  return M;
}
const mesh = (geo, mat, x = 0, y = 0, z = 0, shadow = true) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = shadow; m.receiveShadow = true; return m; };

/** Ön yüze boyalı zemin dokusu giydirilmiş bant: üstte çimen saçağı, altta toprak (x0'a göre kesintisiz) */
// ---------- Zemin: kavisli kenarlı, önü baştan sona boyalı doku ----------
// Uzun doku: üstte senin zemin resmin (çimen saçağı + toprak), altına resmin toprak kısmı aynalanarak eklenir
const TALL_H = GROUND_TW * 2;           // 1024x2048 kanvas = 3.6 x 7.2 kare
let TALL = null, DIRT = null;
function tallTextures() {
  if (TALL) return;
  const c = document.createElement('canvas'); c.width = 1024; c.height = 2048;
  const d = document.createElement('canvas'); d.width = 512; d.height = 512;
  TALL = new THREE.CanvasTexture(c); TALL.colorSpace = THREE.SRGBColorSpace; TALL.wrapS = THREE.RepeatWrapping; TALL.anisotropy = 8;
  DIRT = new THREE.CanvasTexture(d); DIRT.colorSpace = THREE.SRGBColorSpace; DIRT.wrapS = DIRT.wrapT = THREE.MirroredRepeatWrapping; DIRT.anisotropy = 4;
  const g = c.getContext('2d'); g.fillStyle = '#9a4a1c'; g.fillRect(0, 0, 1024, 2048);
  const tt = TALL, dd = DIRT;
  new THREE.ImageLoader().load(THEME.ground, (img) => {
    g.drawImage(img, 0, 0, 1024, 682);
    // toprak kısmı (çimen ve kökler hariç) aşağıya aynalı kopyalanır
    const sy = 230, sh = 682 - sy; let y = 682, flip = true;
    while (y < 2048) { g.save(); if (flip) { g.translate(0, y + sh); g.scale(1, -1); g.drawImage(img, 0, sy, 1024, sh, 0, 0, 1024, sh); } else g.drawImage(img, 0, sy, 1024, sh, 0, y, 1024, sh); g.restore(); y += sh; flip = !flip; }
    tt.needsUpdate = true;
    d.getContext('2d').drawImage(img, 0, 300, 512, 300, 0, 0, 512, 512); dd.needsUpdate = true;
  });
}
const capMat = () => M.cap || (M.cap = new THREE.MeshStandardMaterial({ map: TALL, roughness: 0.92 }));
const sideMat = () => M.side || (M.side = new THREE.MeshStandardMaterial({ map: DIRT, roughness: 0.95, color: 0xd8c0b0 }));
/** Dış hattı verilen şekli z ekseninde kalınlaştırır; ön/arka yüze dünya koordinatlı uzun doku, yanlara toprak */
function soilBlock(shape, top, depth) {
  tallTextures();
  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: 0.14, bevelSize: 0.12, bevelSegments: 3, curveSegments: 10 });
  geo.translate(0, -0.13, -depth / 2); // pah payı: blok üstü çimen yüzeyinin altında kalsın
  const pos = geo.attributes.position, uv = geo.attributes.uv;
  const cap = geo.groups[0];
  for (let i = cap.start; i < cap.start + cap.count; i++) {
    const vi = geo.index ? geo.index.getX(i) : i;
    uv.setXY(vi, pos.getX(vi) / GROUND_TW, 1 - (top - 0.1 - pos.getY(vi)) / TALL_H);
  }
  const side = geo.groups[1];
  for (let i = side.start; i < side.start + side.count; i++) { const vi = geo.index ? geo.index.getX(i) : i; uv.setXY(vi, (pos.getX(vi) + pos.getZ(vi)) / 3, pos.getY(vi) / 3); }
  uv.needsUpdate = true;
  const m = new THREE.Mesh(geo, [capMat(), sideMat()]); m.receiveShadow = true;
  return m;
}
// Kesintisiz zemin: boşluklar arasındaki tüm basamaklar TEK parça. Toprak dünya koordinatıyla döşenir
// (basamak sınırında dikiş olmaz); çimen saçağı her düzlüğün üstüne ayrı şerit olarak, alta doğru kaybolarak eklenir.
let SOIL = null, LIP = null;
const SOIL_H = GROUND_TH * 452 / 682, LIP_H = GROUND_TH * 300 / 682;
function soilTextures() {
  if (SOIL) return;
  const c = document.createElement('canvas'); c.width = 1024; c.height = 452;
  const l = document.createElement('canvas'); l.width = 1024; l.height = 300;
  SOIL = tex(THEME.soil, (t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; }); // dikişsiz derin toprak
  LIP = new THREE.CanvasTexture(l); LIP.colorSpace = THREE.SRGBColorSpace; LIP.wrapS = THREE.RepeatWrapping; LIP.anisotropy = 8;
  c.getContext('2d').fillStyle = '#9a4a1c'; c.getContext('2d').fillRect(0, 0, 1024, 452);
  const lp = LIP;
  new THREE.ImageLoader().load(THEME.ground, (img) => {
    const g = l.getContext('2d'); g.drawImage(img, 0, 0, 1024, 300, 0, 0, 1024, 300);
    const d = g.getImageData(0, 0, 1024, 300); // alt 80 piksel saydamlaşarak toprağa karışır
    for (let y = 220; y < 300; y++) { const a = Math.round(255 * (1 - (y - 220) / 80)); for (let x = 0; x < 1024; x++) d.data[(y * 1024 + x) * 4 + 3] = a; }
    g.putImageData(d, 0, 0); lp.needsUpdate = true;
  });
}
function terrainRegion(L, xs, xe) {
  soilTextures();
  const g = new THREE.Group();
  const h = (x) => L.cols[x], bot = -8, r = 0.3, D = DEPTH - 0.28;
  const s = new THREE.Shape();
  // sol kenar (boşluğa bakan kavisli yamaç)
  let H = h(xs);
  s.moveTo(xs + 0.25, bot);
  s.bezierCurveTo(xs - 0.05, bot + 3, xs + 0.18, H - 2.4, xs - 0.06, H - 1.1);
  s.quadraticCurveTo(xs - 0.14, H - 0.45, xs, H - r); s.quadraticCurveTo(xs + 0.02, H, xs + r, H);
  // üst hat: basamaklarda yuvarlak dış köşeler
  for (let x = xs + 1; x <= xe; x++) {
    const nh = h(x); if (nh === H) continue;
    const q = 0.04; // basamaklar köşeli (keskin kenar)
    if (nh > H) { s.lineTo(x, H); s.lineTo(x, nh - q); s.quadraticCurveTo(x, nh, x + q, nh); }
    else { s.lineTo(x - q, H); s.quadraticCurveTo(x, H, x, H - q); s.lineTo(x, nh); }
    H = nh;
  }
  const Rr = xe + 1;
  s.lineTo(Rr - r, H); s.quadraticCurveTo(Rr - 0.02, H, Rr, H - r);
  s.quadraticCurveTo(Rr + 0.14, H - 0.45, Rr + 0.06, H - 1.1); s.bezierCurveTo(Rr - 0.18, H - 2.4, Rr + 0.05, bot + 3, Rr - 0.25, bot);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: D, bevelEnabled: true, bevelThickness: 0.14, bevelSize: 0.12, bevelSegments: 3, curveSegments: 10 });
  geo.translate(0, -0.13, -D / 2);
  const pos = geo.attributes.position, uv = geo.attributes.uv;
  const ST = 4.2; // bir toprak karosu 4,2 kare
  for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / ST, pos.getY(i) / ST);
  const side = geo.groups[1];
  for (let i = side.start; i < side.start + side.count; i++) { const vi = geo.index ? geo.index.getX(i) : i; uv.setXY(vi, (pos.getX(vi) + pos.getZ(vi)) / ST, pos.getY(vi) / ST); }
  uv.needsUpdate = true;
  const soilM = M.soilM || (M.soilM = addReveal(new THREE.MeshStandardMaterial({ map: SOIL, roughness: 0.95 })));
  const m = new THREE.Mesh(geo, [soilM, soilM]); m.receiveShadow = true; g.add(m);
  // her düzlük: üst çimen yüzeyi + öndeki çimen saçağı şeridi
  const front = D / 2 + 0.14 + 0.006;
  const lipM = M.lipM || (M.lipM = addReveal(new THREE.MeshStandardMaterial({ map: LIP, transparent: true, roughness: 0.9, depthWrite: false })));
  let x = xs;
  while (x <= xe) {
    const hh = h(x); let e = x; while (e + 1 <= xe && h(e + 1) === hh) e++;
    const leftOut = x === xs || h(x - 1) < hh, rightOut = e === xe || h(e + 1) < hh;
    const eL = x === xs, eR = e === xe, rl = eL ? r : 0.04, rr = eR ? r : 0.04; /* boşluk kenarı yuvarlak, basamak köşeli */
    const x0 = x - (leftOut ? (eL ? 0.1 : 0.03) : 0), x1 = e + 1 + (rightOut ? (eR ? 0.1 : 0.03) : 0);
    // çimen saçağı: dış köşeleri yuvarlak şerit
    const ls = new THREE.Shape(), top = hh - 0.01, b0 = top - LIP_H;
    ls.moveTo(x0, b0); ls.lineTo(x1, b0);
    if (rightOut) { ls.lineTo(x1, top - rr); ls.quadraticCurveTo(x1, top, x1 - rr, top); } else ls.lineTo(x1, top);
    if (leftOut) { ls.lineTo(x0 + rl, top); ls.quadraticCurveTo(x0, top, x0, top - rl); } else ls.lineTo(x0, top);
    ls.closePath();
    const lg = new THREE.ShapeGeometry(ls, 8), lp = lg.attributes.position, lu = lg.attributes.uv;
    for (let i = 0; i < lu.count; i++) lu.setXY(i, lp.getX(i) / GROUND_TW, 1 - (top - lp.getY(i)) / LIP_H);
    const lip = new THREE.Mesh(lg, lipM); lip.position.z = front; lip.renderOrder = 1; lip.receiveShadow = true; g.add(lip);
    const w = e - x + 1;
    const aL = leftOut ? (eL ? 0.2 : 0.06) : 0.02, aR = rightOut ? (eR ? 0.2 : 0.06) : 0.02;
    const tb = new THREE.Mesh(new RoundedBoxGeometry(w + aL + aR, 0.3, DEPTH + 0.06, 3, eL || eR ? 0.12 : 0.03), M.top);
    tb.position.set(x + w / 2 + (aR - aL) / 2, hh - 0.13, 0.03); tb.receiveShadow = true; g.add(tb);
    x = e + 1;
  }
  return g;
}
/** Yüzen ada: düz üst, yuvarlak köşeler, alttan kavisli çanak; önü aynı boyalı doku */
function floatRock(x, y, w) {
  const g = new THREE.Group();
  const top = y + 1, L = x - 0.08, Rr = x + w + 0.08, r = 0.28, belly = Math.min(1.5, 0.7 + w * 0.22);
  const s = new THREE.Shape();
  s.moveTo(L + r, top);
  s.lineTo(Rr - r, top); s.quadraticCurveTo(Rr, top, Rr, top - r);
  s.quadraticCurveTo(Rr + 0.08, top - 0.7, Rr - 0.25, top - 1.0);
  s.bezierCurveTo(Rr - w * 0.25, top - 1.0 - belly * 0.6, x + w * 0.62, top - 1.0 - belly, x + w * 0.5, top - 1.0 - belly);
  s.bezierCurveTo(x + w * 0.38, top - 1.0 - belly, L + w * 0.25, top - 1.0 - belly * 0.6, L + 0.25, top - 1.0);
  s.quadraticCurveTo(L - 0.08, top - 0.7, L, top - r); s.quadraticCurveTo(L, top, L + r, top);
  g.add(soilBlock(s, top, 1.7));
  const t = new THREE.Mesh(new RoundedBoxGeometry(w + 0.3, 0.28, 2.04, 3, 0.12), M.top); t.position.set(x + w / 2, top - 0.12, 0.02); t.receiveShadow = true; g.add(t);
  const nv = Math.max(1, Math.round(w / 2.5));
  for (let i = 0; i < nv; i++) { const hh = 1.0 + R() * 0.6; const v = sprite('vines', hh, 209 / 352); v.position.set(x + (i + 0.5) * w / nv + (R() - 0.5) * 0.4, top - 0.9 - hh * 0.75, 1.0); g.add(v); }
  if (w >= 2) for (let i = 0; i < 2; i++) { const k = Math.floor(R() * 6); const f = sprite(`flower${k + 1}`, 0.4, FLOWER_A[k]); f.position.set(x + 0.4 + R() * (w - 0.8), top - 0.02, -0.45); g.add(f); }
  return g;
}

function bush(x, y, z, s = 1) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.scale.setScalar(s);
  const geo = new THREE.IcosahedronGeometry(0.5, 2);
  [[0, 0.35, 0, 1, M.leaf], [-0.45, 0.25, 0.05, 0.75, M.leaf2], [0.45, 0.25, -0.05, 0.8, M.leaf3], [0.1, 0.6, -0.1, 0.7, M.leaf2]].forEach(([a, b, c, k, m]) => { const p = mesh(geo, m, a, b, c); p.scale.set(k, k * 0.85, k); g.add(p); });
  return g;
}
function flower(x, y, z) {
  const g = new THREE.Group(); g.position.set(x, y, z);
  g.add(mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.3, 4), M.leaf3, 0, 0.15, 0, false));
  const cols = [0xff5a8a, 0xffd23a, 0xffffff, 0xb07aff];
  const pm = new THREE.MeshStandardMaterial({ color: cols[Math.floor(R() * cols.length)], roughness: 0.6 });
  for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; const p = mesh(new THREE.SphereGeometry(0.06, 8, 6), pm, Math.cos(a) * 0.07, 0.32, Math.sin(a) * 0.07, false); p.scale.y = 0.5; g.add(p); }
  g.add(mesh(new THREE.SphereGeometry(0.045, 8, 6), new THREE.MeshStandardMaterial({ color: 0xffb020 }), 0, 0.33, 0, false));
  return g;
}
/** Arka plandaki 3D ağaç (yaprak kümesi + eğri gövde) */
function tree(x, y, z, s = 1, palm = false) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.scale.setScalar(s);
  const trunkGeo = new THREE.CylinderGeometry(0.16, 0.28, 3.2, 8, 4); const p = trunkGeo.attributes.position;
  for (let i = 0; i < p.count; i++) { const yy = p.getY(i); p.setX(i, p.getX(i) + Math.sin((yy + 1.6) * 0.8) * 0.18); }
  trunkGeo.computeVertexNormals();
  g.add(mesh(trunkGeo, M.trunk, 0, 1.6, 0));
  if (palm) {
    const leafGeo = new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2);
    for (let i = 0; i < 7; i++) { const l = mesh(leafGeo, i % 2 ? M.leaf2 : M.leaf, 0, 3.25, 0); l.scale.set(0.35, 0.12, 1.5); l.rotation.set(0.55, (i / 7) * Math.PI * 2, 0); l.position.add(new THREE.Vector3(Math.sin((i / 7) * Math.PI * 2) * 0.6, -0.15, Math.cos((i / 7) * Math.PI * 2) * 0.6)); g.add(l); }
  } else {
    const geo = new THREE.IcosahedronGeometry(1, 2);
    [[0, 3.6, 0, 1.25, M.leaf], [-0.9, 3.2, 0.2, 0.9, M.leaf2], [0.95, 3.25, -0.1, 0.95, M.leaf3], [0.2, 4.3, -0.2, 0.85, M.leaf2], [-0.3, 3.0, 0.7, 0.7, M.leaf]].forEach(([a, b, c, k, m]) => { const q = mesh(geo, m, a, b, c); q.scale.setScalar(k); g.add(q); });
  }
  return g;
}

/** Arka plan katmanları: resimler yatayda tekrar eder; derinlik farkı kendiliğinden parallax verir */
export function backdrop(scene0, levelW) {
  const scene = new THREE.Group(); scene0.add(scene);
  const L = new THREE.TextureLoader();
  const layer = (url, z, height, yBottom, opts = {}) => {
    const t = L.load(url); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4;
    const aspect = opts.aspect || 1.63;
    const tileW = height * aspect, width = levelW + 400;
    t.repeat.set(width / tileW, 1);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ map: t, transparent: !!opts.alpha, depthWrite: !opts.alpha, fog: false, toneMapped: false, color: opts.tint || 0xffffff }));
    m.position.set(levelW / 2, yBottom + height / 2, z); m.renderOrder = -10 + (opts.order || 0); scene.add(m);
    if (opts.fill) { // katmanın altını aynı renkle doldur (alttan gökyüzü görünmesin)
      const f = new THREE.Mesh(new THREE.PlaneGeometry(width, 60), new THREE.MeshBasicMaterial({ color: opts.fill, fog: false, toneMapped: false }));
      f.position.set(levelW / 2, yBottom - 30 + height * 0.04, z - 0.01); f.renderOrder = m.renderOrder - 0.5; scene.add(f);
    }
    return m;
  };
  const T = THEME;
  const sky = layer(`bg/${T.bg}-gok.webp`, -120, 120, -20, { aspect: 1672 / 941, tint: T.ceil ? 0x6a6298 : undefined });
  const far = T.far && layer(`bg/${T.bg}-uzak.webp`, -70, 46, -14, { alpha: true, aspect: 1532 / 941, order: 1, tint: T.far[0], fill: T.far[1] });
  const mid = T.mid && layer(`bg/${T.bg}-orta.webp`, -26, 21, -9, { alpha: true, aspect: 1532 / 941, order: 2, tint: T.mid[0], fill: T.mid[1] });
  // mağara tavanı: kamerayla dikeyde birlikte gider, ekranın üstü hep kaya (gökyüzü görünmez)
  let ceil = null;
  if (T.ceil) {
    ceil = new THREE.Group(); scene.add(ceil);
    const band = (z, h, top, tint, order) => { // top: kameranın merkezine göre kaya bandının üst kenarı
      const t = L.load(`props/${T.ceil}.webp`); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4;
      const width = levelW + 400; t.repeat.set(width / (h * 3), 1);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(width, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, fog: false, toneMapped: false, color: tint }));
      m.position.set(levelW / 2, top - h / 2, z); m.renderOrder = order; ceil.add(m);
      const f = new THREE.Mesh(new THREE.PlaneGeometry(width, 40), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x231a4a).multiply(new THREE.Color(tint)), fog: false, toneMapped: false, depthWrite: false }));
      f.position.set(levelW / 2, top - h * 0.12 + 20, z - 0.01); f.renderOrder = order - 0.5; ceil.add(f);
    };
    band(-13, 9, 8.6, 0x8a82b8, -7);   // uzak tavan (soluk, derinlik)
    band(-6, 6.6, 6.3, 0xffffff, -6);   // ana tavan: sarkıtlar ekranın üst üçte birine iner
    band(-2.5, 3.6, 5.0, 0x5a4a90, -5); // yakın koyu sarkıt silüeti (oyuncunun arkasında, önünü kapatmaz)
  }
  return { sky, far, mid, ceil, group: scene };
}

export function buildWorld(scene, L) {
  mats();
  const root = new THREE.Group(); scene.add(root);
  // zemin sıraları
  // boşluklar arasındaki her kara parçası tek gövde
  for (let x = 0; x < L.w; x++) {
    if (!L.cols[x]) continue;
    let e = x; while (e + 1 < L.w && L.cols[e + 1]) e++;
    root.add(terrainRegion(L, x, e)); x = e;
  }
  let x = 0;
  while (x < L.w) {
    const h = L.cols[x]; if (!h) { x++; continue; }
    let e = x; while (e + 1 < L.w && L.cols[e + 1] === h) e++;
    // üstte çalı, çiçek, çimen tutamı
    for (let i = x; i <= e; i++) {
      if (R() < 0.2) { const [k, a] = BUSH[Math.floor(R() * 3)]; const b = sprite(`bush${k}`, 0.9 + R() * 0.6, a); b.position.set(i + 0.5, h - 0.05, -0.75 - R() * 0.3); if (R() < 0.5) b.scale.x = -1; root.add(b); }
      if (R() < 0.22) { const k = Math.floor(R() * 6); const f = sprite(`flower${k + 1}`, 0.42 + R() * 0.15, FLOWER_A[k]); f.position.set(i + R(), h - 0.03, -0.35 - R() * 0.3); root.add(f); }
      if (R() < 0.1 && i > x && i < e) { const k = Math.floor(R() * 6); const f = sprite(`flower${k + 1}`, 0.36, FLOWER_A[k]); f.position.set(i + R(), h - 0.02, DEPTH / 2 - 0.15); root.add(f); }
    }
    x = e + 1;
  }
  for (const p of L.plats) root.add(L.zones.some((z) => p.x >= z.x0 - 1 && p.x < z.x1) ? stoneLedge(p.x, p.y, p.w) : floatRock(p.x, p.y, p.w)); // tünel içinde: taş çıkıntı
  // arka planda süs: kütük, kayalar, devrik ağaç, mantarlar (zemin üstünde, rastgele)
  const DECO = [['stump', 1.0, 308 / 246], ['rocks', 0.8, 306 / 223], ['log', 0.75, 330 / 188], ['mushrooms', 0.7, 241 / 227]];
  for (let x2 = 3; x2 < L.w - 3; x2++) {
    const h = L.cols[x2]; if (!h || L.cols[x2 - 1] !== h || L.cols[x2 + 1] !== h || R() > 0.07) continue;
    const [k, hh, a] = DECO[Math.floor(R() * DECO.length)]; const d = sprite(k, hh * (0.85 + R() * 0.3), a); d.position.set(x2 + 0.5, h - 0.04, -0.95 - R() * 0.15); if (R() < 0.5) d.scale.x = -1; root.add(d); x2 += 4;
  }
  return root;
}

// ---------- Oyun nesneleri ----------
export function makeCoin() {
  mats();
  const g = new THREE.Group();
  const geo = new THREE.PlaneGeometry(0.74, 0.74 * 1080 / 1052);
  const c = new THREE.Mesh(geo, SPR.coin || (SPR.coin = new THREE.MeshBasicMaterial({ map: tex('coin'), transparent: true, alphaTest: 0.3, toneMapped: false, side: THREE.DoubleSide })));
  c.position.z = 0.2; g.add(c); g.userData.face = c;
  return g;
}

/** Zıplatan mantar (resim). userData.spr basılınca y ölçeğiyle ezilir */
const BOUNCE_A = { 1: 512 / 354, 2: 512 / 373, 3: 512 / 403 };
export function makeSpring(kind = null) {
  mats();
  const g = new THREE.Group();
  const SA = [0, 320 / 254, 320 / 245, 320 / 245, 320 / 242, 320 / 226, 320 / 224, 320 / 222], k = KBI();
  const sp = THEME.n === 2 ? sprite(`w2/bounce${Math.min(kind || 2, 3)}`, 0.95 + (kind >= 3 ? 0.12 : 0), BOUNCE_A[Math.min(kind || 2, 3)]) : sprite(`kb/spring${k}`, 0.95 + (kind >= 3 ? 0.1 : 0), SA[k]);
  sp.position.z = 0.3; g.add(sp); g.userData.spr = sp; return g;
}
/** Çöken kum platformu (resim): sağlam / çatlak hâller */
export function makeCrumble(w) {
  mats();
  const g = new THREE.Group(), W = w + 0.35, h1 = W * 218 / 819, h2 = W * 333 / 817;
  const alt = { 5: ['w5/obsidian', 345 / 334, 0.55], 6: ['w6/cbridge', 468 / 122, 1], 7: ['w7/cloud', 624 / 168, 1], 8: ['w7/cloud', 624 / 168, 1] }[THEME.n];
  if (alt) { // volkan: obsidyen, mağara: kristal köprü, bulut: kaybolan bulut — çatlayınca soluklaşır
    const h = (W * alt[2]) / alt[1], a = sprite(alt[0], h, alt[1]); a.scale.x = alt[2] < 1 ? 1 / alt[2] : 1; a.position.set(w / 2, -Math.min(h, 1) * 0.8, 0.3); g.add(a);
    const b = sprite(THEME.n === 6 ? 'w6/cbridge_off' : alt[0], h, THEME.n === 6 ? 483 / 132 : alt[1]); b.scale.x = a.scale.x; b.material = b.material.clone(); b.material.transparent = true; b.material.opacity = 0.55; b.material.color.setHex(THEME.n === 5 ? 0xff8a4a : 0xffffff); b.position.copy(a.position); b.visible = false; g.add(b);
    g.userData = { a, b }; return g;
  }
  if (THEME.n === 4) { // buzul: karlı kaya; çatlayınca soluk mavi
    const h = W * 218 / 481, a = sprite('w4/plat', h, 481 / 218); a.position.set(w / 2, -h * 0.82, 0.3); g.add(a);
    const b = sprite('w4/plat', h, 481 / 218); b.material = b.material.clone(); b.material.color.setHex(0x9ad8ff); b.position.copy(a.position); b.visible = false; g.add(b);
    g.userData = { a, b }; return g;
  }
  const a = sprite('w3/plat', h1, 819 / 218); a.position.set(w / 2, -h1 * 0.9, 0.3); g.add(a);
  const b = sprite('w3/plat_crack', h2, 817 / 333); b.position.set(w / 2, -h2 * 0.94, 0.3); b.visible = false; g.add(b);
  g.userData = { a, b }; return g;
}
/** Bataklık kumu: zemin üstünde ince, dalgalı kum şeridi */
export function makeQuicksand(w) {
  mats();
  const g = new THREE.Group(), segW = 2.6, n = Math.max(1, Math.round(w / segW)), step = w / n;
  for (let i = 0; i < n; i++) { const s = sprite('w3/quicksand', step * 1.1 * 101 / 721 * 1.4, 721 / 101 / 1.4); s.position.set((i + 0.5) * step, -0.12, 0.9); g.add(s); }
  return g;
}
/** Kum fırtınası: bölge boyunca sola akan toz bulutları */
export function makeStorm(w) {
  mats();
  const g = new THREE.Group(), clouds = [];
  for (let i = 0; i < Math.max(2, Math.round(w / 3)); i++) { const c = sprite('w3/storm', 1.4 + R() * 0.8, 569 / 223); c.material = c.material.clone(); if (THEME.n === 4 || THEME.n >= 7) c.material.color.setHex(0xeaf6ff); c.material.alphaTest = 0.02; c.material.depthWrite = false; c.material.transparent = true; c.position.set(R() * w, 0.2 + R() * 3.2, 0.8 + R() * 0.4); c.userData.v = 3 + R() * 2; g.add(c); clouds.push(c); }
  g.userData = { clouds, w }; return g;
}
/** Kaygan buz şeridi */
export function makeIce(w) {
  mats();
  const g = new THREE.Group(), segW = 3, n = Math.max(1, Math.round(w / segW)), step = w / n;
  for (let i = 0; i < n; i++) { const s = sprite('w4/ice', step * 1.06 * 57 / 455 * 1.6, 455 / 57 / 1.6); s.position.set((i + 0.5) * step, -0.16, 0.95); g.add(s); }
  return g;
}
/** Buz sarkıtı: üstte karlı kaya, altında sarkıt */
export function makeIcicle() {
  mats();
  const g = new THREE.Group();
  const cave = THEME.n === 6;
  const rock = sprite(cave ? 'kb/stalac' : 'w4/plat', cave ? 1.9 : 0.75, cave ? 116 / 248 : 481 / 218); rock.position.set(0, cave ? -0.55 : -0.15, -0.1); g.add(rock);
  if (cave) { // kaya, tavandan inen uzun bir sarkıt gövdesinin ucunda asılı: kamera nereye giderse gitsin tavana bağlı görünür
    const t = canvasTex(64, 256, (c, W, H) => { const gg = c.createLinearGradient(0, 0, W, 0); gg.addColorStop(0, '#2a2258'); gg.addColorStop(0.35, '#5a4a9a'); gg.addColorStop(0.6, '#4a3c88'); gg.addColorStop(1, '#221a48'); c.fillStyle = gg; c.fillRect(0, 0, W, H);
      c.strokeStyle = 'rgba(20,10,40,0.6)'; c.lineWidth = 2; for (let y = 10; y < H; y += 22 + Math.random() * 18) { c.beginPath(); c.moveTo(6, y); c.quadraticCurveTo(W / 2, y + 6, W - 6, y - 3); c.stroke(); }
      c.strokeStyle = 'rgba(90,240,255,0.75)'; c.lineWidth = 2; c.beginPath(); let x = W * 0.55; c.moveTo(x, 0); for (let y = 0; y < H; y += 16) { x += (Math.random() - 0.5) * 10; c.lineTo(x, y); } c.stroke(); }); t.repeat.set(1, 3);
    const stemTex = canvasTex(64, 256, (c, W, H) => { const gr = c.createLinearGradient(0, 0, W, 0); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.22, 'rgba(255,255,255,1)'); gr.addColorStop(0.78, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gr; c.fillRect(0, 0, W, H); }, false);
    const geo = new THREE.PlaneGeometry(1, 22); geo.translate(0, 11, 0);
    const pos = geo.attributes.position; for (let i = 0; i < pos.count; i++) { const y = pos.getY(i); pos.setX(i, pos.getX(i) * (0.55 + Math.min(1, y / 6) * 0.65)); } // aşağı doğru incelir
    const stem = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: t, alphaMap: stemTex, transparent: true, depthWrite: false, toneMapped: false }));
    stem.position.set(0, 0.25, -0.15); stem.renderOrder = -1; g.add(stem);
  }
  const ic = cave ? sprite('w6/boulder', 0.9, 176 / 233) : sprite('w4/icicle', 1.3, 444 / 356); ic.geometry = ic.geometry.clone(); ic.geometry.translate(0, -1.3, 0); ic.position.set(0, -0.05, 0.1); g.add(ic);
  g.userData = { ic }; return g;
}
/** Konveyör bant (kale): zemin üstünde ok işaretli bant; dir -1 ise ters */
export function makeBelt(w, dir) {
  mats(); const g = new THREE.Group(), segW = 3, n = Math.max(1, Math.round(w / segW)), step = w / n;
  for (let i = 0; i < n; i++) { const s = sprite('w7/belt', step * 1.04 / (675 / 137), 675 / 137); s.scale.x = dir; s.position.set((i + 0.5) * step, -0.3, 0.95); g.add(s); }
  return g;
}
/** Lazer kapısı: yerde ve yukarıda direk, arada dikey kırmızı ışın (açıkken) */
export function makeLaser(h) {
  mats(); const g = new THREE.Group();
  const a = sprite('w7/laser_post', 0.75, 123 / 228); a.position.set(0, -0.05, 0.2); g.add(a);
  const b = sprite('w7/laser_post', 0.75, 123 / 228); b.scale.y = -1; b.position.set(0, h + 0.05, 0.2); g.add(b);
  const beam = new THREE.Mesh(new THREE.PlaneGeometry(0.16, h - 1.2), new THREE.MeshBasicMaterial({ color: 0xff2a2a, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  beam.position.set(0, h / 2, 0.25); g.add(beam);
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(0.7, h - 1.2), new THREE.MeshBasicMaterial({ map: glowTex(), color: 0xff3a3a, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); glow.position.copy(beam.position); g.add(glow);
  g.userData = { beam, glow }; return g;
}
/** Spor bulutu: altta bulut resmi, üstünde yukarı akan parıltılı ışık sütunu */
export function makeSpore(w, h) {
  mats();
  const g = new THREE.Group();
  const sky = THEME.n >= 7;
  const cw = w * 1.25, cloud = sky ? sprite('w7/wind_soft', h * 1.02, 289 / 386) : sprite('w2/spore', cw * 473 / 768, 768 / 473);
  cloud.userData.sx = sky ? (w * 1.3) / (h * 1.02 * (289 / 386) * 0.585) : 1; cloud.scale.x = cloud.userData.sx;
  cloud.material = cloud.material.clone(); cloud.material.alphaTest = 0.01; cloud.material.depthWrite = false; cloud.material.opacity = 0.9;
  cloud.position.set(w / 2, sky ? -0.1 : -0.55, 0.5); cloud.renderOrder = 2; g.add(cloud);
  if (sky) { const puff = sprite('w7/cloud', 0.7, 624 / 168); puff.material = puff.material.clone(); puff.material.alphaTest = 0.02; puff.material.depthWrite = false; puff.material.transparent = true; puff.material.opacity = 0.85; puff.scale.x = (w * 1.1) / (0.7 * 624 / 168); puff.position.set(w / 2, -0.35, 0.62); g.add(puff); }
  const grad = canvasTex(16, 128, (c, W, H) => { const r = c.createLinearGradient(0, 0, 0, H); r.addColorStop(0, 'rgba(255,255,255,0)'); r.addColorStop(0.25, 'rgba(255,255,255,0.35)'); r.addColorStop(1, 'rgba(255,255,255,0.55)'); c.fillStyle = r; c.fillRect(0, 0, W, H); const s = c.createLinearGradient(0, 0, W, 0); s.addColorStop(0, 'rgba(0,0,0,1)'); s.addColorStop(0.5, 'rgba(0,0,0,0)'); s.addColorStop(1, 'rgba(0,0,0,1)'); c.globalCompositeOperation = 'destination-out'; c.fillStyle = s; c.fillRect(0, 0, W, H); }, false);
  const col = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: grad, color: 0x9afff0, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  col.position.set(w / 2, h / 2, 0.45); g.add(col);
  const dots = [];
  for (let i = 0; i < Math.round(w * h * 0.9); i++) { const d = new THREE.Mesh(new THREE.CircleGeometry(0.05 + R() * 0.05, 8), new THREE.MeshBasicMaterial({ map: glowTex(), color: R() < 0.5 ? 0x9affea : 0xd9a8ff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); d.scale.setScalar(2.2); d.position.set(R() * w, R() * h, 0.6 + R() * 0.3); d.userData.v = 0.8 + R() * 1.4; g.add(d); dots.push(d); }
  g.userData = { dots, h, w, cloud, col };
  return g;
}
/** Şarj direği: kontrol noktası (küçük) ya da bitiş ışınlanma direği (büyük). Sönükken gri. */
export function makePost(big = false) {
  mats();
  const g = new THREE.Group(); const H = big ? 3.0 : 1.75;
  const mat = new THREE.MeshBasicMaterial({ map: tex('post'), transparent: true, alphaTest: 0.3, toneMapped: false, side: THREE.DoubleSide });
  const geo = new THREE.PlaneGeometry(H * 196 / 420, H); geo.translate(0, H / 2, 0);
  const sp = new THREE.Mesh(geo, mat); sp.position.z = -0.5; g.add(sp);
  // kürenin ışığı (yanınca parlar)
  const glow = new THREE.Mesh(new THREE.CircleGeometry(H * 0.32, 24), new THREE.MeshBasicMaterial({ map: glowTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: 0x66e8ff, toneMapped: false }));
  glow.position.set(0, H * 0.78, -0.45); glow.scale.setScalar(1.6); g.add(glow);
  g.userData = { sp, mat, glow, H, on: false };
  setPost(g, false);
  return g;
}
export function setPost(g, on) { const u = g.userData; u.on = on; u.mat.color.setScalar(on ? 1 : 0.55); u.glow.visible = on; }
let GLOW = null;
function glowTex() { return GLOW || (GLOW = canvasTex(64, 64, (g, w) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,0.5)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); }, false)); }
/** Işınlanma: alttan yukarı saydamlaşan ince mavi ışık, yukarı akan halkalar ve parlama */
export function makeBeam() {
  const g = new THREE.Group();
  const grad = canvasTex(4, 128, (c, w, h) => { const r = c.createLinearGradient(0, 0, 0, h); r.addColorStop(0, 'rgba(255,255,255,0)'); r.addColorStop(0.55, 'rgba(255,255,255,0.35)'); r.addColorStop(0.92, 'rgba(255,255,255,0.9)'); r.addColorStop(1, 'rgba(255,255,255,1)'); c.fillStyle = r; c.fillRect(0, 0, w, h); }, false);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.55, 5, 28, 1, true), new THREE.MeshBasicMaterial({ map: grad, color: 0x6fe6ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
  beam.position.y = 2.5; g.add(beam);
  const rings = [0, 1, 2].map(() => { const r = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.035, 8, 40), new THREE.MeshBasicMaterial({ color: 0xbaf6ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); r.rotation.x = Math.PI / 2; g.add(r); return r; });
  const flash = new THREE.Mesh(new THREE.CircleGeometry(0.6, 32), new THREE.MeshBasicMaterial({ map: glowTex(), color: 0xcff8ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  flash.position.set(0, 2.2, 0.6); g.add(flash);
  return { g, beam, rings, flash, flashed: false };
}
/** Bölüm sonu portalı: taş-turkuaz çerçeve (resim) + arkasında dönen girdap (aynı resimden kesilmiş) */
export function makePortal() {
  mats();
  const g = new THREE.Group(), H = 3.1, W = H * 1309 / 1176, R = 0.2536 * W * 1.04, cy = (1 - 0.5621) * H;
  const frame = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map: tex('portal_frame'), transparent: true, alphaTest: 0.25, toneMapped: false }));
  const SINK = 0.27; // resmin altındaki boş pay: taş taban çimene otursun
  frame.geometry.translate(0, H / 2 - SINK, 0); frame.position.z = -0.6; g.add(frame);
  const swirl = new THREE.Mesh(new THREE.CircleGeometry(R, 48), new THREE.MeshBasicMaterial({ map: tex('portal_swirl'), transparent: true, toneMapped: false, depthWrite: false }));
  swirl.position.set(0, cy - SINK, -0.65); g.add(swirl);
  const glow = new THREE.Mesh(new THREE.CircleGeometry(R * 1.9, 32), new THREE.MeshBasicMaterial({ map: glowTex(), color: 0x7a6aff, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  glow.position.set(0, cy - SINK, -0.7); g.add(glow);
  g.userData = { frame, swirl, glow, cy: cy - SINK, R };
  return g;
}
/** Parçalı kafes (resim): gövde (arka parmaklıklar görünür), menteşeli kapı, altın kilit */
export function makeCage2D() {
  mats();
  const H = 2.0, k = H / 708, g = new THREE.Group();
  const pl = (name, w, h, mat) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w * k, h * k), mat || new THREE.MeshBasicMaterial({ map: tex(name), transparent: true, alphaTest: 0.3, toneMapped: false, side: THREE.DoubleSide })); return m; };
  const body = pl('cage_body', 755, 708); body.geometry.translate(0, 708 * k / 2, 0); body.position.set(0, -0.06, -0.1); g.add(body);
  // kalınlık: gövde resmi arkaya doğru koyulaşan katmanlarla tekrarlanır (yandan bakınca tahta kalınlığı görünür)
  for (let i = 1; i <= 7; i++) { const l = pl('cage_body', 755, 708, new THREE.MeshBasicMaterial({ map: tex('cage_body'), transparent: true, alphaTest: 0.3, toneMapped: false, color: new THREE.Color().setScalar(0.62 - i * 0.03) })); l.geometry.translate(0, 708 * k / 2, 0); l.position.set(0, -0.06, -0.1 - i * 0.035); g.add(l); }
  // kapı: menteşe (sol kenar) etrafında döner
  const hinge = new THREE.Group(); const dw = 518 * k, dh = 472 * k;
  // kapı gövdeye yakın (paralaks kaymasın); çerçevesinin ortası açıklığın ortasına (menteşe payı 31 px)
  hinge.position.set(-(31 + (518 - 31) / 2) * k, -0.06 + (302 - 236) * k, 0.1); g.add(hinge);
  // kapı: önü ve arkası resim, kenarları tahta (kağıt gibi ince görünmesin)
  const T = 0.11, dtex = tex('cage_door');
  const face = new THREE.MeshBasicMaterial({ map: dtex, transparent: true, alphaTest: 0.3, toneMapped: false });
  const door = new THREE.Group(); hinge.add(door);
  for (let i = 0; i <= 5; i++) { const l = pl('cage_door', 518, 472, i === 0 || i === 5 ? face : new THREE.MeshBasicMaterial({ map: dtex, transparent: true, alphaTest: 0.3, toneMapped: false, color: 0x8a5a30 })); l.geometry.translate(dw / 2, dh / 2, 0); l.position.z = T / 2 - (i / 5) * T; door.add(l); }
  const lock = pl('cage_lock', 211, 289); lock.scale.setScalar(0.62); lock.position.set(hinge.position.x + dw - 0.1, hinge.position.y + dh * 0.45, 0.14); g.add(lock);
  g.userData = { body, hinge, door, lock, lock0: lock.position.clone() };
  return g;
}
export const makeSprite = (name, h, aspect) => { mats(); return sprite(name, h, aspect); };
export const ASPECT = { heart: 236 / 212, star: 249 / 237, crate: 245 / 251, bridge: 329 / 125, raft: 333 / 187, thorns: 339 / 170, sign: 244 / 271, stump: 308 / 246, rocks: 306 / 223, log: 330 / 188, vines: 209 / 352, mushrooms: 241 / 227 };
/** Köprü: ip köprü parçaları yan yana (uçlar biraz bindirilir) */
export function makeBridge(x0, x1, y) {
  mats();
  const g = new THREE.Group(); const segW = 2.4, h = segW / ASPECT.bridge, n = Math.ceil((x1 - x0) / (segW * 0.92));
  const step = (x1 - x0) / n;
  for (let i = 0; i < n; i++) { const s = sprite('bridge', h, ASPECT.bridge); s.scale.x = (step * 1.06) / segW; s.position.set(x0 + (i + 0.5) * step, y - h * 0.62, 0.1); g.add(s); }
  return g;
}
export function makeRaft(w) {
  mats(); const g = new THREE.Group();
  const alt = { 5: ['w5/magma', 450 / 201, 0.62], 6: ['w6/cart', 286 / 248, 0.8], 7: ['w7/cloud', 624 / 168, 0.6], 8: ['w7/belt', 675 / 137, 0.45] }[THEME.n];
  if (alt) { const W = w + 0.3, h = W / alt[1]; const s = sprite(alt[0], h, alt[1]); s.position.set(w / 2, -h * alt[2], 0.1); g.add(s); return g; }
  const h = w / ASPECT.raft; const s = sprite('raft', h, ASPECT.raft); s.position.set(w / 2, -h * 0.72, 0.1); g.add(s); return g;
}
/** Maden rayı (çizim): yandan ray şeridi (dikişsiz tekrar), altında ahşap destekler, uçlarda tampon */
export function makeRail(x0, x1, y) {
  const g = new THREE.Group(), L2 = x1 - x0, h = 0.42;
  const t = TL.load('props/kb/rail_side.webp'); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.repeat.set(L2 / (h * 1086 / 150), 1);
  const rail = new THREE.Mesh(new THREE.PlaneGeometry(L2, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, alphaTest: 0.3, toneMapped: false }));
  rail.position.set(x0 + L2 / 2, y - h / 2 + 0.05, 0.02); g.add(rail);
  const wood = new THREE.MeshBasicMaterial({ color: 0x6a4626, toneMapped: false });
  const n = Math.max(2, Math.round(L2 / 3)); for (let i = 0; i <= n; i++) { const px = x0 + 0.4 + (L2 - 0.8) * (i / n);
    const ps = sprite('kb/post', 2.3, 190 / 232); ps.position.set(px, y - h - 2.25, -0.05); if (i % 2) ps.scale.x = -1; g.add(ps);
    const low = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 8), wood); low.position.set(px + (i % 2 ? 0.55 : -0.55) * 0.82, y - h - 2.25 - 4, -0.06); g.add(low); }
  for (const [ex, f] of [[x0, -1], [x1, 1]]) { const b = sprite('kb/bumper', 0.62, 255 / 154); b.position.set(ex + f * 0.25, y - 0.05, 0.04); g.add(b); }
  return g;
}
export function makeThorns(w) {
  mats(); const g = new THREE.Group();
  if (THEME.n === 5) { // volkan: dikenler yerine fokurdayan lav
    const segW = 2.4, n = Math.max(1, Math.round(w / segW)), step = w / n;
    for (let i = 0; i < n; i++) { const s = sprite('w5/lava', step * 1.12 / (440 / 80) * 1.4, 440 / 80 / 1.4); s.position.set((i + 0.5) * step, -0.18, 1.28); g.add(s); }
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(w, 1.2), new THREE.MeshBasicMaterial({ map: glowTex(), color: 0xff6a1a, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); gl.position.set(w / 2, 0.25, 1.3); g.add(gl);
    return g;
  }
  const segW = 1.5, n = Math.max(1, Math.round(w / segW)), step = w / n;
  for (let i = 0; i < n; i++) { const s = sprite("thorns", segW / ASPECT.thorns * 1.35, ASPECT.thorns); s.scale.x = step / segW * 1.15; s.position.set((i + 0.5) * step, -0.06, 0.15 + (i % 2) * 0.05); g.add(s); }
  return g;
}

function flagTex(color, emblem) {
  return canvasTex(256, 160, (g, w, h) => {
    g.fillStyle = color; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(0, h - 18, w, 18);
    g.fillStyle = '#fff'; g.translate(w / 2, h / 2);
    if (emblem === 'gear') {
      g.beginPath(); for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, r = i % 2 ? 44 : 56; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill();
      g.fillStyle = color; g.beginPath(); g.arc(0, 0, 20, 0, 7); g.fill();
    } else { g.font = 'bold 90px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('★', 0, 6); }
  }, false);
}
/** Bayrak direği: kontrol noktası (kırmızı, dişli) ve bitiş (büyük, altın) */
export function makeFlag(big = false) {
  mats();
  const g = new THREE.Group(); const H = big ? 5 : 2.8;
  g.add(mesh(new THREE.CylinderGeometry(0.06, 0.08, H, 10), M.iron, 0, H / 2, 0));
  g.add(mesh(new THREE.SphereGeometry(big ? 0.2 : 0.13, 14, 10), M.gold, 0, H + 0.05, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.3, 0.38, 0.25, 16), M.rock, 0, 0.12, 0));
  const fw = big ? 1.6 : 1.1, fh = big ? 1.0 : 0.7;
  const geo = new THREE.PlaneGeometry(fw, fh, 10, 4); geo.translate(fw / 2, 0, 0);
  const cloth = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: flagTex(big ? '#ffb020' : '#d8322a', big ? 'star' : 'gear'), side: THREE.DoubleSide, roughness: 0.8 }));
  cloth.position.set(0.05, big ? H - 0.7 : 0.9, 0); cloth.castShadow = true; g.add(cloth);
  g.userData = { cloth, base0: geo.attributes.position.array.slice(), top: H - (big ? 0.7 : 0.5), low: big ? 0.9 : 0.6, raised: big };
  if (!big) cloth.material.color.setScalar(0.55); // kontrol noktası alınana kadar soluk
  return g;
}
export function waveFlag(flag, t) {
  const c = flag.userData.cloth, p = c.geometry.attributes.position, b = flag.userData.base0;
  for (let i = 0; i < p.count; i++) { const x = b[i * 3]; p.setZ(i, Math.sin(x * 4 - t * 6) * 0.08 * x); }
  p.needsUpdate = true;
}

// ---------- Gizli geçitler ve bulmacalar ----------
/** Sahte duvar: zeminle aynı görünen kaya parçası; içinden yürünür. Malzemeleri kendine ait (saydamlaşabilir). */
export function makeFakeWall(x0, x1, top) {
  const FL = { cols: [] }; for (let x = x0; x < x1; x++) FL.cols[x] = top;
  const g = terrainRegion(FL, x0, x1 - 1), mats = [];
  g.traverse((o) => { if (o.isMesh) { o.material = Array.isArray(o.material) ? o.material.map((m) => m.clone()) : o.material.clone(); for (const m of [].concat(o.material)) { m.transparent = true; mats.push(m); } } });
  // ince çatlak izleri: dikkatli bakan fark eder
  const ct = canvasTex(128, 128, (c, W, H) => { c.strokeStyle = 'rgba(20,10,0,0.55)'; c.lineWidth = 2.2; for (let k = 0; k < 3; k++) { c.beginPath(); let x = 20 + k * 40, y = 10; c.moveTo(x, y); for (let j = 0; j < 6; j++) { x += (Math.random() - 0.5) * 22; y += 18; c.lineTo(x, y); } c.stroke(); } }, false);
  const cr = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, top - 0.6), new THREE.MeshBasicMaterial({ map: ct, transparent: true, depthWrite: false, opacity: 0.55 }));
  cr.position.set((x0 + x1) / 2, top - (top - 0.6) / 2 - 0.3, DEPTH / 2 + 0.2); g.add(cr); mats.push(cr.material);
  g.userData = { mats }; return g;
}
/** Çatlak taş blok (şimşekle kırılır) */
let _crackT = null;
export function makeCrackBlock() {
  if (!_crackT) _crackT = canvasTex(128, 128, (c, W, H) => { const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#9a8a7a'); g.addColorStop(1, '#6a5a4c'); c.fillStyle = g; c.fillRect(0, 0, W, H); c.strokeStyle = '#3a2c20'; c.lineWidth = 6; c.strokeRect(3, 3, W - 6, H - 6); c.lineWidth = 3.5; c.beginPath(); c.moveTo(64, 6); c.lineTo(52, 40); c.lineTo(74, 66); c.lineTo(48, 98); c.lineTo(60, 124); c.moveTo(52, 40); c.lineTo(22, 52); c.moveTo(74, 66); c.lineTo(108, 80); c.stroke(); c.fillStyle = 'rgba(255,230,140,0.9)'; c.beginPath(); c.arc(74, 66, 5, 0, 7); c.fill(); }, false);
  const m = sprite(`kb/crack${KBI()}`, 1.04, 1.01); m.position.set(0.5, -0.02, DEPTH / 2 + 0.03); const g = new THREE.Group(); g.add(m); return g;
}
/** Hazine sandığı (çizim): kapalı/açık iki resim; parıltı */
export function makeChest() {
  const g = new THREE.Group();
  const shut = sprite('kb/chest', 0.82, 228 / 194); shut.position.z = 0.05; g.add(shut);
  const open = sprite('kb/chest_open', 0.82 * (228 / 194) / (211 / 224), 211 / 224); open.position.z = 0.05; open.visible = false; g.add(open);
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.7), new THREE.MeshBasicMaterial({ map: glowTex(), color: 0xffd23a, transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); glow.position.set(0, 0.55, -0.05); g.add(glow);
  g.userData = { glow, setOpen: () => { shut.visible = false; open.visible = true; } }; return g;
}
/** Basınç düğmesi (çizim): kırmızı/yeşil */
export function makeButton() {
  const g = new THREE.Group(), W = 0.72;
  const up = sprite('kb/btn', W / (235 / 172), 235 / 172); g.add(up);
  const dn = sprite('kb/btn_on', W / (230 / 136), 230 / 136); dn.visible = false; g.add(dn);
  g.userData = { press: () => { up.visible = false; dn.visible = true; } }; return g;
}
/** Kapı (çizim): yalnızca parmaklık kısmı; tünel ağzında durur, açılınca yukarı tavanın içine kalkar (tavan çizgisinde kesilir) */
export function makeDoor(h, pillar, lock = false, ceilY = null) {
  const g = new THREE.Group(), gate = new THREE.Group(); g.add(gate);
  const GH = h + 0.1; const sp = sprite('kb/gate_cu', GH, Math.min(948 / 1449, 2.3 / GH)); sp.position.set(0.5, -0.05, 0.05); /* kullanıcının bakır parmaklığı */
  sp.material = sp.material.clone(); if (ceilY !== null) sp.material.clippingPlanes = [new THREE.Plane(new THREE.Vector3(0, -1, 0), ceilY)];
  gate.add(sp); g.userData = { gate, sp }; return g;
}
let _ledgeM = null;
/** Tünel içi parkur çıkıntısı: yosunlu, köşeleri hafif yuvarlak taş blok (üstü yürünebilir yüzey y+1) */
function stoneLedge(x, y, w) {
  if (!_ledgeM) _ledgeM = new THREE.MeshStandardMaterial({ color: 0x5a3a22, roughness: 0.95, transparent: true }); /* saydam geçişte: tünel çiziminin önünde çizilsin */
  const g = new THREE.Group(); const b = new THREE.Mesh(new RoundedBoxGeometry(w + 0.04, 0.5, 1.0, 3, 0.1), _ledgeM); b.position.set(x + w / 2, y + 0.74, 0); g.add(b);
  const FH = 0.6; g.add(worldPlane(x - 0.06, x + w + 0.06, y + 1.04 - FH, y + 1.04, texRep('kb/j_floor'), FH * 1837 / 90, FH, 0.52, { localV: true })); /* önü: taş yolla aynı taş ve ot */
  return g;
}
let _waterT = null;
function waterTex() { if (_waterT) return _waterT; const c = document.createElement('canvas'); c.width = 64; c.height = 256; const x = c.getContext('2d');
  for (let i = 0; i < 64; i++) { const v = 150 + Math.sin(i * 0.7) * 40 + Math.random() * 40; const ed = Math.min(1, Math.min(i, 63 - i) / 9); x.fillStyle = `rgba(${v * 0.55 | 0},${v * 0.9 | 0},255,${(0.55 + Math.random() * 0.3) * ed})`; x.fillRect(i, 0, 1, 256); } /* kenarlar yumuşak */
  for (let k = 0; k < 90; k++) { x.fillStyle = 'rgba(255,255,255,0.55)'; x.fillRect(Math.random() * 64, Math.random() * 256, 1 + Math.random() * 2, 8 + Math.random() * 30); }
  _waterT = new THREE.CanvasTexture(c); _waterT.wrapS = _waterT.wrapT = THREE.RepeatWrapping; _waterT.colorSpace = THREE.SRGBColorSpace; return _waterT; }
/** Tünel içi engel (Yeşil Vadi): nehir = şelale perdesi, kök mağarası = kök duvarı, fenerli maden = kaya yığını. userData.anim(t, dt): açılış; userData.tick(t): durgun hareket */
export function makeBarrier(kind, h) {
  const g = new THREE.Group(), gate = new THREE.Group(); g.add(gate); const W = 1.3, cx = 0.5;
  if (kind === 'on') { // şelale perdesi: akan su + köpük; açılınca yukarıdan kesilir
    const t = waterTex().clone(); t.needsUpdate = true; t.repeat.set(1, h / 2.2);
    const wm = new THREE.Mesh(new THREE.PlaneGeometry(W, h + 0.3), new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: 0.88, depthWrite: false, toneMapped: false }));
    wm.geometry.translate(0, (h + 0.3) / 2, 0); wm.position.set(cx, -0.05, 0.05); gate.add(wm); if (h > 2.6) wm.scale.x = 1;
    const foam = []; for (let i = 0; i < 7; i++) { const f = new THREE.Mesh(new THREE.CircleGeometry(0.13 + Math.random() * 0.08, 10), new THREE.MeshBasicMaterial({ color: 0xeaf8ff, transparent: true, opacity: 0.8, depthWrite: false, toneMapped: false })); f.position.set(cx - W / 2 + 0.1 + i * (W - 0.2) / 6, 0.05, 0.08); f.userData.ph = Math.random() * 6; gate.add(f); foam.push(f); }
    g.userData = { gate, sp: wm, kind, tick: (tt) => { t.offset.y = -tt * 1.6; for (const f of foam) f.scale.setScalar(0.85 + Math.sin(tt * 9 + f.userData.ph) * 0.2); },
      anim: (k) => { wm.scale.y = Math.max(0.001, 1 - k); wm.material.opacity = 0.88 * (1 - k * 0.6); for (const f of foam) f.material.opacity = 0.8 * (1 - k); } };
    wm.geometry.translate(0, -(h + 0.3), 0); wm.position.y = h + 0.25; /* üstten asılı: scale.y küçüldükçe su yukarı çekilir */
    return g;
  }
  if (kind === 'ok') { // kök duvarı: iç içe geçmiş kalın kökler; açılınca kıvrılarak yukarı çekilir
    const roots = []; const n = 7;
    for (let i = 0; i < n; i++) { const r = sprite(i % 2 ? 'kb/j_roots_long' : 'kb/j_vine', h + 0.5, i % 2 ? 126 / 300 : 89 / 300); r.material = r.material.clone(); r.material.color.setHex(0xb89a7a);
      r.geometry = r.geometry.clone(); r.geometry.translate(0, -(h + 0.5) / 2, 0); r.position.set(cx - W / 2 + 0.12 + i * (W - 0.24) / (n - 1), h + 0.3, 0.04 + (i % 3) * 0.01); r.scale.x = i % 3 === 0 ? -1.25 : 1.25; r.userData.ph = i; gate.add(r); roots.push(r); }
    g.userData = { gate, sp: roots[0], kind, tick: (tt) => { for (const r of roots) r.rotation.z = Math.sin(tt * 1.3 + r.userData.ph) * 0.03; },
      anim: (k) => { for (const r of roots) { const kk = Math.min(1, Math.max(0, k * 1.3 - r.userData.ph * 0.04)); r.scale.y = Math.max(0.001, 1 - kk); r.rotation.z = Math.sin(kk * 9 + r.userData.ph) * 0.25 * (1 - kk); } } };
    return g;
  }
  // kaya yığını: üst üste kayalar; açılınca küçük patlamayla dağılır
  const rocks = []; const geo = new THREE.DodecahedronGeometry(0.32, 0); const rm = new THREE.MeshStandardMaterial({ color: 0x8a7a6a, roughness: 0.95, flatShading: true });
  for (let row = 0, y = 0.28; y < h - 0.1; row++, y += 0.5) { const cnt = row % 2 ? 2 : 3; for (let i = 0; i < cnt; i++) { const m = new THREE.Mesh(geo, rm); const sc = 0.9 + Math.random() * 0.5; m.scale.set(sc, sc * 0.85, sc);
    m.position.set(cx - W / 2 + 0.25 + (i + (row % 2 ? 0.5 : 0)) * (W - 0.5) / 2, y, 0.1 + Math.random() * 0.1); m.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3); m.userData.p0 = m.position.clone(); m.userData.v = new THREE.Vector3((m.position.x - cx) * 6 + (Math.random() - 0.5) * 2, 3 + Math.random() * 4, 1 + Math.random() * 2); gate.add(m); rocks.push(m); } }
  const tex = sprite('kb/j_rocks', 0.6, 278 / 185); tex.position.set(cx, 0.25, 0.3); gate.add(tex);
  g.userData = { gate, sp: tex, kind, tick: () => {}, anim: (k) => { const t2 = k * 1.2; for (const m of rocks) { m.position.set(m.userData.p0.x + m.userData.v.x * t2, m.userData.p0.y + m.userData.v.y * t2 - 9 * t2 * t2, m.userData.p0.z + m.userData.v.z * t2); m.rotation.x += 0.2; m.visible = k < 0.95; } tex.visible = k < 0.05; } };
  return g;
}
/** Tünel (çizim, dünyaya göre): kaya kütlesinin önünde kemerler; içi karanlık; ekranın üstüne kadar uzanan duvar */
export function makeTunnel(x0, x1, y0, h) {
  const k = KBI(), g = new THREE.Group(), name = `kb/tunnel${k}`, TA = 278 / 320;
  const Ht = h / 0.6, Wt = Ht * TA, z = -0.55;
  const n = Math.max(1, Math.round((x1 - x0 + 1.2) / Wt)), step = (x1 - x0 + 1.2) / n;
  for (let i = 0; i < n; i++) { const t = sprite(name, Ht, TA); t.scale.x = step / Wt + 0.02; t.position.set(x0 - 0.6 + step * (i + 0.5), y0 - 0.12, z); g.add(t); }
  // üstteki duvar: kemerin üst bandı tekrar tekrar (ekranın dışına kadar)
  const band = Ht * 0.3;
  for (let j = 0; j < 7; j++) for (let i = 0; i < n; i++) {
    const t = sprite(name, band, TA * (1 / 0.3)); t.geometry = t.geometry.clone(); const uv = t.geometry.attributes.uv; for (let q = 0; q < uv.count; q++) uv.setY(q, 0.68 + uv.getY(q) * 0.3);
    t.scale.x = (step / (band * TA / 0.3)) + 0.02; t.position.set(x0 - 0.6 + step * (i + 0.5), y0 - 0.12 + Ht - 0.05 + j * (band - 0.04), z - 0.01); g.add(t); }
  // iç: karanlık koridor (Bolt'un arkasında)
  const inner = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, h), new THREE.MeshBasicMaterial({ color: 0x0a0812, transparent: true, opacity: 0.78, depthWrite: false })); inner.position.set((x0 + x1) / 2, y0 + h / 2, z + 0.02); g.add(inner);
  return g;
}
/** Yeraltı geçidi içi: karanlık arka duvar + taban/tavan taşları (yalnızca toprağın açılan yerinden görünür) */
export function makeUnder(L, u) {
  mats(); const g = new THREE.Group(), z = DEPTH / 2 - 0.25;
  const t = (SOIL || TL.load('props/ground.webp')).clone(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true;
  const backM = new THREE.MeshBasicMaterial({ map: t, color: 0x3a2e3e, toneMapped: false }); t.repeat.set(1 / 4.2, 1 / 4.2);
  for (let x = u.x0; x < u.x1; x++) { const top = L.vis[x] ?? L.cols[x], hh = top - (u.yBot - 3) - 0.05; const m = new THREE.Mesh(new THREE.PlaneGeometry(1.01, hh), backM);
    const uv = m.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, x + uv.getX(i), (u.yBot - 3) + uv.getY(i) * hh); m.position.set(x + 0.5, u.yBot - 3 + hh / 2, z - 0.3); g.add(m); } // sütun sütun: yüzeyin üstüne taşmaz
  const rockM = new THREE.MeshBasicMaterial({ map: t, color: 0xb8a8a0, toneMapped: false });
  const cell = new THREE.PlaneGeometry(1.02, 1.02); cell.userData.shared = false;
  for (let x = u.x0; x < u.x1; x++) {
    const fl = L.cols[x]; for (let y = u.yBot - 3; y < fl; y++) { const m = new THREE.Mesh(cell, rockM); m.position.set(x + 0.5, y + 0.5, z); g.add(m); }
    for (let y = u.yBot; y < u.yTop; y++) if (L.ceil.has(`${x},${y}`)) { const m = new THREE.Mesh(cell, rockM); m.position.set(x + 0.5, y + 0.5, z); g.add(m); }
  }
  return g;
}
/** Şalter (çizim): sola/sağa iki resim; üstünde harf etiketi */
export function makeLever(label) {
  const g = new THREE.Group();
  const l = sprite('kb/lever_l', 0.85, 224 / 199); g.add(l);
  const r = sprite('kb/lever_r', 0.85, 227 / 199); r.visible = false; g.add(r);
  const tag = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), new THREE.MeshBasicMaterial({ map: textTex(label, '#ffe14a'), transparent: true, depthWrite: false, toneMapped: false })); tag.position.set(0, 1.25, 0.3); g.add(tag);
  g.userData = { set: (on) => { l.visible = !on; r.visible = on; } }; return g;
}
export function textTex(txt, color = '#fff', bg = 'rgba(20,20,40,0.85)') {
  return canvasTex(64, 64, (c, W, H) => { c.fillStyle = bg; c.beginPath(); c.arc(32, 32, 30, 0, 7); c.fill(); c.fillStyle = color; c.font = 'bold 40px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txt, 32, 34); }, false);
}
/** Anahtar (çizim) */
export function makeKey() {
  const g = new THREE.Group(); const k = sprite('kb/key', 0.8, 209 / 219); k.position.y = -0.4; g.add(k);
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.2), new THREE.MeshBasicMaterial({ map: glowTex(), color: 0xffd23a, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); glow.position.z = -0.1; g.add(glow);
  return g;
}
/** Sembollü ışık taşı (çizim: ▲ ● ■) + parıltı */
export function makeStone(sym) {
  const RA = [0, 306 / 320, 295 / 320, 312 / 320, 299 / 320, 320 / 318, 320 / 317, 318 / 320], k = KBI();
  const g = new THREE.Group(); const st = sprite(`kb/rune${k}`, 1.05, RA[k]); g.add(st);
  const sy = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.46), new THREE.MeshBasicMaterial({ map: symTex(sym), transparent: true, depthWrite: false, toneMapped: false })); sy.position.set(0, 0.55, 0.06); g.add(sy);
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.6), new THREE.MeshBasicMaterial({ map: glowTex(), color: 0x7affea, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); glow.position.set(0, 0.55, 0.1); g.add(glow);
  g.userData = { glow }; return g;
}
export function symTex(sym, color = '#7affea') {
  return canvasTex(64, 64, (c) => { c.fillStyle = color; c.strokeStyle = '#102030'; c.lineWidth = 4; c.beginPath();
    if (sym === 'tri') { c.moveTo(32, 8); c.lineTo(58, 54); c.lineTo(6, 54); c.closePath(); } else if (sym === 'circ') c.arc(32, 32, 24, 0, 7); else c.rect(9, 9, 46, 46);
    c.fill(); c.stroke(); }, false);
}
/** Sıra tabelası (çizim tabla) üstünde sırayla semboller */
export function makeOrderSign(syms) {
  const g = new THREE.Group(), H = 1.7, W = H * 252 / 213;
  const bd = sprite('kb/board', H, 252 / 213); bd.position.z = 0; g.add(bd); /* oyuncu düzleminde: kaymaz */
  syms.forEach((sm, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.42), new THREE.MeshBasicMaterial({ map: symTex(sm), transparent: true, depthWrite: false, toneMapped: false })); m.position.set((i - 1) * W * 0.27, H * 0.66, 0.02); g.add(m); });
  return g;
}

// ---------- Koridor ve yeraltı tüneli kiti (dünyaya göre; şimdilik Orman çizimli, diğerleri renk tonlu) ----------
const KIT_TINT = { 1: 0xffffff, 2: 0xc8a8ff, 3: 0xffd8a0, 4: 0xa8d0ff, 5: 0xff9a7a, 6: 0xa898ff, 7: 0xd8c8b0, 8: 0xd8c8b0 };
const kitTint = () => KIT_TINT[THEME.n] || 0xffffff;
function texRep(name) { const t = TL.load(`props/${name}.webp`); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; }
/** Dünya koordinatına göre UV'li düz yüzey (tekrar eden doku dikişsiz akar) */
function worldPlane(x0, x1, y0, y1, tex, tw, th, z, opts = {}) {
  const g = new THREE.PlaneGeometry(x1 - x0, y1 - y0), uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (x0 + uv.getX(i) * (x1 - x0)) / tw, opts.localV ? uv.getY(i) : (y0 + uv.getY(i) * (y1 - y0)) / th);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: opts.alphaTest ?? 0.02, depthWrite: opts.depthWrite ?? true, toneMapped: false, color: opts.color ?? 0xffffff }));
  m.position.set((x0 + x1) / 2, (y0 + y1) / 2, z); return m;
}
let _glowT = null;
export function glowSprite(size, color) { if (!_glowT) _glowT = glowTex(); const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map: _glowT, color, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); m.userData.flick = Math.random() * 6; return m; }
/** Koridor (bulmaca tüneli): dış görünüm (yolun sonunda tepe + kemerli giriş) ve iç görünüm (aydınlık maden koridoru, iki uçta gün ışıklı kemer) */
export function makeCorridor(t, lock) {
  const tint = kitTint(), jungle = THEME.n === 1, ext = new THREE.Group(), int = new THREE.Group(), fr = new THREE.Group();
  const { x0, x1, y0, h } = t, Hf = (h + 0.3) / 0.54, Wf = Hf * 514 / 654;
  const facade = (name) => { const s = sprite(name, Hf, 514 / 654); s.material = s.material.clone(); s.material.color.setHex(tint); s.material.transparent = true; return s; };
  // dış: giriş cephesi (kemer x0'da), üstte ve sağda tepe kütlesi
  const ent = facade('kb/j_entr'), entL = facade('kb/j_entr_lock'); for (const s of [ent, entL]) { s.position.set(x0 + 0.5, y0 - 0.1, 1.3); ext.add(s); } entL.visible = !!lock; ent.visible = !lock;
  // tepe kütlesi: zeminle aynı dikişsiz toprak dokusu; çıkışta da (ters çevrilmiş) kemer; kenarlarda sarmaşık
  mats(); const soilT = (SOIL || TL.load('props/ground.webp')).clone(); soilT.wrapS = soilT.wrapT = THREE.RepeatWrapping; soilT.needsUpdate = true;
  const hx0 = x0 + 0.5 - Wf / 2 + 0.15, hx1 = x1 - 0.5 + Wf / 2 - 0.15;
  ext.add(worldPlane(hx0, hx1, y0 - 0.1, y0 + 26, soilT, 4.2, 4.2, 1.27, { color: new THREE.Color(tint).multiplyScalar(0.92) }));
  const exF = facade('kb/j_entr'); exF.scale.x = -1; exF.position.set(x1 - 0.5, y0 - 0.1, 1.3); ext.add(exF);
  for (const [vx, vh] of [[hx0 + 0.1, Hf * 0.85], [hx1 - 0.1, Hf * 0.85], [x0 + 0.5 + Wf / 2 + 0.4, 3.2], [x1 - 0.5 - Wf / 2 - 0.4, 3.0]]) { const v = sprite('kb/j_vine', vh, 89 / 300); v.material = v.material.clone(); v.material.color.setHex(tint); v.position.set(vx, y0 + Hf - vh - 0.2, 1.32); ext.add(v); }
  for (let xx = hx0 + 0.6; xx < hx1; xx += 2.6) { const f = sprite(xx % 2 < 1 ? 'kb/j_flowers' : 'kb/j_fern', 0.55, 1.3); f.material = f.material.clone(); f.material.color.setHex(tint); f.position.set(xx, y0 + Hf - 0.35, 1.33); ext.add(f); }
  // iç: duvar, tavan, taban, iki uçta gün ışıklı kemer, fener ışıkları
  const wallT = texRep('kb/j_wall'), WH = h + 0.9, WW = WH * 1413 / 512;
  int.add(worldPlane(x0 - 1.5, x1 + 1.5, y0 - 0.2, y0 + WH, wallT, WW, WH, -0.6, { color: tint }));
  const upper = worldPlane(x0 - 1.5, x1 + 1.5, y0 + WH - 0.3, y0 + 26, wallT, WW, WH, -0.62, { color: new THREE.Color(tint).multiplyScalar(0.55) }); int.add(upper);
  const ceilT = texRep('kb/j_ceil'), CH = 1.25; int.add(worldPlane(x0 - 1.5, x1 + 1.5, y0 + h - 0.35, y0 + h - 0.35 + CH, ceilT, CH * 1502 / 220, CH, -0.4, { color: tint, localV: true }));
  for (let lx = x0 - 1.5; lx < x1 + 1.5; lx += WW) for (const f of [0.31, 0.69]) { const gl = glowSprite(2.4, 0xffa040); gl.position.set(lx + f * WW, y0 + WH * 0.62, -0.5); int.add(gl); }
  const ex1 = facade('kb/j_exit'); ex1.scale.setScalar(0.8); ex1.position.set(x1 - 0.2, y0 - 0.1, -0.55); int.add(ex1);
  if (x1 - x0 > 7) { const ex0 = facade('kb/j_exit'); ex0.scale.set(-0.8, 0.8, 0.8); ex0.position.set(x0 + 0.2, y0 - 0.1, -0.55); int.add(ex0); }
  // ön: taş döşeme (zeminin ön kenarı)
  const flT = texRep('kb/j_floor'), FH = 0.55; fr.add(worldPlane(x0 - 0.5, x1 + 0.5, y0 - FH + 0.12, y0 + 0.12, flT, FH * 1837 / 90, FH, 1.24, { color: tint, localV: true }));
  for (const gq of [ext, int, fr]) gq.traverse((o) => { if (o.material) o.material.transparent = true; });
  return { ext, int, fr, ent, entL, setLocked: (v) => { entL.visible = v; ent.visible = !v; } };
}
/** Yeraltı tüneli içi: aydınlık duvar, toprak taban/tavan blokları, tavan sarmaşıkları, taban yolu ve rastgele süsler (her bölümde farklı) */
export function makeUnderKit(L, u, seed) {
  mats(); const g = new THREE.Group(), z = 0.02, tint = kitTint(); // oyuncu düzleminde: zemin ayağın altında, kayma yok, nesneler önde
  let s = seed >>> 0; const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  const wallT = texRep('kb/j_wall'), WH = 3.4, WW = WH * 1413 / 512;
  const soil = (SOIL || TL.load('props/ground.webp')).clone(); soil.wrapS = soil.wrapT = THREE.RepeatWrapping; soil.needsUpdate = true;
  const rockM = new THREE.MeshStandardMaterial({ map: SOIL || soil, roughness: 0.95 }); /* dışarıdaki toprakla aynı doku ve ışık */
  const cell = (x, y) => { const g2 = new THREE.PlaneGeometry(1.02, 1.02), uv = g2.attributes.uv, ps = g2.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (x + 0.5 + ps.getX(i)) / 4.2, (y + 0.5 + ps.getY(i)) / 4.2); return g2; }; /* dünya koordinatlı UV: desen dış toprakla aynı hizada sürer */
  const solid = (x, y) => L.solid(x, y), air = (x, y) => !solid(x, y);
  for (let x = u.x0 - 3; x < u.x1 + 3; x++) { // kenarlarda 3 sütun taşma: açının gösterdiği kesit boş kalmaz
    const top = L.vis[x] ?? L.cols[x]; if (top === undefined) continue;
    if (x >= u.x0 && x < u.x1) g.add(worldPlane(x === u.x0 ? x - 1.5 : x, x === u.x1 - 1 ? x + 2.5 : x + 1.01, u.yBot - 5, top - 0.02, wallT, WW, WH, z - 0.6, { color: tint })); /* uçlar taşar: derinlik açısında boşluk kalmaz */
    const out = x < u.x0 || x >= u.x1; for (let y = u.yBot - 5; y < (out ? top - 0.3 : Math.min(top - 1, u.yTop + 1)); y++) if (solid(x, y) || out || y < u.yBot - 3) { /* en üst sıra çizilmez: çimin üstüne ince çizgi taşmasın */ const m = new THREE.Mesh(cell(x, y), rockM); m.position.set(x + 0.5, y + 0.5, z - 0.01); g.add(m); }
  }
  const ceilT = texRep('kb/j_ceil'), flT = texRep('kb/j_floor');
  for (let y = u.yBot - 2; y < u.yTop + 1; y++) { // yatay koşular: tavan altı (sarmaşık) ve taban üstü (taş yol)
    let a = null; for (let x = u.x0; x <= u.x1; x++) { const c = x < u.x1 && solid(x, y) && air(x, y - 1) && y - 1 >= u.yBot - 1; if (c && a === null) a = x; if (!c && a !== null) { g.add(worldPlane(a, x, y - 0.95, y + 0.1, ceilT, 0.95 * 1502 / 220, 1.05, z + 0.08, { color: tint, depthWrite: false, localV: true })); a = null; } }
    a = null; for (let x = u.x0; x <= u.x1; x++) { const c = x < u.x1 && solid(x, y - 1) && air(x, y) && y < (L.vis[x] ?? L.cols[x]) - 0.5; /* yüzeyde taş yol çizgisi çıkmasın */ if (c && a === null) a = x; if (!c && a !== null) { g.add(worldPlane(a, x, y - 0.42, y + 0.06, flT, 0.48 * 1837 / 90, 0.48, z + 0.1, { color: tint, depthWrite: false, localV: true })); a = null; } }
  }
  // süsler: tavandan fener/kök/sarmaşık, duvarda girinti/kiriş, tabanda eğrelti/çiçek/taş
  const glows = [];
  const put = (name, hgt, asp, x, y, zz, anchorTop = false) => { const sp = sprite(name, hgt, asp); sp.material = sp.material.clone(); sp.material.color.setHex(tint); sp.position.set(x, anchorTop ? y - hgt : y, zz); g.add(sp); return sp; };
  for (let x = u.x0 + 1; x < u.x1 - 1; x += 2.2 + rnd() * 2.2) {
    const fx = Math.floor(x); let cy = null, fy = null;
    for (let y = u.yBot - 2; y < u.yTop + 1; y++) { if (air(fx, y) && solid(fx, y + 1) && cy === null && y + 1 <= u.yTop) cy = y + 1; if (air(fx, y) && solid(fx, y - 1) && fy === null) fy = y; }
    if (cy === null || fy === null || cy - fy < 2) continue;
    const r = rnd();
    if (r < 0.34) { const lp = put('kb/j_lamp_hang', 1.1, 120 / 300, x, cy + 0.1, z + 0.05, true); if (lp) lp.userData.sway = rnd() * 6; const gl = glowSprite(2.6, 0xffa040); gl.position.set(x, cy - 0.85, z + 0.06); g.add(gl); glows.push(gl); }
    else if (r < 0.55) put(rnd() < 0.5 ? 'kb/j_roots_long' : 'kb/j_roots_short', 1.0 + rnd() * 0.4, rnd() < 0.5 ? 126 / 300 : 258 / 225, x, cy + 0.15, z + 0.04, true);
    else if (r < 0.7) put('kb/j_vine', 1.3, 89 / 300, x, cy + 0.15, z + 0.04, true);
    else if (r < 0.85) { put(rnd() < 0.5 ? 'kb/j_niche_cry' : 'kb/j_niche', 0.95, 280 / 287, x, fy + 0.55, z - 0.1); }
    else put('kb/j_beam', Math.min(1.9, cy - fy), 300 / 259, x, fy - 0.02, z - 0.12);
    const q = rnd(); if (q < 0.3) put('kb/j_fern', 0.5, 300 / 178, x + 0.6, fy - 0.03, z + 0.12); else if (q < 0.55) put('kb/j_flowers', 0.45, 240 / 190, x + 0.6, fy - 0.03, z + 0.12); else if (q < 0.75) put('kb/j_rocks', 0.42, 278 / 185, x + 0.6, fy - 0.03, z + 0.12); else if (q < 0.85) put('kb/j_gold', 0.3, 249 / 132, x + 0.6, fy - 0.02, z + 0.12);
  }
  // canlılık: kristal parıltısı, zemin mantarları, toz zerreleri, damla noktaları, sallanan fenerler
  const lamps = [], crys = [], drips = [];
  for (let x = u.x0 + 1.5; x < u.x1 - 1; x += 3 + rnd() * 3) { const fx = Math.floor(x); let fy = null, cy = null;
    for (let y = u.yBot - 2; y < u.yTop + 1; y++) { if (air(fx, y) && solid(fx, y - 1) && fy === null) fy = y; if (air(fx, y) && solid(fx, y + 1) && cy === null) cy = y + 1; }
    if (fy === null) continue;
    if (rnd() < 0.55) put('mushrooms', 0.38, 241 / 227, x, fy - 0.02, z + 0.14); /* zemin kenarında mantar */
    if (cy !== null && cy - fy >= 2) drips.push({ x: x + 0.3, top: cy - 0.1, bot: fy, t: rnd() * 3 });
    if (rnd() < 0.4) { const cg = glowSprite(1.3, 0x60e0ff); cg.position.set(x - 0.8, fy + 0.5, z - 0.05); cg.material.opacity = 0.0; g.add(cg); crys.push(cg); } }
  const N = Math.max(12, Math.round((u.x1 - u.x0) * 2.2)), pg = new THREE.BufferGeometry(), pp = new Float32Array(N * 3), seeds = [];
  for (let i = 0; i < N; i++) { pp[i * 3] = u.x0 + rnd() * (u.x1 - u.x0); pp[i * 3 + 1] = u.yBot - 0.5 + rnd() * (u.yTop - u.yBot + 1); pp[i * 3 + 2] = z + 0.3; seeds.push(rnd() * 6); }
  pg.setAttribute('position', new THREE.BufferAttribute(pp, 3));
  const motes = new THREE.Points(pg, new THREE.PointsMaterial({ color: 0xffe3a8, size: 0.06, transparent: true, opacity: 0.55, depthWrite: false, toneMapped: false })); g.add(motes);
  const dropM = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), new THREE.MeshBasicMaterial({ color: 0x9fdcff, transparent: true, opacity: 0.85, toneMapped: false }));
  for (const d of drips) { d.m = dropM.clone(); d.m.position.set(d.x, d.top, z + 0.2); d.m.visible = false; g.add(d.m); }
  g.userData.live = { motes, seeds, x0: u.x0, x1: u.x1, yb: u.yBot - 0.5, yt: u.yTop + 0.5, crys, drips };
  g.userData.glows = glows; return g;
}
/** Yeraltı canlılığı: toz süzülür, kristaller nabız gibi parlar (Bolt yakınsa daha çok), tavandan damla düşer */
export function animUnder(k, t, dt, px, onDrip) {
  const L2 = k && k.userData.live; if (!L2) return;
  const a = L2.motes.geometry.attributes.position;
  for (let i = 0; i < a.count; i++) { let y = a.getY(i) + dt * 0.12, x = a.getX(i) + Math.sin(t * 0.7 + L2.seeds[i]) * dt * 0.15; if (y > L2.yt) y = L2.yb; a.setXY(i, x, y); }
  a.needsUpdate = true; L2.motes.material.opacity = 0.4 + Math.sin(t * 1.3) * 0.1;
  for (const c of L2.crys) { const near = Math.max(0, 1 - Math.abs(c.position.x - px) / 2.5); c.material.opacity = 0.18 + Math.sin(t * 2 + c.userData.flick) * 0.1 + near * 0.45; }
  for (const d of L2.drips) { d.t -= dt; if (d.t < 0) { if (!d.m.visible) { d.m.visible = true; d.m.position.y = d.top; d.v = 0; } d.v += 18 * dt; d.m.position.y -= d.v * dt; if (d.m.position.y <= d.bot) { d.m.visible = false; d.t = 2 + Math.random() * 4; if (onDrip && Math.abs(d.x - px) < 4) onDrip(); } } }
}

// ---------- Mağara ağzı (dışarıdan) ve tünel alanı (içeriden) ----------
/** Mağara ağzı: tepenin yüzüne oturan kemerli giriş (Orman: çizim; diğer dünyalar: kendi tünel kemeri). side: 1 giriş (sol yüz), -1 çıkış (sağ yüz) */
export function makeCaveMouth(x, y, side, lock) {
  const g = new THREE.Group(), jungle = THEME.n === 1, k = KBI();
  if (jungle) { // tek parça kavisli tepe, yatayda biraz sıkıştırılmış; x = düz kesik kenar (giriş: sağ kenar, çıkış: sol kenar)
    const H = 6.2, A = 651 / 531, SX = 0.85, Wd = H * A * SX;
    const a = sprite(side > 0 ? 'kb/j_hill_in' : 'kb/j_hill_out', H, A), b2 = side > 0 ? sprite('kb/j_hill_lock', H, 646 / 531) : null;
    for (const s2 of [a, b2]) if (s2) { s2.material = s2.material.clone(); s2.scale.x = SX; s2.position.set(side > 0 ? -Wd / 2 : Wd / 2, -0.08, 0); g.add(s2); }
    if (b2) { b2.visible = !!lock; a.visible = !lock; }
    g.userData = { unlock: () => { a.visible = true; if (b2) b2.visible = false; }, W: Wd };
  } else {
    const Hf = 5.6, A = 278 / 320; const a = sprite(`kb/tunnel${k}`, Hf, A); a.position.set(0, -0.08, 0); if (side < 0) a.scale.x = -1; g.add(a);
    let gate = null; if (lock) { gate = sprite(lock === 'key' ? 'kb/gate_lock' : 'kb/gate', Hf * 0.55, 0.52); gate.position.set(0, -0.05, 0.05); g.add(gate); }
    g.userData = { unlock: () => { if (gate) gate.visible = false; } };
  }
  g.position.set(x, y, DEPTH / 2 + 0.06); return g;
}
/** Tünel alanı: ekranın her yeri aydınlık maden koridoru (duvar, kirişler, fenerler, sarmaşıklı tavan, taş zemin, iki uçta kemer) */
export function makeZone(L, z) {
  mats(); const g = new THREE.Group(), tint = kitTint(), y0 = z.y, top = y0 + z.h;
  const wallT = texRep('kb/j_wall'), WH = z.h + 0.4, WW = WH * 1413 / 512;
  g.add(worldPlane(z.x0 - 12, z.x1 + 12, y0 - 0.3, top + 0.1, wallT, WW, WH, -0.7, { color: tint }));
  const rock = (SOIL || TL.load('props/ground.webp')).clone(); rock.wrapS = rock.wrapT = THREE.RepeatWrapping; rock.needsUpdate = true;
  g.add(worldPlane(z.x0 - 12, z.x1 + 12, top - 0.05, top + 16, rock, 4.2, 4.2, -0.68, { color: new THREE.Color(tint).multiplyScalar(0.7) }));
  g.add(worldPlane(z.x0 - 12, z.x1 + 12, y0 - 12, y0 - 0.25, rock, 4.2, 4.2, -0.69, { color: new THREE.Color(tint).multiplyScalar(0.6) }));
  const ceilT = texRep('kb/j_ceil'), CH = 1.35; g.add(worldPlane(z.x0 - 12, z.x1 + 12, top - CH + 0.35, top + 0.35, ceilT, CH * 1502 / 220, CH, 1.3, { color: tint, localV: true }));
  // taban: zemin sütunlarının ön üst kenarına taş yol
  const flT = texRep('kb/j_floor'), FH = 0.55; let a = null;
  for (let x = z.x0 - 2; x <= z.x1 + 2; x++) { const c = (L.cols[x] || 0) === y0; if (c && a === null) a = x; if (!c && a !== null) { g.add(worldPlane(a, x, y0 - FH + 0.12, y0 + 0.12, flT, FH * 1837 / 90, FH, DEPTH / 2 + 0.04, { color: tint, localV: true })); a = null; } }
  const glows = []; for (let lx = z.x0 - 12; lx < z.x1 + 12; lx += WW) for (const f of [0.31, 0.69]) { const gl = glowSprite(2.8, 0xffa040); gl.position.set(lx + f * WW, y0 + WH * 0.62, -0.6); g.add(gl); glows.push(gl); }
  const arch = (x, flip) => { const s = sprite('kb/j_exit', 5.4, 514 / 654); s.material = s.material.clone(); s.material.color.setHex(tint); if (flip) s.scale.x = -1; s.position.set(x, y0 - 0.08, -0.62); g.add(s); };
  arch(z.x0 - 0.6, true); arch(z.x1 + 0.6, false);
  g.userData.glows = glows; return g;
}

// ---------- Orman tüneli: onaylı referans görüntülerinden (ekran eşlemeli düzlemler, z = 1.26) ----------
// Kamera yerdeyken (cam.y = taban + 1.6) bu düzlemdeki 1 birim = 130.2 px (dış, 841 px yükseklik) / 112.1 px (iç, 724 px).
const ZP = 1.26;
function refPlane(name, wpx, hpx, ppu, opts = {}) {
  const t = TL.load(`props/${name}.webp`); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(wpx / ppu, hpx / ppu), new THREE.MeshBasicMaterial({ map: t, transparent: true, alphaTest: opts.alphaTest ?? 0.04, toneMapped: false, depthWrite: opts.depthWrite ?? true, depthTest: opts.depthTest ?? true }));
  if (opts.order !== undefined) m.renderOrder = opts.order; return m;
}
/** Tepe + kemer (dış). side 1: giriş (tepe sağda), -1: çıkış (aynalı, tepe solda). camX: kamera bu noktaya kilitliyken görüntü referansla birebir. */
export function makeHillPiece(base, camX, side, w = 1) {
  const nm = w === 1 ? { hill: 'kb/j_cave_in', gate: 'kb/j_gate_layer', mask: 'props/kb/j_gate_mask.png' } : { hill: `kb/t_hin${w}`, gate: `kb/t_hgate${w}`, mask: `props/kb/t_hmask${w}.png` };
  const g = new THREE.Group(), ppu = 130.2, cyP = base + 1.478;
  const mk = (name) => { const m = refPlane(name, 2570, 1101, ppu, { depthTest: false, depthWrite: false, order: 5 }); /* zeminin (çim şeridi dahil) önünde çizilir */ m.position.set(camX + side * (1285 - 935) / ppu, cyP + (420.5 - 290.5) / ppu, ZP); if (side < 0) m.scale.x = -1; g.add(m); return m; };
  const hm = mk(nm.hill); if (w === 1) { hm.geometry.dispose(); hm.geometry = new THREE.PlaneGeometry(2570 / ppu, 1601 / ppu); hm.position.y += 250 / ppu; } /* Orman tepesi: üstte kubbe hattı */ let gate = null;
  if (side > 0) { // kemerli demir parmaklık: açıklık maskesiyle kırpılır, kalkarken taş kemerin arkasına girer
    gate = mk(nm.gate); gate.position.z = ZP + 0.01; gate.renderOrder = 6;
    const mt = gate.material; mt.depthWrite = false; mt.alphaTest = 0.02;
    const am = TL.load(nm.mask); mt.alphaMap = am; mt.map.wrapS = mt.map.wrapT = THREE.ClampToEdgeWrapping; mt.needsUpdate = true; gate.visible = false; }
  g.userData.setLocked = (v) => { if (gate) { gate.visible = v; gate.material.map.offset.y = 0; } };
  g.userData.raise = (k) => { if (!gate) return; gate.material.map.offset.y = -0.4 * k; gate.visible = k < 1; }; // 0 → kapalı, 1 → tamamen yukarıda
  return g;
}
/** Tünel içi: sol kemer parçası + tekrar eden duvar/yol bandı + aynalı sağ kemer parçası (arka plan; her şey önünde çizilir) */
export function makeJungleInside(z) {
  const g = new THREE.Group(), ppu = 112.1, H = 1044, cy = z.y + 1.478, LW = 470 / ppu, BW = 1070 / ppu;
  z.Xl = z.x0 - 1.76; z.Xr = z.x1 + 1.76;
  const opt = { depthTest: false, depthWrite: false, alphaTest: 0.0 };
  for (let x = z.Xl + LW; x < z.Xr - LW + 0.5; x += BW) { const b = refPlane('kb/j_in_band', 1070, H, ppu, { ...opt, order: -20 }); b.position.set(x + BW / 2, cy, ZP); g.add(b); }
  const l = refPlane('kb/j_in_left', 470, H, ppu, { ...opt, order: -19 }); l.position.set(z.Xl + LW / 2, cy, ZP); g.add(l);
  const r = refPlane('kb/j_in_left_f', 470, H, ppu, { ...opt, order: -18 }); r.userData.ref = 'R'; r.scale.x = -1; r.position.set(z.Xr - LW / 2, cy, ZP); g.add(r);
  return g;
}

/** Orman mağara höyüğü (tek parça çizim). side 1: giriş, -1: çıkış. ax: kemer açıklığının ortası (dünya x), base: zemin.
 *  Çizimde taş döşemenin ön kenarı (y=770) zemin hizasına oturur. Dönüş: { g, left, right } (dünya x sınırları) */
export function makeMound(base, ax, side) {
  const g = new THREE.Group(), ppu = 158, W = side > 0 ? 1656 : 1655, H = 1210, acx = side > 0 ? 935 : 715, fy = 770;
  const plane = (name) => { const m = refPlane(name, W, H, ppu); m.position.set(ax + (W / 2 - acx) / ppu, base + (fy - H / 2) / ppu, ZP); g.add(m); return m; };
  plane(side > 0 ? 'kb/j_mound_in' : 'kb/j_mound_out');
  const gp = (name) => { const m = refPlane(name, W, 950, ppu); m.position.set(ax + (W / 2 - acx) / ppu, base + (fy - 475) / ppu, ZP); g.add(m); return m; };
  let gate = null;
  if (side > 0) {
    gate = gp('kb/j_mgate'); gate.position.z = ZP + 0.01; gate.renderOrder = 2;
    const mt = gate.material; mt.depthWrite = false; mt.alphaTest = 0.02; mt.alphaMap = TL.load('props/kb/j_mgate_mask.png'); mt.map.wrapS = mt.map.wrapT = THREE.ClampToEdgeWrapping; mt.needsUpdate = true; gate.visible = false;
  }
  g.userData.setLocked = (v) => { if (gate) { gate.visible = v; gate.material.map.offset.y = 0; } };
  g.userData.raise = (k) => { if (!gate) return; gate.material.map.offset.y = -0.45 * k; gate.visible = k < 1; };
  const bb = side > 0 ? [0, 1636] : [0, 1631];
  return { g, left: ax + (bb[0] - acx) / ppu, right: ax + (bb[1] - acx) / ppu };
}

// ---------- Dünyalara özel tüneller (ChatGPT çizimleri; tools/artkit.py ile hazırlanır) ----------
/** Bölüm ve dünyaya göre tünel içi seti. null → Orman'ın fenerli madeni (makeJungleInside) */
export function tunnelKit(n) {
  const w = THEME.n, i = n - (Math.ceil(n / 20) - 1) * 20;
  if (w === 1) return [12, 16].includes(i) ? 'ok' : [14, 17].includes(i) ? 'on' : null;
  if (w === 6) return { 6: 'k1', 14: 'k1', 9: 'k2', 17: 'k2', 12: 'k3', 16: 'k3' }[i] || 'k1'; // kristal: asansör / portal / kuyu
  if (w > 7) return 'zone';
  if (w === 7) return '7r'; // Gökyüzü Kalesi: kullanıcının onayladığı referanstan (giriş + aynası çıkış)
  return [6, 12, 16].includes(i) ? `${w}a` : `${w}b`;
}
/** Tünel içi: tekrar eden duvar+zemin bandı (aynalı çift, dikişsiz) ve iki uçta dışarıyı gösteren kemer */
export function makeArtInside(z, k) {
  if (k === '7r') return makeRefInside(z);
  const g = new THREE.Group(), ppu = 112.1, H = 1044, cy = z.y + 1.478 - 0.27, BW = 4080 / ppu; /* zemin şeridi Bolt ayağının hizasına */
  z.Xl = z.x0 - 1.76; z.Xr = z.x1 + 1.76;
  const opt = { depthTest: false, depthWrite: false, alphaTest: 0.0 };
  for (let x = z.Xl - 1; x < z.Xr + 1; x += BW) { const b = refPlane(`kb/t_${k}_band`, 4080, H, ppu, { ...opt, order: -20 }); b.position.set(x + BW / 2, cy, ZP); g.add(b); }
  const AH = ({ k1: 3.9, k2: 3.4, k3: 2.5 })[k] || 3.55, yb = cy + (522 - 652) / ppu; // kemer zemin şeridinin üst yüzüne oturur
  const arch = (x, flip) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false, visible: false }));
    m.renderOrder = -19; m.position.set(x, yb + AH / 2, ZP);
    TL.load(`props/kb/t_${k}_arch.webp`, (t) => { t.colorSpace = THREE.SRGBColorSpace; m.material.map = t; m.material.visible = true; m.material.needsUpdate = true; m.scale.set(AH * (t.image.width / t.image.height) * (flip ? -1 : 1), AH, 1); });
    g.add(m); };
  arch(z.x0 + 0.02, false); arch(z.x1 - 0.02, true); g.children[g.children.length - 1].userData.ref = 'R';
  return g;
}
const HILLS = { 2: { ac: 522, fl: 1025, op: [385, 660, 760], R: 1430 }, 3: { ac: 335, fl: 1000, op: [215, 455, 780], R: 1393 }, 4: { ac: 460, fl: 1035, op: [310, 610, 810], R: 1368 }, 5: { ac: 435, fl: 1030, op: [285, 585, 780], R: 1390 }, 7: { ac: 370, fl: 1040, op: [225, 515, 700], R: 1427 } };
/** Dış dağ: giriş tepesi + aynası (düz kenarları ortada birleşir) → iki eteğinde kemer. Kilitliyse girişte bakır parmaklık */
export function makeArtHill(c, w, lock) {
  const h = HILLS[w], g = new THREE.Group(); if (!h) return g;
  const AX0 = c.x0 - 1.4, AX1 = c.x1 + 1.4, mid = (AX0 + AX1) / 2, ppu = (h.R - h.ac) / (mid - AX0);
  const cx = AX0 + (h.R / 2 - h.ac) / ppu, cy = c.y + (h.fl - 543) / ppu - 0.04;
  for (const s of [1, -1]) { const m = refPlane(`kb/t_hill${w}`, h.R, 1086, ppu, { depthTest: false, depthWrite: false, order: 5 }); m.position.set(s > 0 ? cx : 2 * mid - cx, cy, ZP); if (s < 0) m.scale.x = -1; g.add(m); }
  let gate = null, gy = 0, gh = 0;
  if (lock) { const [o0, o1, ot] = h.op, gw = ((o1 - o0) / ppu) * 1.04; gh = ((h.fl - ot) / ppu) * 1.03;
    const t = TL.load('props/kb/gate_cu.webp'); t.colorSpace = THREE.SRGBColorSpace;
    gate = new THREE.Mesh(new THREE.PlaneGeometry(gw, gh), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false, toneMapped: false }));
    gate.renderOrder = 6; gy = c.y - 0.04 + gh / 2; gate.position.set(AX0 + ((o0 + o1) / 2 - h.ac) / ppu, gy, ZP + 0.01); g.add(gate); }
  g.userData.setLocked = (v) => { if (gate) { gate.visible = v; gate.position.y = gy; gate.material.opacity = 1; } };
  g.userData.raise = (k) => { if (!gate) return; gate.position.y = gy + k * gh * 0.85; gate.material.opacity = 1 - k * k; gate.visible = k < 1; };
  return g;
}

/** Kristal Mağaralar: tünel yerine özel geçit nesnesi (asansör / portal / kuyu); kayalık duvarın iki eteğinde. Kilitliyse önünde bakır parmaklık */
export function makeCrystalGate(c, k, lock) {
  const g = new THREE.Group(), H = ({ k1: 3.9, k2: 3.3, k3: 2.4 })[k];
  const put = (x, flip) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ transparent: true, toneMapped: false, visible: false, depthWrite: false }));
    m.position.set(x, c.y + H / 2 - 0.03, -0.45); m.renderOrder = 1;
    TL.load(`props/kb/t_${k}_arch.webp`, (t) => { t.colorSpace = THREE.SRGBColorSpace; m.material.map = t; m.material.visible = true; m.material.needsUpdate = true; m.scale.set(H * (t.image.width / t.image.height) * (flip ? -1 : 1), H, 1); });
    g.add(m); return m; };
  const a = put(c.x0 - 1.3, false); if (!c.finish) put(c.x1 + 1.3, true);
  let gate = null; const gh = 2.5, gy = c.y + gh / 2 - 0.03;
  if (lock) { const t = TL.load('props/kb/gate_cu.webp'); t.colorSpace = THREE.SRGBColorSpace;
    gate = new THREE.Mesh(new THREE.PlaneGeometry(1.75, gh), new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false, depthWrite: false })); gate.renderOrder = 2; gate.position.set(c.x0 - 1.3, gy, 0.35); g.add(gate); }
  g.userData.setLocked = (v) => { if (gate) { gate.visible = v; gate.position.y = gy; gate.material.opacity = 1; } };
  g.userData.raise = (q) => { if (!gate) return; gate.position.y = gy + q * gh * 0.9; gate.material.opacity = 1 - q * q; gate.visible = q < 1; };
  g.userData.portal = k === 'k2' ? a : null;
  return g;
}

/** Referans ekran görüntüsünden tünel içi (ekran ölçeği ppu 130.2; zemin y=612.6 px). Sol kemer parçası + band; sağ = aynası.
 *  Kemer açıklığının ortası (px 523) giriş/çıkış noktasının 0.35 içine gelir; kamera sınırı buna göre */
function makeRefInside(z) {
  const g = new THREE.Group(), ppu = 130.2, LW = 905 / ppu, BW = 830 / ppu, H = 1081, cy = z.y + (612.6 - 420.5) / ppu;
  z.Xl = z.x0 + 0.35 - 523 / ppu; z.Xr = z.x1 - 0.35 + 523 / ppu;
  const opt = { depthTest: false, depthWrite: false };
  for (let x = z.Xl + LW - 0.05; x < z.Xr - LW + 0.05; x += BW) { const b = refPlane('kb/t_bin_band', 830, H, ppu, { ...opt, order: -20 }); b.position.set(x + BW / 2, cy, ZP); g.add(b); }
  const l = refPlane('kb/t_bin_left', 905, H, ppu, { ...opt, order: -19 }); l.position.set(z.Xl + LW / 2, cy, ZP); g.add(l);
  const r = refPlane('kb/t_bin_left', 905, H, ppu, { ...opt, order: -18 }); r.userData.ref = 'R'; r.scale.x = -1; r.position.set(z.Xr - LW / 2, cy, ZP); g.add(r);
  return g;
}
