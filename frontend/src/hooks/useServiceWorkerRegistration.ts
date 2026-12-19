import { useEffect } from "react";

export default function useServiceWorkerRegistration() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;

    const cleanupServiceWorkers = async () => {
      try {
        const registrations = await navigator.serviceWorker.getRegistrations();
        await Promise.all(registrations.map((reg) => reg.unregister()));

        if ("caches" in window) {
          const keys = await caches.keys();
          await Promise.all(
            keys
              .filter((key) => key.startsWith("vibra-cache-"))
              .map((key) => caches.delete(key))
          );
        }
      } catch {
        // ignore cleanup errors
      }
    };

    cleanupServiceWorkers();
  }, []);
}