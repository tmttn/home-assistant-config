/*
 * panel-loader: loads one of the bespoke panel cards (www/*-panel) under a cache key that
 * follows the file itself, so an edited card reaches every client without touching the
 * dashboard resource.
 *
 * /local/ is served with a 31-day cache, so a card registered as /local/x/x.js?v=1.0.0 stays
 * stale until someone bumps the ?v=, a step that lives outside the repo and is easy to miss.
 * Instead, each panel is registered as a resource pointing at this loader:
 *
 *   /local/panel-loader/panel-loader.js?v=1&src=/local/house-panel/house-panel.js
 *
 * The loader asks the server for the file's ETag (a HEAD request that skips the cache) and
 * imports the file under that tag. An unchanged file keeps its tag, so the browser cache still
 * works; a deployed edit gets a new tag and is fetched once. If the HEAD request fails, the
 * file is imported without a tag (whatever the cache holds).
 *
 * This file should rarely change. If it does, bump the v= on every loader resource, because
 * the loader itself is cached for 31 days.
 */

const src = new URL(import.meta.url).searchParams.get("src");

if (!src || !src.startsWith("/local/")) {
  console.error("panel-loader: src must be a /local/ path, got", src);
} else {
  let tag = "";
  try {
    const res = await fetch(src, { method: "HEAD", cache: "no-store" });
    if (res.ok) tag = res.headers.get("etag") || res.headers.get("last-modified") || "";
  } catch (err) {
    console.warn("panel-loader: no cache key for", src, err);
  }
  tag = tag.replace(/^W\//, "").replace(/"/g, "");
  await import(tag ? `${src}?v=${encodeURIComponent(tag)}` : src);
}
