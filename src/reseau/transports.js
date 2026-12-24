// Deux transports de même forme : { envoyer(msg), surMessage(fn(msg, idPair)), surDepart(fn(idPair)), fermer() }.

/** Entre onglets du même navigateur (essais, sans réseau) : ?reseau=local. */
export function transportLocal(salon) {
  const id = Math.random().toString(36).slice(2);
  const canal = new BroadcastChannel(`gta-wish:${salon}`);
  let recu = () => {}, parti = () => {};
  canal.onmessage = (e) => { const d = e.data; if (!d || d.de === id) return; if (d.fin) parti(d.de); else recu(d.m, d.de); };
  const fin = () => canal.postMessage({ de: id, fin: true });
  addEventListener('pagehide', fin);
  return { envoyer: (m) => canal.postMessage({ de: id, m }), surMessage: (f) => { recu = f; }, surDepart: (f) => { parti = f; }, fermer() { fin(); removeEventListener('pagehide', fin); canal.close(); } };
}

/** Pair à pair par Internet (WebRTC, Trystero 0.27.0, MIT) ; mise en relation par des relais publics Nostr. */
/** `relais` (facultatif, essais) : liste d'adresses de relais à la place des relais publics. */
export async function transportTrystero(salon, relais) {
  const { joinRoom } = await import('./vendor/trystero.min.js');
  const salle = joinRoom({ appId: 'adamaroua/GTA-wish', password: salon, maxUsers: 2, ...(relais ? { relayConfig: { urls: relais } } : {}) }, salon);
  const action = salle.makeAction('etat');
  return {
    envoyer: (m) => { action.send(m).catch(() => {}); },
    surMessage: (f) => { action.onMessage((m, ctx) => f(m, ctx.peerId)); },
    surDepart: (f) => { salle.onPeerLeave((ctx) => f(ctx.peerId)); },
    fermer: () => { salle.leave(); },
  };
}
