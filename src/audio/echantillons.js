// Sons réels des véhicules (Leo, #642) : boucles téléchargées (src/audio/sons/, voir CREDITS.md). Tant qu'un fichier n'est pas chargé, ou s'il manque,
// la voix synthétique de synth.js joue à sa place.

const FILES = { voiture: "sportive_loop_2", camion: "camion_loop_1", moto: "moto_loop_1", klaxon: "klaxon_1", pneus: "pneus_skid_loop" };
const HEAVY = ["camion", "bus", "utilitaire", "blinde"];

/** Boucle moteur d'une famille de `ENGINE_PROFILES`. */
export const engineSample = (family) => (family === "moto" ? "moto" : HEAVY.includes(family) ? "camion" : "voiture");

/** Gain ramenant un signal à un niveau efficace (RMS) commun, pour que les fichiers aient le même volume. */
export function levelFor(data, target = 0.45) {
  let s = 0;
  for (let i = 0; i < data.length; i++) s += data[i] * data[i];
  const rms = data.length ? Math.sqrt(s / data.length) : 0;
  return rms > 1e-4 ? Math.min(12, target / rms) : 0;
}

/** Charge les fichiers ; l'objet renvoyé se remplit au fil des décodages : { voiture: { buffer, level }, … }. */
export function loadSamples(ctx, fetchFn = globalThis.fetch) {
  const bank = {};
  if (typeof fetchFn !== "function" || !ctx.decodeAudioData) return bank;
  for (const [name, file] of Object.entries(FILES)) {
    fetchFn(new URL(`./sons/${file}.ogg`, import.meta.url))
      .then((r) => (r.ok ? r.arrayBuffer() : null))
      .then((a) => a && ctx.decodeAudioData(a))
      .then((buffer) => { if (buffer) bank[name] = { buffer, level: levelFor(buffer.getChannelData(0)) }; })
      .catch(() => { /* format non lu par ce navigateur : voix synthétique */ });
  }
  return bank;
}
