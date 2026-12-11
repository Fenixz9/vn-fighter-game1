// Offline support is enabled only in the published app, never in an editor preview.
function refusedContext() {
  const host = window.location.hostname.toLowerCase();
  const previewLabel = /^(?:id-preview|preview)(?:-[a-z0-9]+)?--.+$/;
  const hostedPreview = (host.endsWith(".lovable.app") || host.endsWith(".gpt-eng.com") || host.endsWith(".gptengineer.run")) && previewLabel.test(host.split(".")[0] ?? "");
  return (
    !import.meta.env.PROD ||
    window.self !== window.top ||
    host === "localhost" ||
    host === "127.0.0.1" ||
    hostedPreview ||
    host === "id-preview--495fd781-9100-4a1d-924b-c1aa2226fdb5.lovable.app" ||
    host === "project--495fd781-9100-4a1d-924b-c1aa2226fdb5-dev.lovable.app" ||
    host === "project--495fd781-9100-4a1d-924b-c1aa2226fdb5-dev.gpt-eng.com" ||
    host === "project--495fd781-9100-4a1d-924b-c1aa2226fdb5-dev.gptengineer.run" ||
    host === "lovableproject.com" ||
    host.endsWith(".lovableproject.com") ||
    host === "lovableproject-dev.com" ||
    host.endsWith(".lovableproject-dev.com") ||
    host === "beta.lovable.dev" ||
    host.endsWith(".beta.lovable.dev") ||
    new URLSearchParams(window.location.search).has("sw") && new URLSearchParams(window.location.search).get("sw") === "off"
  );
}

async function unregisterAppWorker() {
  if (!("serviceWorker" in navigator)) return;
  const registrations = await navigator.serviceWorker.getRegistrations();
  await Promise.all(
    registrations
      .filter((r) => [r.active, r.waiting, r.installing].some((w) => w !== null && new URL(w.scriptURL).pathname === "/sw.js"))
      .map((r) => r.unregister()),
  );
}

export function setupOffline() {
  if (refusedContext()) {
    void unregisterAppWorker().catch(() => {});
    return;
  }
  void import("virtual:pwa-register")
    .then(({ registerSW }) => {
      registerSW({
        immediate: true,
        onRegisteredSW: (_url, registration) => {
          if (!registration) return;
          const path = window.location.pathname;
          const cacheName = "workbox-runtime-" + registration.scope;
          void caches
            .open(cacheName)
            .then((cache) => cache.match(path).then((hit) => (hit ? undefined : cache.add(path))))
            .catch(() => {});
        },
      }).catch(() => {});
    })
    .catch(() => {});
}
