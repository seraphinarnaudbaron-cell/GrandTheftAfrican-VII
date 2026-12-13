// Horloge de jeu : temps réel vs temps de jeu (affecté par timeScale).
// timeScale sert au bullet time (Michael), au ralenti de conduite (Franklin),
// et au léger ralentissement des roues d'armes / de personnages.

export class Clock {
  /** @param {{maxDt?: number}} opts maxDt : plafond du dt réel en secondes (onglet en pause, lag). */
  constructor({ maxDt = 0.1 } = {}) {
    this.maxDt = maxDt;
    this.timeScale = 1;
    this.time = 0;      // secondes de jeu écoulées (somme des dt mis à l'échelle)
    this.realTime = 0;  // secondes réelles écoulées (dt plafonné)
    this.frame = 0;
    this.realDt = 0;    // dernier dt réel plafonné
    this.dt = 0;        // dernier dt de jeu (realDt * timeScale)
  }

  setTimeScale(value) {
    this.timeScale = Math.max(0, Number.isFinite(value) ? value : 1);
  }

  /** Avance l'horloge de `rawDt` secondes réelles. Renvoie le dt de jeu (0 en pause : `time` ne bouge pas). */
  tick(rawDt, paused = false) {
    const realDt = Math.min(Math.max(rawDt, 0), this.maxDt);
    this.realDt = realDt;
    this.dt = paused ? 0 : realDt * this.timeScale;
    this.realTime += realDt;
    this.time += this.dt;
    this.frame++;
    return this.dt;
  }
}
