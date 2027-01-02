// Chef : ajouts « au point de vue » (mobilier, détails) des vérificateurs de Villard. Un fichier par agent.
import { atelier, outils } from '../../../art/buildings/vercors-reperes.js';
import * as THREE from '../../../render/three.js';
import p_ada from './ada.js';
import p_al from './al.js';
import p_alba from './alba.js';
import p_an from './an.js';
import p_anna from './anna.js';
import p_ar from './ar.js';
import p_ax from './ax.js';
import p_ba from './ba.js';
import p_be from './be.js';
import p_bi from './bi.js';
import p_bu from './bu.js';
import p_camille from './camille.js';
import p_chloe from './chloe.js';
import p_cleo from './cleo.js';
import p_cy from './cy.js';
import p_d3 from './d3.js';
import p_d4 from './d4.js';
import p_da from './da.js';
import p_derrick from './derrick.js';
import p_di from './di.js';
import p_du from './du.js';
import p_eden from './eden.js';
import p_el from './el.js';
import p_eli from './eli.js';
import p_eliott from './eliott.js';
import p_em from './em.js';
import p_emma from './emma.js';
import p_en from './en.js';
import p_eo from './eo.js';
import p_er from './er.js';
import p_erasius from './erasius.js';
import p_es from './es.js';
import p_et from './et.js';
import p_ev from './ev.js';
import p_eva from './eva.js';
import p_fa from './fa.js';
import p_fe from './fe.js';
import p_fo from './fo.js';
import p_ga from './ga.js';
import p_gab from './gab.js';
import p_gaspard from './gaspard.js';
import p_ge from './ge.js';
import p_gi from './gi.js';
import p_go from './go.js';
import p_gu from './gu.js';
import p_he from './he.js';
import p_hi from './hi.js';
import p_ho from './ho.js';
import p_hu from './hu.js';
import p_hugo from './hugo.js';
import p_ia from './ia.js';
import p_id from './id.js';
import p_il from './il.js';
import p_in from './in.js';
import p_ines from './ines.js';
import p_io from './io.js';
import p_iris from './iris.js';
import p_is from './is.js';
import p_iv from './iv.js';
import p_je from './je.js';
import p_jean from './jean.js';
import p_ji from './ji.js';
import p_jo from './jo.js';
import p_ju from './ju.js';
import p_ka from './ka.js';
import p_ke from './ke.js';
import p_ki from './ki.js';
import p_ko from './ko.js';
import p_ku from './ku.js';
import p_ky from './ky.js';
import p_la from './la.js';
import p_lana from './lana.js';
import p_le from './le.js';
import p_lea from './lea.js';
import p_leo from './leo.js';
import p_leonie from './leonie.js';
import p_liam from './liam.js';
import p_lili from './lili.js';
import p_lo from './lo.js';
import p_lou from './lou.js';
import p_lu from './lu.js';
import p_luc from './luc.js';
import p_ly from './ly.js';
import p_lya from './lya.js';
import p_mae from './mae.js';
import p_maelys from './maelys.js';
import p_malo from './malo.js';
import p_max from './max.js';
import p_me from './me.js';
import p_mi from './mi.js';
import p_milo from './milo.js';
import p_mo from './mo.js';
import p_mu from './mu.js';
import p_my from './my.js';
import p_nael from './nael.js';
import p_ni from './ni.js';
import p_noa from './noa.js';
import p_paul from './paul.js';
import p_po from './po.js';
import p_quentin from './quentin.js';
import p_ra from './ra.js';
import p_remi from './remi.js';
import p_ri from './ri.js';
import p_ro from './ro.js';
import p_romy from './romy.js';
import p_rosa from './rosa.js';
import p_rose from './rose.js';
import p_sa from './sa.js';
import p_sacha from './sacha.js';
import p_sam from './sam.js';
import p_sana from './sana.js';
import p_sara from './sara.js';
import p_se from './se.js';
import p_si from './si.js';
import p_solal from './solal.js';
import p_soren from './soren.js';
import p_su from './su.js';
import p_ta from './ta.js';
import p_tao from './tao.js';
import p_te from './te.js';
import p_tess from './tess.js';
import p_theo from './theo.js';
import p_thomas from './thomas.js';
import p_ti from './ti.js';
import p_tom from './tom.js';
import p_tu from './tu.js';
import p_va from './va.js';
import p_victor from './victor.js';
import p_vo from './vo.js';
import p_wa from './wa.js';
import p_wi from './wi.js';
import p_ya from './ya.js';
import p_yan from './yan.js';
import p_yann from './yann.js';
import p_yu from './yu.js';
import p_yuna from './yuna.js';
import p_zia from './zia.js';
import p_zinedine from './zinedine.js';
import p_zoe from './zoe.js';

export const POINTS = { ada: p_ada, al: p_al, alba: p_alba, an: p_an, anna: p_anna, ar: p_ar, ax: p_ax, ba: p_ba, be: p_be, bi: p_bi, bu: p_bu, camille: p_camille, chloe: p_chloe, cleo: p_cleo, cy: p_cy, d3: p_d3, d4: p_d4, da: p_da, derrick: p_derrick, di: p_di, du: p_du, eden: p_eden, el: p_el, eli: p_eli, eliott: p_eliott, em: p_em, emma: p_emma, en: p_en, eo: p_eo, er: p_er, erasius: p_erasius, es: p_es, et: p_et, ev: p_ev, eva: p_eva, fa: p_fa, fe: p_fe, fo: p_fo, ga: p_ga, gab: p_gab, gaspard: p_gaspard, ge: p_ge, gi: p_gi, go: p_go, gu: p_gu, he: p_he, hi: p_hi, ho: p_ho, hu: p_hu, hugo: p_hugo, ia: p_ia, id: p_id, il: p_il, in: p_in, ines: p_ines, io: p_io, iris: p_iris, is: p_is, iv: p_iv, je: p_je, jean: p_jean, ji: p_ji, jo: p_jo, ju: p_ju, ka: p_ka, ke: p_ke, ki: p_ki, ko: p_ko, ku: p_ku, ky: p_ky, la: p_la, lana: p_lana, le: p_le, lea: p_lea, leo: p_leo, leonie: p_leonie, liam: p_liam, lili: p_lili, lo: p_lo, lou: p_lou, lu: p_lu, luc: p_luc, ly: p_ly, lya: p_lya, mae: p_mae, maelys: p_maelys, malo: p_malo, max: p_max, me: p_me, mi: p_mi, milo: p_milo, mo: p_mo, mu: p_mu, my: p_my, nael: p_nael, ni: p_ni, noa: p_noa, paul: p_paul, po: p_po, quentin: p_quentin, ra: p_ra, remi: p_remi, ri: p_ri, ro: p_ro, romy: p_romy, rosa: p_rosa, rose: p_rose, sa: p_sa, sacha: p_sacha, sam: p_sam, sana: p_sana, sara: p_sara, se: p_se, si: p_si, solal: p_solal, soren: p_soren, su: p_su, ta: p_ta, tao: p_tao, te: p_te, tess: p_tess, theo: p_theo, thomas: p_thomas, ti: p_ti, tom: p_tom, tu: p_tu, va: p_va, victor: p_victor, vo: p_vo, wa: p_wa, wi: p_wi, ya: p_ya, yan: p_yan, yann: p_yann, yu: p_yu, yuna: p_yuna, zia: p_zia, zinedine: p_zinedine, zoe: p_zoe };

/** Outils d’un fichier de point : positions données depuis la prise de vue (cap en degrés, distance en mètres). */
export function boite(groupe, vues, sol) {
  const vue = (h) => vues[h];
  const pos = (h, cap, dist, haut = 0) => {
    const v = vue(h), a = cap * Math.PI / 180, x = v.x + Math.sin(a) * dist, z = v.z - Math.cos(a) * dist;
    return [x, sol(x, z) + haut, z];
  };
  /** Objet posé au sol, face à la prise de vue. Dans dessin : x à droite, y en haut, z vers l’appareil. */
  const objet = (h, cap, dist, dessin, tourne = 0) => {
    const g = new THREE.Group(); g.position.set(...pos(h, cap, dist));
    g.rotation.y = -cap * Math.PI / 180 + tourne;
    const A = atelier(); dessin(A, g, outils()); A.finir(g); groupe.add(g);
    return g;
  };
  return { ...outils(), vue, pos, objet };
}

export function batirPoints(vues, sol, points = POINTS) {
  const tout = new THREE.Group(); tout.name = 'villard-points';
  for (const [nom, p] of Object.entries(points)) {
    const g = new THREE.Group(); g.name = nom;
    try { p.construire(boite(g, vues, sol)); } catch (e) { console.error(`point de ${nom} :`, e); continue; }
    if (!g.children.length) continue;
    const v = vues[p.captures[0]]; g.userData.centre = [v.x, v.z]; tout.add(g);
  }
  return tout;
}

let game = null, racine = null, acc = 0;
export function init(g) {
  game = g; if (!g.terrain?.real || !g.render?.addToScene) return;
  fetch(new URL('./vercors-points.json', import.meta.url)).then((r) => r.json()).then((vues) => {
    if (game !== g) return;
    racine = batirPoints(vues, (x, z) => g.terrain.getHeightAt(x, z));
    g.render.addToScene(racine, { castShadow: false, receiveShadow: false });
  }).catch((e) => console.warn('[villard] points non chargés :', e.message ?? e));
}
export function update(dt) {
  if (!racine || !game?.render?.camera) return;
  acc += dt; if (acc < 0.25) return; acc = 0;
  const c = game.render.camera.position;
  for (const o of racine.children) o.visible = Math.hypot(o.userData.centre[0] - c.x, o.userData.centre[1] - c.z) < 250;
}
export function dispose() {
  racine?.parent?.remove(racine); racine?.traverse((o) => o.isMesh && o.geometry.dispose()); game = racine = null;
}
export default { init, update, dispose };
