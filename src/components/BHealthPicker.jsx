import { ingredientText, ingredientPreview } from "../lib/bHealthIngredients.js";
import { BHealthPhoto } from "./BHealthPhoto.js";
import * as React from "react";

const reasons = {
  OUT_OF_STOCK: "Out of stock",
  CRITICAL_LOW: "Critical stock",
  PRICE_PENDING: "Price pending",
  FEED_STALE: "Stock unavailable",
  PACK_REVIEW: "Pack under review",
  STOCK_UNKNOWN: "Stock unknown",
};

function PackIngredients({ pack, term }) {
  const [expanded, setExpanded] = React.useState(false);
  const text = ingredientText(pack);
  if (!text) return <div className="bh-ingredients">Ingredients unavailable · Check the pack label</div>;
  const preview = ingredientPreview(text);
  const showMatch = term && text.toLowerCase().includes(term) && !preview.toLowerCase().includes(term);
  const open = expanded || Boolean(showMatch);
  return (
    <div className="bh-ingredients">
      <span>Key ingredients</span> · {open ? text : preview}
      {preview !== text && !showMatch && (
        <button
          type="button"
          aria-expanded={open}
          aria-label={(open ? "Show fewer ingredients for " : "Show more ingredients for ") + pack.name}
          onClick={() => setExpanded(!expanded)}
        >
          {open ? "Less" : "More"}
        </button>
      )}
    </div>
  );
}

export default function BHealthPicker({ data, error, retry, retrying, query, cart, add, change, formatPrice }) {
  const [routine, setRoutine] = React.useState(false);
  const [programme, setProgramme] = React.useState("");
  const notice = error ? (
    <div role="alert" className="api-state rx-api-state">
      <span>{error}{data ? " Showing the last catalogue. Adding items is paused until stock refreshes." : ""}</span>
      <button type="button" className="btn-ghost" disabled={retrying} onClick={retry}>
        {retrying ? "Retrying…" : "Retry"}
      </button>
    </div>
  ) : null;
  if (!data) return notice || <p role="status">Checking B. Health stock…</p>;
  const products = new Map(data.products.map((p) => [p.key, p]));
  const offers = new Map(data.offers.map((o) => [o.sku, o]));
  const term = query.trim().toLowerCase();
  function renderNeed(need, heading) {
    const packs = need.options
      .flatMap((option) => {
        const p = products.get(option.product_key);
        return (p?.packs || []).map((k) => ({
          ...offers.get(k.supplier_sku),
          role: option.role,
          rank: option.rank,
        }));
      })
      .sort((a, b) => a.rank - b.rank);
    const matchesProduct = (p) => [heading.title, p.name, p.brand, p.sku].join(" ").toLowerCase().includes(term);
    const matchesIngredient = (p) => ingredientText(p).toLowerCase().includes(term);
    // Keep the original stock alternatives on product lookups. Ingredient searches
    // should never imply that a different formulation shares the same ingredient.
    const ingredientSearch = Boolean(term) && packs.some(matchesIngredient);
    const visible = ingredientSearch ? packs.filter(p => matchesProduct(p) || matchesIngredient(p)) : packs;
    if (!ingredientSearch && !packs.some(matchesProduct)) return null;
    function line(p) {
      const current = cart.find((i) => i.product_id === p.product_id);
      const price = formatPrice(p.customer_unit_fils);
      return (
        <div
          key={p.sku}
          className={`rx-product-row${current ? " selected" : ""}${p.available ? "" : " out-of-stock"}`}
        >
          <div className="bh-pack">
            <BHealthPhoto item={p} />
            <div>
              <div className="nm">{p.name}</div>
              <div className="ds">
                <span className="bh-badge">{p.role === "MAIN" ? "Main" : "Alternative"}</span> {p.brand} · {p.sku}
              </div>
              <PackIngredients pack={p} term={term} />
            </div>
          </div>
          <div className="rx-product-price">{p.available ? price : reasons[p.reason] || "Unavailable"}</div>
          {current ? (
            <span className="rx-product-qty">
              <button
                type="button"
                aria-label={"Decrease " + p.name}
                onClick={() => change(current.id, -1, 12)}
              >
                −
              </button>
              <span>{current.quantity}</span>
              <button
                type="button"
                aria-label={"Increase " + p.name}
                disabled={!!error || !p.available || current.quantity >= 12}
                onClick={() => change(current.id, 1, 12)}
              >
                +
              </button>
            </span>
          ) : (
            <button
              type="button"
              disabled={!!error || !p.available}
              className="rx-product-add"
              onClick={() =>
                add({
                  ...p,
                  price_fils: p.customer_unit_fils,
                  vertical_id: "shipments",
                  need_id: need.key,
                  formulary_version: data.version,
                  details: { category: "B. Health", price, packSize: p.variant },
                })
              }
            >
              Add
            </button>
          )}
        </div>
      );
    }
    const main = visible.filter((p) => p.role === "MAIN"),
      other = visible.filter((p) => p.role !== "MAIN");
    const reveal = !main.some((p) => p.available) || Boolean(term && (ingredientSearch || other.some(matchesProduct)));
    return (
      <div key={need.key}>
        {main.map(line)}
        {other.length > 0 && (
          <details key={String(reveal)} open={reveal}>
            <summary>Alternatives ({other.length})</summary>
            {other.map(line)}
          </details>
        )}
      </div>
    );
  }
  const groups = data.programmes
    .filter((p) => term || !programme || programme === p.key)
    .map((p) => {
      const headings = p.headings
        .filter((h) => !routine || h.type === "Routine")
        .map((h) => {
          const rows = h.rows.map((n) => renderNeed(n, h)).filter(Boolean);
          return rows.length ? (
            <details key={h.key + Boolean(term)} open={!!term}>
              <summary>
                {h.title} <span className="bh-badge">{h.type}</span>
              </summary>
              {rows}
            </details>
          ) : null;
        })
        .filter(Boolean);
      return headings.length ? (
        <section key={p.key}>
          <h4>{p.title}</h4>
          {headings}
        </section>
      ) : null;
    })
    .filter(Boolean);
  return (
    <div className="bh-picker">
      {notice}
      <select
        aria-label="Clinical programme"
        value={programme}
        disabled={!!term}
        onChange={(e) => setProgramme(e.target.value)}
      >
        <option value="">All programmes</option>
        {data.programmes.map((p) => (
          <option key={p.key} value={p.key}>
            {p.title}
          </option>
        ))}
      </select>
      <label>
        <input type="checkbox" checked={routine} onChange={(e) => setRoutine(e.target.checked)} /> Routine only
      </label>
      <p className="bh-ingredient-note">Check the pack label for the full ingredient list and allergens.</p>
      {groups.length ? groups : <p>No matching supplements</p>}
    </div>
  );
}
