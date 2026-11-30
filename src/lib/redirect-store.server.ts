// Server-only storage for the /redirect link, kept in Cloudflare KV.
// Requires a KV namespace bound to the Worker with the variable name REDIRECT_KV.
export type Settings = {
  url: string;
  title: string;
  titleOverride: string;
  favicon: string;
  locked: boolean;
  updatedAt: string | null;
};

export const EMPTY: Settings = {
  url: "",
  title: "",
  titleOverride: "",
  favicon: "",
  locked: false,
  updatedAt: null,
};

type KV = {
  get(key: string): Promise<string | null>;
  put(key: string, value: string): Promise<void>;
};

async function kv(): Promise<KV> {
  const { env } = await import("cloudflare:workers");
  const ns = env?.REDIRECT_KV as KV | undefined;
  if (!ns) {
    throw new Error(
      "Storage isn't connected. In Cloudflare, bind a KV namespace to this Worker with the variable name REDIRECT_KV.",
    );
  }
  return ns;
}

export async function readSettings(): Promise<Settings> {
  const raw = await (await kv()).get("settings");
  if (!raw) return EMPTY;
  try {
    return { ...EMPTY, ...JSON.parse(raw) };
  } catch {
    return EMPTY;
  }
}

export async function writeSettings(s: Settings) {
  await (await kv()).put("settings", JSON.stringify(s));
}

// Random secret generated once and kept in KV; used to sign admin sessions.
export async function getSessionSecret(): Promise<string> {
  const store = await kv();
  let secret = await store.get("session_secret");
  if (!secret) {
    const bytes = crypto.getRandomValues(new Uint8Array(32));
    secret = [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
    await store.put("session_secret", secret);
  }
  return secret;
}
