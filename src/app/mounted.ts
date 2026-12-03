"use client";

import { useSyncExternalStore } from "react";

const never = () => () => {};

/** False while rendering on the server and hydrating, true after: for state that lives in the browser. */
export function useMounted() {
  return useSyncExternalStore(never, () => true, () => false);
}
