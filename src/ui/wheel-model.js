// Modèle de la roue d'armes (Kira) : logique pure, sans DOM, testable sous Node.
// Contrat : `player:wheel { down }` (Cleo : maintenir Tab / LB) ouvre et ferme la roue ; au relâchement on émet
// `weapon:select-request { weaponId }` (Iris). Les armes possédées viennent de `game.combat.list()`.
// Sélection : curseur virtuel déplacé par la souris (verrouillée ou non) ou le stick droit, molette, chiffres 1-9, clic.

export const WHEEL_CONFIG = {
  gain: 1 / 160,      // déplacement du curseur (rayon 1 = bord) par pixel ou unité de stick
  deadZone: 0.35,     // en dessous : on garde la sélection courante
};

const TAU = Math.PI * 2;

/** Angle d'un élément sur la roue : le premier est en haut, puis dans le sens horaire (0 = droite, y vers le bas). */
export const itemAngle = (i, n) => -Math.PI / 2 + (i * TAU) / Math.max(1, n);

/** Élément visé par un curseur (x droite, y bas, rayon 1 = bord) ; -1 dans la zone morte. */
export function itemAt(x, y, n, deadZone = WHEEL_CONFIG.deadZone) {
  if (n <= 0 || Math.hypot(x, y) < deadZone) return -1;
  let a = Math.atan2(y, x) + Math.PI / 2;            // 0 = haut, sens horaire
  a = ((a % TAU) + TAU) % TAU;
  return Math.round(a / (TAU / n)) % n;
}

export function createWheelModel(config = WHEEL_CONFIG) {
  const view = { open: false, items: [], selected: -1, label: "" };
  let items = [];       // [{ weaponId, name, ammo }]
  let current = null;   // weaponId en main à l'ouverture
  let selected = -1;
  let cx = 0, cy = 0;
  let open = false;

  function refresh() {
    view.open = open;
    view.items = items.map((it, i) => ({ weaponId: it.weaponId, name: it.name, ammo: it.ammo, current: it.weaponId === current, selected: i === selected, angle: itemAngle(i, items.length) }));
    view.selected = selected;
    view.label = selected >= 0 && items[selected] ? items[selected].name : "";
  }

  /** `list` : [{ weaponId, name, ammo }] dans l'ordre d'affichage. Renvoie false s'il n'y a rien à montrer. */
  function openWheel(list, currentId) {
    items = (list || []).filter((it) => it && it.weaponId);
    if (!items.length) { open = false; refresh(); return false; }
    current = currentId || null;
    selected = Math.max(0, items.findIndex((it) => it.weaponId === current));
    cx = cy = 0;
    open = true;
    refresh();
    return true;
  }

  function move(dx, dy) {
    if (!open || !isFinite(dx) || !isFinite(dy)) return;
    cx += dx * config.gain; cy += dy * config.gain;
    const len = Math.hypot(cx, cy);
    if (len > 1) { cx /= len; cy /= len; }
    const i = itemAt(cx, cy, items.length, config.deadZone);
    if (i >= 0) selected = i;
    refresh();
  }

  function scroll(dir) {
    if (!open || !items.length || !dir) return;
    selected = (selected + (dir > 0 ? 1 : -1) + items.length) % items.length;
    refresh();
  }

  function choose(i) {
    if (!open || !(i >= 0 && i < items.length)) return;
    selected = i;
    refresh();
  }

  /** Ferme la roue. Renvoie l'arme à demander à Iris, ou null (rien de choisi ou arme déjà en main). */
  function close() {
    if (!open) return null;
    const pick = items[selected];
    open = false;
    items = []; selected = -1;
    refresh();
    return pick && pick.weaponId !== current ? pick.weaponId : null;
  }

  /** Ferme sans rien demander (mort, cinématique, pause). */
  function cancel() { if (open) { open = false; items = []; selected = -1; refresh(); } }

  return { view, open: openWheel, move, scroll, choose, close, cancel, get isOpen() { return open; } };
}
