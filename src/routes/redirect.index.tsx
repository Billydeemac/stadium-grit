import { createFileRoute } from "@tanstack/react-router";

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// stilltheproblem.store/redirect — holds no content. It borrows the saved
// destination's tab title and favicon (so the tab and link previews match),
// then immediately forwards the visitor to that destination.
export const Route = createFileRoute("/redirect/")({
  server: {
    handlers: {
      GET: async () => {
        const base = { "cache-control": "no-store", "x-robots-tag": "noindex" };
        let data: {
          url: string;
          title: string;
          title_override: string;
          favicon: string;
        } | null = null;
        try {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const res = await supabaseAdmin
            .from("redirect_settings")
            .select("url, title, title_override, favicon")
            .eq("id", 1)
            .maybeSingle();
          if (res.error) throw new Error(res.error.message);
          data = res.data;
        } catch (e) {
          console.error(e);
          return new Response("Temporarily unavailable.", {
            status: 503,
            headers: { ...base, "content-type": "text/plain; charset=utf-8" },
          });
        }
        if (!data?.url) {
          return new Response("No destination has been set yet.", {
            status: 404,
            headers: { ...base, "content-type": "text/plain; charset=utf-8" },
          });
        }

        const url = data.url;
        const title = data.title_override || data.title || new URL(url).hostname;
        const icon = data.favicon ? `<link rel="icon" href="${esc(data.favicon)}">` : "";
        const jsUrl = JSON.stringify(url).replace(/</g, "\\u003c");

        const html = `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${esc(title)}</title>
${icon}
<meta property="og:title" content="${esc(title)}">
<meta property="og:url" content="${esc(url)}">
<meta http-equiv="refresh" content="0;url=${esc(url)}">
<style>html,body{margin:0;height:100%;background:#fff;color:#555;font:14px system-ui,sans-serif}body{display:flex;align-items:center;justify-content:center}</style>
</head><body>
<noscript><a href="${esc(url)}">Continue</a></noscript>
<script>location.replace(${jsUrl});</script>
</body></html>`;

        return new Response(html, {
          status: 200,
          headers: { ...base, "content-type": "text/html; charset=utf-8" },
        });
      },
    },
  },
});
