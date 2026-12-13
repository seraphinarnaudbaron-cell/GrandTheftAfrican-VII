// Registre des licences (Sacha). Toute ressource tierce du dépôt (bibliothèque, image, son, modèle) doit
// y figurer. Aucun asset, texte ou son du vrai GTA V. Les textures procédurales de src/assets/textures.js
// sont du code original : pas d'entrée nécessaire.
//
// Champs obligatoires : id, name, author, source (URL), license (identifiant SPDX de ALLOWED_LICENSES),
// file (texte de licence ou fichier de crédits dans le dépôt, relatif à la racine).
//
// Pack d'assets (modèle, texture, son ; décision 0012) : une entrée par pack, avec en plus
//   kind        "model" | "texture" | "audio"  (une bibliothèque a kind "library" ou omis)
//   page        URL de la page de téléchargement (c'est l'humain qui télécharge, pas les agents)
//   retrieved   date de récupération, AAAA-MM-JJ
//   credit      texte d'attribution ; OBLIGATOIRE si license = "CC-BY-4.0"
//   files       [{ path, bytes, sha256 }] : chaque fichier du pack, chemin sous l'un des ASSET_DIRS
// Les fichiers sont vérifiés (existence, taille, empreinte, poids total) par src/assets/tools/verify.mjs.

export const LICENSES = [
  {
    id: "threejs-r160",
    name: "Three.js r160",
    author: "mrdoob et contributeurs Three.js",
    source: "https://github.com/mrdoob/three.js",
    license: "MIT",
    file: "src/render/vendor/THREE_LICENSE",
    note: "Copie locale unique (décision 0001).",
  },
  {
    id: "bentley-supersports-2010",
    name: "2010 Bentley Continental Supersports",
    author: "OUTPISTON",
    source: "https://sketchfab.com/3d-models/2010-bentley-continental-supersports-3ca2bed784ab44298c04f43c89f4a106",
    license: "CC-BY-NC-SA-4.0",
    file: "src/import/files/vehicules/bentley-continental-supersports/license.txt",
    note: "Usage non commercial uniquement (décision du propriétaire du projet, 2026-12-08, projet non commercial). Crédit obligatoire ; toute version modifiée (allégée par src/import/tools/prepare.mjs) reste en CC-BY-NC-SA 4.0.",
  },
  {
    id: "bentley-gt-platinum-2011",
    name: "2011 Bentley Continental GT Platinum Motorsports",
    author: "OUTPISTON",
    source: "https://sketchfab.com/3d-models/2011-bentley-continental-gt-platinum-motorsports-a349bdde0c474b67a963cc9c65a5d0a4",
    license: "CC-BY-NC-SA-4.0",
    file: "src/import/files/vehicules/bentley-continental-gt-platinum/license.txt",
    note: "Usage non commercial uniquement (décision du propriétaire du projet, 2026-12-08, projet non commercial). Crédit obligatoire ; toute version modifiée (allégée par src/import/tools/prepare.mjs) reste en CC-BY-NC-SA 4.0.",
  },
  {
    id: "bentley-gt-v8-patrol-2013",
    name: "2013 Bentley Continental GT V8 - Patrol",
    author: "Ddiaz Design",
    source: "https://sketchfab.com/3d-models/2013-bentley-continental-gt-v8-patrol-fccfc5c236d949179479a59dc05076b0",
    license: "CC-BY-NC-SA-4.0",
    file: "src/import/files/vehicules/bentley-continental-gt-patrol/license.txt",
    note: "Usage non commercial uniquement (décision du propriétaire du projet, 2026-12-08, projet non commercial). Crédit obligatoire ; toute version modifiée (allégée par src/import/tools/prepare.mjs) reste en CC-BY-NC-SA 4.0.",
  },
  {
    id: "opel-gt-retopo",
    name: "Opel GT Retopo",
    author: "systmh",
    source: "https://sketchfab.com/3d-models/opel-gt-retopo-badcab3c8a3d42359c8416db8a7427fe",
    license: "CC-BY-NC-SA-4.0",
    file: "src/import/files/vehicules/opel-gt/license.txt",
    note: "Usage non commercial uniquement (décision du propriétaire du projet, 2026-12-08, projet non commercial). Crédit obligatoire ; toute version modifiée (allégée par src/import/tools/prepare.mjs) reste en CC-BY-NC-SA 4.0.",
  },
];

const REQUIRED = ["id", "name", "author", "source", "license", "file"];

// Licences acceptées (décision 0012 validée le 2026-12-07 : CC0, MIT, CC-BY avec crédit ; amendement du 2026-12-08 :
// le propriétaire dit que les licences ne comptent pas, projet non commercial : CC-BY-NC-SA-4.0 ajoutée, car les
// modèles Sketchfab qu'il télécharge sont sous cette licence). Tout le reste est refusé. Changement du chef, à relire par Sacha.
export const ALLOWED_LICENSES = ["CC0-1.0", "MIT", "CC-BY-4.0", "CC-BY-NC-SA-4.0"];
export const KINDS = ["library", "model", "texture", "audio"];
// Dossiers admis pour les packs (décision 0012). `src/assets/files/` est celui que j'ai proposé ; `src/import/files/` est celui
// où le propriétaire et Zinedine ont déposé les premiers packs (2026-12-08). Le chef peut en retirer un en changeant cette liste.
export const ASSET_DIRS = ["src/assets/files/", "src/import/files/"];
export const ASSET_DIR = ASSET_DIRS[0]; // compatibilité

const PACK_KINDS = ["model", "texture", "audio"];
const SHA256 = /^[0-9a-f]{64}$/;
const URL_RE = /^https?:\/\/\S+$/;
// Aucun asset, texte ou son du vrai GTA V : garde-fou sur les noms (« GTA-wish », le nom du projet, n'est pas touché).
const FORBIDDEN = /rockstar|grand\s*theft\s*auto|\bgta[\s_-]*(v|5|iv|4|vi|6|sa|san)\b/i;

const isStr = (v) => typeof v === "string" && v.trim() !== "";
const isDate = (v) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().slice(0, 10) === v;
const safePath = (p) => isStr(p) && !p.startsWith("/") && !p.split("/").includes("..") && !p.includes("\\");

// Renvoie la liste des problèmes (vide = valide). `exists(chemin)` est injecté (fs en test).
export function validateLicenses(list = LICENSES, exists = () => true) {
  const problems = [];
  const ids = new Set();
  const paths = new Map(); // chemin d'asset -> id de l'entrée
  list.forEach((e, i) => {
    const label = e && e.id ? e.id : `#${i}`;
    for (const f of REQUIRED) if (!isStr(e[f])) problems.push(`${label} : champ « ${f} » manquant`);
    if (e.id) { if (ids.has(e.id)) problems.push(`${label} : id en double`); ids.add(e.id); }
    if (isStr(e.file) && !exists(e.file)) problems.push(`${label} : fichier introuvable (${e.file})`);
    if (isStr(e.source) && !URL_RE.test(e.source)) problems.push(`${label} : « source » doit être une URL http(s)`);
    if (isStr(e.license) && !ALLOWED_LICENSES.includes(e.license)) problems.push(`${label} : licence « ${e.license} » non acceptée (acceptées : ${ALLOWED_LICENSES.join(", ")})`);
    if (e.license === "CC-BY-4.0" && !isStr(e.credit)) problems.push(`${label} : CC-BY-4.0 exige un champ « credit » (texte d'attribution)`);
    if (e.kind !== undefined && !KINDS.includes(e.kind)) problems.push(`${label} : kind « ${e.kind} » inconnu (${KINDS.join(", ")})`);
    if (e.page !== undefined && !(isStr(e.page) && URL_RE.test(e.page))) problems.push(`${label} : « page » doit être une URL http(s)`);
    if (e.retrieved !== undefined && !isDate(e.retrieved)) problems.push(`${label} : « retrieved » doit être une date AAAA-MM-JJ`);
    const pack = PACK_KINDS.includes(e.kind);
    if (pack) {
      if (!isStr(e.page)) problems.push(`${label} : un pack « ${e.kind} » exige « page » (URL de téléchargement)`);
      if (e.retrieved === undefined) problems.push(`${label} : un pack « ${e.kind} » exige « retrieved »`);
      if (!Array.isArray(e.files) || !e.files.length) problems.push(`${label} : un pack « ${e.kind} » exige « files » non vide`);
    }
    if (e.files !== undefined) {
      if (!Array.isArray(e.files)) problems.push(`${label} : « files » doit être un tableau`);
      else e.files.forEach((f, j) => {
        const fl = `${label} files[${j}]`;
        if (!f || !safePath(f.path)) { problems.push(`${fl} : « path » invalide`); return; }
        if (pack && !ASSET_DIRS.some((d) => f.path.startsWith(d))) problems.push(`${fl} : le chemin doit être sous ${ASSET_DIRS.join(" ou ")} (${f.path})`);
        if (paths.has(f.path)) problems.push(`${fl} : ${f.path} déjà déclaré par « ${paths.get(f.path)} »`); else paths.set(f.path, label);
        if (!Number.isInteger(f.bytes) || f.bytes < 0) problems.push(`${fl} : « bytes » doit être un entier positif`);
        if (typeof f.sha256 !== "string" || !SHA256.test(f.sha256)) problems.push(`${fl} : « sha256 » doit être 64 caractères hexadécimaux minuscules`);
        if (!exists(f.path)) problems.push(`${fl} : fichier introuvable (${f.path})`);
      });
    }
    const texts = [e.id, e.name, e.author, e.source, e.page, e.file, e.credit, ...(Array.isArray(e.files) ? e.files.map((f) => f && f.path) : [])];
    if (texts.some((t) => typeof t === "string" && FORBIDDEN.test(t))) problems.push(`${label} : mention du vrai GTA V ou de Rockstar : interdit (aucun asset du vrai jeu)`);
  });
  return problems;
}
