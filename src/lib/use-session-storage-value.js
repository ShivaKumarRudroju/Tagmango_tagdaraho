import { useCallback, useSyncExternalStore } from "react";

function subscribe(callback) {
  window.addEventListener("storage", callback);
  return () => window.removeEventListener("storage", callback);
}

export function useSessionStorageValue(key) {
  const getSnapshot = useCallback(
    () => window.sessionStorage.getItem(key) ?? "",
    [key],
  );

  return useSyncExternalStore(subscribe, getSnapshot, () => null);
}
