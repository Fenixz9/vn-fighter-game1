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
    host === "id-preview--ab8588a6-760c-4952-afe0-788436482806.lovable.app" ||
    host === "project--ab8588a6-760c-4952-afe0-788436482806-dev.lovable.app" ||
    host === "project--ab8588a6-760c-4952-afe0-788436482806-dev.gpt-eng.com" ||
    host === "project--ab8588a6-760c-4952-afe0-788436482806-dev.gptengineer.run" ||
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
          // Warm the exact same navigation cache used by Workbox, including the root page.
          caches.open("af-pages-v1").then(cache => cache.add("/")).catch(() => {});
        },
      });
    })
    .catch(() => {});
}
