// "See it on my wall": one painting at its real size in a light gilt frame, made here in the browser
// and opened with the iPhone's AR Quick Look on a wall. Nothing is uploaded.
import * as THREE from "three";
import { USDZExporter } from "./vendor/examples/jsm/exporters/USDZExporter.js";

function loadTexture(url) {
  return new Promise((res, rej) => new THREE.TextureLoader().load(url, t => { t.colorSpace = THREE.SRGBColorSpace; res(t); }, undefined, () => rej(new Error("image didn't load"))));
}

export async function buildPainting(p, imageUrl) {
  const tex = await loadTexture(imageUrl);
  const w = p.width_m, h = p.height_m, group = new THREE.Group();
  // The canvas faces +Z (out of the wall); its photo carries the light, so it also glows a little.
  const canvas = new THREE.Mesh(new THREE.PlaneGeometry(w, h),
    new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: new THREE.Color(0x505050), roughness: 0.85, metalness: 0 }));
  canvas.position.z = 0.012; group.add(canvas);
  // Frame: four bars, about 5% of the shorter side (4-12 cm), light gilt.
  const f = Math.min(0.12, Math.max(0.04, Math.min(w, h) * 0.05)), d = 0.035;
  const gilt = new THREE.MeshStandardMaterial({ color: 0xc9a865, roughness: 0.45, metalness: 0.6 });
  const bar = (bw, bh, x, y) => { const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, d), gilt); m.position.set(x, y, d / 2); group.add(m); };
  bar(w + 2 * f, f, 0, h / 2 + f / 2); bar(w + 2 * f, f, 0, -h / 2 - f / 2);
  bar(f, h, -w / 2 - f / 2, 0); bar(f, h, w / 2 + f / 2, 0);
  return group;
}

const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

// For wall placement Quick Look treats the wall like a floor: the model's up axis (+Y) comes out of
// the wall and its -Z points up the wall. So lay the art face-up: front +Z -> +Y, top +Y -> -Z.
async function toUSDZ(art, floor, maxTextureSize = 2048) {
  const scene = new THREE.Group();
  if (floor) {   // standing upright on the floor, bottom of the frame on the ground, facing you
    const box = new THREE.Box3().setFromObject(art); art.position.y = -box.min.y;
  } else art.rotation.x = -Math.PI / 2;
  scene.add(art); scene.updateMatrixWorld(true);
  return new USDZExporter().parseAsync(scene, { quickLookCompatible: true, maxTextureSize, ar: { anchoring: { type: "plane" }, planeAnchoring: { alignment: floor ? "horizontal" : "vertical" } } });
}
// Used offline to prebuild usdz/<id>-wall.usdz and -floor.usdz.
export async function buildUSDZ(p, imageUrl, floor, maxTextureSize) { return toUSDZ(await buildPainting(p, imageUrl), floor, maxTextureSize); }

async function openOnWall(art, floor = false) {
  const usdz = await toUSDZ(art, floor);
  const url = URL.createObjectURL(new Blob([usdz], { type: "model/vnd.usdz+zip" }));
  const a = document.createElement("a"); a.rel = "ar"; a.href = url; a.appendChild(document.createElement("img"));
  document.body.appendChild(a); a.click(); a.remove();
}

// Floors are found in a second or two; plain walls can take a long time.
export async function viewOnFloor(p, imageUrl, progress) {
  if (!isIOS()) { progress?.("Seeing it in AR works on iPhone for now (AR Quick Look)."); return; }
  progress?.("Loading the painting…");
  const painting = await buildPainting(p, imageUrl);
  progress?.("Preparing AR…");
  await openOnWall(painting, true);
  progress?.(`Point your phone at the floor: ${p.title} stands there at its real size.`);
}

export async function viewOnWall(p, imageUrl, progress) {
  if (!isIOS()) { progress?.("Seeing it on your wall works on iPhone for now (AR Quick Look)."); return; }
  progress?.("Loading the painting…");
  const painting = await buildPainting(p, imageUrl);
  progress?.("Preparing AR…");
  await openOnWall(painting);
  progress?.(`Point at a wall with some detail (a switch, a frame, a door edge) from about 1.5 m and move slowly sideways. Plain walls are slow to find; "On the floor" starts faster.`);
}

// The whole set on one wall: side by side, real sizes, centres level, gap metres between frames.
// Where you tap the wall is the middle of the row.
export async function viewSetOnWall(items, gap, progress) {
  if (!isIOS()) { progress?.("Seeing it on your wall works on iPhone for now (AR Quick Look)."); return; }
  const row = new THREE.Group(), built = [];
  for (let i = 0; i < items.length; i++) {
    progress?.(`Loading paintings… ${i + 1} of ${items.length}`);
    built.push(await buildPainting(items[i].p, items[i].url));
  }
  const total = items.reduce((a, x) => a + x.p.width_m, 0) + gap * (items.length - 1);
  let x = -total / 2;
  items.forEach((it, i) => { built[i].position.x = x + it.p.width_m / 2; row.add(built[i]); x += it.p.width_m + gap; });
  progress?.("Preparing AR…");
  await openOnWall(row);
  progress?.(`Point your phone at a wall: ${items.length} paintings, ${total.toFixed(1)} m wide, at real size. Step back to see them all.`);
}
