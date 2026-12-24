import { useSyncExternalStore } from "react";

function subscribe(onChange: () => void) {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}

// true while the browser has a network connection.
export const useOnlineStatus = () => useSyncExternalStore(subscribe, () => navigator.onLine, () => true);
