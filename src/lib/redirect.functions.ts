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
  const empty = {
    authed: true as const,
    url: "",
    title: "",
    titleOverride: "",
    favicon: "",
    locked: false,
    updatedAt: null as string | null,
    problem: "",
  };
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("redirect_settings")
      .select("url, title, title_override, favicon, locked, updated_at")
      .eq("id", 1)
      .maybeSingle();
    if (error) return { ...empty, problem: error.message };
    return {
      ...empty,
      url: data?.url ?? "",
      title: data?.title ?? "",
      titleOverride: data?.title_override ?? "",
      favicon: data?.favicon ?? "",
      locked: data?.locked ?? false,
      updatedAt: data?.updated_at ?? null,
    };
  } catch (e) {
    console.error(e);
    return { ...empty, problem: reason(e) };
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
    let supabaseAdmin: typeof import("@/integrations/supabase/client.server").supabaseAdmin;
    let current: { locked: boolean } | null = null;
    try {
      ({ supabaseAdmin } = await import("@/integrations/supabase/client.server"));
      const r = await supabaseAdmin.from("redirect_settings").select("locked").eq("id", 1).maybeSingle();
      current = r.data;
    } catch (e) {
      console.error(e);
      return { ok: false as const, error: `Database problem: ${reason(e)}` };
    }
    if (current?.locked) {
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

    const row = {
      id: 1,
      url,
      title,
      favicon,
      title_override: data.titleOverride,
      locked: data.lock,
      updated_at: new Date().toISOString(),
    };
    const { error } = await supabaseAdmin.from("redirect_settings").upsert(row);
    if (error) {
      console.error(error);
      return { ok: false as const, error: `Couldn't save: ${error.message}` };
    }
    return {
      ok: true as const,
      url,
      title,
      titleOverride: data.titleOverride,
      favicon,
      locked: data.lock,
      updatedAt: row.updated_at,
    };
  });

export const unlockRedirect = createServerFn({ method: "POST" }).handler(async () => {
  if (!(await isAdmin())) return { ok: false as const, error: "Session expired. Log in again." };
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("redirect_settings")
      .update({ locked: false, updated_at: new Date().toISOString() })
      .eq("id", 1);
    if (error) throw new Error(error.message);
    return { ok: true as const };
  } catch (e) {
    console.error(e);
    return { ok: false as const, error: `Couldn't unlock: ${reason(e)}` };
  }
});
