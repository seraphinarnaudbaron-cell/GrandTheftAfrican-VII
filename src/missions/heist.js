// Braquages (Mona) : approches, équipe, pourcentages, progression. Pur : pas de noyau, pas de DOM.
// Les chiffres (pourcentages, compétences) sont des DONNÉES provisoires : les sources divergent (voir
// claude/reports/d3/2026-12-07-recherche-gta5-d3.md §3), rien n'est figé dans le code.
//
// Format d'un braquage :
// {
//   id: "bijouterie", title: "…",
//   approaches: [{ id: "discret", name: "…",
//     prep: ["mission-id", …],                       // missions de préparation à terminer (liste propre à l'approche)
//     slots: [{ role: "shooter", count: 1 }, { role: "driver", count: 1 }],   // emplacements d'équipe
//   }],
//   crewPool: [{ id: "jeanne", name: "…", role: "shooter", skill: 0.4, cut: 6 }],   // skill 0..1 ; cut = % du butin
//   progression: { skillGain: 0.05, maxSkill: 1 },   // gain par braquage survécu
// }
//
// Le plan (`createHeistPlan`) garde l'état : approche choisie, équipe, compétences acquises, équipiers morts.

const isNum = (v) => typeof v === "number" && Number.isFinite(v);

export function validateHeist(def) {
  const errs = [];
  const id = def?.id;
  if (typeof id !== "string" || !/^[a-z0-9][a-z0-9-]*$/.test(id)) errs.push(`braquage « ${id} » : id attendu en minuscules, chiffres et tirets`);
  if (typeof def?.title !== "string" || !def.title) errs.push(`braquage « ${id} » : title manquant`);
  const roles = new Set();
  const seenCrew = new Set();
  if (!Array.isArray(def?.crewPool) || def.crewPool.length === 0) errs.push(`braquage « ${id} » : crewPool non vide attendu`);
  else for (const c of def.crewPool) {
    const w = `braquage « ${id} », équipier « ${c?.id} »`;
    if (typeof c?.id !== "string" || !c.id) { errs.push(`braquage « ${id} » : un équipier demande un id`); continue; }
    if (seenCrew.has(c.id)) errs.push(`${w} : id en double`);
    seenCrew.add(c.id);
    if (typeof c.role !== "string" || !c.role) errs.push(`${w} : role manquant`); else roles.add(c.role);
    if (!(isNum(c.skill) && c.skill >= 0 && c.skill <= 1)) errs.push(`${w} : skill entre 0 et 1`);
    if (!(isNum(c.cut) && c.cut >= 0 && c.cut <= 100)) errs.push(`${w} : cut (pourcentage) entre 0 et 100`);
  }
  if (!Array.isArray(def?.approaches) || def.approaches.length === 0) errs.push(`braquage « ${id} » : au moins une approche`);
  else {
    const seen = new Set();
    for (const a of def.approaches) {
      const w = `braquage « ${id} », approche « ${a?.id} »`;
      if (typeof a?.id !== "string" || !a.id) { errs.push(`braquage « ${id} » : une approche demande un id`); continue; }
      if (seen.has(a.id)) errs.push(`${w} : id en double`);
      seen.add(a.id);
      if (!Array.isArray(a.prep) || a.prep.some((m) => typeof m !== "string")) errs.push(`${w} : prep = liste d'ids de missions`);
      if (!Array.isArray(a.slots) || a.slots.length === 0) errs.push(`${w} : slots non vide attendu`);
      else {
        let total = 0;
        for (const sl of a.slots) {
          if (typeof sl?.role !== "string" || !Number.isInteger(sl.count) || sl.count < 1) { errs.push(`${w} : un slot demande role et count entier >= 1`); continue; }
          total += sl.count;
          if (def.crewPool && !roles.has(sl.role)) errs.push(`${w} : aucun équipier du rôle « ${sl.role} » dans crewPool`);
        }
        // Le total des pourcentages de l'équipe la plus chère ne doit pas dépasser 100.
        const worst = [...a.slots].reduce((sum, sl) => sum + (sl.count ?? 0) * Math.max(0, ...(def.crewPool ?? []).filter((c) => c.role === sl.role).map((c) => c.cut ?? 0)), 0);
        if (worst > 100) errs.push(`${w} : l'équipe la plus chère prend ${worst} % (> 100)`);
      }
    }
  }
  const pr = def?.progression;
  if (pr !== undefined && !(isNum(pr.skillGain) && pr.skillGain >= 0 && isNum(pr.maxSkill) && pr.maxSkill > 0 && pr.maxSkill <= 1)) errs.push(`braquage « ${id} » : progression demande skillGain >= 0 et maxSkill entre 0 et 1`);
  return errs;
}

export function createHeistPlan(def, { isCompleted = () => false } = {}) {
  let approachId = null;
  let hired = [];                                   // ids des équipiers engagés
  const skills = Object.fromEntries(def.crewPool.map((c) => [c.id, c.skill])); // compétences, qui progressent
  const dead = new Set();
  let done = 0;                                     // braquages réussis avec ce plan

  const approach = () => def.approaches.find((a) => a.id === approachId) ?? null;
  const member = (id) => def.crewPool.find((c) => c.id === id);
  const slotsList = () => (approach()?.slots ?? []).flatMap((sl) => Array.from({ length: sl.count }, () => ({ role: sl.role, crewId: null })));

  function slots() {
    const list = slotsList();
    const pool = [...hired];
    for (const sl of list) {
      const i = pool.findIndex((id) => member(id).role === sl.role);
      if (i >= 0) { sl.crewId = pool[i]; pool.splice(i, 1); }
    }
    return list;
  }

  return {
    def,
    get approachId() { return approachId; },
    get hired() { return [...hired]; },
    get completedCount() { return done; },
    approaches: () => def.approaches.map((a) => ({ id: a.id, name: a.name ?? a.id })),
    /** Choisir une approche remet l'équipe à zéro (les emplacements changent). */
    choose(id) {
      if (!def.approaches.some((a) => a.id === id)) return false;
      if (id !== approachId) { approachId = id; hired = []; }
      return true;
    },
    /** Équipiers disponibles pour un rôle (vivants, pas déjà engagés). */
    available: (role) => def.crewPool.filter((c) => c.role === role && !dead.has(c.id) && !hired.includes(c.id)).map((c) => ({ id: c.id, name: c.name ?? c.id, role: c.role, skill: skills[c.id], cut: c.cut })),
    hire(crewId) {
      const c = member(crewId);
      if (!approach() || !c || dead.has(crewId) || hired.includes(crewId)) return false;
      if (!slots().some((sl) => sl.role === c.role && sl.crewId === null)) return false; // plus de place pour ce rôle
      hired.push(crewId);
      return true;
    },
    fire(crewId) { const n = hired.length; hired = hired.filter((id) => id !== crewId); return hired.length < n; },
    slots,
    isCrewComplete: () => !!approach() && slots().every((sl) => sl.crewId !== null),
    /** Part du butin (en %) prise par l'équipe engagée. */
    cutPercent: () => hired.reduce((sum, id) => sum + member(id).cut, 0),
    /** Compétence moyenne de l'équipe (0..1), 0 sans équipe : à utiliser par les scénarios (butin manqué, otage qui s'échappe…). */
    reliability: () => (hired.length ? hired.reduce((sum, id) => sum + skills[id], 0) / hired.length : 0),
    prepRemaining: () => (approach()?.prep ?? []).filter((m) => !isCompleted(m)),
    /** Prêt à lancer : approche choisie, équipe complète, préparations terminées. */
    ready() { return !!approach() && this.isCrewComplete() && this.prepRemaining().length === 0; },
    /** Partage d'un butin brut : { crew: { id: montant }, player } (arrondi à l'entier inférieur pour l'équipe). */
    split(total) {
      const crew = {};
      let paid = 0;
      for (const id of hired) { crew[id] = Math.floor((total * member(id).cut) / 100); paid += crew[id]; }
      return { crew, player: total - paid };
    },
    /** Fin d'un braquage : les survivants progressent, les morts ne sont plus engageables. */
    resolve({ survivors = [], dead: killed = [] } = {}) {
      const pr = def.progression ?? { skillGain: 0, maxSkill: 1 };
      for (const id of killed) if (member(id)) { dead.add(id); hired = hired.filter((h) => h !== id); }
      for (const id of survivors) if (hired.includes(id)) skills[id] = Math.min(pr.maxSkill, skills[id] + pr.skillGain);
      done++;
      return { skills: { ...skills }, dead: [...dead] };
    },
    skills: () => ({ ...skills }),
    serialize: () => ({ approachId, hired: [...hired], skills: { ...skills }, dead: [...dead], done }),
    restore(d = {}) {
      approachId = def.approaches.some((a) => a.id === d.approachId) ? d.approachId : null;
      hired = (d.hired ?? []).filter((id) => member(id));
      for (const [id, v] of Object.entries(d.skills ?? {})) if (id in skills && isNum(v)) skills[id] = Math.max(0, Math.min(1, v));
      dead.clear(); for (const id of d.dead ?? []) if (member(id)) dead.add(id);
      done = d.done ?? 0;
    },
  };
}
