// Server-only storage for the /redirect link.
// Uses Cloudflare KV when deployed on Cloudflare (REDIRECT_KV),
// and provides a persistent memory fallback for local dev / preview environments.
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

// Global in-memory fallback so local dev / preview doesn't crash without Cloudflare bindings
declare global {
  // eslint-disable-next-line no-var
  var __REDIRECT_DEV_STORE__: Map<string, string> | undefined;
}

const memoryStore = (globalThis.__REDIRECT_DEV_STORE__ ??= new Map<string, string>());

async function kv(): Promise<KV> {
  try {
    const { env } = await import("cloudflare:workers");
    if (env?.REDIRECT_KV) {
      return env.REDIRECT_KV as KV;
    }
  } catch {
    // cloudflare:workers module is not present in standard Node / preview environments
  }

  // Fallback storage when Cloudflare KV is not available
  return {
    async get(key: string) {
      return memoryStore.get(key) ?? null;
    },
    async put(key: string, value: string) {
      memoryStore.set(key, value);
    },
  };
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

// Random secret generated once and stored; used to sign admin sessions.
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
