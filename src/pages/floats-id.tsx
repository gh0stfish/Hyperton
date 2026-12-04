import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Helmet } from "../components/Helmet";
import { ArrowLeft, Cloud, ExternalLink, Gamepad2, Plus, RefreshCw, ShieldCheck, Trash2, Trophy, UserRound } from "lucide-react";
import { Button } from "../components/Button";
import { PlayerPortrait } from "../components/PlayerPortrait";
import { getFloatsClient } from "../helpers/floatsClient";
import { ACTIVE_SLOT_KEY, SAVE_KEY, floats, saveMeta, type FloatsProfile, type FloatsUser } from "../helpers/floats";
import type { GameSnapshot } from "../helpers/gameEngine";
import type { PlayerAppearance } from "../helpers/playerAppearance";
import styles from "./floats-id.module.css";

type SaveCard = { id: string; source: "local" | "cloud"; snapshot: GameSnapshot; updated: string };

const localSave = (): GameSnapshot | null => {
  try {
    const v = JSON.parse(localStorage.getItem(SAVE_KEY) || "null");
    return v?.state?.lore ? v : null;
  } catch {
    return null;
  }
};
const dateText = (v: string) => {
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? "Unknown" : d.toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
};

/** "Your lives": every Hyperton life saved to the player's Floats ID, plus the one on this device. */
export default function FloatsIdPage() {
  const nav = useNavigate();
  const sdk = floats();
  const [user, setUser] = useState<FloatsUser | null>(sdk?.user ?? null);
  const [profile, setProfile] = useState<FloatsProfile | null>(sdk?.profile ?? null);
  const [checked, setChecked] = useState(!sdk);
  const [saves, setSaves] = useState<SaveCard[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [deleting, setDeleting] = useState<string | null>(null);
  const activeSlot = localStorage.getItem(ACTIVE_SLOT_KEY);

  const refresh = useCallback(async (who: FloatsUser | null) => {
    if (!who) { setSaves([]); return; }
    setBusy(true);
    setError("");
    try {
      const sb = await getFloatsClient();
      const { data, error: e } = await sb.from("hyperton_saves").select("id,save_data,updated_at").eq("user_id", who.id).order("updated_at", { ascending: false });
      if (e) throw e;
      const cloud: SaveCard[] = (data || []).filter((r: any) => r.save_data?.state?.lore).map((r: any) => ({ id: r.id, source: "cloud", snapshot: r.save_data, updated: r.updated_at }));
      const local = localSave();
      // The device's life is listed separately only when it isn't one of the cloud lives already.
      const localIsCloud = !!activeSlot && cloud.some((c) => c.id === activeSlot);
      setSaves([...(local && !localIsCloud ? [{ id: "local-browser-save", source: "local" as const, snapshot: local, updated: new Date().toISOString() }] : []), ...cloud]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load your lives.");
    } finally {
      setBusy(false);
    }
  }, [activeSlot]);

  useEffect(() => {
    if (!sdk) return;
    let live = true;
    sdk.ready.then(() => { if (live) { setUser(sdk.user); setProfile(sdk.profile); setChecked(true); void refresh(sdk.user); } });
    const off = sdk.onAuth((u, p) => { if (!live) return; setUser(u); setProfile(p); setChecked(true); void refresh(u); });
    return () => { live = false; off(); };
  }, [sdk, refresh]);

  const importGuest = async () => {
    if (!user) return;
    const snapshot = localSave();
    if (!snapshot) return;
    setBusy(true);
    try {
      const sb = await getFloatsClient();
      const id = crypto.randomUUID();
      const { error: e } = await sb.from("hyperton_saves").insert({ id, user_id: user.id, save_data: snapshot, meta: { ...saveMeta(snapshot), source: "guest-import" }, updated_at: new Date().toISOString() });
      if (e) throw e;
      localStorage.setItem(ACTIVE_SLOT_KEY, id);
      setNotice("Guest life saved to your Floats ID. It now syncs to the cloud while you play.");
      await refresh(user);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Import failed.");
    } finally {
      setBusy(false);
    }
  };
  const open = (c: SaveCard) => {
    localStorage.setItem(SAVE_KEY, JSON.stringify(c.snapshot));
    if (c.source === "cloud") localStorage.setItem(ACTIVE_SLOT_KEY, c.id);
    else localStorage.removeItem(ACTIVE_SLOT_KEY);
    nav("/game");
  };
  const newLife = () => {
    localStorage.setItem(ACTIVE_SLOT_KEY, crypto.randomUUID());
    nav("/looks?new=1");
  };
  const remove = async (id: string) => {
    if (!user) return;
    setBusy(true);
    try {
      const sb = await getFloatsClient();
      const { error: e } = await sb.from("hyperton_saves").delete().eq("id", id).eq("user_id", user.id);
      if (e) throw e;
      if (localStorage.getItem(ACTIVE_SLOT_KEY) === id) localStorage.removeItem(ACTIVE_SLOT_KEY);
      setDeleting(null);
      setNotice("Life deleted from your Floats ID.");
      await refresh(user);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not delete that life.");
    } finally {
      setBusy(false);
    }
  };
  const achievements = sdk?.achievements.list() ?? [];
  const unlocked = achievements.filter((a) => a.unlocked).length;
  const cloudCount = saves.filter((s) => s.source === "cloud").length;

  return (
    <main className={styles.page}>
      <Helmet><title>Floats ID · Your lives</title></Helmet>
      <div className={styles.glowOne} />
      <div className={styles.glowTwo} />
      <div className={styles.shell}>
        <button className={styles.back} onClick={() => nav("/")}><ArrowLeft size={16} /> Back to Hyperton</button>

        {!checked ? (
          <section className={styles.panel}><p className={styles.intro}>Checking your Floats ID…</p></section>
        ) : !user ? (
          <section className={styles.panel}>
            <div className={styles.brand}><div className={styles.brandMark}>F</div><div><strong>FLOATS ID</strong><small>ONE ACCOUNT. YOUR WORLDS.</small></div></div>
            <div className={styles.iconWrap}><ShieldCheck size={22} /></div>
            <div className={styles.eyebrow}>YOUR LIVES IN THE CLOUD</div>
            <h1>Sign in to see the lives saved to your Floats ID.</h1>
            <p className={styles.intro}>Cloud lives follow you to any device. You can also keep playing as a guest with the life saved on this device.</p>
            <div className={styles.form}>
              <Button size="lg" className={styles.submit} onClick={() => void sdk?.openAccount()} disabled={!sdk}><UserRound size={17} /> Sign in with Floats ID</Button>
              <Button size="lg" variant="outline" className={styles.google} onClick={() => nav("/")}>Continue as a guest</Button>
              {!sdk && <div className={styles.error}>Floats ID could not load. You can still play as a guest.</div>}
            </div>
          </section>
        ) : (
          <section className={styles.workspace}>
            <div className={styles.welcome}>
              <div>
                <div className={styles.eyebrow}>FLOATS ID · HYPERTON</div>
                <h1>Your lives.</h1>
                <p>{profile ? `${profile.display_name} · @${profile.username}#${profile.tag}` : user.email} · {cloudCount} cloud {cloudCount === 1 ? "save" : "saves"}</p>
              </div>
              <Button size="sm" variant="outline" onClick={() => void sdk?.openAccount()}><UserRound size={15} /> Account</Button>
            </div>
            {error && <div className={styles.error}>{error}</div>}
            {notice && <div className={styles.success}>{notice}</div>}
            <div className={styles.libraryActions}>
              <Button onClick={newLife}><Plus size={16} /> New life</Button>
              <Button variant="outline" onClick={() => void refresh(user)} disabled={busy}><RefreshCw size={15} /> Refresh</Button>
            </div>
            {saves.some((s) => s.source === "local") && (
              <div className={styles.importBox}>
                <div><strong>Guest life found on this device</strong><p>Save it to your Floats ID so it syncs to the cloud while you play.</p></div>
                <Button size="sm" onClick={importGuest} disabled={busy}>Save to Floats ID</Button>
              </div>
            )}
            <div className={styles.saveGrid}>
              {saves.length === 0 ? (
                <div className={styles.empty}><Cloud size={26} /><h2>No lives yet</h2><p>Begin a new life and it will be saved to your Floats ID as you play.</p><Button onClick={newLife}><Plus size={16} /> Begin your first life</Button></div>
              ) : saves.map((c) => {
                const s = c.snapshot.state;
                const a = s.appearance as PlayerAppearance | null;
                return (
                  <article className={styles.saveCard} key={c.id}>
                    <div className={styles.saveTop}>
                      <span className={c.source === "local" ? styles.localTag : styles.cloudTag}>{c.source === "local" ? "THIS DEVICE ONLY" : c.id === activeSlot ? "CLOUD · ON THIS DEVICE" : "CLOUD SAVE"}</span>
                      <span className={styles.level}>LVL {s.level || 1}</span>
                    </div>
                    <div className={styles.character}>
                      {a ? <PlayerPortrait name={s.name} appearance={a} size={56} /> : <div className={styles.avatarFallback}>{(s.name || "?").slice(0, 1)}</div>}
                      <div className={styles.characterInfo}>
                        <h2>{s.name || "Unnamed life"}</h2>
                        <strong>$ {Number(s.money || 0).toLocaleString()} · Day {s.day || 1}</strong>
                        <small>Last played · {dateText(c.updated)}</small>
                      </div>
                    </div>
                    <div className={styles.cardActions}>
                      <Button size="sm" onClick={() => open(c)}>Continue life</Button>
                      {c.source === "cloud" && <Button size="sm" variant="ghost" onClick={() => setDeleting(c.id)} aria-label="Delete life"><Trash2 size={15} /></Button>}
                    </div>
                    {deleting === c.id && (
                      <div className={styles.deleteConfirm}>
                        <span>Delete this life?</span>
                        <Button size="sm" variant="outline" onClick={() => setDeleting(null)}>Keep</Button>
                        <Button size="sm" onClick={() => void remove(c.id)} disabled={busy}>Delete</Button>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
            <a className={styles.playLink} href={sdk?.LAUNCHER_URL} target="_blank" rel="noreferrer">
              <Trophy size={19} />
              <span><strong>Achievements: {unlocked} of {achievements.length}</strong><small>See them all, and what to do next, in the Floats launcher.</small></span>
              <ExternalLink size={16} />
            </a>
            <p className={styles.footer}><Gamepad2 size={13} /> Every life you play while signed in saves to the cloud automatically.</p>
          </section>
        )}
      </div>
    </main>
  );
}
