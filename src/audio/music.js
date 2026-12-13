// Radio (Leo) : musique ORIGINALE générée par règles (aucun morceau existant, aucun fichier audio).
// Logique pure et déterministe : `stepEvents(station, step)` dit quoi jouer à chaque double-croche.
// Tout le reste (sons, temps) est dans radio.js.

export const midiToFreq = (m) => 440 * 2 ** ((m - 69) / 12);

// Générateur pseudo-aléatoire déterministe : même station + même pas = même note, quel que soit l'ordre d'appel.
function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const hash = (str, n) => { let h = 2166136261 ^ n; for (const c of str) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };

const MINOR = [0, 2, 3, 5, 7, 8, 10];
const DORIAN = [0, 2, 3, 5, 7, 9, 10];

// Une station = des données. Motifs de 16 pas ("x" = joué). `progression` = un accord (degrés) par mesure.
export const STATIONS = [
  { id: "neon-fm", name: "Néon FM", bpm: 108, root: 57, scale: MINOR, swing: 0,
    progression: [[0, 2, 4], [5, 7, 9], [2, 4, 6], [6, 8, 10]],
    kick: "x...x...x...x...", snare: "....x.......x...", hat: "x.x.x.x.x.x.x.x.",
    bass: "x.xxx.xxx.xxx.xx", lead: { density: 0.35, octave: 1, wave: "square" }, pad: { wave: "sawtooth", cutoff: 1400 } },
  { id: "lofi-dock", name: "Lo-Fi du Port", bpm: 78, root: 50, scale: DORIAN, swing: 0.14,
    progression: [[1, 3, 5, 7], [4, 6, 8, 10], [0, 2, 4, 6], [3, 5, 7, 9]],
    kick: "x.....x...x.....", snare: "....x.......x...", hat: "x.x.x.x.x.x.x.x.",
    bass: "x.....x.x.......", lead: { density: 0.22, octave: 1, wave: "triangle" }, pad: { wave: "triangle", cutoff: 900 } },
  { id: "basse-24", name: "Basse 24", bpm: 124, root: 52, scale: MINOR, swing: 0,
    progression: [[0, 2, 4], [0, 2, 4], [3, 5, 7], [4, 6, 8]],
    kick: "x...x...x...x...", snare: "....x.......x...", hat: "..x...x...x...x.",
    bass: ".x.x.x.x.x.x.x.x", lead: { density: 0.28, octave: 2, wave: "sawtooth" }, pad: { wave: "square", cutoff: 1800 } },
];

export const stationById = (id) => STATIONS.find((s) => s.id === id) || null;

const degreeToMidi = (st, d) => st.root + st.scale[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7);

// Événements du pas `step` (entier ≥ 0). Boucle sur toute la progression (4 mesures de 16 pas).
export function stepEvents(st, step) {
  const bar = Math.floor(step / 16) % st.progression.length;
  const i = step % 16;
  const degrees = st.progression[bar];
  const chord = degrees.map((d) => degreeToMidi(st, d));
  const rng = mulberry32(hash(st.id, step));
  const on = (pattern) => pattern[i] === "x";
  let lead = null;
  if (i % 2 === 0 && rng() < st.lead.density) {
    const tones = rng() < 0.7 ? chord : st.scale.map((s) => st.root + s);
    lead = tones[Math.floor(rng() * tones.length)] + 12 * st.lead.octave;
  }
  return {
    kick: on(st.kick),
    snare: on(st.snare),
    hat: on(st.hat) ? (i % 4 === 0 ? 1 : 0.6) : 0,
    bass: on(st.bass) ? chord[0] - 12 : null,
    chord: i === 0 ? chord : null, // nappe tenue pendant la mesure
    lead,
  };
}
