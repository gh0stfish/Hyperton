// @ts-nocheck
// Pulse chat engine: runs the scripts against a PULSE NPC (reception, stats, topic drift, callbacks, endings, save/restore).
import { makeRng, generateProfile, toneScores, respond } from './pulseEngine';
import { TONES } from './pulseData';
import { evaluateStyle, consequenceOf } from './pulseChatStyles';
import { createEmotionState, emotionValues, stimulate, moodOf } from './pulseEmotions';
import { fill, voice, emojiFor, pairKey, registerOf, _internals } from './pulseChatVoice';
import { BEATS_A } from './pulseChatBeatsA';
import { BEATS_B } from './pulseChatBeatsB';
import { BEATS_C } from './pulseChatBeatsC';
import { MOVES } from './pulseChatMoves';
import { KIND_REACT, ANSWERS, ASKOUT_REACT, ACT_PHRASE, REACT } from './pulseChatReplies';
import { ENDINGS } from './pulseChatEndings';

export const ALL_BEATS = [...BEATS_A, ...BEATS_B, ...BEATS_C];
const BEAT = Object.fromEntries(ALL_BEATS.map(b => [b.id, b]));
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const pickR = (a, rng) => a[Math.floor(rng() * a.length)];
const wpick = (entries, rng) => { const tot = entries.reduce((a, [, w]) => a + Math.max(0, w), 0); if (tot <= 0) return entries[0]?.[0]; let r = rng() * tot; for (const [v, w] of entries) { r -= Math.max(0, w); if (r <= 0) return v; } return entries.at(-1)[0]; };
const shuffle = (a, rng) => { const o = [...a]; for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } return o; };

const NAMES = { m: ['Dre', 'Leo', 'Omar', 'Kai', 'Mateo', 'Sam', 'Jonah', 'Idris', 'Theo', 'Ravi'], f: ['Mina', 'Tasha', 'Lucia', 'Zoe', 'Amara', 'Nora', 'Priya', 'Elena', 'Maya', 'Ines'], x: ['Sky', 'River', 'Ash', 'Jules', 'Rowan', 'Remy'] };
export function makeNpc(seed, { gender, presetId, name } = {}) {
  const r = makeRng('npc|' + seed); const g = gender ?? pickR(['m', 'f', 'm', 'f', 'x'], r);
  return { id: String(seed), name: name ?? pickR(NAMES[g], r), gender: g, pulse: generateProfile({ seed: String(seed), presetId }) };
}

export function careOf(profile) {
  const p = profile.personality, t = (x) => profile.traits.includes(x);
  return {
    looks: clamp(.45 + (t('flirtatious') ? .22 : 0) + (t('attention_seeker') ? .12 : 0) - (t('work_focused') ? .1 : 0) - (t('shy') ? .08 : 0) + (50 - p.empathy) / 320, .15, 1.1),
    money: clamp(.22 + p.ambition / 220 + (t('opportunistic') ? .32 : 0) - (t('loyal') ? .06 : 0) - (t('independent') ? .06 : 0), .1, 1.1),
    charisma: clamp(.4 + p.humour / 250 + p.sociability / 320, .25, .9),
  };
}
const moneyN = (m) => (m < 30 ? -1 : m < 150 ? -.5 : m < 600 ? 0 : m < 2500 ? .5 : 1);
const statN = (k, v) => (k === 'money' ? moneyN(v) : (v - 50) / 50);

function taste(kind, profile, rel) {
  if (!kind) return 0;
  const p = profile.personality, c = profile.communication, t = (x) => profile.traits.includes(x);
  switch (kind) {
    case 'pun': return (p.humour - 50) / 25 - (t('sarcastic') ? .8 : 0);
    case 'dad': return (p.humour - 50) / 30 - (c.formality - 60) / 60;
    case 'selfroast': return (p.humour - 50) / 35 - (t('sensitive') ? 1.5 : 0) - (p.empathy > 70 ? .6 : 0);
    case 'dry': return (c.sarcasm - 50) / 30 + (p.humour - 50) / 60;
    case 'absurd': return (p.impulsiveness - 50) / 25 + (p.humour - 50) / 40;
    case 'darkish': return (50 - p.empathy) / 25 + (50 - p.emotionalControl) / 100 - (t('sensitive') ? 2 : 0);
    case 'flirtjoke': return (t('flirtatious') ? 2 : 0) - (t('shy') ? 1.8 : 0) + (p.confidence - 50) / 40;
    case 'c_looks': return (t('attention_seeker') ? 1.5 : 0) - (t('shy') ? 1 : 0) + (t('flirtatious') ? 1 : 0);
    case 'c_humour': return (p.humour - 50) / 60;
    case 'c_mind': return (p.ambition - 50) / 60 + (t('work_focused') ? 1 : 0);
    case 'c_energy': return (p.empathy - 50) / 60;
    case 'c_style': return t('perfectionist') ? 1 : 0;
    case 'f_cheesy': return (t('flirtatious') ? 1.5 : 0) - (t('independent') ? 1 : 0) - (p.humour < 40 ? 1 : 0);
    case 'f_smooth': return (t('flirtatious') ? 2 : 0) - (t('shy') ? 1.5 : 0) + (p.confidence - 50) / 60;
    case 'f_bold': return (t('flirtatious') ? 2 : 0) - (t('shy') ? 2.5 : 0) - (t('independent') ? 1 : 0) + (p.impulsiveness - 50) / 50;
    case 'treat_small': return t('opportunistic') ? 1 : 0;
    case 'treat_mid': return (t('opportunistic') ? 2 : 0) + (rel < 55 ? -1.2 : 0) - (t('independent') ? 1.2 : 0);
    case 'treat_big': return (t('opportunistic') ? 3 : 0) + (rel < 65 ? -2.5 : 0) - (t('independent') ? 1.5 : 0) - (t('loyal') ? .6 : 0);
    case 'share_deep': return (p.empathy - 50) / 30 - (t('secretive') ? 1.2 : 0);
    case 'share_win': return (p.ambition - 50) / 40;
    default: return 0;
  }
}

const TOPIC_AFF = {
  looks: { s: { confidence: .3, sociability: .2 }, t: { flirtatious: .8, attention_seeker: .6, shy: -.4 } },
  smalltalk: { s: { sociability: .4 }, t: { talkative: .5, friendly: .4 } },
  feelings: { s: { empathy: .5 }, t: { sensitive: .6, clingy: .4, secretive: -.6 } },
  work: { s: { ambition: .5, discipline: .2 }, t: { work_focused: .8, opportunistic: .3 } },
  money: { s: { ambition: .6 }, t: { opportunistic: .9, work_focused: .3 } },
  hobbies: { s: { sociability: .2 }, t: { fitness_enthusiast: .4, thrill_seeker: .4, homebody: .3 } },
  taste: { s: { humour: .2 }, t: { friendly: .3, talkative: .3 } },
  plans: { s: { sociability: .4, impulsiveness: .3 }, t: { spontaneous: .7, clingy: .4, homebody: -.4 } },
  games: { s: { humour: .5, impulsiveness: .3 }, t: { spontaneous: .4, attention_seeker: .3 } },
  banter: { s: { humour: .5, assertiveness: .3 }, t: { sarcastic: .8, competitive: .5 } },
  deep: { s: { empathy: .4, trust: .3 }, t: { sensitive: .4, loyal: .4, secretive: -.5 } },
  boundary: { s: { patience: .2 }, t: { shy: .5, sensitive: .4 } },
  repair: {},
};
function affinity(topic, profile) {
  const a = TOPIC_AFF[topic]; if (!a) return 1;
  let x = 0; for (const [k, w] of Object.entries(a.s ?? {})) x += w * ((profile.personality[k] - 50) / 50);
  for (const [t, w] of Object.entries(a.t ?? {})) if (profile.traits.includes(t)) x += w;
  return clamp(Math.exp(x), .35, 2.6);
}

const CALLBACKS = [
  { flag: 'sent_pic', say: ["still thinking about that photo. just saying.", "I may or may not have looked at your pic again."] },
  { flag: 'opened_up', say: ["I keep thinking about what you told me. thank you for trusting me.", "what you shared earlier stuck with me. I'm glad you said it."] },
  { flag: 'flashed_money', say: ["still a bit impressed by the whole big-deal thing, not gonna lie.", "you did mention a big deal earlier. I remember."] },
  { flag: 'admitted_broke', say: ["thanks for being honest about money earlier. it's refreshing.", "I liked that you were upfront about money. most people aren't."] },
  { flag: 'respected_pace', say: ["thank you for respecting my pace. seriously.", "I haven't said it enough: thanks for not rushing me."] },
  { flag: 'mystery', say: ["I'm still waiting for a mystery reveal, by the way.", "my theory list about you is growing."] },
  { flag: 'apologised', say: ["thanks again for apologising. that wasn't easy.", "I appreciated the apology. truly."] },
  { flag: 'rude', say: ["I'm still a bit annoyed about earlier, by the way.", "just so you know, that comment from before is still stuck in my head."] },
  { flag: 'date_agreed', say: ["I keep thinking about our plan. I'm nervous, in a good way.", "okay, I looked at the calendar. our plan is real."] },
  { flag: 'paid_dinner', say: ["dinner's going to be really good, isn't it? I'm already hungry.", "I picked a place already. you're going to like it."] },
  { counter: 'jokesWon', min: 2, say: ["your jokes are getting better. or I'm getting easier.", "okay, you've made me laugh more than anyone this week."] },
  { counter: 'looksCompliments', min: 2, say: ["I can't stop smiling about the compliments, by the way.", "you've been generous with the compliments. I'm not complaining."] },
];

const NO_BRIDGE = new Set(['morning', 'late_night', 'npc_apology', 'misunderstanding', 'ghost_check', 'date_pitch', 'moving_fast', 'relationship_talk', 'jealousy', 'photo_request']);
const NEEDS_GOOD = new Set(['opened_up', 'sent_pic', 'mystery', 'date_agreed', 'paid_dinner', 'we_are_a_thing', 'respected_pace', 'went_slow', 'night_call']);
const BRIDGE = { good: ["okay random but", "ooh, also,", "wait, unrelated:", "anyway,", "oh, and"], neutral: ["anyway,", "so,", "random question:", "okay, moving on:", "also,"], bad: ["...anyway.", "okay, changing the subject:", "so.", "right. moving on:"] };
const SAFE = [
  { id: 'safe1', t: ["Haha, fair enough.", "Ha. Fair."], style: 'funny', react: {} }, { id: 'safe2', t: ["Tell me more.", "Go on, I'm listening."], style: 'curious', react: {} },
  { id: 'safe3', t: ["I'm not sure how to answer that.", "Hm. Hard to say."], style: 'honest', react: {} }, { id: 'safe4', t: ["Can we talk about something else?", "Let's change the subject."], style: 'practical', react: {} },
  { id: 'safe5', t: ["Honestly, that's a lot.", "That's a lot to take in."], style: 'blunt', react: {} }, { id: 'safe6', t: ["That's sweet of you to say.", "You're kind."], style: 'supportive', react: {} },
];

export class PulseChat {
  [key: string]: any;
  constructor(opts: any = {}) {
    const { npc, player, seed = 'pulse-chat', relationship = 50, interest = 70, now = 0, targetTurns, carry } = opts;
    this.npc = npc; this.player = { name: 'You', gender: 'm', looks: 50, charisma: 50, money: 100, ...player };
    this.profile = npc.pulse ?? generateProfile({ seed: npc.id });
    this.pair = pairKey(this.player.gender, npc.gender ?? 'f'); this.register = registerOf(this.pair);
    this.seed = `${seed}|${npc.id}`; this.now = now; this.care = careOf(this.profile);
    const sc = toneScores(this.profile, relationship); this.baseTone = Object.entries(sc).sort((a, b) => b[1] - a[1])[0][0];
    const c = this.profile.communication, r0 = makeRng(`len|${this.seed}`);
    this.s = { rel: relationship, trust: this.profile.personality.trust, spark: 0, turn: 0, interest, flags: {}, counters: { jokesWon: 0, rude: 0, pressure: 0, looksCompliments: 0, askouts: 0 },
      usedBeats: [], usedLines: [], kinds: {}, lastCallback: -9, plan: false, activity: null, ended: null, target: targetTurns ?? Math.round(8 + (c.messageLength + c.responseFrequency) / 200 * 5 + r0() * 3), prev: null, topic: null, badStreak: 0 };
    if (carry) { Object.assign(this.s.flags, carry.flags ?? {}); this.s.spark = carry.spark ?? 0; this.s.counters.rude = Math.min(carry.rude ?? 0, 1); this.s.flags.rude = this.s.counters.rude > 0; this.s.trust = carry.trust ?? this.s.trust; this.s.plan = !!carry.plan; }
    this.emo = createEmotionState(this.profile, now); this.cur = null;
  }
  rng(label) { return makeRng(`${this.seed}|t${this.s.turn}|${label}`); }
  setPlayer(patch) { Object.assign(this.player, patch); }
  setFlag(k, v = true) { this.s.flags[k] = v; }
  names() { return { npc: this.npc.name, player: this.player.name }; }
  F(text, speaker, rng) {   // fill tokens
    const act = ACT_PHRASE[this.s.activity] ?? ['hang out', 'hangout'];
    return fill(text.replace(/\{act\}/g, act[0]).replace(/\{actn\}/g, act[1]), { speaker, pair: this.pair, rel: this.s.rel, names: this.names(), rng, mem: (this.s.mem ??= {}) });
  }
  fresh(pool, rng) { const f = pool.filter(l => !this.s.usedLines.includes(l)); const l = pickR(f.length ? f : pool, rng); this.s.usedLines.push(l); if (this.s.usedLines.length > 120) this.s.usedLines.shift(); return l; }
  meets(req = {}) {
    const p = this.player, s = this.s;
    if (req.looks != null && p.looks < req.looks) return false; if (req.charisma != null && p.charisma < req.charisma) return false; if (req.money != null && p.money < req.money) return false;
    if (req.rel && (s.rel < req.rel[0] || s.rel > req.rel[1])) return false; if (req.flag && !s.flags[req.flag]) return false; if (req.notFlag && s.flags[req.notFlag]) return false;
    if (req.spark != null && s.spark < req.spark) return false; return true;
  }
  hint(req = {}) { const h = []; if (req.looks != null && this.player.looks < req.looks) h.push(`Looks ${req.looks}`); if (req.charisma != null && this.player.charisma < req.charisma) h.push(`Charisma ${req.charisma}`);
    if (req.money != null && this.player.money < req.money) h.push(`$${req.money}`); if (req.rel && this.s.rel < req.rel[0]) h.push('Closer rapport'); return h.length ? 'Needs ' + h.join(' + ') : null; }
  tone(reception, rng) {
    const sc = toneScores(this.profile, this.s.rel), emo = emotionValues(this.emo, this.profile, this.now);
    const adj = { good: { warm: 1.4, playful: 1.3 }, bad: { blunt: 1.6, sarcastic: 1.4, formal: 1.4, shy: 1.2, lazy: 1.1 }, neutral: {} }[reception] ?? {};
    const w = TONES.map(t => [t, Math.pow(sc[t] / 100, 3) * (adj[t] ?? 1) * (t === this.baseTone ? 1.6 : 1) * (emo.angry > 40 && ['blunt', 'formal', 'sarcastic'].includes(t) ? 1.5 : 1) * (emo.happy > 45 && ['warm', 'playful'].includes(t) ? 1.25 : 1)]);
    return wpick(w, rng);
  }
  say(text, tone, reception, rng, flavour = true) {   // voice an NPC line
    const t = this.F(text, 'npc', rng);
    if (/^[\[.]/.test(t)) return t;
    let out = voice(t, { tone, profile: this.profile, reception, rng, noFlavour: !flavour, usedTags: (this.s.usedTags ??= []) });
    if (!flavour) { const e = emojiFor(tone, 'good', this.profile, rng, .5); if (e) out += ' ' + e; }
    return out;
  }

  receive(ref) {
    const s = this.s, emo = emotionValues(this.emo, this.profile, this.now);
    const ev = evaluateStyle(this.profile, ref.style, { relationship: s.rel, emotions: emo, trust: s.trust, memory: { sentiment: (s.rel - 50) * .6, grievance: s.counters.rude * 8 }, seed: this.seed, step: s.turn });
    let score = ev.score; const f = [...ev.factors];
    for (const [k, w] of Object.entries(ref.stats ?? {})) { const d = w * statN(k, this.player[k]) * this.care[k] * 9; score += d; f.push(['stat:' + k, Math.round(d * 10) / 10]); }
    const td = taste(ref.kind, this.profile, s.rel) * (ref.kind?.startsWith('treat') ? 1 : 1.3); if (td) { score += td; f.push(['taste:' + ref.kind, Math.round(td * 10) / 10]); }
    if (ref.heat) { const need = [0, 35, 50, 65][ref.heat], d = -Math.max(0, need - s.rel) * .12; if (d) { score += d; f.push(['too_forward', Math.round(d * 10) / 10]); } }
    if ((ref.spark ?? 0) > 0 && s.interest < 45) { const d = -(45 - s.interest) * .12 * Math.min(1, ref.spark / 2); score += d; f.push(['interest', Math.round(d * 10) / 10]); }
    const rep = ref.kind ? (s.kinds[ref.kind] ?? 0) : 0; if (rep) { score -= 1.4 * rep; f.push(['repeat', -1.4 * rep]); }
    score = Math.round(score * 10) / 10;
    return { score, reaction: score >= 4 ? 'good' : score <= -4 ? 'bad' : 'neutral', factors: f };
  }

  decorate(ref, prefix, rng) { return { id: `${prefix}:${ref.id}`, ref, text: this.F(pickR(ref.t, rng), 'player', rng), style: ref.style }; }
  display(list, prefix, max, rng, withLocked = true, filler = true) {
    const usedM = this.s.usedMoves ?? []; let ok = list.filter(r => (!r.pairs || r.pairs.includes(this.pair)) && this.meets(r.req));
    if (prefix.startsWith('m:')) { const fresh = ok.filter(r => !usedM.includes(`${prefix}:${r.id}`)); if (fresh.length >= Math.min(max, ok.length)) ok = fresh; else ok = [...fresh, ...ok.filter(r => !fresh.includes(r))]; }
    const locked = withLocked ? list.filter(r => (!r.pairs || r.pairs.includes(this.pair)) && !this.meets(r.req) && this.hint(r.req)).slice(0, 2) : [];
    const sh = shuffle(ok, rng), chosen = [], styles = new Set();
    for (const r of sh) if (chosen.length < max && !styles.has(r.style)) { chosen.push(r); styles.add(r.style); }
    for (const r of sh) if (chosen.length < max && !chosen.includes(r)) chosen.push(r);
    let safe = shuffle(SAFE, rng); while (filler && chosen.length < Math.min(4, max)) chosen.push(safe.shift());
    return { options: chosen.map(r => this.decorate(r, prefix, rng)), locked: locked.map(r => ({ id: `${prefix}:${r.id}`, text: this.F(r.t[0], 'player', rng), style: r.style, locked: true, hint: this.hint(r.req) })) };
  }
  moves() {
    return Object.entries(MOVES).map(([id, m]) => {
      const lines = m.lines.filter(l => (!l.pairs || l.pairs.includes(this.pair)) && this.meets(l.req));
      const gate = m.needsFlag ? !!this.s.flags[m.needsFlag] : true;
      return { id, label: m.label, emoji: m.emoji, available: gate && lines.length > 0 };
    }).filter(m => m.available);
  }
  openMove(moveId) {
    const m = MOVES[moveId]; if (!m) throw new Error('Unknown move ' + moveId);
    const d = this.display(m.lines, `m:${moveId}`, m.show, this.rng('mv|' + moveId + '|' + this.s.turn + '|' + this.s.usedLines.length), true, false); this.cur.moveOptions = d.options; this.cur.moveLocked = d.locked;
    return { move: { id: moveId, label: m.label, emoji: m.emoji }, options: d.options, locked: d.locked };
  }

  eligibleBeats(opening) {
    const s = this.s, last = s.usedBeats.slice(-5);
    return ALL_BEATS.filter(b => (b.weight ?? 1) > 0 && (!opening || b.entry) && (opening || !b.openOnly) && (!b.pairs || b.pairs.includes(this.pair)) && s.rel >= (b.minRel ?? 0) && s.rel <= (b.maxRel ?? 100)
      && s.spark >= (b.needsSpark ?? -99) && (!b.needsFlag || s.flags[b.needsFlag]) && !(b.once && s.usedBeats.includes(b.id)) && !last.includes(b.id));
  }
  chooseBeat(opening, rng) {
    const cand = this.eligibleBeats(opening);
    if (!cand.length) return BEAT.hey_basic;
    return BEAT[wpick(cand.map(b => [b.id, (b.weight ?? 1) * affinity(b.topic, this.profile) * (b.topic === this.s.topic ? .45 : 1)]), rng)];
  }
  beatSay(beat, tone, rng) {
    const pool = beat.say[tone]?.length && rng() < .62 ? beat.say[tone] : beat.say._; return this.fresh(pool, rng);
  }
  openBeat(beat, rng) { this.s.usedBeats.push(beat.id); this.s.topic = beat.topic; const d = this.display(beat.options, `b:${beat.id}`, 6, this.rng('bo|' + beat.id)); this.cur = { beatId: beat.id, options: d.options, locked: d.locked, moveOptions: null }; return d; }

  start(opts: any = {}) {
    const rng = this.rng('start'), beat = opts.opener ? BEAT.hey_basic : this.chooseBeat(true, rng), tone = this.tone('neutral', rng);
    const text = this.say(opts.opener ?? this.beatSay(beat, tone, rng), tone, 'neutral', rng, false);
    this.openBeat(beat, rng); this.s.turn = 1;
    return this.view([{ role: 'prompt', text, tone, beat: beat.id }]);
  }
  view(messages = [], extra = {}) {
    const s = this.s, emo = emotionValues(this.emo, this.profile, this.now);
    return { npc: { id: this.npc.id, name: this.npc.name }, pair: this.pair, messages, options: s.ended ? [] : this.cur?.options.map(o => ({ id: o.id, text: o.text, style: o.style })) ?? [],
      locked: s.ended ? [] : this.cur?.locked ?? [], moves: s.ended ? [] : this.moves(), ended: s.ended,
      status: { rel: Math.round(s.rel), spark: Math.round(s.spark * 10) / 10, mood: moodOf(this.emo, this.profile, this.now), turn: s.turn, turnsLeft: Math.max(0, s.target - s.turn), emotion: Object.entries(emo).sort((a, b) => b[1] - a[1])[0][0] }, ...extra };
  }

  choose(optionId: string, { now }: any = {}) {
    if (this.s.ended) throw new Error('Conversation has ended');
    if (now != null) this.now = now;
    const opt = [...(this.cur.options ?? []), ...(this.cur.moveOptions ?? [])].find(o => o.id === optionId);
    if (!opt) throw new Error('Unknown option ' + optionId);
    if (optionId.startsWith('m:')) (this.s.usedMoves ??= []).push(optionId.split(':').slice(0, 3).join(':'));
    const ref = opt.ref, s = this.s, rng = this.rng('c|' + optionId), msgs = []; let reception, score, factors, outcome = null, reply;

    if (ref.kind === 'askout') {
      const stat = Object.entries(ref.stats ?? {}).reduce((a, [k, w]) => a + w * statN(k, this.player[k]) * this.care[k] * 22, 0);
      const r = respond({ id: this.npc.id, pulse: this.profile }, 'hangout', { relationship: Math.round(clamp(s.rel + stat, 0, 100)), activity: ref.activity, day: Math.floor(this.now / 24) + 1, messageIndex: s.turn, mood: moodOf(this.emo, this.profile, this.now), recentSameIntent: s.counters.askouts, availability: { now: 'free', proposed: 'free', suggestedSlot: 'weekend' } });
      s.counters.askouts++; outcome = r.outcome; reception = outcome === 'accept' ? 'good' : ['decline', 'annoyed'].includes(outcome) ? 'bad' : 'neutral'; score = r.debug?.score ?? 0; factors = [['pulse_hangout', score], ['stat_nudge', Math.round(stat * 10) / 10]];
      if (outcome === 'accept') { s.plan = true; s.activity = ref.activity; s.flags.date_agreed = true; s.target = Math.min(s.target, s.turn + 3); }
    } else { ({ reaction: reception, score, factors } = this.receive(ref)); }

    const cons = consequenceOf(ref.style, reception, score), relBefore = s.rel;
    s.rel = clamp(s.rel + cons.relationship * 1.6 + (ref.rel ?? 0) * (reception === 'bad' ? 0 : 1), 0, 100); s.trust = clamp(s.trust + cons.trust, 0, 100);
    const sp = ref.spark ?? 0; s.spark = clamp(s.spark + (sp > 0 ? sp * { good: 1, neutral: .35, bad: -.8 }[reception] : sp * { good: .3, neutral: .8, bad: 1.2 }[reception]), -5, 20);
    if (cons.stimulus) { try { stimulate(this.emo, this.profile, cons.stimulus, this.now); } catch { /* unknown stimulus: ignore */ } }
    if (ref.kind) s.kinds[ref.kind] = (s.kinds[ref.kind] ?? 0) + 1;
    if (reception === 'good' && ref.kind && /^(pun|dad|selfroast|dry|absurd|darkish|flirtjoke)$/.test(ref.kind)) s.counters.jokesWon++;
    if (reception === 'good' && ref.kind === 'c_looks') s.counters.looksCompliments++;
    if (reception === 'bad' && ['dismissive', 'blunt', 'pushy'].includes(ref.style)) { s.counters.rude++; s.flags.rude = true; }
    if (ref.kind === 'rude' || ref.kind === 'roast' && reception === 'bad') { s.flags.rude = true; s.counters.rude++; }
    if (ref.kind === 'pressure' || (ref.style === 'pushy' && reception === 'bad')) s.counters.pressure++;
    if (ref.clearsFlag && reception !== 'bad') { s.flags[ref.clearsFlag] = false; s.counters.rude = Math.max(0, s.counters.rude - 1); s.flags.apologised = true; }
    if (ref.plan && reception !== 'bad') { s.plan = true; s.flags.date_agreed = true; s.target = Math.min(s.target, s.turn + 3); }
    for (const [k, v] of Object.entries(ref.set ?? {})) if (!(reception === 'bad' && NEEDS_GOOD.has(k))) s.flags[k] = v;

    const tone = this.tone(reception, rng);
    let base;
    if (outcome === 'no_reply') base = '[seen]';
    else if (outcome) base = pickR(ASKOUT_REACT[outcome] ?? ASKOUT_REACT.busy, rng);
    else if (ref.kind?.startsWith('a_') && reception !== 'bad' && ANSWERS[ref.kind]) { base = this.fresh(ANSWERS[ref.kind], rng); if (reception === 'good' && rng() < .55) base += ' ' + pickR(["what about you?", "your turn.", "and you?"], rng); }
    else {
      const ri = { good: 0, neutral: 1, bad: 2 }[reception];
      const own = ref.react?.[reception]; const kindPool = KIND_REACT[ref.kind]?.[ri];
      const pool = own?.length ? [...own, ...(rng() < .22 ? (kindPool ?? REACT[ref.style][reception]).slice(0, 2) : [])] : (kindPool ?? REACT[ref.style][reception]);
      base = this.fresh(pool, rng);
    }
    reply = this.say(base, tone, reception, rng); msgs.push({ role: 'reaction', text: reply, tone, reception });
    s.badStreak = reception === 'bad' ? s.badStreak + 1 : 0;
    s.prev = { style: ref.style, reception, tone, optionId: optionId, text: opt.text };

    if (s.turn - s.lastCallback >= 4 && rng() < .2) {
      const cb = CALLBACKS.find(c => (c.flag ? s.flags[c.flag] : (s.counters[c.counter] ?? 0) >= c.min) && !s.usedLines.includes('cb:' + (c.flag ?? c.counter)));
      if (cb) { s.usedLines.push('cb:' + (cb.flag ?? cb.counter)); s.lastCallback = s.turn; msgs.push({ role: 'callback', text: this.say(pickR(cb.say, rng), tone, 'neutral', rng, false), tone }); }
    }

    s.turn++;
    const blocked = s.rel <= 12 || s.counters.pressure >= 2 || s.counters.rude >= 3 || s.badStreak >= 3 || (s.rel < 22 && s.turn > 3);
    if (blocked || ref.ends || s.turn > s.target || (s.plan && s.turn > s.target - 1 && reception !== 'bad')) { return this.finish(msgs, { reception, score, factors, relDelta: s.rel - relBefore, outcome }, rng); }

    const emp = this.profile.personality.empathy;
    let nextId = null; const to = ref.to; if (to) nextId = typeof to === 'string' ? to : (to[reception] ?? to.neutral);
    if (nextId && (!BEAT[nextId] || (BEAT[nextId].pairs && !BEAT[nextId].pairs.includes(this.pair)))) nextId = null;
    if (!nextId && reception === 'bad' && ['honest', 'curious', 'supportive'].includes(ref.style) && emp >= 55 && rng() < .35 && !s.usedBeats.includes('npc_apology')) nextId = 'npc_apology';
    const c = this.profile.communication, pPrompt = clamp(.55 + c.initiationFrequency / 220 + (reception === 'good' ? .15 : reception === 'bad' ? -.25 : 0) + (nextId ? .5 : 0), .3, .97);
    if (rng() < pPrompt) {
      const beat = nextId ? BEAT[nextId] : this.chooseBeat(false, rng), bridge = reception === 'good' || reception === 'neutral' ? BRIDGE[reception] : BRIDGE.bad;
      const raw = this.beatSay(beat, tone, rng), lf = /^[A-Z][a-z]+ [A-Z]/.test(raw) ? raw : _internals.lowerFirst(raw), startsLinker = NO_BRIDGE.has(beat.id) || /^(okay|so|anyway|also|ooh|wait|oh|random)\b/i.test(raw),
        withBridge = !startsLinker && ((nextId && reception === 'good') || rng() < .55) ? `${pickR(bridge, rng)} ${lf}` : raw;
      msgs.push({ role: 'prompt', text: this.say(withBridge, tone, 'neutral', rng, false), tone, beat: beat.id }); this.openBeat(beat, rng);
    } else { this.cur = { beatId: null, options: [], locked: [], moveOptions: null }; }   // NPC waits: the player drives with a move
    return this.view(msgs, { outcome: { reception, score, factors, relDelta: Math.round((s.rel - relBefore) * 10) / 10, askout: outcome } });
  }

  finish(msgs, outcome, rng) {
    const s = this.s, st = { rel: s.rel, spark: s.spark, flags: s.flags, turns: s.turn, pair: this.pair, profile: this.profile, jokesWon: s.counters.jokesWon, rudeCount: s.counters.rude, pressureCount: s.counters.pressure, plan: s.plan, activity: s.activity, player: this.player };
    const end = ENDINGS.find(e => e.when(st)), reception = end.tier === 'bad' ? 'bad' : end.tier === 'neutral' ? 'neutral' : 'good', tone = this.tone(reception, rng);
    const n = end.tier === 'great' && rng() < .5 ? 2 : 1;
    for (let i = 0; i < n; i++) msgs.push({ role: 'ending', text: this.say(this.fresh(end.say, rng), tone, reception, rng, false), tone });
    s.ended = { id: end.id, tier: end.tier, emoji: end.emoji, label: end.label, nextDay: end.nextDay, rel: Math.round(s.rel), spark: Math.round(s.spark * 10) / 10, plan: s.plan, activity: s.activity };
    return this.view(msgs, { outcome });
  }
  nextDayText() { const e = this.s.ended; if (!e?.nextDay?.length) return null; const rng = this.rng('nd'); const tone = this.tone('good', rng); return this.say(pickR(e.nextDay, rng), tone, 'good', rng, false); }

  exportState() {
    const c = this.cur;
    return JSON.parse(JSON.stringify({ s: this.s, emo: this.emo, now: this.now, player: this.player,
      cur: c ? { beatId: c.beatId, options: (c.options ?? []).map(o => ({ id: o.id, text: o.text, style: o.style })), locked: c.locked ?? [] } : null }));
  }
  resolveRef(id) {
    const [kind, a, b] = id.split(':');
    if (kind === 'b') return BEAT[a]?.options.find(o => o.id === b) ?? SAFE.find(o => o.id === b);
    if (kind === 'm') return MOVES[a]?.lines.find(l => l.id === b);
    return null;
  }
  importState(d) {
    this.s = d.s; this.emo = d.emo; this.now = d.now; this.player = d.player;
    this.cur = d.cur ? { beatId: d.cur.beatId, locked: d.cur.locked ?? [], moveOptions: null, options: d.cur.options.map(o => ({ ...o, ref: this.resolveRef(o.id) })).filter(o => o.ref) } : { beatId: null, options: [], locked: [], moveOptions: null };
    return this;
  }
}
