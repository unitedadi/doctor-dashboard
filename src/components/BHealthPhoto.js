import { createElement } from "react";
import skus from "../lib/bHealthPhotos.json" with { type: "json" };

// Keep packaging tied to the exact variant. Similar names can have different strengths or flavours.
const photos = new Map(skus.map(sku => [`bh-${sku}`, `/assets/product/b-health/${sku}.png`]));

function photoSource(item) {
  return photos.get(item?.product_id || item?.productId);
}

export function hasBHealthPhoto(item) {
  return Boolean(photoSource(item));
}

export function BHealthPhoto({ item }) {
  const src = photoSource(item);
  if (!src) return null;
  return createElement("img", {
    key: src,
    src,
    className: "bh-photo",
    alt: "", // The product name and variant are already next to the photo.
    width: 56,
    height: 56,
    loading: "lazy",
    decoding: "async",
    referrerPolicy: "no-referrer",
    onError: event => { event.currentTarget.style.visibility = "hidden"; },
  });
}
