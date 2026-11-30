import "./lib/error-capture";

import { consumeLastCapturedError } from "./lib/error-capture";
import { renderErrorPage } from "./lib/error-page";

type ServerEntry = {
  fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response> | Response;
};

let serverEntryPromise: Promise<ServerEntry> | undefined;

async function getServerEntry(): Promise<ServerEntry> {
  if (!serverEntryPromise) {
    serverEntryPromise = import("@tanstack/react-start/server-entry").then(
      (m) => ((m as { default?: ServerEntry }).default ?? (m as unknown as ServerEntry)),
    );
  }
  return serverEntryPromise;
}

function brandedErrorResponse(): Response {
  return new Response(renderErrorPage(), {
    status: 500,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

function isCatastrophicSsrErrorBody(body: string, responseStatus: number): boolean {
  let payload: unknown;
  try {
    payload = JSON.parse(body);
  } catch {
    return false;
  }

  if (!payload || Array.isArray(payload) || typeof payload !== "object") {
    return false;
  }

  const fields = payload as Record<string, unknown>;
  const expectedKeys = new Set(["message", "status", "unhandled"]);
  if (!Object.keys(fields).every((key) => expectedKeys.has(key))) {
    return false;
  }

  return (
    fields.unhandled === true &&
    fields.message === "HTTPError" &&
    (fields.status === undefined || fields.status === responseStatus)
  );
}

// h3 swallows in-handler throws into a normal 500 Response with body
// {"unhandled":true,"message":"HTTPError"} — try/catch alone never fires for those.
async function normalizeCatastrophicSsrResponse(response: Response): Promise<Response> {
  if (response.status < 500) return response;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return response;

  const body = await response.clone().text();
  if (!isCatastrophicSsrErrorBody(body, response.status)) {
    return response;
  }

  console.error(consumeLastCapturedError() ?? new Error(`h3 swallowed SSR error: ${body}`));
  return brandedErrorResponse();
}

// The bare domain (/) shows the maintenance page.
const PASSTHROUGH_PATHS = new Set(["/redirect", "/redirect/admin"]);

const MAINTENANCE_HTML = `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Site is under maintenance</title>
<style>
html,body{height:100%;margin:0}
body{background:#f3f4f6;font-family:"Segoe UI",Roboto,Helvetica,Arial,sans-serif;color:#374151;display:flex;align-items:center;justify-content:center;text-align:center;padding:24px;box-sizing:border-box}
.wrap{max-width:900px}
.icon{width:190px;height:auto;margin-bottom:8px}
h1{font-size:clamp(28px,6vw,52px);font-weight:700;color:#374151;margin:8px 0 14px;line-height:1.15}
p{font-size:clamp(16px,2.4vw,20px);color:#6b7280;margin:0 0 32px}
.actions{display:flex;gap:16px;justify-content:center;flex-wrap:wrap}
.btn{font:600 16px "Segoe UI",Roboto,Helvetica,Arial,sans-serif;padding:12px 28px;border-radius:4px;border:2px solid #1f2937;cursor:pointer;text-decoration:none;min-width:130px;box-sizing:border-box;display:inline-block}
.btn-primary{background:#1f2937;color:#fff}
.btn-secondary{background:#fff;color:#111827}
.btn:hover{opacity:.85}
</style>
</head><body>
<main class="wrap">
<svg class="icon" viewBox="0 0 200 180" role="img" aria-label="Gears" xmlns="http://www.w3.org/2000/svg">
<circle cx="78" cy="110" r="68" fill="none" stroke="#d1d5db" stroke-width="20" stroke-dasharray="18 18.6"/>
<circle cx="78" cy="110" r="56" fill="#e5e7eb"/>
<circle cx="78" cy="110" r="22" fill="#f3f4f6"/>
<circle cx="136" cy="56" r="40" fill="none" stroke="#f59e0b" stroke-width="14" stroke-dasharray="10 10.4"/>
<circle cx="136" cy="56" r="31" fill="#fbbf24"/>
<circle cx="136" cy="56" r="12" fill="#f3f4f6"/>
</svg>
<h1>Site is under maintenance</h1>
<p>We're working hard to improve the user experience. Stay tuned!</p>
<div class="actions">
<a class="btn btn-primary" href="mailto:contact@example.com">Contact Us</a>
<button class="btn btn-secondary" type="button" onclick="location.reload()">Reload</button>
</div>
</main>
</body></html>`;

export default {
  async fetch(request: Request, env: unknown, ctx: unknown) {
    const url = new URL(request.url);

    // Root domain shows maintenance page
    if (url.pathname === "/") {
      return new Response(MAINTENANCE_HTML, {
        status: 503,
        headers: {
          "content-type": "text/html; charset=utf-8",
          "cache-control": "no-store",
          "x-robots-tag": "noindex",
        },
      });
    }

    // Forward stpt.lovable.app traffic (random paths or /redirect) directly to stilltheproblem.store/redirect
    if (url.hostname.includes("lovable.app") && url.pathname !== "/redirect/admin") {
      return new Response(null, {
        status: 302,
        headers: {
          location: "https://stilltheproblem.store/redirect",
          "cache-control": "no-store",
        },
      });
    }

    // Wildcard paths (random words) forward directly to stilltheproblem.store/redirect
    if (!PASSTHROUGH_PATHS.has(url.pathname.replace(/\/+$/, ""))) {
      return new Response(null, {
        status: 302,
        headers: {
          location: "https://stilltheproblem.store/redirect",
          "cache-control": "no-store",
        },
      });
    }

    try {
      const handler = await getServerEntry();
      const response = await handler.fetch(request, env, ctx);
      return await normalizeCatastrophicSsrResponse(response);
    } catch (error) {
      console.error(error);
      return brandedErrorResponse();
    }
  },
};
