// Accès au catalogue (Quentin). Logique pure.
export function createCatalog(shops) {
  const byShop = new Map();
  for (const s of shops) byShop.set(s.id, { ...s, items: new Map(s.items.map((i) => [i.id, i])) });
  return {
    shops: () => [...byShop.values()].map((s) => ({ id: s.id, name: s.name, items: [...s.items.values()] })),
    shop: (id) => byShop.get(id) || null,
    item: (shopId, itemId) => (byShop.get(shopId) && byShop.get(shopId).items.get(itemId)) || null,
  };
}
