import ingredients from "./bHealthIngredients.json" with { type: "json" };

// Sources and review notes in docs/b-health-ingredients.md.
// Match the exact supplier pack. Flavours and formulations can differ within a product family.
const labels = new Map(Object.entries(ingredients).map(([sku, text]) => ["bh-" + sku, text]));

export function ingredientText(pack) {
  return pack?.sku && pack.product_id === "bh-" + pack.sku ? labels.get(pack.product_id) || "" : "";
}

// Keep ingredient names and parenthetical descriptions intact on compact rows.
export function ingredientPreview(text) {
  if (text.length <= 108) return text;
  let depth = 0;
  let end = -1;
  for (let i = 0; i < text.length; i++) {
    if (text[i] === "(") depth++;
    if (text[i] === ")") depth--;
    if (!depth && (text[i] === "," || text[i] === ";")) {
      if (i > 90 && end > 0) break;
      end = i;
      if (i > 90) break;
    }
  }
  return end < 1 ? text : text.slice(0, end) + "…";
}
