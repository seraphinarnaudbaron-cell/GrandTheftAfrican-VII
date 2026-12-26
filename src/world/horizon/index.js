// Montagnes à l'horizon (Vercors) : relief IGN lointain autour de la fenêtre de jeu, 1 appel de rendu. Auteur : Hu.
import * as THREE from "../../render/three.js";
import { buildHorizon } from "./mesh.js";

async function load() {
  const url = (f) => new URL("./data/" + f, import.meta.url);
  if (url("relief.json").protocol === "file:") {
    const { readFile } = await import("node:fs/promises");
    const meta = JSON.parse(await readFile(url("relief.json"), "utf8"));
    const raw = await readFile(url("relief.i16"));
    return { meta, grid: new Int16Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength)) };
  }
  const get = async (f) => { const r = await fetch(url(f)); if (!r.ok) throw new Error(`horizon : ${f} ${r.status}`); return r; };
  const [m, g] = await Promise.all([get("relief.json"), get("relief.i16")]);
  return { meta: await m.json(), grid: new Int16Array(await g.arrayBuffer()) };
}

// La caméra s'arrête à 2 200 m : au-delà de 1 700 m on rapproche chaque sommet le long de son rayon
// (même image à l'écran, ordre des distances conservé). La brume suit scene.fog (heure, météo).
export function createHorizonMaterial() {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  mat.onBeforeCompile = (s) => {
    s.vertexShader = "varying float vHzDist;\n" + s.vertexShader.replace("#include <project_vertex>", `
      vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.0);
      vHzDist = length(mvPosition.xyz);
      if (vHzDist > 1700.0) mvPosition.xyz *= (1700.0 + 480.0 * (1.0 - exp(-(vHzDist - 1700.0) / 6000.0))) / vHzDist;
      gl_Position = projectionMatrix * mvPosition;`);
    s.fragmentShader = "varying float vHzDist;\n" + s.fragmentShader.replace("#include <fog_fragment>", `
      #ifdef USE_FOG
        float tf = clamp((vHzDist - fogNear) / (fogFar - fogNear), 0.0, 1.0);
        float cap = 0.68 - 0.18 * smoothstep(fogFar, fogFar + 2100.0, vHzDist) + 0.28 * smoothstep(4000.0, 20000.0, vHzDist);
        cap = mix(1.0, cap, clamp((fogFar - 500.0) / 900.0, 0.0, 1.0));   // temps bouché : on ne voit plus les crêtes
        gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, min(tf, cap));
      #endif`);
  };
  return mat;
}

let mesh = null, scene = null;

export async function init(game) {
  scene = game.render?.scene;
  if (!scene || !String(game.terrain?.map?.name ?? "").startsWith("Vercors")) return;
  const { meta, grid } = await load();
  const { position, color, index } = buildHorizon(meta, grid);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(position, 3));
  geo.setAttribute("color", new THREE.BufferAttribute(color, 3));
  geo.setIndex(new THREE.BufferAttribute(index, 1));
  geo.computeVertexNormals();
  mesh = new THREE.Mesh(geo, createHorizonMaterial());
  mesh.name = "horizon-vercors";
  mesh.frustumCulled = false;
  scene.add(mesh);
}

export function update() {
  if (mesh) mesh.visible = !(scene.fog && scene.fog.far < 60);   // sous l'eau
}

export function dispose() {
  if (!mesh) return;
  scene.remove(mesh); mesh.geometry.dispose(); mesh.material.dispose(); mesh = null;
}
