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

export async function viewOnWall(p, imageUrl, progress) {
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  if (!isIOS) { progress?.("Seeing it on your wall works on iPhone for now (AR Quick Look)."); return; }
  progress?.("Loading the painting…");
  // For wall placement Quick Look treats the wall like a floor: the model's up axis (+Y) comes out of
  // the wall and its -Z points up the wall. So lay the painting face-up: front +Z -> +Y, top +Y -> -Z.
  const scene = new THREE.Group(), painting = await buildPainting(p, imageUrl);
  painting.rotation.x = -Math.PI / 2; scene.add(painting); scene.updateMatrixWorld(true);
  progress?.("Preparing AR…");
  const usdz = await new USDZExporter().parseAsync(scene, { quickLookCompatible: true, ar: { anchoring: { type: "plane" }, planeAnchoring: { alignment: "vertical" } } });
  const url = URL.createObjectURL(new Blob([usdz], { type: "model/vnd.usdz+zip" }));
  const a = document.createElement("a"); a.rel = "ar"; a.href = url; a.appendChild(document.createElement("img"));
  document.body.appendChild(a); a.click(); a.remove();
  progress?.(`Point your phone at a wall: ${p.title} hangs there at its real size.`);
}
