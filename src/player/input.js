// Entrées du joueur (clavier / souris / manette). La logique est indépendante du DOM : les tests
// injectent les événements à la main (keyDown, keyUp, addLook, setGamepad), le navigateur passe par attach()
// (clavier, souris) et par le sondage de manette fait dans index.js (gamepad.js).
//
// On utilise event.code (position PHYSIQUE de la touche) : « KeyW » est la touche en haut à gauche
// du bloc de lettres, donc Z sur un clavier AZERTY. ZQSD et WASD marchent donc tous les deux.

// Un code « A+B » est un ACCORD : l'action est active quand toutes ses parties sont enfoncées (ex. « Pad10+Pad11 »).
// Les codes « Pad<n> » sont les boutons de manette (voir gamepad.js) : A=0 B=1 X=2 Y=3 LB=4 RB=5 LT=6 RT=7 L3=10.
// Le déplacement et la direction passent par les sticks (move()), l'accélérateur et le frein par les gâchettes (trigger()).
export const DEFAULT_BINDINGS = {
  forward: ["KeyW", "ArrowUp"],
  back: ["KeyS", "ArrowDown"],
  left: ["KeyA", "ArrowLeft"],
  right: ["KeyD", "ArrowRight"],
  sprint: ["ShiftLeft", "ShiftRight", "Pad5", "Pad10"],  // RB ou clic du stick gauche
  crouch: ["KeyC", "ControlLeft", "Pad1"],               // B
  jump: ["Space", "Pad0"],                               // A
  interact: ["KeyF", "KeyE", "Pad3"],                    // Y (monter / descendre de véhicule)
  aim: ["Mouse2", "Pad6"],   // clic droit, LT
  fire: ["Mouse0", "Pad7"],  // clic gauche, RT
  handbrake: ["Space", "Pad1"],                          // B en voiture
  cover: ["KeyQ"],                                       // abri (à pied) : Q, bascule ; pas de bouton de manette (RB sert au sprint)
  reload: ["KeyR", "Pad2"],                              // recharger (à pied) : R, X
  radioNext: ["KeyR", "Pad15"],                          // radio (en voiture) : R / croix droite = suivante
  radioPrev: ["KeyQ", "Pad14"],                          // Q / croix gauche = précédente
  radioOff: ["KeyT", "Pad13"],                           // T / croix bas = éteindre
  lights: ["KeyL", "Pad2"],                              // phares (en voiture) : L, X
  siren: ["KeyK"],                                       // sirène (en voiture) : K
  sirenPad: ["Pad10"],                                   // sirène à la manette : clic du stick gauche, au relâchement (L3 + R3 = capacité spéciale)
  horn: ["KeyH", "Pad11"],                               // klaxon : H, R3
  wheel: ["Tab", "Pad4"],                                // roue d'armes (maintenue) : Tab, LB
  special: ["KeyV", "Pad10+Pad11"],                      // capacité spéciale : V, L3 + R3 ensemble (accord « + »)
  characterWheel: ["AltLeft", "Pad8"],                   // roue des personnages (maintenue) : Alt gauche, Retour
  characterNext: ["KeyN"],                               // personnage suivant, sans interface : N
  dpadUp: ["Pad12"],
  dpadDown: ["Pad13"],
  dpadLeft: ["Pad14"],
  dpadRight: ["Pad15"],
};

const NO_PAD = { move: { x: 0, z: 0 }, look: { x: 0, y: 0 }, lt: 0, rt: 0 };

export function createInput(bindings = DEFAULT_BINDINGS) {
  const map = {};
  const compiled = {}; // action -> [[parties de l'accord]…] : découpé une fois (construction, rebind), pas à chaque lecture
  const compile = (codes) => codes.map((c) => c.split("+"));
  for (const [action, codes] of Object.entries(bindings)) { map[action] = [...codes]; compiled[action] = compile(codes); }

  const held = new Set();
  const pressedNow = new Set();
  const releasedNow = new Set();
  let lookX = 0;
  let lookY = 0;
  let locked = false;
  let pad = NO_PAD;
  // Entrée tactile (#508) : même forme que la manette. Ses codes « Touch<n> » valent les boutons « Pad<n> ».
  let touch = NO_PAD;
  let padCodes = new Set();
  let touchCodes = new Set();
  const touchTap = new Set(); // appuis tactiles de cette image : un tapotement plus court qu'une image compte quand même (#343)
  const clamp1 = (v) => Math.max(-1, Math.min(1, v));
  /** Stick fusionné (manette + tactile), chaque axe borné à [-1, 1]. */
  const merged = (key, b) => (touch === NO_PAD ? pad[key] : { x: clamp1(pad[key].x + touch[key].x), [b]: clamp1(pad[key][b] + touch[key][b]) });

  const isPad = (k) => k.charCodeAt(0) === 80 && k.startsWith("Pad"); // « Pad<n> » : bouton de manette
  /**
   * Touche enfoncée pour cette image ? Une touche (clavier, souris) pressée PUIS relâchée avant la lecture (appui plus court
   * qu'une image : machine lente, Issue #343) compte comme enfoncée pour cette seule image : sans cela elle disparaîtrait avant
   * d'avoir été vue, et ni `pressed()` ni `down()` ne la verraient. `pressedNow` est vidé à chaque fin d'image.
   */
  const isHeld = (k) => held.has(k) || (pressedNow.has(k) && (!isPad(k) || touchTap.has(k))); // manette : lue une fois par image, rien à rattraper
  /** Tous les boutons de l'accord sont enfoncés ? (`usePad` faux : un accord qui contient un bouton de manette ne compte pas) */
  const allHeld = (ps, usePad) => {
    for (let j = 0; j < ps.length; j++) if (!isHeld(ps[j]) || (!usePad && isPad(ps[j]))) return false;
    return true;
  };
  /** Front montant d'un code ou d'un accord : l'accord vient d'être complété par une pression de cette frame. */
  const edgeNow = (ps, usePad) => {
    if (!allHeld(ps, usePad)) return false;
    for (let j = 0; j < ps.length; j++) if (pressedNow.has(ps[j])) return true;
    return false;
  };
  const edgeReleased = (ps, usePad) => {
    let any = false;
    for (let j = 0; j < ps.length; j++) {
      const k = ps[j];
      if (!usePad && isPad(k)) return false;
      if (releasedNow.has(k)) any = true; else if (!held.has(k)) return false;
    }
    return any;
  };

  /** Un bouton « Pad<n> » est enfoncé tant que la manette OU le tactile le tient : l'un ne relâche jamais l'autre. */
  const syncButtons = () => {
    for (const c of [...held]) if (isPad(c) && !padCodes.has(c) && !touchCodes.has(c)) { held.delete(c); releasedNow.add(c); }
    for (const set of [padCodes, touchCodes]) for (const c of set) if (!held.has(c)) { held.add(c); pressedNow.add(c); }
  };

  const input = {
    bindings: map,

    keyDown(code) {
      if (!held.has(code)) { held.add(code); pressedNow.add(code); }
    },
    keyUp(code) {
      if (held.delete(code)) releasedNow.add(code);
      if (locked) pressedNow.delete(code); // appui bref pendant un verrou : rien ne doit rester au déverrouillage
    },
    mouseButton(button, isDown) {
      const code = "Mouse" + button;
      if (isDown) input.keyDown(code); else input.keyUp(code);
    },
    addLook(dx, dy) { lookX += dx; lookY += dy; },

    /**
     * Verrou (cinématique, menu, transition de personnage) : plus aucune action n'est vue comme active.
     * Les touches physiquement enfoncées restent suivies (le navigateur n'envoie pas de nouveau keydown pour une touche
     * maintenue) : une touche relâchée pendant le verrou est bien relâchée, une touche toujours tenue repart au déverrouillage.
     */
    setLocked(value) {
      locked = !!value;
      if (locked) { touchTap.clear(); pressedNow.clear(); releasedNow.clear(); lookX = 0; lookY = 0; }
    },
    get locked() { return locked; },

    /**
     * Action maintenue ? `{ pad: false }` ignore les boutons de manette (en voiture, RT sert d'accélérateur
     * et ne doit pas tirer).
     */
    down(action, opts) {
      if (locked) return false;
      const list = compiled[action];
      if (!list) return false;
      const usePad = !opts || opts.pad !== false;
      for (let i = 0; i < list.length; i++) if (allHeld(list[i], usePad)) return true;
      return false;
    },
    /** Action pressée depuis la dernière fin de frame ? (front montant) ; `{ pad: false }` ignore la manette. */
    pressed(action, opts) {
      if (locked) return false;
      const list = compiled[action];
      if (!list) return false;
      const usePad = !opts || opts.pad !== false;
      for (let i = 0; i < list.length; i++) if (edgeNow(list[i], usePad)) return true;
      return false;
    },
    released(action, opts) {
      const list = compiled[action];
      if (!list) return false;
      const usePad = !opts || opts.pad !== false;
      for (let i = 0; i < list.length; i++) if (edgeReleased(list[i], usePad)) return true;
      return false;
    },

    axis(negative, positive) { return (input.down(positive) ? 1 : 0) - (input.down(negative) ? 1 : 0); },

    /** Direction de déplacement dans le repère de l'écran : x = droite, z = avant, norme <= 1 (clavier + stick gauche). */
    move() {
      const m = locked ? NO_PAD.move : merged("move", "z");
      let x = input.axis("left", "right") + m.x;
      let z = input.axis("back", "forward") + m.z;
      const len = Math.hypot(x, z);
      if (len > 1) { x /= len; z /= len; }
      return { x, z };
    },

    /**
     * Met à jour l'état de la manette (résultat de readGamepad(), ou null si elle est débranchée).
     * Les boutons deviennent des touches « Pad<n> » avec fronts montants et descendants.
     */
    setGamepad(state) {
      padCodes = new Set(state ? state.codes.filter(isPad) : []);
      syncButtons();
      pad = state ? { move: state.move, look: state.look, lt: state.lt, rt: state.rt } : NO_PAD;
    },
    /**
     * État tactile : { move:{x,z}, look:{x,y}, lt, rt, codes:["Touch<n>"] } (numéros des boutons « Pad<n> »), ou null sans doigt.
     * Fusionné avec le clavier et la manette ; `{ pad: false }` l'ignore comme la manette.
     */
    setTouch(state) {
      const next = new Set();
      for (const c of (state && state.codes) || []) if (c.startsWith("Touch")) next.add("Pad" + c.slice(5));
      for (const c of next) if (!touchCodes.has(c) && !held.has(c)) touchTap.add(c);
      touchCodes = next;
      syncButtons();
      touch = state ? { move: state.move || NO_PAD.move, look: state.look || NO_PAD.look, lt: state.lt || 0, rt: state.rt || 0 } : NO_PAD;
    },
    get hasGamepad() { return pad !== NO_PAD; },
    /** Stick gauche seul : { x, z } (pour la direction d'un véhicule, sans le clavier). */
    stick() { return locked ? NO_PAD.move : merged("move", "z"); },
    /** Gâchette analogique 0..1 ("left" = frein, "right" = accélérateur). */
    trigger(side) { const k = side === "left" ? "lt" : "rt"; return locked ? 0 : Math.max(pad[k], touch[k]); },
    /** Stick droit : { x, y } dans [-1, 1], y vers le bas. Vitesse de rotation, à multiplier par dt. */
    lookStick() { return locked ? NO_PAD.look : merged("look", "y"); },

    /** Rotation de caméra accumulée depuis le dernier appel (pixels de souris). */
    consumeLook() {
      const look = { dx: lookX, dy: lookY };
      lookX = 0; lookY = 0;
      return look;
    },

    /** À appeler une fois par frame, après lecture des fronts. */
    endFrame() { touchTap.clear(); pressedNow.clear(); releasedNow.clear(); },

    releaseAll() { held.clear(); pressedNow.clear(); releasedNow.clear(); lookX = 0; lookY = 0; pad = NO_PAD; touch = NO_PAD; padCodes = new Set(); touchCodes = new Set(); touchTap.clear(); },

    /** Remplace les touches d'une action (ex. rebind("jump", ["KeyJ"])). */
    rebind(action, codes) { map[action] = [...codes]; compiled[action] = compile(map[action]); },

    /**
     * Branche les écouteurs navigateur. Renvoie une fonction de détachement.
     * options.mouseLook : lit la souris verrouillée (pointer lock) et la convertit en rotation de caméra.
     * options.lockTarget : élément sur lequel un clic demande le pointer lock (le canvas de Boris).
     */
    attach(win = globalThis, { mouseLook = false, lockTarget = null } = {}) {
      const doc = win.document;
      const typing = (e) => {
        const t = e.target;
        return t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable);
      };
      const onKeyDown = (e) => {
        if (typing(e)) return;
        if (e.code === "Space" || e.code === "Tab" || e.code.startsWith("Arrow") || e.code === "AltLeft") e.preventDefault(); // pas de défilement, de changement de focus ni de menu du navigateur
        if (!e.repeat) input.keyDown(e.code);
      };
      const onKeyUp = (e) => { if (e.code === "AltLeft" && !typing(e)) e.preventDefault(); input.keyUp(e.code); };
      const onMouseDown = (e) => input.mouseButton(e.button, true);
      const onMouseUp = (e) => input.mouseButton(e.button, false);
      const onMouseMove = (e) => {
        if (mouseLook && doc && doc.pointerLockElement) input.addLook(e.movementX || 0, e.movementY || 0);
      };
      const onBlur = () => input.releaseAll(); // évite une touche « coincée » quand l'onglet perd le focus
      const onContext = (e) => { if (doc && doc.pointerLockElement) e.preventDefault(); };
      const onClick = () => {
        if (mouseLook && lockTarget && doc.pointerLockElement !== lockTarget) lockTarget.requestPointerLock?.();
      };

      win.addEventListener("keydown", onKeyDown);
      win.addEventListener("keyup", onKeyUp);
      win.addEventListener("mousedown", onMouseDown);
      win.addEventListener("mouseup", onMouseUp);
      win.addEventListener("mousemove", onMouseMove);
      win.addEventListener("blur", onBlur);
      win.addEventListener("contextmenu", onContext);
      win.addEventListener("click", onClick);
      return () => {
        win.removeEventListener("keydown", onKeyDown);
        win.removeEventListener("keyup", onKeyUp);
        win.removeEventListener("mousedown", onMouseDown);
        win.removeEventListener("mouseup", onMouseUp);
        win.removeEventListener("mousemove", onMouseMove);
        win.removeEventListener("blur", onBlur);
        win.removeEventListener("contextmenu", onContext);
        win.removeEventListener("click", onClick);
      };
    },
  };
  return input;
}
