// Deux transports de même forme : { envoyer(msg, idCible?), surMessage(fn(msg, idPair)), surDepart(fn(idPair)), fermer() }.

/** Entre onglets du même navigateur (essais, sans réseau) : ?reseau=local. */
export function transportLocal(salon) {
  const id = Math.random().toString(36).slice(2);
  const canal = new BroadcastChannel(`gta-wish:${salon}`);
  let recu = () => {}, parti = () => {};
  canal.onmessage = (e) => { const d = e.data; if (!d || d.de === id || (d.a && d.a !== id)) return; if (d.fin) parti(d.de); else recu(d.m, d.de); };
  const fin = () => canal.postMessage({ de: id, fin: true });
  addEventListener('pagehide', fin);
  return { envoyer: (m, a) => canal.postMessage({ de: id, a, m }), surMessage: (f) => { recu = f; }, surDepart: (f) => { parti = f; }, fermer() { fin(); removeEventListener('pagehide', fin); canal.close(); } };
}

/** Pair à pair par Internet (WebRTC, Trystero 0.27.0, MIT) ; mise en relation par des relais publics Nostr. */
/** `relais` (facultatif, essais) : liste d'adresses de relais à la place des relais publics. */
export async function transportTrystero(salon, relais) {
  const { joinRoom } = await import('./vendor/trystero.min.js');
  // maxUsers 3 et non 2 : le joueur en trop doit pouvoir entrer pour recevoir « Partie complète » (index.js n’en accepte qu’un).
  const salle = joinRoom({ appId: 'adamaroua/GTA-wish', password: salon, maxUsers: 3, ...(relais ? { relayConfig: { urls: relais } } : {}) }, salon);
  const action = salle.makeAction('etat');
  return {
    envoyer: (m, cible) => { action.send(m, cible ? { target: cible } : undefined).catch(() => {}); },
    surMessage: (f) => { action.onMessage((m, ctx) => f(m, ctx.peerId)); },
    surDepart: (f) => { salle.onPeerLeave((ctx) => f(ctx.peerId)); },
    fermer: () => { salle.leave(); },
  };
}
