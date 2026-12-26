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
    id: "threejs-r160-import-vendor",
    name: "Three.js r160, examples/jsm (GLTFLoader, BufferGeometryUtils, SkeletonUtils, RGBELoader)",
    author: "mrdoob et contributeurs Three.js",
    source: "https://github.com/mrdoob/three.js",
    kind: "library",
    license: "MIT",
    file: "src/import/vendor/THREE_LICENSE",
    note: "Code du chargeur d'import de Zinedine (src/import/vendor/) ; l'import de `three` y pointe vers la copie unique de src/render/vendor/. Origine fichier par fichier : src/import/vendor/README.md.",
  },
  {
    id: "meshoptimizer-decoder-0.18",
    name: "meshoptimizer, décodeur WebAssembly (meshopt_decoder.module.js)",
    author: "Arseny Kapoulkine",
    source: "https://github.com/zeux/meshoptimizer",
    kind: "library",
    license: "MIT",
    file: "src/import/vendor/meshopt_decoder.module.js",
    note: "Copie de three@0.160.0, examples/jsm/libs/ (construite d'après meshoptimizer 0.18, d'après l'en-tête du fichier). La licence MIT est dans l'en-tête du fichier. Ajouté par Zinedine pour #313 ; entrée du registre ajoutée par Sacha le 2026-12-24.",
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
  {
    id: "vinish-vehicules",
    name: "Véhicules variés vinish.dev (40 modèles : voitures, fourgons, camions, bus, motos)",
    author: "vinish.dev",
    source: "https://vinish.dev/free-3d-models",
    license: "CC-BY-4.0",
    kind: "model",
    page: "https://vinish.dev/free-3d-models",
    retrieved: "2026-12-17",
    credit: "Modèles 3D de véhicules par vinish.dev, licence CC BY 4.0",
    file: "src/import/files/vehicules/vinish-vehicules/license.txt",
    files: [
        {
            "path": "src/import/files/vehicules/vinish-vehicules/ambulance.glb",
            "bytes": 4795608,
            "sha256": "c9dade969cc365040d5f1482a8ff99046663ecdee270f3260538c4e767822380"
        },
        {
            "path": "src/import/files/vehicules/vinish-vehicules/box-truck.glb",
            "bytes": 4306084,
            "sha256": "02e958c15c97c72da935d0a0e798861b7526d99b34929ac72f08968c4d9e2597"
        },
        {
            "path": "src/import/files/vehicules/vinish-vehicules/cafe-racer.glb",
            "bytes": 3444468,
            "sha256": "ebf786767fe8e51e9715c7774d4c4c27da9dd47a309620bec566064224476fcd"
        },
        {
            "path": "src/import/files/vehicules/vinish-vehicules/chopper.glb",
            "bytes": 2715804,
            "sha256": "152d822baee3e57ee9fb3d0ad0f253280a97e32ed87f92c2e302d53fef79dab4"
        },
        {
            "path": "src/import/files/vehicules/vinish-vehicules/city-bus.glb",
            "bytes": 5378544,
            "sha256": "47c10a9892b6db6dfc3766180136da57e29136ab3071ba2222506d0de626a4aa"
        },
        {
            "path": "src/import/files/vehicules/vinish-vehicules/classic-v8-fastback.glb",
            "bytes": 4134740,
            "sha256": "e995f8a837d2c3c87d280274940d4e9bd59c31a815cb1f46adc0cc19191c1508"
        },
        {
            "path": "src/import/files/vehicules/vinish-vehicules/container-semi.glb",
            "bytes": 7935200,
            "sha256": "259af43249026f438d754b7e009f798318e2c16c9d409d101b1bd87509bc5efb"
        },
        {
            "path": "src/import/files/vehicules/vinish-vehicules/crane-truck.glb",
            "bytes": 6054436,
            "sha256": "f9d183c0740c2b3079a3bdd6b5a298900ad0daf2674aac01748617c9ba233f41"
        },
        {
            "path": "src/import/files/vehicules/vinish-vehicules/crew-cab-pickup.glb",
            "bytes": 4724232,
            "sha256": "3e6b82e1ab3d26f1ef4c0d0cbeaa3a4d7f5e8a67cda488c9ca4a1f5d20b9c33a"
        },
        {
            "path": "src/import/files/vehicules/vinish-vehicules/day-cab-tractor.glb",
            "bytes": 5271824,
            "sha256": "59203f16d239fdbfb1aafc270be7747d5e7b3f37e4d0b1084534f5f08402769d"
        },
        {
            "path": "src/import/files/vehicules/vinish-vehicules/double-decker-bus.glb",
            "bytes": 5941640,
            "sha256": "a19f47b7bea2ef3aea3e2de07934b00362775834d4c7bddbfaa1d6933a86e096"
        },
        {
            "path": "src/import/files/vehicules/vinish-vehicules/electric-fastback.glb",
            "bytes": 3637804,
            "sha256": "d7dae8863d0b6fc4fd42a6201b19f86cb67f3e3497fbe385d602396941939929"
        },
        {
            "path": "src/import/files/vehicules/vinish-vehicules/executive-sedan.glb",
            "bytes": 3810216,
            "sha256": "ebee0b15f33ea53442b8f0b803cceacba636f935bdc89b78220f4d18671b408c"
        },
        {
            "path": "src/import/files/vehicules/vinish-vehicules/fire-engine.glb",
            "bytes": 6330740,
            "sha256": "ea8adb496648b25d2966331514444bf41e6dbaeebbaa582eee791fe6d63aed99"
        },
        {
            "path": "src/import/files/vehicules/vinish-vehicules/garbage-truck.glb",
            "bytes": 5185568,
            "sha256": "5402234d8ce80206d43dc156c2b51671ba05aba9e6f8ba5ebe0560be8ec65f10"
        },
        {
            "path": "src/import/files/vehicules/vinish-vehicules/high-roof-van.glb",
            "bytes": 3832164,
            "sha256": "84a80fec86dca904ab0f8f40b5a82dcb70bfdea92a39d8f1e026e6ae60494097"
        },
        {
            "path": "src/import/files/vehicules/vinish-vehicules/hypercar.glb",
            "bytes": 4039504,
            "sha256": "2adc88136f5e69401340f295e1dbb3cdf78fb02ef616b29d249e6eb9f9eb8409"
        },
        {
            "path": "src/import/files/vehicules/vinish-vehicules/ladder-truck.glb",
            "bytes": 7450620,
            "sha256": "43f336b66b871aef1bb03d9551e351e526188aac227f00c0e78adf72f13dec86"
        },
        {
            "path": "src/import/files/vehicules/vinish-vehicules/luxury-suv.glb",
            "bytes": 4459420,
            "sha256": "40990c9f7c06e5407d8f52186ec2a393322e339acfaf88cd8a50e382daa5f8b8"
        },
        {
            "path": "src/import/files/vehicules/vinish-vehicules/mid-engine-supercar.glb",
            "bytes": 4001228,
            "sha256": "153bb0ff391dbcd816acb2f22cec30e212f65fffd6477ed903a20783cfbc2e3a"
        },
        {
            "path": "src/import/files/vehicules/vinish-vehicules/motorhome.glb",
            "bytes": 3568888,
            "sha256": "66f61c0c243df7c8f794816f8cfef5f1c95d541e7d1149e06c7a39a59a633025"
        },
        {
            "path": "src/import/files/vehicules/vinish-vehicules/muscle-coupe.glb",
            "bytes": 4087004,
            "sha256": "f3fc9864f2850c3cd62e9655f8529ce2a0641f1b863b9a9c1196dc4a9c9fc890"
        },
        {
            "path": "src/import/files/vehicules/vinish-vehicules/panel-van.glb",
            "bytes": 3660268,
            "sha256": "6bf198353f2b973690909a2ba1023106814ac12fccfd8225ee808bd8659a4d82"
        },
        {
            "path": "src/import/files/vehicules/vinish-vehicules/police-car.glb",
            "bytes": 4342204,
            "sha256": "15173fee8335c7a00c34ad91b1173c655c24ea99eac5d68d07aad452b65b32c3"
        },
        {
            "path": "src/import/files/vehicules/vinish-vehicules/rally-hatchback.glb",
            "bytes": 4105328,
            "sha256": "ddb27d70ab4393599ff569004423190201f36e7238552122dc2e349b95170dcc"
        },
        {
            "path": "src/import/files/vehicules/vinish-vehicules/recovery-truck.glb",
            "bytes": 4422544,
            "sha256": "1a9172bb80c42a321fd0cf0f0c65b5a97312640ea632548a7fdb3611b7995ad5"
        },
        {
            "path": "src/import/files/vehicules/vinish-vehicules/retro-camper.glb",
            "bytes": 2992440,
            "sha256": "156f17a8a823fdd3be3eb8a594304005bb0d47cf9113233bdb43d4f449b166b1"
        },
        {
            "path": "src/import/files/vehicules/vinish-vehicules/rugged-suv.glb",
            "bytes": 4627384,
            "sha256": "1e9fcdcc4d4d5c908fdd24e0387a2ce5805c6b7effd3674133a3869fcc67792a"
        },
        {
            "path": "src/import/files/vehicules/vinish-vehicules/school-bus.glb",
            "bytes": 4086192,
            "sha256": "2cb8b40c89288f6d41c00347e5951c70f02bee0433e54db6a9c73d66b871748e"
        },
        {
            "path": "src/import/files/vehicules/vinish-vehicules/scooter.glb",
            "bytes": 2302356,
            "sha256": "a52d8983c3ac2ad1a54ff88b762ff32e6b8a14cc95f78fc47b195090aab2675a"
        },
        {
            "path": "src/import/files/vehicules/vinish-vehicules/sport-motorcycle.glb",
            "bytes": 3603788,
            "sha256": "36a89db954246daeae5aa59e756a87f46062cbcd1f9888844ec344be04545aec"
        },
        {
            "path": "src/import/files/vehicules/vinish-vehicules/tanker-truck.glb",
            "bytes": 5269256,
            "sha256": "84cca6a7030bfb9253fd74753c7de458a490531fdb54f8097ecd427e54617753"
        },
        {
            "path": "src/import/files/vehicules/vinish-vehicules/touring-coach.glb",
            "bytes": 6146216,
            "sha256": "500d3bffe60c40fc9214ea13dc66d373b40d3e89a8bf3c906be26f2e0f1a99d3"
        },
        {
            "path": "src/import/files/vehicules/vinish-vehicules/track-day-coupe.glb",
            "bytes": 4041896,
            "sha256": "2e737a228e99e843bbdc591c1aa281fcf9851dfa964909f84a1dc51ac304a963"
        },
        {
            "path": "src/import/files/vehicules/vinish-vehicules/vintage-limousine.glb",
            "bytes": 1554904,
            "sha256": "691380fede5f8e449e67ac1a01de675d26926d2fa743da5137d8255d0f0b6dc5"
        },
        {
            "path": "src/import/files/vehicules/vinish-vehicules/vintage-motorcycle.glb",
            "bytes": 2857768,
            "sha256": "d94001d4b671af76964b0a06b66b389b1b71d42865509900d4f1a65c07876cb3"
        },
        {
            "path": "src/import/files/vehicules/vinish-vehicules/vintage-roadster.glb",
            "bytes": 1305792,
            "sha256": "96893e9480ae844ec6c6563cb083a04768c44ddc9efe66331f6c76914b1354a7"
        },
        {
            "path": "src/import/files/vehicules/vinish-vehicules/vintage-taxi.glb",
            "bytes": 1170532,
            "sha256": "7d24133bd81148c78bc61452c2cdf4dda9b3770f594845ea970d61948e36076c"
        },
        {
            "path": "src/import/files/vehicules/vinish-vehicules/widebody-drift-coupe.glb",
            "bytes": 3868768,
            "sha256": "835cf7e7fa31843d1d34e278928859f6eb83966b8b7bc0c2d40ccd1cc5b9a533"
        },
        {
            "path": "src/import/files/vehicules/vinish-vehicules/woodie-wagon.glb",
            "bytes": 1453576,
            "sha256": "d260d655df95a4e6233e4bdd5e468252d45668cd379650afb4ae6c7ed0f49636"
        }
    ],
  },
  {
    id: "ferrari-458-threejs",
    name: "Ferrari 458 (exemple officiel three.js)",
    author: "vecarz (dépôt three.js)",
    source: "https://github.com/mrdoob/three.js/blob/dev/examples/models/gltf/ferrari.glb",
    license: "MIT",
    kind: "model",
    page: "https://github.com/mrdoob/three.js/tree/dev/examples",
    retrieved: "2026-12-17",
    file: "src/import/files/vehicules/ferrari-458/license.txt",
    files: [
        {
            "path": "src/import/files/vehicules/ferrari-458/ferrari_458.glb",
            "bytes": 1681572,
            "sha256": "cafe3f48da6797aa9bde75ca768bc5b57db366575fd233e90df186ae988a876e"
        }
    ],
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
