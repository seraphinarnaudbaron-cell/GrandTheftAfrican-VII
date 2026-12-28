// Effets sonores de Rémi (#745). Module à part : aucun fichier de Leo n'est modifié (accord dans claude/leo.md, 2026-12-27).
// Rotor d'hélicoptère de police. SYNTHÈSE DE REPLI : aucun fichier de rotor sur main ni mistral/m1 au 2026-12-27 (consigne #642 :
// préférer un son téléchargé ; à remplacer dès qu'un fichier CC0 / CC-BY crédité existe).
// Positions lues dans game.police.fleet.helicopters.list() ; sortie sur le bus « sfx » de game.audio (volume et muet de Leo respectés).

export const CFG = { maxVoix: 2, ref: 25, portee: 350, gain: 0.5, palesHz: 11 };   // maxVoix : plafond propre au module

/** Gain et panoramique d'un rotor vu de l'auditeur { x, y, z, heading } (heading : atan2(dx, dz), comme le jeu). */
export function mixRotor(auditeur, h, cfg = CFG) {
  const dx = h.x - auditeur.x, dz = h.z - auditeur.z, dy = (h.y ?? 0) - (auditeur.y ?? 0);
  const dist = Math.hypot(dx, dy, dz);
  if (!Number.isFinite(dist) || dist >= cfg.portee) return { dist, gain: 0, pan: 0 };
  const att = dist <= cfg.ref ? 1 : (cfg.ref / dist) * Math.min(1, (cfg.portee - dist) / (cfg.portee * 0.25));
  const plat = Math.hypot(dx, dz);
  // droite de l'auditeur = (-cos h, sin h)
  const pan = plat < 0.001 ? 0 : (-dx * Math.cos(auditeur.heading || 0) + dz * Math.sin(auditeur.heading || 0)) / plat;
  return { dist, gain: cfg.gain * att, pan: Math.max(-1, Math.min(1, pan)) };
}

function creerVoix(ctx, sortie) {
  const n = Math.floor(ctx.sampleRate), tampon = ctx.createBuffer(1, n, ctx.sampleRate), d = tampon.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  const bruit = ctx.createBufferSource(); bruit.buffer = tampon; bruit.loop = true;
  const filtre = ctx.createBiquadFilter(); filtre.type = "lowpass"; filtre.frequency.value = 420;
  const moteur = ctx.createOscillator(); moteur.type = "triangle"; moteur.frequency.value = 46;
  const pales = ctx.createGain(); pales.gain.value = 0.55;                 // volume haché au rythme des pales
  const lfo = ctx.createOscillator(); lfo.type = "sawtooth"; lfo.frequency.value = CFG.palesHz;
  const prof = ctx.createGain(); prof.gain.value = -0.45; lfo.connect(prof); prof.connect(pales.gain);
  const gain = ctx.createGain(); gain.gain.value = 0;
  const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
  bruit.connect(filtre); filtre.connect(pales); moteur.connect(pales); pales.connect(gain);
  if (pan) { gain.connect(pan); pan.connect(sortie); } else gain.connect(sortie);
  const sources = [bruit, moteur, lfo]; for (const s of sources) s.start();
  return {
    regler(m) { gain.gain.setTargetAtTime(m.gain, ctx.currentTime, 0.08); if (pan) pan.pan.setTargetAtTime(m.pan, ctx.currentTime, 0.08); },
    arreter() { for (const s of sources) { try { s.stop(); } catch { /* déjà arrêtée */ } } (pan || gain).disconnect(); },
  };
}

export function createEffets(game) {
  const voix = new Map();   // id d'hélicoptère -> voix
  const arreter = (id) => { voix.get(id)?.arreter(); voix.delete(id); };
  return {
    update() {
      const ctx = game.audio?.context, sfx = game.audio?.buses?.sfx;
      if (!ctx || !sfx) return;                                              // pas encore de geste du joueur
      const p = game.player?.position;
      const liste = p ? game.police?.fleet?.helicopters?.list() ?? [] : [];
      const auditeur = p && { x: p.x, y: p.y, z: p.z, heading: game.player.heading };
      const proches = liste.map((h) => ({ id: h.id, m: mixRotor(auditeur, h) })).filter((e) => e.m.gain > 0)
        .sort((a, b) => a.m.dist - b.m.dist).slice(0, CFG.maxVoix);
      for (const id of [...voix.keys()]) if (!proches.some((e) => e.id === id)) arreter(id);
      for (const { id, m } of proches) {
        if (!voix.has(id)) voix.set(id, creerVoix(ctx, sfx));
        voix.get(id).regler(game.paused ? { ...m, gain: 0 } : m);
      }
    },
    stats: () => ({ voix: voix.size }),
    dispose() { for (const id of [...voix.keys()]) arreter(id); },
  };
}

let courant = null;
export function init(game) { courant = createEffets(game); game.audioEffets = courant; return courant; }
export function update() { courant?.update(); }
