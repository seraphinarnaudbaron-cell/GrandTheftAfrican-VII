// Manette (Gamepad API) : lecture PURE d'un état de manette « standard », sans DOM, testable sous Node.
// Disposition « standard » du navigateur (Xbox / PlayStation / Switch Pro se présentent pareil) :
//   axes 0,1 = stick gauche (x, y), axes 2,3 = stick droit ; y négatif = vers le haut.
//   boutons 0..3 = A B X Y (bas, droite, gauche, haut), 4/5 = LB/RB, 6/7 = LT/RT (analogiques),
//   8/9 = Back/Start, 10/11 = clic des sticks, 12..15 = croix directionnelle.
//
// Chaque bouton devient un « code » "Pad<n>" que le module d'entrées traite comme une touche :
// les actions se remappent donc avec les mêmes fonctions que le clavier (rebind("jump", ["Pad0"])).

export const PAD = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, BACK: 8, START: 9, L3: 10, R3: 11 };

/** Seuil au-delà duquel une gâchette analogique compte comme « appuyée ». */
export const TRIGGER_PRESS = 0.5;

/**
 * Zone morte radiale : sous `deadzone` on renvoie 0 ; au-dessus, l'amplitude est remise à l'échelle
 * pour repartir de 0 (pas de saut brutal à la sortie de la zone morte). Norme du résultat <= 1.
 */
export function applyDeadzone(x, y, deadzone) {
  const len = Math.hypot(x, y);
  if (!(len > deadzone)) return { x: 0, y: 0 };
  const scaled = Math.min(1, (len - deadzone) / (1 - deadzone));
  return { x: (x / len) * scaled, y: (y / len) * scaled };
}

/** Première manette connectée de la liste de `navigator.getGamepads()` (qui peut contenir des null). */
export function pickGamepad(list) {
  if (!list) return null;
  for (let i = 0; i < list.length; i++) {
    const g = list[i];
    if (g && g.connected !== false) return g;
  }
  return null;
}

/**
 * Convertit une manette en état d'entrée.
 * @returns null si pas de manette, sinon
 *   { move:{x,z}, look:{x,y}, lt, rt, codes:string[] }
 *   - move : stick gauche, x = droite, z = avant (même convention que input.move()), norme <= 1
 *   - look : stick droit, x = droite, y = bas (comme la souris), norme <= 1
 *   - lt / rt : valeur analogique 0..1 des gâchettes (frein / accélérateur en voiture)
 *   - codes : boutons enfoncés ("Pad0"…), gâchettes comprises au-delà de TRIGGER_PRESS
 */
export function readGamepad(pad, deadzone = 0.18) {
  if (!pad) return null;
  const axes = pad.axes || [];
  const buttons = pad.buttons || [];
  const left = applyDeadzone(axes[0] || 0, axes[1] || 0, deadzone);
  const right = applyDeadzone(axes[2] || 0, axes[3] || 0, deadzone);
  const analog = (i) => {
    const b = buttons[i];
    if (!b) return 0;
    return typeof b.value === "number" ? b.value : (b.pressed ? 1 : 0);
  };
  const codes = [];
  for (let i = 0; i < buttons.length; i++) {
    const b = buttons[i];
    if (!b) continue;
    const on = (i === PAD.LT || i === PAD.RT) ? analog(i) > TRIGGER_PRESS : !!b.pressed;
    if (on) codes.push("Pad" + i);
  }
  return {
    move: { x: left.x, z: -left.y },
    look: { x: right.x, y: right.y },
    lt: analog(PAD.LT),
    rt: analog(PAD.RT),
    codes,
  };
}

/**
 * Fait vibrer la manette (si elle sait le faire). `strong` = gros moteur, `weak` = petit moteur, 0..1 ; `ms` = durée.
 * Renvoie true si une vibration a été demandée. Ne lève jamais d'erreur (navigateurs sans support).
 */
export function rumble(pad, strong, weak, ms) {
  const act = pad && (pad.vibrationActuator || (pad.hapticActuators && pad.hapticActuators[0]));
  if (!act || typeof act.playEffect !== "function") return false;
  try {
    const r = act.playEffect("dual-rumble", {
      startDelay: 0,
      duration: Math.max(0, Math.round(ms)),
      strongMagnitude: Math.max(0, Math.min(1, strong)),
      weakMagnitude: Math.max(0, Math.min(1, weak)),
    });
    if (r && typeof r.catch === "function") r.catch(() => {});
    return true;
  } catch { return false; }
}
