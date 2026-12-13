// Horloge de jeu : pure (ni DOM, ni Three.js), testable sous Node.
// Une journée de jeu = 48 minutes réelles ; 1 minute de jeu = 2 secondes réelles.

export const DAY_REAL_SECONDS = 48 * 60;              // 2880 s réelles pour 24 h de jeu
export const REAL_SECONDS_PER_GAME_HOUR = DAY_REAL_SECONDS / 24; // 120 s

export class GameClock {
  /**
   * @param {object} [opts]
   * @param {number} [opts.hours=8]  heure de départ, dans [0, 24[
   * @param {number} [opts.day=0]    compteur de jours écoulés
   */
  constructor({ hours = 8, day = 0 } = {}) {
    this.hours = 0;
    this.day = 0;
    this.set(hours, day);
  }

  /** Fixe l'heure (réduite modulo 24 ; une valeur non finie est ignorée). */
  set(hours, day = this.day) {
    if (Number.isFinite(hours)) this.hours = ((hours % 24) + 24) % 24;
    if (Number.isFinite(day)) this.day = Math.max(0, Math.floor(day));
    return this;
  }

  /**
   * Avance de `dt` secondes de jeu (le dt déjà pausé/ralenti par le noyau).
   * @returns {number} nombre de passages à minuit pendant ce pas
   */
  advance(dt) {
    if (!(dt > 0) || !Number.isFinite(dt)) return 0;
    let total = this.hours + dt / REAL_SECONDS_PER_GAME_HOUR;
    if (Math.abs(total - Math.round(total)) < 1e-9) total = Math.round(total); // dérive flottante autour d'une heure pile
    const wraps = Math.floor(total / 24);
    this.hours = total - wraps * 24;
    if (this.hours >= 24) this.hours = 0; // garde-fou flottant
    this.day += wraps;
    return wraps;
  }
}
