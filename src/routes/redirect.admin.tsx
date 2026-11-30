import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useState } from "react";
import {
  adminLogin,
  adminLogout,
  getAdminState,
  saveRedirectLink,
  unlockRedirect,
} from "@/lib/redirect.functions";

export const Route = createFileRoute("/redirect/admin")({
  head: () => ({
    meta: [{ title: "Redirect admin" }, { name: "robots", content: "noindex,nofollow" }],
  }),
  loader: () => getAdminState(),
  component: AdminPage,
});

const field =
  "w-full border border-input bg-midnight-deep px-3 py-3 text-sm text-dust outline-none focus:border-caution disabled:opacity-60";
const primary =
  "border border-caution bg-caution px-5 py-3 text-sm font-bold text-midnight disabled:opacity-50";
const secondary = "border border-border px-5 py-3 text-sm disabled:opacity-50";

function AdminPage() {
  const state = Route.useLoaderData();
  return (
    <main className="admin-page min-h-screen bg-midnight px-5 py-16 text-dust">
      <div className="mx-auto max-w-xl">
        <h1 className="display text-6xl">Redirect</h1>
        <p className="mt-2 text-sm text-muted-foreground">stilltheproblem.store/redirect</p>
        <div className="wood-divider my-8" />
        {state.authed ? <Editor {...state} /> : <Login />}
      </div>
    </main>
  );
}

function Login() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    setError("");
    const res = await adminLogin({ data: { username, password } });
    setBusy(false);
    if (!res.ok) return setError(res.error);
    router.invalidate();
  }

  return (
    <div className="space-y-4">
      <label className="block text-sm">
        Username
        <input
          className={`${field} mt-1`}
          value={username}
          autoComplete="username"
          onChange={(e) => setUsername(e.target.value)}
        />
      </label>
      <label className="block text-sm">
        Password
        <input
          className={`${field} mt-1`}
          type="password"
          value={password}
          autoComplete="current-password"
          onChange={(e) => setPassword(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && submit()}
        />
      </label>
      {error && <p className="text-sm text-destructive">{error}</p>}
      <button className={primary} disabled={busy || !username || !password} onClick={submit}>
        {busy ? "Checking…" : "Log in"}
      </button>
    </div>
  );
}

type EditorProps = {
  url: string;
  title: string;
  titleOverride: string;
  favicon: string;
  locked: boolean;
  updatedAt: string | null;
  problem: string;
};

function Editor(props: EditorProps) {
  const router = useRouter();
  const [live, setLive] = useState(props); // what is saved right now
  const [url, setUrl] = useState(props.url);
  const [titleOverride, setTitleOverride] = useState(props.titleOverride);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const dirty = url !== live.url || titleOverride !== live.titleOverride;
  const shownTitle = live.titleOverride || live.title;

  async function save(lock: boolean) {
    setBusy(true);
    setError("");
    const res = await saveRedirectLink({ data: { url, titleOverride, lock } });
    setBusy(false);
    if (!res.ok) {
      if (res.error.startsWith("Session")) router.invalidate();
      return setError(res.error);
    }
    setLive({
      problem: "",
      url: res.url,
      title: res.title,
      titleOverride: res.titleOverride,
      favicon: res.favicon,
      locked: res.locked,
      updatedAt: res.updatedAt,
    });
    setUrl(res.url);
  }

  async function unlock() {
    setBusy(true);
    setError("");
    const res = await unlockRedirect();
    setBusy(false);
    if (!res.ok) return setError(res.error);
    setLive({ ...live, locked: false });
  }

  async function logout() {
    await adminLogout();
    router.invalidate();
  }

  return (
    <div className="space-y-6">
      {props.problem && (
        <div className="border border-destructive p-4 text-sm">
          <p className="font-bold text-destructive">The database isn't reachable</p>
          <p className="mt-1 break-words">{props.problem}</p>
          <p className="mt-2 text-xs text-muted-foreground">
            Send this message to whoever is fixing the site. Saving won't work until it's gone.
          </p>
        </div>
      )}
      <div className="border border-border p-4">
        <p className="text-sm">
          {live.locked ? (
            <span className="font-bold text-caution">Locked</span>
          ) : (
            <span className="font-bold">Unlocked</span>
          )}
          <span className="text-muted-foreground">
            {live.locked
              ? " — /redirect stays on this link until you unlock it."
              : " — you can change the link."}
          </span>
        </p>
        {live.url ? (
          <div className="mt-4 flex items-start gap-3">
            {live.favicon && (
              <img
                src={live.favicon}
                alt=""
                width={20}
                height={20}
                referrerPolicy="no-referrer"
                className="mt-0.5 h-5 w-5 shrink-0"
              />
            )}
            <div className="min-w-0 text-sm">
              <p className="font-bold">{shownTitle || "(no title found)"}</p>
              <a
                className="block break-all text-caution underline"
                href={live.url}
                target="_blank"
                rel="noreferrer"
              >
                {live.url}
              </a>
              {live.updatedAt && (
                <p className="mt-1 text-xs text-muted-foreground">
                  Saved {new Date(live.updatedAt).toLocaleString()}
                </p>
              )}
            </div>
          </div>
        ) : (
          <p className="mt-4 text-sm text-muted-foreground">
            No link yet. /redirect shows a 404 until you save one.
          </p>
        )}
      </div>

      <label className="block text-sm">
        Destination link
        <input
          className={`${field} mt-1`}
          value={url}
          disabled={live.locked}
          placeholder="https://drive.google.com/…"
          inputMode="url"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          onChange={(e) => setUrl(e.target.value)}
        />
      </label>
      <label className="block text-sm">
        Tab title <span className="text-muted-foreground">(optional)</span>
        <input
          className={`${field} mt-1`}
          value={titleOverride}
          disabled={live.locked}
          placeholder="Leave blank to use the link's own title"
          onChange={(e) => setTitleOverride(e.target.value)}
        />
        <span className="mt-1 block text-xs text-muted-foreground">
          The favicon and title are copied from the link when you save. Fill this in only if the
          detected title is wrong.
        </span>
      </label>
      {error && <p className="text-sm text-destructive">{error}</p>}

      <div className="flex flex-wrap items-center gap-3">
        {live.locked ? (
          <button className={primary} disabled={busy} onClick={unlock}>
            {busy ? "Unlocking…" : "Unlock"}
          </button>
        ) : (
          <>
            <button className={secondary} disabled={busy || !dirty} onClick={() => save(false)}>
              {busy ? "Saving…" : "Save"}
            </button>
            <button className={primary} disabled={busy || !url.trim()} onClick={() => save(true)}>
              {dirty ? "Save & lock" : "Lock"}
            </button>
          </>
        )}
        <a className={secondary} href="/redirect" target="_blank" rel="noreferrer">
          Test /redirect
        </a>
        <button className="ml-auto text-sm text-muted-foreground underline" onClick={logout}>
          Log out
        </button>
      </div>
    </div>
  );
}
