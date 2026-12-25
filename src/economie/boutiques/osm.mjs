// Convertit un export Overpass (OpenStreetMap, licence ODbL : « © les contributeurs d'OpenStreetMap ») en points de boutique
// dans le repère du jeu (x Est, z Sud, origine = centre de la carte, comme tools/vercors_lieux.py). Milo, #582.
// Usage : node src/economie/boutiques/osm.mjs commerces.json
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

/** WGS84 (degrés) vers Lambert-93 (EPSG:2154), conique conforme de Lambert, ellipsoïde GRS80. */
export function lambert93(lon, lat) {
  const rad = Math.PI / 180, a = 6378137, e = Math.sqrt(2 / 298.257222101 - 1 / 298.257222101 ** 2);
  const m = (p) => Math.cos(p) / Math.sqrt(1 - (e * Math.sin(p)) ** 2);
  const t = (p) => Math.tan(Math.PI / 4 - p / 2) / ((1 - e * Math.sin(p)) / (1 + e * Math.sin(p))) ** (e / 2);
  const p1 = 49 * rad, p2 = 44 * rad, p0 = 46.5 * rad;
  const n = Math.log(m(p1) / m(p2)) / Math.log(t(p1) / t(p2)), F = m(p1) / (n * t(p1) ** n);
  const r = a * F * t(lat * rad) ** n, r0 = a * F * t(p0) ** n, th = n * (lon - 3) * rad;
  return [700000 + r * Math.sin(th), 6600000 + r0 - r * Math.cos(th)];
}

/** elements Overpass -> points dans la carte. Sans nom, hors carte : écartés (rien n'est inventé). `noms` renomme par identifiant OSM. */
export function convertir(elements, meta, noms = {}) {
  const [cx, cy] = meta.centreLambert93, demi = meta.tailleM / 2;
  return elements.flatMap((el) => {
    const tags = el.tags || {}, id = `${el.type}/${el.id}`, nom = noms[id] || tags.name;
    const lat = el.lat ?? el.center?.lat, lon = el.lon ?? el.center?.lon;
    if (!nom || lat === undefined || lon === undefined) return [];
    const [X, Y] = lambert93(lon, lat), x = +(X - cx).toFixed(1), z = +(cy - Y).toFixed(1);
    if (Math.abs(x) > demi || Math.abs(z) > demi) return [];
    return [{ id, nom, genre: tags.shop || tags.amenity || "?", x, z }];
  });
}

if (import.meta.url === pathToFileURL(process.argv[1] || "").href) {
  const lire = (u) => JSON.parse(readFileSync(u, "utf8"));
  const meta = lire(new URL("../../world/terrain/data/villard-5m.json", import.meta.url));
  const points = convertir(lire(process.argv[2]).elements, meta);
  writeFileSync(new URL("./commerces-vercors.json", import.meta.url), JSON.stringify({ source: "© les contributeurs d'OpenStreetMap, ODbL", points }, null, 1));
  console.log(`${points.length} commerces écrits`);
}
