// File de recherches de chemin : un budget de temps fixe par image, partagé à tour de rôle.
export function createPathQueue({ budgetMs = 1, slice = 5, now = () => performance.now() } = {}) {
  const jobs = [];
  return {
    /** search vient de createPathSearch ; done(search) est appelé une fois, en succès comme en échec. */
    add(search, done) { jobs.push({ search, done }); return search; },
    /** À appeler une fois par image. Peut dépasser budgetMs d'au plus une tranche. */
    update() {
      const end = now() + budgetMs;
      while (jobs.length) {
        const job = jobs.shift();
        if (job.search.step(slice) === "running") jobs.push(job); else job.done?.(job.search);
        if (now() >= end) break;
      }
    },
    clear() { jobs.length = 0; },
    get size() { return jobs.length; },
  };
}
