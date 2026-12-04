// Serves APKs that are over the 25 MB Cloudflare Pages file cap.
// The visible URL stays on moshe-apps.pages.dev; the bytes are streamed from the GitHub Pages mirror.
// Only exact names listed here are proxied.
const MIRROR = "https://cwx-alerts-agent.github.io/moshe-apps/apks/";
const BIG = new Set([
  "Lookout-2.0.6.apk",
  "Grab-0.2.7.apk",
  "QuickChat-0.4.4.apk",
  "QuickChat-0.5.0-test.apk",
  "QuickChat-0.5.1.apk",
  "SignalMeter-1.0.0.apk",
  "SignalMeter-1.0.1.apk",
]);

export async function onRequest({ request, params, next }) {
  const name = params.name;
  if (!BIG.has(name)) return next();
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response("Method not allowed", { status: 405 });
  }
  const headers = {};
  const range = request.headers.get("Range");
  if (range) headers["Range"] = range;
  const up = await fetch(MIRROR + name, { method: request.method, headers, redirect: "follow" });
  if (!up.ok && up.status !== 206) return new Response("Not found", { status: 404 });
  const h = new Headers();
  h.set("Content-Type", "application/vnd.android.package-archive");
  h.set("Content-Disposition", 'attachment; filename="' + name + '"');
  h.set("Cache-Control", "no-cache");
  h.set("Accept-Ranges", "bytes");
  for (const k of ["Content-Length", "Content-Range"]) {
    const v = up.headers.get(k);
    if (v) h.set(k, v);
  }
  return new Response(request.method === "HEAD" ? null : up.body, { status: up.status, headers: h });
}
