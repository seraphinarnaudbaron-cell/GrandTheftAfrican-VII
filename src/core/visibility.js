// Pause automatique quand l'onglet est caché (événement `core:visibility`).
//
// watchVisibility(game, opts) écoute `visibilitychange` et :
//  - émet toujours `core:visibility` { hidden } (Leo peut couper le son, Rosa autosauvegarder...) ;
//  - si autoPause (défaut true), met le jeu en pause à la perte de visibilité et le relance au retour,
//    mais seulement s'il l'a lui-même mis en pause : une pause du joueur n'est jamais levée par ce module.
// Le DOM est injectable (`target`) pour les tests ; sans `document` (Node), la fonction ne fait rien.

export function watchVisibility(game, { target = globalThis.document, autoPause = true } = {}) {
  if (!target || typeof target.addEventListener !== "function") return () => {};

  let autoPaused = false;
  // Si quelqu'un d'autre reprend (menu, touche pause) pendant qu'on est en pause auto, on oublie notre drapeau.
  const offResume = game.on("core:resume", () => { autoPaused = false; });

  const onChange = () => {
    const hidden = target.visibilityState === "hidden";
    if (autoPause) {
      if (hidden && !game.paused) {
        game.pause();
        autoPaused = true; // après pause() : core:resume ne l'a pas encore remis à false
      } else if (!hidden && autoPaused) {
        autoPaused = false;
        game.resume();
      }
    }
    game.emit("core:visibility", { hidden });
  };

  target.addEventListener("visibilitychange", onChange);
  return () => {
    target.removeEventListener("visibilitychange", onChange);
    if (typeof offResume === "function") offResume();
  };
}
