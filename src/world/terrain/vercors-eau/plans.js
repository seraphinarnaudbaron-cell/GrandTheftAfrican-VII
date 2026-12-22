// Plans d'eau du Vercors (Soren). Module PUR : niveau et emprise des mares et retenues de la fenêtre (BD TOPO, IGN).

function inside(ring, x, z) {
  let dans = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, az] = ring[i], [bx, bz] = ring[j];
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) dans = !dans;
  }
  return dans;
}

/** Niveau plat d'un plan d'eau : médiane du sol nu sur son contour, +8 cm (le RGE ALTI aplatit déjà l'eau). */
export function pondLevel(ring, bareHeight) {
  const ys = ring.map(([x, z]) => bareHeight(x, z)).sort((a, b) => a - b);
  return ys[Math.floor(ys.length / 2)] + 0.08;
}

/** `{ list, levelAt }` : `levelAt(x, z)` renvoie le niveau si le point est sous l'eau (dans le contour, sol plus bas que la surface), sinon null. */
export function createPonds(plans, bareHeight) {
  const list = plans.map((p) => ({ nature: p.nature, rings: p.anneaux.map((r) => r.slice(0, -1)) })) // un anneau BD TOPO répète son premier point
    .filter((p) => p.rings[0].length >= 3).map((p) => ({ ...p, level: pondLevel(p.rings[0], bareHeight) }));
  const levelAt = (x, z) => {
    for (const p of list) if (inside(p.rings[0], x, z) && !p.rings.slice(1).some((h) => inside(h, x, z)) && bareHeight(x, z) < p.level) return p.level;
    return null;
  };
  return { list, levelAt };
}
