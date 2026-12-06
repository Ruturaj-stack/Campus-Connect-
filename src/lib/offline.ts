export function refusesOffline(_host: string, prod: boolean, iframe: boolean, disabled: boolean) {
  return !prod || iframe || disabled;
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
