import { createServerFn } from "@tanstack/react-start";
import { getCookie, setCookie, deleteCookie } from "@tanstack/react-start/server";
import { z } from "zod";

async function isAdmin() {
  const { SESSION_COOKIE, verifySessionToken } = await import("./redirect-auth.server");
  return verifySessionToken(getCookie(SESSION_COOKIE));
}

const reason = (e: unknown) => (e instanceof Error ? e.message : String(e));

export const getAdminState = createServerFn({ method: "GET" }).handler(async () => {
  if (!(await isAdmin())) return { authed: false as const };
  try {
    const { readSettings } = await import("./redirect-store.server");
    return { authed: true as const, ...(await readSettings()), problem: "" };
  } catch (e) {
    console.error(e);
    const { EMPTY } = await import("./redirect-store.server");
    return { authed: true as const, ...EMPTY, problem: reason(e) };
  }
});

export const adminLogin = createServerFn({ method: "POST" })
  .validator(z.object({ username: z.string().max(200), password: z.string().max(200) }))
  .handler(async ({ data }) => {
    const auth = await import("./redirect-auth.server");
    if (!(await auth.checkCredentials(data.username, data.password))) {
      await new Promise((r) => setTimeout(r, 600)); // slow down guessing
      return { ok: false as const, error: "Wrong username or password." };
    }
    setCookie(auth.SESSION_COOKIE, await auth.createSessionToken(), {
      httpOnly: true,
      secure: true,
      sameSite: "strict",
      path: "/",
      maxAge: auth.SESSION_SECONDS,
    });
    return { ok: true as const };
  });

export const adminLogout = createServerFn({ method: "POST" }).handler(async () => {
  const { SESSION_COOKIE } = await import("./redirect-auth.server");
  deleteCookie(SESSION_COOKIE, { path: "/" });
  return { ok: true as const };
});

const saveSchema = z.object({
  url: z.string().trim().max(2048),
  titleOverride: z.string().trim().max(200),
  lock: z.boolean(),
});

export const saveRedirectLink = createServerFn({ method: "POST" })
  .validator(saveSchema)
  .handler(async ({ data }) => {
    if (!(await isAdmin())) return { ok: false as const, error: "Session expired. Log in again." };
    const store = await import("./redirect-store.server");

    let current: Awaited<ReturnType<typeof store.readSettings>>;
    try {
      current = await store.readSettings();
    } catch (e) {
      console.error(e);
      return { ok: false as const, error: reason(e) };
    }
    if (current.locked) {
      return { ok: false as const, error: "The link is locked. Unlock it before changing it." };
    }

    // Empty = clear the link (the /redirect page then shows "not set").
    let url = data.url;
    if (url) {
      if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(url)) url = `https://${url}`;
      try {
        const parsed = new URL(url);
        if (parsed.protocol !== "http:" && parsed.protocol !== "https:") throw new Error();
        url = parsed.toString();
      } catch {
        return { ok: false as const, error: "That isn't a valid http(s) link." };
      }
    }
    if (!url && data.lock) {
      return { ok: false as const, error: "Add a link before locking." };
    }

    let title = "";
    let favicon = "";
    if (url) {
      const { fetchPageMeta } = await import("./redirect-meta.server");
      ({ title, favicon } = await fetchPageMeta(url));
    }

    const next = {
      url,
      title,
      favicon,
      titleOverride: data.titleOverride,
      locked: data.lock,
      updatedAt: new Date().toISOString(),
    };
    try {
      await store.writeSettings(next);
    } catch (e) {
      console.error(e);
      return { ok: false as const, error: `Couldn't save: ${reason(e)}` };
    }
    return { ok: true as const, ...next, updatedAt: next.updatedAt };
  });

export const unlockRedirect = createServerFn({ method: "POST" }).handler(async () => {
  if (!(await isAdmin())) return { ok: false as const, error: "Session expired. Log in again." };
  try {
    const store = await import("./redirect-store.server");
    const current = await store.readSettings();
    await store.writeSettings({ ...current, locked: false, updatedAt: new Date().toISOString() });
    return { ok: true as const };
  } catch (e) {
    console.error(e);
    return { ok: false as const, error: `Couldn't unlock: ${reason(e)}` };
  }
});
