// Server-only: reads the destination page's tab title and favicon so /redirect
// can show the same ones.
export type PageMeta = { title: string; favicon: string };

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";

function decodeEntities(s: string) {
  return s
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&(#39|apos);/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&");
}

function attrs(tag: string) {
  const out: Record<string, string> = {};
  for (const m of tag.matchAll(/([a-zA-Z:_-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g)) {
    out[m[1].toLowerCase()] = m[2] ?? m[3] ?? m[4] ?? "";
  }
  return out;
}

export async function fetchPageMeta(url: string): Promise<PageMeta> {
  const fallback: PageMeta = { title: "", favicon: `${new URL(url).origin}/favicon.ico` };
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 6000);
    const res = await fetch(url, {
      redirect: "follow",
      signal: ctrl.signal,
      headers: { "user-agent": UA, accept: "text/html,application/xhtml+xml" },
    });
    const type = res.headers.get("content-type") ?? "";
    if (!type.includes("html")) {
      clearTimeout(timer);
      return { ...fallback, favicon: new URL("/favicon.ico", res.url || url).toString() };
    }
    const html = (await res.text()).slice(0, 400_000);
    clearTimeout(timer);
    const base = res.url || url;
    const headEnd = html.search(/<\/head>/i);
    const head = headEnd > 0 ? html.slice(0, headEnd) : html;

    // Title: <title>, else og:title
    let title = "";
    const t = head.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    if (t) title = t[1];
    if (!title.trim()) {
      for (const m of head.matchAll(/<meta\b[^>]*>/gi)) {
        const a = attrs(m[0]);
        if (a["property"] === "og:title" && a["content"]) title = a["content"];
      }
    }
    title = decodeEntities(title).replace(/\s+/g, " ").trim().slice(0, 200);

    // Favicon: rel=icon / shortcut icon first, then apple-touch-icon, then /favicon.ico
    let icon = "";
    let apple = "";
    for (const m of head.matchAll(/<link\b[^>]*>/gi)) {
      const a = attrs(m[0]);
      const rel = (a["rel"] ?? "").toLowerCase().split(/\s+/);
      if (!a["href"]) continue;
      if (rel.includes("mask-icon")) continue;
      if (rel.includes("icon") && !icon) icon = a["href"];
      else if (rel.includes("apple-touch-icon") && !apple) apple = a["href"];
    }
    const chosen = icon || apple || "/favicon.ico";
    let favicon = fallback.favicon;
    try {
      favicon = new URL(decodeEntities(chosen), base).toString();
    } catch {
      /* keep fallback */
    }
    return { title, favicon };
  } catch {
    return fallback;
  }
}
