import { useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { Bell, Briefcase, CheckCheck, ChevronLeft, MessageSquarePlus, Search, Send, X } from "lucide-react";
import { AppLogo } from "./AppIcons";
import { Input } from "./Input";
import { LeadtoolAvatar } from "./LeadtoolAvatar";
import { ContactPortrait } from "./NpcViews";
import { NEWS, formatGameTime } from "../helpers/gameEngine";
import type { GameState } from "../helpers/gameEngine";
import { formatDate } from "../helpers/hypertonCalendar";
import { getCompany } from "../helpers/companiesData";
import { getJob } from "../helpers/jobsData";
import { buildContacts } from "../helpers/relationships";
import type { ContactRef } from "../helpers/relationships";
import { hypeContacts, hypeStatusOf, markHypeRead, markHypeSpecialSeen, nowOf, sendHypeMessage } from "../helpers/hypeMessaging";
import type { HypeMessage } from "../helpers/hypeMessaging";
import { playerOptions, renderPlayerOption } from "../helpers/pulseEngine";
import styles from "./HypeApp.module.css";
import { Glyph, IconText } from "./Glyph";

interface HypeProps {
  state: GameState;
  /** Applies a pure state change with NO time passing (texting costs no time, energy or hunger). */
  hypeUpdate: (fn: (s: GameState) => GameState) => void;
  act: (id: string) => void;
  onHome: () => void;
  /** Lets a caller open straight into a conversation or the new-chat picker (used by the examples). */
  startThread?: string;
  startPicking?: boolean;
}

type SpecialId = "leadtool-looks" | "parent-offer" | "alerts";
type View = { kind: "list" } | { kind: "thread"; key: string } | { kind: "special"; id: SpecialId };

interface ChatRow {
  id: string;
  title: string;
  preview: string;
  lastAt: number;
  unread: number;
  contact?: ContactRef;
  special?: SpecialId;
}

const hourOf = (abs: number) => ((abs % 24) + 24) % 24;
const dayOf = (abs: number) => Math.floor(abs / 24) + 1;

function stampFor(state: GameState, abs: number): string {
  const day = dayOf(abs);
  if (day === state.day) return formatGameTime(hourOf(abs), state.timeFormat);
  if (day === state.day - 1) return "Yesterday";
  return `Day ${day}`;
}

const ACTIVITY_CHOICES = ["coffee", "movie", "gym", "hike", "dinner", "gaming", "walk", "party"];

/** A person's portrait, wherever they appear in Hype. */
function Face({ contact, size }: { contact: ContactRef; size: number }) {
  return <ContactPortrait contact={contact} size={size} />;
}

export function HypeApp({ state, hypeUpdate, act, onHome, startThread, startPicking = false }: HypeProps) {
  const [view, setView] = useState<View>(startThread ? { kind: "thread", key: startThread } : { kind: "list" });
  const [picking, setPicking] = useState(startPicking);
  const [query, setQuery] = useState("");

  const all = useMemo(() => {
    const c = buildContacts(state);
    const allowed = new Set(hypeContacts(state).map((x) => x.key));
    return [...c.family, ...c.friends, ...c.work, ...c.locals].filter((x) => allowed.has(x.key));
  }, [state.lore, state.friends, state.employment, state.tutorialStage, state.relationshipScores]);
  const byKey = useMemo(() => new Map(all.map((c) => [c.key, c])), [all]);

  const hype = state.hype;
  const seen = hype?.seenSpecial ?? [];
  const looksArrived = state.looksOffer === "used" || (state.looksOffer === "open" && state.day >= state.looksOfferDay);
  const nick = state.guideNickname;

  const rows = useMemo<ChatRow[]>(() => {
    const out: ChatRow[] = [];
    for (const t of Object.values(hype?.threads ?? {})) {
      const contact = byKey.get(t.key);
      const last = t.messages[t.messages.length - 1];
      if (!contact || !last) continue;
      out.push({ id: t.key, title: contact.display, preview: `${last.from === "me" ? "You: " : ""}${last.text}`, lastAt: t.lastAt, unread: t.unread, contact });
    }
    if (looksArrived) out.push({ id: "leadtool-looks", special: "leadtool-looks", title: "Leadtool", preview: state.looksOffer === "used" ? `Whoa. ${nick}. Look at you.` : "DON'T ask how I got your number. I sent you something.", lastAt: (Math.max(1, state.looksOfferDay || 1) - 1) * 24 + 8, unread: seen.includes("leadtool-looks") ? 0 : 1 });
    if (state.parentJobOffer) out.push({ id: "parent-offer", special: "parent-offer", title: "Family · Job offer", preview: "Your parent has a position available at the family business.", lastAt: (state.parentJobOffer.offeredDay - 1) * 24 + 9, unread: seen.includes("parent-offer") ? 0 : 1 });
    const latest = [...(state.newsArticles || [])].sort((a, b) => b.day * 24 + b.hour - (a.day * 24 + a.hour))[0];
    out.push({ id: "alerts", special: "alerts", title: "City Alerts", preview: state.headline || NEWS[0], lastAt: latest ? (latest.day - 1) * 24 + latest.hour : 0, unread: 0 });
    return out.sort((a, b) => b.lastAt - a.lastAt || a.title.localeCompare(b.title));
  }, [hype, byKey, looksArrived, state.looksOffer, state.looksOfferDay, state.parentJobOffer, state.newsArticles, state.headline, nick, seen.join("|")]);

  const q = query.trim().toLowerCase();
  const shownRows = q ? rows.filter((r) => r.title.toLowerCase().includes(q) || r.preview.toLowerCase().includes(q)) : rows;
  const people = q ? all.filter((c) => c.display.toLowerCase().includes(q) || c.relation.toLowerCase().includes(q)) : [];

  const openContact = (c: ContactRef) => { setPicking(false); setQuery(""); setView({ kind: "thread", key: c.key }); };
  const openRow = (r: ChatRow) => {
    if (r.special) { hypeUpdate((s) => markHypeSpecialSeen(s, r.special!)); setView({ kind: "special", id: r.special }); }
    else setView({ kind: "thread", key: r.id });
  };

  // ---------- one conversation ----------
  if (view.kind === "thread") {
    const contact = byKey.get(view.key);
    if (contact) return <Thread state={state} contact={contact} hypeUpdate={hypeUpdate} onBack={() => setView({ kind: "list" })} />;
  }

  // ---------- Leadtool / City Alerts / job offer ----------
  if (view.kind === "special") {
    return <SpecialThread id={view.id} state={state} act={act} onBack={() => setView({ kind: "list" })} />;
  }

  // ---------- chat list ----------
  const renderRow = (r: ChatRow) => (
    <li key={r.id}>
      <button className={`${styles.row} ${r.unread ? styles.unreadRow : ""}`} onClick={() => openRow(r)} aria-label={`${r.title}. ${r.unread ? `${r.unread} unread. ` : ""}${r.preview}`}>
        {r.contact ? <Face contact={r.contact} size={46} />
          : r.special === "leadtool-looks" ? <LeadtoolAvatar size={46} />
          : <span className={styles.sysIcon} style={{ ["--c" as string]: r.special === "alerts" ? "#c4122f" : "#d98a00" }}>{r.special === "alerts" ? <Bell size={20} /> : <Briefcase size={20} />}</span>}
        <span className={styles.rowText}>
          <strong>{r.title}</strong>
          <span><IconText text={r.preview} /></span>
        </span>
        <span className={styles.meta}>
          <small>{r.lastAt ? stampFor(state, r.lastAt) : ""}</small>
          {r.unread > 0 && <span className={styles.badge}>{r.unread}</span>}
        </span>
      </button>
    </li>
  );

  const hasChats = rows.some((r) => r.contact);

  return (
    <div className={styles.app}>
      <header className={styles.header}>
        <button className={styles.iconBtn} onClick={onHome} aria-label="Back to home screen"><ChevronLeft size={18} /></button>
        <div className={styles.brand}><AppLogo id="messages" size={26} /><strong>Hype</strong></div>
        <span />
      </header>

      <div className={styles.searchWrap}>
        <Search size={14} />
        <Input className={styles.search} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search chats or people" aria-label="Search chats or people" />
      </div>

      <ul className={styles.list}>
        {shownRows.length > 0 && q && <li className={styles.sectionLabel}>CHATS</li>}
        {shownRows.map(renderRow)}
        {q && people.length > 0 && <li className={styles.sectionLabel}>PEOPLE</li>}
        {q && people.map((c) => (
          <li key={`p-${c.key}`}>
            <button className={styles.row} onClick={() => openContact(c)}>
              <Face contact={c} size={46} />
              <span className={styles.rowText}><strong>{c.display}</strong><span>{c.relation} · tap to message</span></span>
              <span />
            </button>
          </li>
        ))}
        {q && shownRows.length === 0 && people.length === 0 && <li><p className={styles.empty}><strong>No one found</strong>Try another name.</p></li>}
        {!q && !hasChats && (
          <li><p className={styles.empty}><strong>No chats yet</strong>Tap the new chat button to text your family and friends. Texting costs no time or energy.</p></li>
        )}
      </ul>

      <button className={styles.fab} onClick={() => setPicking(true)} aria-label="New chat"><MessageSquarePlus size={22} /></button>

      {picking && <NewChat state={state} contacts={all} onClose={() => setPicking(false)} onPick={openContact} />}
    </div>
  );
}

/** Pick anyone you can text. Includes new friends the moment you make them. */
function NewChat({ state, contacts, onClose, onPick }: { state: GameState; contacts: ContactRef[]; onClose: () => void; onPick: (c: ContactRef) => void }) {
  const [q, setQ] = useState("");
  const needle = q.trim().toLowerCase();
  const match = (c: ContactRef) => !needle || c.display.toLowerCase().includes(needle) || c.relation.toLowerCase().includes(needle);
  const section = (label: string, list: ContactRef[], emptyText?: string) => {
    const sorted = list.filter(match).sort((a, b) => a.display.localeCompare(b.display));
    if (!sorted.length && (needle || !emptyText)) return null;
    return (
      <li key={label}>
        <div className={styles.sectionLabel}>{label}</div>
        {sorted.length === 0 ? <p className={styles.empty}>{emptyText}</p> : (
          <ul style={{ margin: 0, padding: 0, listStyle: "none" }}>
            {sorted.map((c) => (
              <li key={c.key}>
                <button className={styles.row} onClick={() => onPick(c)}>
                  <Face contact={c} size={40} />
                  <span className={styles.rowText}><strong>{c.display}</strong><span>{c.relation}</span></span>
                  <span />
                </button>
              </li>
            ))}
          </ul>
        )}
      </li>
    );
  };
  const family = contacts.filter((c) => c.group === "family");
  const friends = contacts.filter((c) => c.group === "friend");
  const work = contacts.filter((c) => c.group === "work");
  const locals = contacts.filter((c) => c.group === "local");
  void state;
  return (
    <div className={styles.sheet} role="dialog" aria-label="New chat">
      <header className={styles.header}>
        <button className={styles.iconBtn} onClick={onClose} aria-label="Close"><X size={18} /></button>
        <span className={styles.sheetTitle}>New chat</span>
        <span />
      </header>
      <div className={styles.searchWrap}>
        <Search size={14} />
        <Input className={styles.search} autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search for a name" aria-label="Search for a name" />
      </div>
      <ul className={styles.list} style={{ paddingBottom: 16 }}>
        {section("FAMILY", family)}
        {section("FRIENDS", friends, "Meet people at the park, gym or downtown. New friends show up here.")}
        {section("COWORKERS", work)}
        {section("PEOPLE IN TOWN", locals)}
        {needle && contacts.filter(match).length === 0 && <li><p className={styles.empty}><strong>No one found</strong>Try another name.</p></li>}
      </ul>
    </div>
  );
}

/** One PULSE conversation: WhatsApp-style chat with iMessage-style bubbles. */
function Thread({ state, contact, hypeUpdate, onBack }: { state: GameState; contact: ContactRef; hypeUpdate: HypeProps["hypeUpdate"]; onBack: () => void }) {
  const thread = state.hype?.threads[contact.key];
  const messages = thread?.messages ?? [];
  const [text, setText] = useState("");
  const [, bump] = useState(0);
  const [typing, setTyping] = useState(false);
  const revealed = useRef<Set<string>>(new Set(messages.map((m) => m.id)));
  const scroller = useRef<HTMLDivElement>(null);
  const status = hypeStatusOf(state, contact.key);
  const pendingReply = !!state.hype?.pending.some((p) => p.key === contact.key);

  // Opening a chat reads it.
  useEffect(() => {
    if (thread && thread.unread > 0) hypeUpdate((s) => markHypeRead(s, contact.key));
  }, [thread?.unread, contact.key]);

  // A reply that arrives while the chat is open shows "typing…" for a moment first.
  useEffect(() => {
    const fresh = messages.filter((m) => m.from === "them" && !revealed.current.has(m.id));
    if (!fresh.length) return;
    setTyping(true);
    const ids = fresh.map((m) => m.id);
    const t = window.setTimeout(() => {
      ids.forEach((id) => revealed.current.add(id));
      setTyping(false);
      bump((n) => n + 1);
    }, 900 + Math.min(1200, fresh.reduce((n, m) => n + m.text.length, 0) * 14));
    return () => window.clearTimeout(t);
  }, [messages.length]);

  const visible = messages.filter((m) => m.from === "me" || revealed.current.has(m.id));
  useEffect(() => { scroller.current?.scrollTo({ top: scroller.current.scrollHeight }); }, [visible.length, typing]);

  const send = () => {
    const body = text.trim();
    if (!body) return;
    setText("");
    hypeUpdate((s) => sendHypeMessage(s, contact.key, body));
  };

  const fill = (intent: string) => {
    const activity = ACTIVITY_CHOICES[Math.floor(Math.random() * ACTIVITY_CHOICES.length)];
    setText(renderPlayerOption(intent, { activity, favourSize: "medium", proposedSlot: state.hour < 17 ? "tonight" : "tomorrow" }));
  };

  const lastMine = [...visible].reverse().find((m) => m.from === "me");
  const lastVisible = visible[visible.length - 1];
  const showReceipt = !!lastMine && lastVisible?.id === lastMine.id && !typing;

  const nodes: ReactNode[] = [];
  let lastDay = 0;
  for (const m of visible) {
    const d = dayOf(m.at);
    if (d !== lastDay) {
      lastDay = d;
      nodes.push(<div key={`d${d}`} className={styles.day}>{d === state.day ? "Today" : d === state.day - 1 ? "Yesterday" : formatDate(d)}</div>);
    }
    nodes.push(<Bubble key={m.id} m={m} fmt={state.timeFormat} />);
  }

  return (
    <div className={styles.app}>
      <header className={styles.header}>
        <button className={styles.iconBtn} onClick={onBack} aria-label="Back to chats"><ChevronLeft size={18} /></button>
        <div className={styles.who}>
          <Face contact={contact} size={32} />
          <span className={styles.whoText}>
            <strong>{contact.display}</strong>
            <small className={typing || status.label === "online" ? styles.online : undefined}>{typing ? "typing…" : status.label ? `${contact.relation} · ${status.label}` : contact.relation}</small>
          </span>
        </div>
        <span />
      </header>

      <div className={styles.messages} ref={scroller}>
        {messages.length === 0 && <p className={styles.empty}><strong>Say hi to {contact.display}</strong>Tap a quick message below or type your own. Texting takes no time, energy or hunger.</p>}
        {nodes}
        {showReceipt && <span className={styles.receipt}><CheckCheck size={12} /> {pendingReply ? "Seen · may reply in a few hours" : "Delivered"}</span>}
        {typing && <div className={styles.typing} aria-label={`${contact.display} is typing`}><i /><i /><i /></div>}
      </div>

      <div className={styles.composer}>
        <div className={styles.chips} role="group" aria-label="Quick messages">
          {playerOptions().map((o) => <button key={o.intent} className={styles.chip} onClick={() => fill(o.intent)}>{o.label}</button>)}
        </div>
        <div className={styles.inputRow}>
          <Input className={styles.field} value={text} maxLength={280} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") send(); }} placeholder={`Message ${contact.display}`} aria-label={`Message ${contact.display}`} />
          <button className={styles.send} onClick={send} disabled={!text.trim()} aria-label="Send"><Send size={16} /></button>
        </div>
      </div>
    </div>
  );
}

function Bubble({ m, fmt }: { m: HypeMessage; fmt: GameState["timeFormat"] }) {
  return (
    <div className={`${styles.bubble} ${m.from === "me" ? styles.me : styles.them}`}>
      {m.kind === "news" && <span className={styles.newsTag}><Glyph e="📰" /> NEWS</span>}
      <IconText text={m.text} />
      <time>{formatGameTime(hourOf(m.at), fmt)}</time>
    </div>
  );
}

/** Leadtool's makeover offer, City Alerts and a parent's job offer: authored messages that keep their own buttons. */
function SpecialThread({ id, state, act, onBack }: { id: SpecialId; state: GameState; act: (id: string) => void; onBack: () => void }) {
  const navigate = useNavigate();
  const nick = state.guideNickname;
  const clock = formatGameTime(state.hour, state.timeFormat);
  const title = id === "leadtool-looks" ? "Leadtool" : id === "alerts" ? "City Alerts" : "Family · Job offer";
  const offer = state.parentJobOffer;
  const company = offer ? getCompany(offer.companyId) : undefined;
  const job = offer ? getJob(offer.jobId, state.lore) : undefined;
  const bubble = (text: string, key?: number) => <div key={key} className={`${styles.bubble} ${styles.them}`}>{text}</div>;
  void nowOf;

  return (
    <div className={styles.app}>
      <header className={styles.header}>
        <button className={styles.iconBtn} onClick={onBack} aria-label="Back to chats"><ChevronLeft size={18} /></button>
        <div className={styles.who}>
          {id === "leadtool-looks" ? <LeadtoolAvatar size={32} /> : <span className={styles.sysIcon} style={{ width: 32, height: 32, ["--c" as string]: id === "alerts" ? "#c4122f" : "#d98a00" }}>{id === "alerts" ? <Bell size={15} /> : <Briefcase size={15} />}</span>}
          <span className={styles.whoText}><strong>{title}</strong><small>{id === "alerts" ? "Automated" : id === "leadtool-looks" ? "Self-appointed guide" : "Personal message"}</small></span>
        </div>
        <span />
      </header>
      <div className={styles.messages}>
        {id === "alerts" && bubble(state.headline || NEWS[0])}
        {id === "parent-offer" && offer && job && (
          <>
            {bubble(`Hey, I heard the interview did not work out. We have a ${job.name} position open at ${company?.name}. I can put in a good word and get you started. Let me know if you want it.`)}
            {bubble(`${company?.name} · ${job.name} · $${job.pay} per completed shift`)}
            <button className={styles.actionBtn} onClick={() => act("parentjob:accept")}>Accept family position</button>
            <button className={`${styles.actionBtn} ${styles.quiet}`} onClick={() => act("parentjob:decline")}>Decline offer</button>
          </>
        )}
        {id === "parent-offer" && !offer && bubble("This offer is no longer available.")}
        {id === "leadtool-looks" && (state.looksOffer === "used" ? (
          <>
            {bubble(`Whoa. ${nick}. Look at you. I'd say I'm jealous, but I'm already the best-looking man in Hyperton.`)}
            {bubble("That face is locked in for good now. My guy has retired to a beach somewhere and refuses to take my calls.")}
          </>
        ) : (
          <>
            {bubble(`Heyyy ${nick}! Leadtool here. Big news: Hyperton just got a huge update. I read the patch notes. Nobody reads the patch notes. I'm a hero like that.`)}
            {bubble("Anyway, I noticed you don't have a look on yet. Like, at all. You've been walking around the city as a rough draft of a person.")}
            {bubble("So I decided to help. You're welcome. I even sent you a button.")}
            {bubble("Don't ask how any of this is possible, or how I got your number. I have a guy. The guy has a guy. Moving on.")}
            {bubble("One visit only though. My guy has a strict no-refunds, no-regrets policy. Once you lock it in, that face is yours for life. Choose wisely.")}
            <button className={styles.actionBtn} onClick={() => navigate("/looks")}>Open the mirror <Glyph e="✂️" /></button>
          </>
        ))}
        <span className={styles.receipt}>{clock}</span>
      </div>
      <div className={styles.composer}><p className={styles.hint}>{id === "alerts" ? "You can't reply to City Alerts." : "Replies to this thread aren't available."}</p></div>
    </div>
  );
}
