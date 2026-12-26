// Ha — écrit devantures.json : couleurs de rez-de-chaussée des commerces du bourg. Usage : node src/art/vercors-facades/ha/generer.mjs
import { readFileSync, writeFileSync } from "node:fs";

export const BOURG = { x0: -300, x1: 200, z0: -250, z1: 350 }; // « centre » : choix plausible autour du groupe de commerces, à corriger par le propriétaire
export const VOISIN = 25; // m : deux commerces plus proches que ça n'ont pas la même ambiance
export const AMBIANCES = [ // store, menuiserie, soubassement (teintes claires : les foncées paraissaient noires à l'ombre)
  ["#c0392b", "#a9713f", "#a39a8c"], ["#2f8a5c", "#e8e2d4", "#b0aaa0"], ["#3b6fb8", "#d8d2c4", "#8f8a83"],
  ["#e0a030", "#8a5a34", "#a8957e"], ["#b8447a", "#c9bfb0", "#bdb3a6"], ["#5f9aa8", "#b5793f", "#8d857b"],
];

// Teintes relevées par Aristide sur photos (claude/reports/aristide/vercors-centre/devantures/devantures.json). Rattachement photo -> bâtiment SUPPOSÉ.
export const RELEVES = {
  678: { store: "#5a4330", menuiserie: "#4a3424", source: "photo images/4-google.png lue par aristide, bâtiment supposé ; soubassement : choix plausible" },
  753: { store: "#4a4d50", menuiserie: "#d9d3c4", source: "photo images/6-google.png lue par aristide, bâtiment supposé ; soubassement : choix plausible" },
};

export const centre = (b) => [b.pts.reduce((s, p) => s + p[0], 0) / b.pts.length, b.pts.reduce((s, p) => s + p[1], 0) / b.pts.length];
export const duBourg = (b) => { const [x, z] = centre(b); return b.usage === "Commercial et services" && x >= BOURG.x0 && x <= BOURG.x1 && z >= BOURG.z0 && z <= BOURG.z1; };

export function generer(batiments, exclus = []) {
  const poses = [], out = {};
  batiments.forEach((b, i) => {
    if (!duBourg(b) || exclus.includes(i)) return;
    const [x, z] = centre(b);
    const proches = poses.filter((p) => Math.hypot(p.x - x, p.z - z) < VOISIN);
    let k = i % AMBIANCES.length;
    for (let n = 0; n < AMBIANCES.length && proches.some((p) => p.k === k); n++) k = (k + 1) % AMBIANCES.length;
    poses.push({ x, z, k });
    const [store, menuiserie, soubassement] = AMBIANCES[k];
    out[i] = { store, menuiserie, soubassement, source: "choix plausible", ...RELEVES[i] };
  });
  return { batiments: out };
}

if (process.argv[1]?.endsWith("generer.mjs")) {
  const batiments = JSON.parse(readFileSync(new URL("../../../world/terrain/data/villard-5m.bati.json", import.meta.url)));
  const data = generer(batiments);
  writeFileSync(new URL("./devantures.json", import.meta.url), JSON.stringify(data) + "\n");
  console.log(Object.keys(data.batiments).length, "commerces");
}
