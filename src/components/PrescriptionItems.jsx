import * as React from "react";
import { BHealthPhoto, hasBHealthPhoto } from "./BHealthPhoto.js";

// In a mixed order keep each pack beside its own label, even when two flavours share a name.
export default function PrescriptionItems({ items, label, children }) {
  if (!Array.isArray(items) || !items.some(hasBHealthPhoto)) return children;
  return items.map((item, index) => (
    <span className="bh-summary-item" key={`${item.product_id || item.productId || "line"}-${index}`}>
      <BHealthPhoto item={item} />
      {label(item)}
    </span>
  ));
}
