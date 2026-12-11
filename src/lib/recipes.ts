/**
 * Dish catalogue with per-tiffin ingredient quantities.
 * Units: g (grams), ml, pc (pieces). Quantities are for ONE tiffin.
 */
export type Unit = "g" | "ml" | "pc";
export type Ingredient = { key: string; en: string; hi: string; unit: Unit };
export type Dish = { id: string; en: string; hi: string; kind: "dal" | "sabzi" | "rice" | "roti" | "extra"; per: Record<string, number> };

export const INGREDIENTS: Record<string, Ingredient> = {
  atta: { key: "atta", en: "Wheat flour (atta)", hi: "आटा", unit: "g" },
  rice: { key: "rice", en: "Rice", hi: "चावल", unit: "g" },
  toor: { key: "toor", en: "Toor dal", hi: "तूर दाल", unit: "g" },
  moong: { key: "moong", en: "Moong dal", hi: "मूंग दाल", unit: "g" },
  rajma: { key: "rajma", en: "Rajma", hi: "राजमा", unit: "g" },
  chana: { key: "chana", en: "Kabuli chana", hi: "काबुली चना", unit: "g" },
  besan: { key: "besan", en: "Besan", hi: "बेसन", unit: "g" },
  curd: { key: "curd", en: "Curd", hi: "दही", unit: "g" },
  paneer: { key: "paneer", en: "Paneer", hi: "पनीर", unit: "g" },
  potato: { key: "potato", en: "Potato", hi: "आलू", unit: "g" },
  onion: { key: "onion", en: "Onion", hi: "प्याज़", unit: "g" },
  tomato: { key: "tomato", en: "Tomato", hi: "टमाटर", unit: "g" },
  cauliflower: { key: "cauliflower", en: "Cauliflower", hi: "फूलगोभी", unit: "g" },
  bhindi: { key: "bhindi", en: "Bhindi", hi: "भिंडी", unit: "g" },
  mixveg: { key: "mixveg", en: "Mixed vegetables", hi: "मिक्स सब्ज़ी", unit: "g" },
  peas: { key: "peas", en: "Green peas", hi: "मटर", unit: "g" },
  cream: { key: "cream", en: "Cream", hi: "क्रीम", unit: "ml" },
  oil: { key: "oil", en: "Cooking oil", hi: "तेल", unit: "ml" },
  ghee: { key: "ghee", en: "Ghee", hi: "घी", unit: "g" },
  salad: { key: "salad", en: "Salad (cucumber, carrot)", hi: "सलाद", unit: "g" },
};

export const DISHES: Dish[] = [
  { id: "phulka", en: "Phulka (4)", hi: "फुल्का (4)", kind: "roti", per: { atta: 110, ghee: 4 } },
  { id: "jeera-rice", en: "Jeera rice", hi: "जीरा राइस", kind: "rice", per: { rice: 75, ghee: 3 } },
  { id: "plain-rice", en: "Steamed rice", hi: "सादा चावल", kind: "rice", per: { rice: 75 } },
  { id: "dal-tadka", en: "Dal tadka", hi: "दाल तड़का", kind: "dal", per: { toor: 45, onion: 15, tomato: 20, ghee: 5 } },
  { id: "moong-dal", en: "Moong dal", hi: "मूंग दाल", kind: "dal", per: { moong: 45, tomato: 15, oil: 5 } },
  { id: "rajma", en: "Rajma", hi: "राजमा", kind: "dal", per: { rajma: 55, onion: 30, tomato: 40, oil: 8 } },
  { id: "chole", en: "Chole", hi: "छोले", kind: "dal", per: { chana: 55, onion: 30, tomato: 40, oil: 8 } },
  { id: "kadhi", en: "Kadhi", hi: "कढ़ी", kind: "dal", per: { besan: 20, curd: 90, oil: 5 } },
  { id: "aloo-gobi", en: "Aloo gobi", hi: "आलू गोभी", kind: "sabzi", per: { potato: 60, cauliflower: 80, onion: 15, tomato: 15, oil: 8 } },
  { id: "bhindi", en: "Bhindi fry", hi: "भिंडी फ्राई", kind: "sabzi", per: { bhindi: 110, onion: 20, oil: 10 } },
  { id: "mix-veg", en: "Mix veg", hi: "मिक्स वेज", kind: "sabzi", per: { mixveg: 120, onion: 15, tomato: 20, oil: 8 } },
  { id: "aloo-matar", en: "Aloo matar", hi: "आलू मटर", kind: "sabzi", per: { potato: 80, peas: 40, tomato: 30, oil: 8 } },
  { id: "paneer-masala", en: "Paneer butter masala", hi: "पनीर बटर मसाला", kind: "sabzi", per: { paneer: 60, tomato: 50, onion: 25, cream: 15, ghee: 5 } },
  { id: "salad", en: "Salad", hi: "सलाद", kind: "extra", per: { salad: 50 } },
  { id: "curd", en: "Curd bowl", hi: "दही", kind: "extra", per: { curd: 100 } },
];

export const dishById = new Map(DISHES.map((d) => [d.id, d]));

/** Default plate when the cook hasn't planned a day. */
export const DEFAULT_MENU: Record<"lunch" | "dinner", string[]> = {
  lunch: ["phulka", "dal-tadka", "aloo-gobi", "jeera-rice", "salad"],
  dinner: ["phulka", "moong-dal", "mix-veg", "plain-rice"],
};

export type ShoppingLine = { ingredient: Ingredient; amount: number };

export function shoppingList(plan: { dishes: string[]; count: number }[]): ShoppingLine[] {
  const totals = new Map<string, number>();
  for (const { dishes, count } of plan) {
    for (const id of dishes) {
      const dish = dishById.get(id);
      if (!dish) continue;
      for (const [ing, qty] of Object.entries(dish.per)) totals.set(ing, (totals.get(ing) ?? 0) + qty * count);
    }
  }
  return [...totals.entries()]
    .map(([k, amount]) => ({ ingredient: INGREDIENTS[k], amount }))
    .filter((l) => l.ingredient)
    .sort((a, b) => b.amount - a.amount);
}

/** 4400 g → "4.4 kg", 350 ml → "350 ml" */
export function formatQty(amount: number, unit: Unit): string {
  if (unit === "pc") return `${Math.ceil(amount)} pc`;
  const big = unit === "g" ? "kg" : "L";
  if (amount >= 1000) return `${(Math.ceil(amount / 100) / 10).toLocaleString("en-IN")} ${big}`;
  return `${Math.ceil(amount / 10) * 10} ${unit}`;
}
