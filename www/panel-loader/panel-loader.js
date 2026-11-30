/*
 * panel-loader: loads the bespoke panel cards (www/*-panel) under a cache key that follows
 * each file itself, so an edited card reaches every client without touching the dashboard
 * resource.
 *
 * /local/ is served with a 31-day cache, so a card registered as /local/x/x.js?v=1.0.0 stays
 * stale until someone bumps the ?v=, a step that lives outside the repo and is easy to miss.
 * Instead, ONE dashboard resource points at this loader and names every panel in a src=:
 *
 *   /local/panel-loader/panel-loader.js?v=2&src=/local/house-panel/house-panel.js&src=/local/car-panel/car-panel.js&...
 *
 * For each src the loader asks the server for the file's ETag (a HEAD request that skips the
 * cache) and imports the file under that tag. An unchanged file keeps its tag, so the browser
 * cache still works; a deployed edit gets a new tag and is fetched once. If the HEAD request
 * fails, the file is imported without a tag (whatever the cache holds). Panels load side by
 * side and independently: one that fails to load is logged and does not hold up the others.
 *
 * Keep it to one resource. Spook's duplicate-resource repair ignores the query string on
 * /local/ URLs, so several resources pointing at this file look like one card listed several
 * times, and its fix deletes all but the last (that broke four dashboards on 2026-11-30).
 * A new panel is one more &src= on the existing resource.
 *
 * This file should rarely change. If it does, bump the v= on the resource, because the loader
 * itself is cached for 31 days.
 */

const sources = new URL(import.meta.url).searchParams.getAll("src");

async function load(src) {
  if (!src.startsWith("/local/")) {
    throw new Error(`src must be a /local/ path, got ${src}`);
  }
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

if (sources.length === 0) {
  console.error("panel-loader: no src= given in", import.meta.url);
}

const results = await Promise.allSettled(sources.map(load));
results.forEach((result, i) => {
  if (result.status === "rejected") {
    console.error("panel-loader: could not load", sources[i], result.reason);
  }
});
