// Budget de simulation : mesure le temps de frame et dit aux modules combien d'entités
// (PNJ, voitures, particules...) ils peuvent se permettre. Point critique dans un navigateur.
//
// Usage côté module :  const n = game.budget.allow(desiredCount, { min: 5 });

export class SimBudget {
  /** @param {{targetMs?: number, smoothing?: number}} opts targetMs : durée de frame visée (16.7 = 60 fps) */
  constructor({ targetMs = 1000 / 60, smoothing = 0.05, now = () => Date.now() } = {}) {
    this._nowFn = now;
    this._frameStart = now();
    this.targetMs = targetMs;
    this.smoothing = smoothing;
    this.avgFrameMs = targetMs;
    this._scale = 1;
  }

  /** Appelé par la boucle à chaque frame avec la durée réelle de la frame, en ms. */
  record(frameMs) {
    if (!(frameMs > 0)) return;
    const clamped = Math.min(frameMs, 250); // ignore les gros hoquets (changement d'onglet)
    this.avgFrameMs += (clamped - this.avgFrameMs) * this.smoothing;
    // Si on dépasse la cible, on réduit ; sinon on remonte doucement.
    const ratio = this.targetMs / this.avgFrameMs;
    const target = Math.min(1, Math.max(0.25, ratio));
    this._scale += (target - this._scale) * 0.1;
    if (this._scale > 0.995) this._scale = 1; // converge asymptotiquement vers 1 : sans recalage, allow(400) renvoyait 399 à cadence parfaite
  }

  /** Appelé par le noyau au début de chaque frame. */
  beginFrame() { this._frameStart = this._nowFn(); }

  /** Millisecondes écoulées depuis le début de la frame courante. */
  get frameElapsedMs() { return this._nowFn() - this._frameStart; }

  /**
   * Temps restant dans la frame courante avant de dépasser la cible (peut être négatif).
   * Pour les tâches découpées (chargement progressif, construction de chunks) :
   *   while (queue.length && game.budget.msLeft() > 2) doNextJob();
   */
  msLeft() { return this.targetMs - this.frameElapsedMs; }

  /** Facteur global entre 0.25 (machine à la peine) et 1 (tout va bien). */
  get scale() { return this._scale; }

  /** FPS moyen estimé. */
  get fps() { return 1000 / this.avgFrameMs; }

  /** Nombre d'entités autorisé : `desired` réduit selon la charge, jamais sous `min`, jamais au-dessus de `desired`. */
  allow(desired, { min = 0 } = {}) {
    return Math.min(desired, Math.max(min, Math.round(desired * this._scale)));
  }
}
