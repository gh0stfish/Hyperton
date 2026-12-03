import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Heart, MessageCircle, ShieldAlert, ShieldCheck, Lock, Search, Send, Sparkles } from "lucide-react";
import type { GameState } from "../helpers/gameEngine";
import { INTENT_INFO, npcFromId } from "../helpers/pulseDating";
import { AdventurerPortrait } from "./AdventurerPortrait";
import {
  BLACK_LABEL_PRICE, PULSE_REPLY_CHOICES, choosePulseReply, choosePulseScriptOption, confrontBlackLabel, ensurePulseSocial,
  incomingPulseLikes, investigateWithBlackLabel, likeIncoming, pulseScriptMove, pulseScriptView, refreshPulseScript,
  resolvePulseDateOffer, resolvePulseOneNightOffer, startPulseChat, tryPulseSecondChance, goOnPulseDate, catchUpPulsePartner, endPulseRelationship,
} from "../helpers/pulseSocial";
import type { DatingChatThread } from "../helpers/pulseSocial";
import styles from "./PulseSocial.module.css";
import { Glyph, IconText } from "./Glyph";

interface Props {
  state: GameState;
  hypeUpdate: (fn: (s: GameState) => GameState) => void;
  onOpenChat: (id: string) => void;
}

const money = (n: number) => "$" + Math.round(n).toLocaleString("en-US");
const statusLabel: Record<string, string> = {
  active: "Conversation active", date_offer: "Date invitation", date: "Date agreed", friendship: "Friendship", one_night_offer: "Invitation received", one_night: "Tonight only", declined: "Invitation declined",
  blocked: "Blocked", rejected: "No connection", second_chance: "Second chance",
};
const DATE_PLANS = [
  { id: "park" as const, label: "City Park", emoji: "🌳", cost: 25, note: "A relaxed walk and something sweet" },
  { id: "restaurant" as const, label: "Community Restaurant", emoji: "🍽️", cost: 90, note: "Dinner and a proper conversation" },
  { id: "downtown" as const, label: "Downtown", emoji: "🌆", cost: 65, note: "Explore the neon streets" },
  { id: "studio" as const, label: "Music & Dance Studio", emoji: "🎶", cost: 50, note: "Music, dancing and vibes" },
];

function PersonRow({ npc, subtitle, action }: { npc: NonNullable<ReturnType<typeof npcFromId>>; subtitle: string; action: React.ReactNode }) {
  return (
    <div className={styles.person}>
      <AdventurerPortrait name={npc.name} kind={npc.kind} avatar={npc.avatar} size={54} />
      <div className={styles.personInfo}>
        <strong>{npc.name}, {npc.age}</strong>
        <span>{subtitle}</span>
      </div>
      <div className={styles.personAction}>{action}</div>
    </div>
  );
}

export function PulseLikes({ state, hypeUpdate, onOpenChat }: Props) {
  const incoming = useMemo(() => incomingPulseLikes(state), [state.pulseDating, state.day, state.looks, state.gender]);
  const matches = ensurePulseSocial(state.pulseDating).matches;
  return (
    <div className={styles.page}>
      <div className={styles.heading}><div><span className={styles.kicker}>YOUR ATTENTION IS REQUESTED</span><h2>Likes</h2></div><span className={styles.count}>{incoming.length}</span></div>
      {matches.length > 0 && <section className={styles.section}><h3>It's a match</h3><p>These people liked you back. Your next move is up to you.</p>{matches.map((id) => { const npc = npcFromId(state.pulseDating!, id); return npc ? <PersonRow key={id} npc={npc} subtitle="You both liked each other" action={<button className={styles.smallPrimary} onClick={() => onOpenChat(id)}>Chat</button>} /> : null; })}</section>}
      <section className={styles.section}>
        <h3>People who liked you</h3>
        <p>These profiles are generated from the city's dating pool and their own preferences.</p>
        {incoming.length ? incoming.map((npc) => (
          <PersonRow key={npc.id} npc={npc} subtitle={INTENT_INFO[npc.intent].label} action={<button className={styles.likeBack} onClick={() => { hypeUpdate((s) => likeIncoming(s, npc.id)); onOpenChat(npc.id); }} aria-label={`Like ${npc.name} back`}><Heart size={17} fill="currentColor" /></button>} />
        )) : <div className={styles.empty}><Heart size={24}/><strong>No new likes yet</strong><span>Give it a little time. Your profile is out there.</span></div>}
      </section>
    </div>
  );
}

// Legacy replies: used for the Black Label confrontation (stage 3) and for chats saved before scripted conversations existed.
const chatChoices = (stage: number) => stage === 3
  ? PULSE_REPLY_CHOICES.filter((c) => ["tell_pi", "rumour", "apologise"].includes(c.id))
  : stage === 0
    ? PULSE_REPLY_CHOICES.filter((c) => ["curious", "joke", "flirt"].includes(c.id))
    : stage === 1
      ? PULSE_REPLY_CHOICES.filter((c) => ["listen", "push", "lie"].includes(c.id))
      : PULSE_REPLY_CHOICES.filter((c) => ["curious", "flirt", "apologise"].includes(c.id));

function ChatView({ state, hypeUpdate, npcId, onBack }: { state: GameState; hypeUpdate: Props["hypeUpdate"]; npcId: string; onBack: () => void }) {
  const npc = npcFromId(state.pulseDating!, npcId);
  const social = ensurePulseSocial(state.pulseDating);
  const thread: DatingChatThread | undefined = social.chats[npcId];
  const [secondChanceMessage, setSecondChanceMessage] = useState("");
  const [openMove, setOpenMove] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const charisma = state.skills?.charisma?.level ?? 0;
  const script = useMemo(() => (thread?.script ? pulseScriptView(state, npcId) : null), [thread?.script, state.looks, charisma, state.money]);
  const moveLines = useMemo(() => (openMove && thread?.script ? pulseScriptMove(state, npcId, openMove) : null), [openMove, thread?.script, state.looks, charisma, state.money]);
  const messageCount = thread?.messages.length ?? 0;
  const pausedEnding = thread?.script?.chat?.s?.ended;

  // A chat that paused for the day ("text me tomorrow") picks up again on a new day.
  useEffect(() => {
    if (thread && thread.status === "active" && pausedEnding && state.day > thread.lastDay) hypeUpdate((s) => refreshPulseScript(s, npcId));
  }, [state.day, thread?.status, thread?.lastDay, pausedEnding?.id]);
  useEffect(() => { endRef.current?.scrollIntoView({ block: "end" }); setOpenMove(null); }, [messageCount]);

  if (!npc) return null;
  if (!thread) return (
    <div className={styles.page}>
      <button className={styles.backLink} onClick={onBack}><ArrowLeft size={16}/> All chats</button>
      <div className={styles.empty}><MessageCircle size={26}/><strong>Start the conversation</strong><span>Say hello and see where it goes.</span><button className={styles.primary} onClick={() => hypeUpdate((s) => startPulseChat(s, npcId))}>Start chat</button></div>
    </div>
  );
  const status = thread.status;
  const legacy = status === "active" && thread.stage < 4 && (!thread.script || thread.stage === 3);
  const scripted = status === "active" && !!thread.script && thread.stage !== 3 && !!script;
  const ending = thread.script?.chat?.s?.ended;
  const moveLabel = script?.moves.find((m) => m.id === openMove);
  const shown = openMove ? moveLines : script;
  const choose = (id: string) => hypeUpdate((s) => choosePulseReply(s, npcId, id));
  const say = (id: string) => hypeUpdate((s) => choosePulseScriptOption(s, npcId, id));
  const secondChance = () => {
    const before = thread;
    hypeUpdate((s) => tryPulseSecondChance(s, npcId));
    setSecondChanceMessage(before.status === "rejected" ? "P.I. is checking whether they're open to another conversation. If they are, they'll reach out." : "");
  };
  return (
    <div className={styles.chatPage}>
      <header className={styles.chatHeader}>
        <button className={styles.backLink} onClick={onBack} aria-label="Back to chats"><ArrowLeft size={16}/></button>
        <AdventurerPortrait name={npc.name} kind={npc.kind} avatar={npc.avatar} size={40}/>
        <div><strong>{npc.name}</strong><span>{statusLabel[status] || statusLabel.active}</span></div>
        <div className={styles.rapport} title={`Rapport ${Math.round(thread.relationship)}`}><small>Rapport</small><i><b style={{ width: `${Math.max(4, Math.min(100, thread.relationship))}%` }} /></i></div>
      </header>
      <div className={styles.messages}>
        {thread.messages.map((m, i) => (
          <div key={m.id} className={styles.msgGroup}>
            {(i === 0 || thread.messages[i - 1].day !== m.day) && <div className={styles.daySep}>Day {m.day}</div>}
            <div className={m.from === "player" ? styles.mine : m.from === "pi" ? styles.piMessage : styles.theirs}>
              {m.from === "pi" && <small>P.I.</small>}
              <p><IconText text={m.text} /></p>
            </div>
          </div>
        ))}
        <div ref={endRef} />
      </div>
      {scripted && script && !script.ended && (
        <div className={styles.replyBox}>
          <div className={styles.replyHead}>
            <span className={styles.kicker}>{openMove ? (moveLabel ? <><Glyph e={moveLabel.emoji} /> {moveLabel.label.toUpperCase()}</> : "PICK A LINE") : script.options.length ? "REPLY" : "THEY'RE WAITING FOR YOU"}</span>
            {openMove && <button className={styles.linkBtn} onClick={() => setOpenMove(null)}>‹ Replies</button>}
          </div>
          <div className={styles.replyScroll}>
            {shown?.options.map((o) => <button key={o.id} className={styles.choice} onClick={() => say(o.id)}><IconText text={o.text} /></button>)}
            {shown?.locked.map((o) => <div key={o.id} className={styles.lockedChoice}><Lock size={11}/><span><IconText text={o.text} /></span>{o.hint && <em>{o.hint}</em>}</div>)}
          </div>
          {!openMove && script.moves.length > 0 && (
            <div className={styles.moves} aria-label="Start something yourself">
              {script.moves.map((m) => <button key={m.id} className={styles.moveChip} onClick={() => setOpenMove(m.id)}><span><Glyph e={m.emoji} /></span>{m.label}</button>)}
            </div>
          )}
        </div>
      )}
      {status === "active" && ending && <div className={styles.outcome}><Sparkles size={18}/><strong><Glyph e={ending.emoji} /> {ending.label}</strong><span>They'll message you again tomorrow.</span></div>}
      {legacy && (
        <div className={styles.replyBox}>
          <span className={styles.kicker}>CHOOSE YOUR RESPONSE</span>
          {chatChoices(thread.stage).map((c) => <button key={c.id} className={styles.choice} onClick={() => choose(c.id)}>{c.label}<span>›</span></button>)}
        </div>
      )}
      {status === "date_offer" && (
        <div className={styles.replyBox}>
          <p>They'd like to meet in person. Accepting means you can plan a date together; it doesn't start one automatically.</p>
          <div className={styles.offerActions}>
            <button className={styles.choice} onClick={() => hypeUpdate((s) => resolvePulseDateOffer(s, npcId, false))}>Decline politely</button>
            <button className={styles.acceptOffer} onClick={() => hypeUpdate((s) => resolvePulseDateOffer(s, npcId, true))}>Accept date invitation</button>
          </div>
        </div>
      )}
      {status === "date" && (
        <div className={styles.replyBox}>
          <span className={styles.kicker}>PLAN YOUR DATE</span>
          <p>Pick somewhere to meet. The outing costs money and advances Hyperton's clock by 2.5 hours.</p>
          <div className={styles.datePlans}>
            {DATE_PLANS.map((plan) => <button key={plan.id} className={styles.choice} disabled={state.money < plan.cost} onClick={() => hypeUpdate((s) => goOnPulseDate(s, npcId, plan.id))}>
              <span className={styles.datePlanText}><b><Glyph e={plan.emoji} /> {plan.label}</b><small>{plan.note} · $ {plan.cost} · 2.5 hours</small></span><strong>{state.money < plan.cost ? "Too expensive" : "Go"}</strong>
            </button>)}
          </div>
        </div>
      )}
      {status === "one_night_offer" && (
        <div className={styles.replyBox}>
          <p>They're interested, but it's your choice. Nothing happens unless you agree.</p>
          <div className={styles.offerActions}>
            <button className={styles.choice} onClick={() => hypeUpdate((s) => resolvePulseOneNightOffer(s, npcId, false))}>Decline politely</button>
            <button className={styles.acceptOffer} onClick={() => hypeUpdate((s) => resolvePulseOneNightOffer(s, npcId, true))}>Accept invitation</button>
          </div>
        </div>
      )}
      {status === "rejected" && state.day >= Math.max(thread.lastDay + 3, (thread.secondChanceDay ?? 0) + 3) && thread.relationship >= 25 && (
        <div className={styles.replyBox}>
          <p>It's been a few days. There's a chance they may be willing to talk again.</p>
          <button className={styles.primary} onClick={secondChance}>See if they'll give you a second chance</button>
          {secondChanceMessage && <small>{secondChanceMessage}</small>}
        </div>
      )}
      {status !== "active" && status !== "rejected" && status !== "date_offer" && status !== "one_night_offer" && <div className={styles.outcome}><Sparkles size={18}/><strong>{ending ? <><Glyph e={ending.emoji} /> {ending.label}</> : statusLabel[status]}</strong><span>This outcome is saved in your relationship history.</span></div>}
      {status === "blocked" && <div className={styles.outcome}><ShieldAlert size={18}/><strong>They've ended contact.</strong><span>Respect their decision. This chat is closed.</span></div>}
    </div>
  );
}

export function PulseChats({ state, hypeUpdate, activeChatId, setActiveChatId }: Props & { activeChatId: string | null; setActiveChatId: (id: string | null) => void }) {
  const social = ensurePulseSocial(state.pulseDating);
  if (activeChatId) return <ChatView state={state} hypeUpdate={hypeUpdate} npcId={activeChatId} onBack={() => setActiveChatId(null)} />;
  const ids = social.matches;
  return (
    <div className={styles.page}>
      <div className={styles.heading}><div><span className={styles.kicker}>CONNECTIONS</span><h2>Chats</h2></div><span className={styles.count}>{ids.length}</span></div>
      {ids.length ? ids.map((id) => {
        const npc = npcFromId(state.pulseDating!, id);
        if (!npc) return null;
        const thread = social.chats[id];
        const last = thread?.messages[thread.messages.length - 1];
        return <PersonRow key={id} npc={npc} subtitle={last?.text || "You matched. Make the first move."} action={<button className={styles.smallPrimary} onClick={() => { if (!thread) hypeUpdate((s) => startPulseChat(s, id)); setActiveChatId(id); }}>Open</button>} />;
      }) : <div className={styles.empty}><MessageCircle size={26}/><strong>No matches yet</strong><span>Keep discovering. When someone likes you back, they'll appear here.</span></div>}
    </div>
  );
}

export function PulseFlags({ state, hypeUpdate, onOpenChat }: Props) {
  const social = ensurePulseSocial(state.pulseDating);
  const [target, setTarget] = useState<string | null>(null);
  const matched = social.matches.map((id) => npcFromId(state.pulseDating!, id)).filter((x): x is NonNullable<typeof x> => !!x);
  const flags = [...social.flags].sort((a,b) => b.day - a.day);
  const partnerNpc = social.partner ? npcFromId(state.pulseDating!, social.partner.npcId) : null;
  const buy = (id: string) => { hypeUpdate((s) => investigateWithBlackLabel(s, id)); setTarget(null); };
  const confront = (id: string) => { hypeUpdate((s) => confrontBlackLabel(s, id)); onOpenChat(id); };
  return (
    <div className={styles.page}>
      <div className={styles.heading}><div><span className={styles.kicker}>P.I. INTELLIGENCE</span><h2>Flags</h2></div><span className={styles.count}>{flags.length}</span></div>
      <div className={styles.piCard}>
        <div className={styles.piIcon}>P.I.</div>
        <div><strong>Your relationship analyst</strong><p>Review recorded behaviour, investigate a match, or get advice. P.I. won't interrupt your chats with notifications.</p></div>
      </div>
      {partnerNpc && social.partner && <section className={styles.section}>
        <h3>Current relationship</h3>
        <div className={styles.partnerCard}><div><strong><Glyph e="💜" /> {partnerNpc.name}</strong><span>Partner since day {social.partner.sinceDay} · {social.partner.datesCompleted} dates</span><small>Relationship health: {Math.round(social.partner.relationship)}% · upkeep is affected by jealousy and independence</small></div><button className={styles.dangerButton} onClick={() => hypeUpdate((s) => endPulseRelationship(s))}>Break up</button></div>
      </section>}
      <section className={styles.section}>
        <h3>Black Label</h3>
        <p>Restricted intelligence package. Expensive, ethically questionable, and capable of damaging a relationship if the target discovers it.</p>
        {matched.length ? matched.map((npc) => {
          const report = social.reports[npc.id];
          return <div key={npc.id} className={styles.reportRow}>
            <div><strong>{npc.name}</strong><span>{report ? "Report purchased · Day " + report.day : "Choose this match for investigation"}</span></div>
            {report ? <span className={styles.reportState}>{report.status === "confronted" ? "Confronted" : "Report ready"}</span> : <button className={styles.darkButton} onClick={() => setTarget(npc.id)}><Search size={14}/> Investigate</button>}
            {report && <div className={styles.reportDetail}><p>{report.finding}</p>{report.status === "unconfronted" && <button className={styles.dangerButton} onClick={() => confront(npc.id)}>Confront in chat <Send size={14}/></button>}</div>}
            {target === npc.id && <div className={styles.confirm}><strong>Purchase P.I. Black Label?</strong><span>Cost: {money(BLACK_LABEL_PRICE)} · This cannot be refunded.</span><div><button onClick={() => setTarget(null)}>Cancel</button><button disabled={state.money < BLACK_LABEL_PRICE} onClick={() => buy(npc.id)}>Pay {money(BLACK_LABEL_PRICE)}</button></div></div>}
          </div>;
        }) : <div className={styles.emptyCompact}>You need a match before you can investigate anyone.</div>}
        <div className={styles.price}><Lock size={14}/> {money(BLACK_LABEL_PRICE)} per report · simulated in-game intelligence only</div>
      </section>
      <section className={styles.section}>
        <h3>NPC behaviour log</h3>
        {social.behaviourLog.length ? [...social.behaviourLog].reverse().slice(0, 12).map((event) => <article key={event.id} className={styles.flag}>
          <span className={event.severity === "green" ? styles.green : event.severity === "yellow" ? styles.yellow : styles.red}>{event.severity === "green" ? <ShieldCheck size={16}/> : <ShieldAlert size={16}/>}</span>
          <div><strong>{npcFromId(state.pulseDating!, event.npcId)?.name || "NPC"} · {event.kind.replace(/_/g, " ")}</strong><p>{event.detail}</p><small>Day {event.day} · recorded behaviour</small></div>
        </article>) : <div className={styles.emptyCompact}>No NPC behaviour recorded yet. Dates, conversations and relationship changes will appear here.</div>}
      </section>
      <section className={styles.section}>
        <h3>Relationship flags</h3>
        {flags.length ? flags.map((f) => (
          <article key={f.id} className={styles.flag}>
            <span className={f.severity === "green" ? styles.green : f.severity === "yellow" ? styles.yellow : styles.red}>{f.severity === "green" ? <ShieldCheck size={16}/> : <ShieldAlert size={16}/>}</span>
            <div><strong>{f.title}</strong><p>{f.detail}</p><small>{npcFromId(state.pulseDating!, f.npcId)?.name || "Match"} · Day {f.day} · {f.source === "investigation" ? "P.I. investigation" : "Conversation record"}</small></div>
          </article>
        )) : <div className={styles.emptyCompact}>No relationship flags yet. P.I. only records things that actually happen in your conversations and investigations.</div>}
      </section>
    </div>
  );
}
