import { useState, useSyncExternalStore } from "react";

const query = "(min-width: 550px)";
function subscribe(update: () => void) {
  const media = window.matchMedia(query);
  media.addEventListener("change", update);
  return () => media.removeEventListener("change", update);
}
const wide = () => window.matchMedia(query).matches;

// The portal can resize its iframe in place. An explicit view choice wins.
export function useMapView<T extends string>(map: T, cards: T, initial?: T) {
  const isWide = useSyncExternalStore(subscribe, wide, () => false);
  const [choice, choose] = useState<T | undefined>(initial);
  return [choice ?? (isWide ? map : cards), choose] as const;
}
