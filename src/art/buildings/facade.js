// Habillage d'un bâtiment : fenêtres, pilastres, corniches, balcons, enseignes, éléments de toit.
// Fonction pure (aucune dépendance à Three.js). Entrée : un bâtiment au format de Fidel
// (`tiers`, `roof`, `seed`, `kind`, `cx`, `cz`). Sortie : `details` (boîtes en coordonnées monde, mêmes
// champs que `building.details` de Fidel + `side` pour l'orientation) et `rooftop` (même format que Fidel).
// L'habillage reste dans l'enveloppe des tiers (saillies : voir `MAX_PROTRUSION`) : les AABB de colliders
// de Fidel ne bougent pas, aucun détail n'est `solid`.

import { mulberry32, hashSeed, range, chance, pick } from "./rng.js";
import { STYLES, KINDS, FLOOR_HEIGHT, styleOfKind } from "./styles.js";
import { urusBuildingPalette, urusNight, urusDistrictDetails } from "./palette.js";

const SIDES = {
  "+z": { t: [1, 0], n: [0, 1] },
  "-z": { t: [-1, 0], n: [0, -1] },
  "+x": { t: [0, -1], n: [1, 0] },
  "-x": { t: [0, 1], n: [-1, 0] },
};
export const SIDE_IDS = Object.keys(SIDES);
/** Saillie maximale d'un détail hors de l'emprise d'un tier, en mètres (balcons, auvents, corniches). */
export const MAX_PROTRUSION = 1.6;

function frame(tier, cx, cz, side) {
  const hx = tier.w / 2, hz = tier.d / 2;
  if (side === "+z") return { sx: cx - hx, sz: cz + hz, len: tier.w };
  if (side === "-z") return { sx: cx + hx, sz: cz - hz, len: tier.w };
  if (side === "+x") return { sx: cx + hx, sz: cz + hz, len: tier.d };
  return { sx: cx - hx, sz: cz - hz, len: tier.d };
}

/** Boîte alignée sur les axes, posée sur un mur : u0..u1 le long du mur, o0..o1 en épaisseur (o>0 = vers l'extérieur). */
function wallBox(fr, side, u0, u1, y0, y1, o0, o1) {
  const { t, n } = SIDES[side];
  const ax = fr.sx + t[0] * u0 + n[0] * o0, az = fr.sz + t[1] * u0 + n[1] * o0;
  const bx = fr.sx + t[0] * u1 + n[0] * o1, bz = fr.sz + t[1] * u1 + n[1] * o1;
  return { minX: Math.min(ax, bx), maxX: Math.max(ax, bx), minY: y0, maxY: y1, minZ: Math.min(az, bz), maxZ: Math.max(az, bz), side };
}
const det = (type, box, color, lit = false) => ({ type, ...box, color, lit, solid: false });

/** Côté `front` par défaut : celui que Fidel oriente vers la rue (`+z` si rien n'est précisé). */
export function decorateFacade(b, opts = {}) {
  const styleId = opts.style ?? b.style ?? styleOfKind(b.kind);
  const style = STYLES[styleId] ?? STYLES.residential;
  const kind = KINDS[b.kind] ?? KINDS.house;
  const rng = mulberry32(hashSeed(b.seed ?? 0, "facade"));
  // Porte imposée (centre en coordonnées monde) : le côté de rue est alors celui du mur le plus proche.
  const doorAt = opts.door && Number.isFinite(opts.door.x) && Number.isFinite(opts.door.z) ? opts.door : null;
  let front = SIDES[opts.front] ? opts.front : "+z";
  if (doorAt) {
    const t0 = b.tiers[0];
    front = SIDE_IDS.map((s) => { const fr = frame(t0, b.cx, b.cz, s), { t, n } = SIDES[s]; const u = (doorAt.x - fr.sx) * t[0] + (doorAt.z - fr.sz) * t[1], o = (doorAt.x - fr.sx) * n[0] + (doorAt.z - fr.sz) * n[1]; return { s, d: Math.abs(o) + (u < 0 || u > fr.len ? 1000 : 0) }; }).sort((p, q) => p.d - q.d)[0].s;
  }
  // Couleurs : palette d'Urus si disponible (celle du bâtiment, ou tirée de sa graine), sinon valeurs provisoires de `styles.js`.
  const pal = b.palette ?? urusBuildingPalette(styleId, hashSeed(b.seed ?? 0, "palette"));
  const night = urusNight();
  const trimList = pal ? [pal.secondary] : style.trim;
  const accentList = pal ? [pal.accent, pal.secondary] : style.trim;
  const roofList = pal ? [pal.roof] : style.roofColors;
  const glassColor = pal ? pal.glass : style.glass;
  const trim = pick(rng, trimList);
  // Accents par quartier d'Urus (volets, auvents, portes) si disponibles ; sinon comportement d'avant.
  const dd = urusDistrictDetails(styleId);
  const doorList = dd ? dd.doors : accentList, awningList = dd ? dd.awnings : accentList.concat(roofList);
  // Volets : tirages sur un générateur À PART (le reste du tirage de la façade ne bouge pas).
  const shutRng = mulberry32(hashSeed(b.seed ?? 0, "shutters"));
  const hasShutters = shutRng() < (style.elements.shutter ?? 0) && kind.winRatio[1] <= 0.55 && (kind.group ?? 1) === 1 && opts.lod !== "low";
  const shutterList = dd ? dd.shutters : [trim];
  const glassDark = glassColor.map((c) => c * 0.75); // vitre un peu plus sombre que le jeton : lisible sur les murs clairs
  const WARM = night ? night.window : [1, 0.78, 0.42], COOL = [0.74, 0.85, 1];
  // Verre (jamais `lit`, visible de jour) + lumière de nuit séparée (`windowlight`, `lit: true`), pour que la lueur garde sa couleur chaude.
  const pushGlass = (type, box, lit) => {
    details.push(det(type, box, glassDark, false));
    if (lit) {
      const o = SIDES[box.side].n;
      details.push(det("windowlight", { ...box, minX: box.minX + (o[0] > 0 ? 0.03 : 0), maxX: box.maxX + (o[0] > 0 ? 0.03 : o[0] < 0 ? -0.03 : 0), minZ: box.minZ + (o[1] > 0 ? 0.03 : 0), maxZ: box.maxZ + (o[1] > 0 ? 0.03 : o[1] < 0 ? -0.03 : 0) }, chance(rng, 0.2) ? COOL : WARM, true));
    }
  };
  const litFrac = range(rng, style.litFraction[0], style.litFraction[1]);
  const hasBalconies = chance(rng, kind.balcony ?? 0);
  const hasSigns = chance(rng, style.elements.sign);
  const lod = opts.lod === "low" ? "low" : "high";
  // Types voulus : `only` prime sur `skipTypes` ; `windows: false` retire fenêtres, appuis et lumières de fenêtres ; `nightLights: false` retire `windowlight`.
  const skipSet = new Set([...(opts.skipTypes ?? []), ...(opts.windows === false ? ["window", "sill", "windowlight", "shutter"] : []), ...(opts.nightLights === false ? ["windowlight"] : [])]);
  const want = (type) => (opts.only ? opts.only.includes(type) && !(type === "windowlight" && opts.nightLights === false) && !(opts.windows === false && (type === "window" || type === "sill" || type === "windowlight" || type === "shutter")) : !skipSet.has(type));
  // Grille de la texture de fenêtres de Fidel (`texGrid` = pas en mètres, 4 dans `mesh.js`) : alignée sur le MONDE, phase 0
  // (UV = coordonnée / 32 + (seed % 8) / 8 sur 8 cases : les limites de cases tombent sur les multiples de 4 m). Les pilastres s'y posent.
  const grid = opts.texGrid > 0 ? opts.texGrid : 0;
  const gridRng = mulberry32(hashSeed(b.seed ?? 0, "grid"));
  // Porte imposée (centre en coordonnées monde) : le côté de rue est alors celui du mur le plus proche.

  const details = [];

  b.tiers.forEach((tier, ti) => {
    const floors = Math.max(1, Math.round((tier.y1 - tier.y0) / FLOOR_HEIGHT));
    for (const side of SIDE_IDS) {
      const fr = frame(tier, b.cx, b.cz, side);
      const nb = Math.max(1, Math.round(fr.len / range(rng, kind.bay[0], kind.bay[1])));
      const pitch = fr.len / nb;
      const ratio = range(rng, kind.winRatio[0], kind.winRatio[1]);
      const isFront = ti === 0 && side === front;
      let doorBay = isFront ? Math.floor(rng() * nb) : -1;
      let doorU = null;
      if (isFront && doorAt) {
        const { t } = SIDES[side];
        doorU = Math.min(fr.len - 0.8, Math.max(0.8, (doorAt.x - fr.sx) * t[0] + (doorAt.z - fr.sz) * t[1]));
        doorBay = Math.min(nb - 1, Math.floor(doorU / pitch));
      }

      // Pilastres entre les travées (ou sur la grille de la texture de Fidel si `texGrid`).
      if (kind.pilaster > 0 && lod !== "low" && chance(rng, kind.pilaster) && want("pilaster")) {
        if (grid) {
          const { t, n } = SIDES[side];
          const along = t[0] !== 0 ? 0 : 1; // axe monde le long du mur : 0 = x, 1 = z
          const origin = along === 0 ? fr.sx : fr.sz, dir = t[along];
          const step = 1 + Math.floor(gridRng() * 3), first = Math.floor(gridRng() * step);
          const y0p = isFront ? tier.y0 + 4.2 : tier.y0; // au-dessus des enseignes de rez-de-chaussée côté rue
          const lo = Math.min(origin, origin + dir * fr.len), hi = Math.max(origin, origin + dir * fr.len);
          let k = 0;
          for (let w = Math.ceil((lo + 0.6) / grid) * grid; w <= hi - 0.6; w += grid, k++) {
            if ((k - first) % step !== 0) continue;
            const u = (w - origin) * dir;
            details.push(det("pilaster", wallBox(fr, side, u - 0.2, u + 0.2, y0p, tier.y1, 0, 0.25), trim));
          }
          void n;
        } else for (let i = 0; i <= nb; i++) {
          const u = i * pitch;
          details.push(det("pilaster", wallBox(fr, side, Math.max(0, u - 0.2), Math.min(fr.len, u + 0.2), tier.y0, tier.y1, 0, 0.25), trim));
        }
      }
      // Fenêtres, éventuellement groupées en bandeaux (`kind.group` travées par fenêtre ; ×3 en détail bas).
      const group = (kind.group ?? 1) * (lod === "low" ? 3 : 1);
      for (let f = 0; f < floors; f++) {
        if (kind.winFloors === "top" && f !== floors - 1) continue;
        const ground = ti === 0 && f === 0;
        const y0 = tier.y0 + f * FLOOR_HEIGHT + kind.sill;
        for (let i = 0; i < nb; i += group) {
          const n = Math.min(group, nb - i);
          if (ground && (kind.ground === "shop" || kind.ground === "loading") && (side === front || kind.ground === "loading")) continue;
          if (ground && isFront && doorBay >= i && doorBay < i + n) continue;
          const uc = (i + n / 2) * pitch, w = (n - 1) * pitch + pitch * ratio;
          const isLit = chance(rng, litFrac);
          if (!want("window") && !want("windowlight") && !want("sill")) { if (isLit) rng(); continue; } // tirages conservés, boîtes non construites
          pushGlass("window", wallBox(fr, side, uc - w / 2, uc + w / 2, y0, y0 + kind.winH, 0, 0.06), isLit);
          if (hasShutters && want("shutter") && !(ground && isFront && doorBay >= i && doorBay < i + n)) {
            const sw = Math.min(0.55, w * 0.3), col = shutterList[Math.floor(shutRng() * shutterList.length)];
            details.push(det("shutter", wallBox(fr, side, uc - w / 2 - sw - 0.04, uc - w / 2 - 0.04, y0, y0 + kind.winH, 0, 0.07), col));
            details.push(det("shutter", wallBox(fr, side, uc + w / 2 + 0.04, uc + w / 2 + sw + 0.04, y0, y0 + kind.winH, 0, 0.07), col));
          }
          if (kind.sill > 0 && !ground && lod !== "low" && group === 1) details.push(det("sill", wallBox(fr, side, uc - w / 2 - 0.1, uc + w / 2 + 0.1, y0 - 0.12, y0, 0, 0.18), trim));
        }
      }
      // Corniche en haut de chaque tier.
      if (kind.cornice > 0 && !(b.roof && ti === b.tiers.length - 1)) {
        details.push(det("cornice", wallBox(fr, side, -0.3, fr.len + 0.3, tier.y1 - 0.4, tier.y1, 0, kind.cornice), trim));
      }
      // Socle.
      if (ti === 0) details.push(det("plinth", wallBox(fr, side, 0, fr.len, tier.y0, tier.y0 + 0.7, 0, 0.12), trimList[trimList.length - 1]));

      // Rez-de-chaussée de la façade côté rue.
      if (isFront) {
        const gy = tier.y0;
        if (kind.ground === "shop") {
          for (let i = 0; i < nb; i++) {
            const uc = (i + 0.5) * pitch;
            if (i === doorBay) { const du = doorU ?? uc; details.push(det("door", wallBox(fr, side, du - 0.6, du + 0.6, gy, gy + 2.3, 0, 0.1), pick(rng, doorList))); continue; }
            pushGlass("shopfront", wallBox(fr, side, uc - pitch * 0.43, uc + pitch * 0.43, gy + 0.3, gy + 2.7, 0, 0.08), chance(rng, 0.7));
            if (chance(rng, style.elements.awning)) details.push(det("awning", wallBox(fr, side, uc - pitch * 0.45, uc + pitch * 0.45, gy + 2.8, gy + 3.05, 0, 1.4), pick(rng, awningList)));
          }
          if (hasSigns) {
            const sw = Math.min(fr.len * 0.6, 8), u0 = fr.len / 2 - sw / 2;
            const neon = night ? pick(rng, night.neon) : pick(rng, style.trim);
            details.push(det("sign", wallBox(fr, side, u0, u0 + sw, gy + 3.1, gy + 3.9, 0, 0.2), trim));
            details.push(det("windowlight", wallBox(fr, side, u0 + 0.15, u0 + sw - 0.15, gy + 3.25, gy + 3.75, 0.2, 0.23), neon, true));
          }
        } else if (kind.ground === "door") {
          const uc = doorU ?? (doorBay + 0.5) * pitch;
          details.push(det("door", wallBox(fr, side, uc - 0.55, uc + 0.55, gy, gy + 2.2, 0, 0.1), pick(rng, doorList)));
          if (chance(rng, kind.porch ?? 0)) details.push(det("porch", wallBox(fr, side, uc - 1.4, uc + 1.4, gy + 2.45, gy + 2.65, 0, 1.5), pick(rng, roofList)));
        }
      }
      if (ti === 0 && kind.ground === "loading" && side !== front && chance(rng, 0.6)) {
        const uc = rng() * (fr.len - 6) + 3;
        details.push(det("loadingdoor", wallBox(fr, side, uc - 1.8, uc + 1.8, tier.y0, tier.y0 + 3.6, 0, 0.12), pick(rng, accentList)));
      }
      // Balcons : étages au-dessus du rez-de-chaussée, côté rue (et côté opposé une fois sur deux).
      if (hasBalconies && ti === 0 && floors > 1 && (side === front || (side === opposite(front) && chance(rng, 0.5)))) {
        const step = chance(rng, 0.5) ? 1 : 2;
        for (let f = 1; f < floors; f++) {
          for (let i = f % 2 === 0 ? 0 : step - 1; i < nb; i += step) {
            const uc = (i + 0.5) * pitch, w = Math.min(pitch * 0.75, 3.2), y = tier.y0 + f * FLOOR_HEIGHT;
            details.push(det("balcony", wallBox(fr, side, uc - w / 2, uc + w / 2, y, y + 0.16, 0, 1.2), trim));
            details.push(det("rail", wallBox(fr, side, uc - w / 2, uc + w / 2, y + 0.16, y + 1.05, 1.12, 1.18), trim));
          }
        }
      }
    }
  });
  const rooftop = rooftopItems(b, rng, style, kind, trim, details, pal);
  // Filtres de types (appliqués APRÈS le tirage : le résultat des autres types ne change pas). `only` prime sur `skipTypes`.
  const keepD = (d) => want(d.type);
  const keepR = (r) => want(r.type);
  return { details: details.filter(keepD), rooftop: rooftop.filter(keepR), front };
}

function opposite(s) { return { "+z": "-z", "-z": "+z", "+x": "-x", "-x": "+x" }[s]; }

function rooftopItems(b, rng, style, kind, trim, details, pal) {
  const top = b.tiers[b.tiers.length - 1];
  const y = top.y1;
  const items = [];
  if (b.roof) { // toit incliné : cheminée seulement
    if (chance(rng, kind.chimney ?? 0) && b.roof.type !== "shed") {
      const along = b.roof.axis === "x";
      const ox = along ? (rng() - 0.5) * top.w * 0.5 : (rng() > 0.5 ? 1 : -1) * top.w * 0.15;
      const oz = along ? (rng() > 0.5 ? 1 : -1) * top.d * 0.15 : (rng() - 0.5) * top.d * 0.5;
      const x = b.cx + ox, z = b.cz + oz;
      const half = along ? top.d / 2 : top.w / 2, off = along ? Math.abs(oz) : Math.abs(ox);
      const roofY = y + b.roof.h * Math.max(0, 1 - off / half);
      details.push(det("chimney", { minX: x - 0.3, maxX: x + 0.3, minY: y, maxY: roofY + 0.9, minZ: z - 0.3, maxZ: z + 0.3, side: "+z" }, (pal ? pal.accent : style.trim[1]) ?? trim));
    }
    return items;
  }
  const margin = 1.2;
  // Parapet sur le pourtour (sauf si la corniche en tient lieu).
  if (chance(rng, style.elements.parapet)) {
    const hh = 0.8;
    for (const side of SIDE_IDS) {
      const fr = frame(top, b.cx, b.cz, side);
      details.push(det("parapet", wallBox(fr, side, 0, fr.len, y, y + hh, -0.25, 0), trim));
    }
  }
  const area = top.w * top.d;
  const fits = (x, z, w, d) => items.every((o) => Math.abs(o.x - x) >= (o.w + w) / 2 + 0.3 || Math.abs(o.z - z) >= (o.d + d) / 2 + 0.3);
  const place = (type, w, d, h) => {
    for (let k = 0; k < 8; k++) {
      const x = b.cx + (rng() - 0.5) * Math.max(0, top.w - w - 2 * margin);
      const z = b.cz + (rng() - 0.5) * Math.max(0, top.d - d - 2 * margin);
      if (top.w < w + 2 * margin || top.d < d + 2 * margin) return;
      if (fits(x, z, w, d)) { items.push({ type, x, y, z, w, d, h }); return; }
    }
  };
  if (top.w > 6 && top.d > 6) {
    for (let i = 0, n = Math.round(area * (kind.acDensity ?? 0.003)); i < n; i++) place("ac", range(rng, 1.2, 2.2), range(rng, 1, 1.8), range(rng, 0.8, 1.4));
    if (chance(rng, style.elements.tank)) place("tank", 2.2, 2.2, 3);
    if (chance(rng, style.elements.antenna)) place("antenna", 0.25, 0.25, range(rng, 3, 8));
    if (chance(rng, 0.5) && b.floors > 3) place("stairs", 3, 2.5, 2.6);
    if (chance(rng, kind.vents ?? 0)) for (let i = 0; i < 3; i++) place("vent", 1, 1, 0.9);
    if (chance(rng, kind.stack ?? 0)) place("stack", 1.6, 1.6, range(rng, 8, 14));
  }
  return items;
}
