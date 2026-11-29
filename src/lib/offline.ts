export function refusesOffline(host: string, prod: boolean, iframe: boolean, disabled: boolean) {
  const h = host.toLowerCase();
  const labels = h.split(".");
  const first = labels[0] ?? "";
  const platform = ["lovable.app", "gpt-eng.com", "gptengineer.run"].some((d) =>
    h.endsWith(`.${d}`),
  );
  return (
    !prod ||
    iframe ||
    disabled ||
    (platform &&
      (/^(?:id-preview|preview)(?:-[a-z0-9]+)?--.+$/.test(first) ||
        /^project--.+-dev$/.test(first))) ||
    ["lovableproject.com", "lovableproject-dev.com", "beta.lovable.dev"].some(
      (d) => h === d || h.endsWith(`.${d}`),
    )
  );
}
export async function registerOffline() {
  if (!("serviceWorker" in navigator)) return;
  const refuse = refusesOffline(
    window.location.hostname,
    import.meta.env.PROD,
    window.self !== window.top,
    new URLSearchParams(window.location.search).get("sw") === "off",
  );
  if (refuse) {
    for (const registration of await navigator.serviceWorker.getRegistrations()) {
      if (
        [registration.active, registration.installing, registration.waiting].some(
          (w) => w && new URL(w.scriptURL).pathname === "/sw.js",
        )
      )
        await registration.unregister();
    }
    return;
  }
  try {
    const r = await navigator.serviceWorker.register("/sw.js");
    await r.update();
  } catch {
    /* The online app remains usable if offline registration is unavailable. */
  }
}
