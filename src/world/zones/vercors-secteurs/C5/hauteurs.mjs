// Donne à placer.py le relief réel du jeu : lit des points [[x,z],…] sur l'entrée standard, écrit leurs hauteurs (terrain/vercors.js, inchangé).
import { readFile } from 'node:fs/promises';
import { loadVercorsData, createVercorsTerrain } from '../../../terrain/vercors.js';
globalThis.fetch = async (u) => new Response(await readFile(new URL(u)));
const t = createVercorsTerrain(await loadVercorsData(), {});
let s = ''; for await (const c of process.stdin) s += c;
process.stdout.write(JSON.stringify(JSON.parse(s).map(([x, z]) => t.getHeightAt(x, z))));
