// Only the signed-in, scoped doctor endpoint contains the full clinical catalogue.
export function bHealthUrl({ apiBase, doctorId, trackKey, quickWlp }) {
  const params = new URLSearchParams({
    doctor_id: quickWlp?.doctorId || doctorId,
    track_key: quickWlp?.trackKey || trackKey,
  });
  return `${apiBase}/doctor/b-health/formulary?${params}`;
}

export async function fetchBHealth(fetchJson, url) {
  const data = await fetchJson(url, { cache: "no-store", signal: AbortSignal.timeout(12000) });
  const valid = data?.version && Array.isArray(data.programmes) && data.programmes.length &&
    data.programmes.every(p => Array.isArray(p?.headings) && p.headings.every(h =>
      Array.isArray(h?.rows) && h.rows.every(r => Array.isArray(r?.options)))) &&
    Array.isArray(data.products) && data.products.length && data.products.every(p => Array.isArray(p?.packs)) &&
    Array.isArray(data.offers) && data.offers.length && data.offers.every(o => o?.sku &&
      o.product_id === "bh-" + o.sku && typeof o.available === "boolean" &&
      (!o.available || (Number.isSafeInteger(o.customer_unit_fils) && o.customer_unit_fils > 0)));
  if (!valid) throw new Error("invalid_formulary");
  return { data, error: "", checkedAt: Date.now() };
}

export function failedBHealth(previous, error) {
  // Discard restricted data on access loss. Other failures leave a read-only view for comparison.
  if (error.status === 401) return { data: null, error: "Sign in again to view B. Health." };
  if (error.status === 403) return { data: null, error: "Your account cannot view B. Health in this doctor workspace." };
  let message = "Could not reach B. Health. Check your connection and retry.";
  if (error.message === "invalid_formulary") message = "The B. Health catalogue is incomplete. Please retry.";
  else if (error.status) message = "The server could not load B. Health. Please retry.";
  return { data: previous?.data ?? null, error: message };
}

export const isBHealthItem = item => item.product_id?.startsWith("bh-");

export function bHealthIssue(cart, state) {
  const selected = cart.filter(isBHealthItem);
  if (!selected.length) return "";
  if (state.error) return "Check the B. Health tab or remove its items before issuing.";
  if (!state.data) return "Checking B. Health availability…";
  for (const item of selected) {
    const offer = state.data.offers.find(o => o.product_id === item.product_id);
    if (!offer?.available) return `Remove ${item.name} from this prescription. It is no longer available.`;
    if (!item.need_id || item.formulary_version !== state.data.version || item.price_fils !== offer.customer_unit_fils) {
      return `Remove ${item.name} and select it again in B. Health to confirm its current details.`;
    }
  }
  return "";
}

export function prescriptionItems(cart) {
  return cart.map(item => ({
    ...(item.need_id ? { need_id: item.need_id, formulary_version: item.formulary_version } : {}),
    product_id: item.product_id,
    quantity: item.quantity,
    ...(item.doctor_instructions?.trim() ? { doctor_instructions: item.doctor_instructions } : {}),
  }));
}
