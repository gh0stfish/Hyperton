// @ts-nocheck
// Pulse chat voice layer: gender-pair wording, tone transforms, tags, emoji.
export const GENDERS = ['m', 'f', 'x'];
export const pairKey = (player = 'm', npc = 'f') => `${player}${npc}`;
export const registerOf = (pair) => ({ mm: 'banter', ff: 'hype', mf: 'flirt', fm: 'flirt' })[pair] ?? 'easy';

const LOOK = {
  m: { mild: { banter: ['sharp', 'clean', 'fresh', 'good', 'fine'], flirt: ['handsome', 'good-looking', 'cute', 'fine', 'hot'], hype: ['handsome', 'sharp', 'good'], easy: ['handsome', 'good-looking', 'sharp', 'nice'] },
       hi: ['unfairly handsome', 'dangerously good-looking', 'ridiculously good-looking', 'stupidly handsome'], lo: ['not bad', 'decent', 'alright', 'kinda cute'] },
  f: { mild: { hype: ['gorgeous', 'stunning', 'so pretty', 'amazing', 'fire'], flirt: ['pretty', 'gorgeous', 'beautiful', 'cute', 'stunning'], banter: ['good', 'sharp', 'great'], easy: ['pretty', 'lovely', 'great', 'beautiful'] },
       hi: ['stunning', 'unreal', 'ridiculously pretty', 'unfairly gorgeous'], lo: ['not bad', 'cute', 'kinda pretty', 'alright'] },
  x: { mild: { hype: ['cute', 'striking', 'amazing'], flirt: ['cute', 'striking', 'lovely', 'good'], banter: ['good', 'sharp', 'great'], easy: ['cute', 'good', 'striking', 'lovely', 'great'] },
       hi: ['stunning', 'unreal', 'unfairly good-looking'], lo: ['not bad', 'cute', 'decent'] },
};
const PET = {   // [band 0: cool (<45), band 1: warm (45-70), band 2: close (>70)]
  m: { banter: [[''], ['man', 'dude', 'mate'], ['bro', 'brother', 'my guy']], flirt: [[''], ['handsome', 'you'], ['babe', 'handsome', 'trouble']],
       hype: [[''], ['man', 'dude'], ['bro', 'my guy']], easy: [[''], ['you', 'friend'], ['you', 'friend']] },
  f: { hype: [[''], ['girl', 'girlie', 'babe'], ['bestie', 'queen', 'babe']], flirt: [[''], ['gorgeous', 'you'], ['babe', 'beautiful', 'trouble']],
       banter: [[''], ['girl', 'you'], ['queen', 'girl']], easy: [[''], ['you', 'friend'], ['you', 'friend']] },
  x: { hype: [[''], ['you', 'friend'], ['you', 'darling']], flirt: [[''], ['you', 'friend'], ['you', 'darling']],
       banter: [[''], ['you', 'friend'], ['you', 'friend']], easy: [[''], ['you', 'friend'], ['you', 'friend']] },
};
const LAUGH = { banter: ['lmao', 'lol', 'haha', 'ha'], hype: ['omg haha', 'hahaha', 'lol', 'stoppp'], flirt: ['haha', 'lol', 'ha', 'hehe'], easy: ['haha', 'lol', 'ha'] };
const HYPE  = { banter: ['bro', 'yo', 'ayo', 'okay'], hype: ['omg', 'okay but', 'stop', 'wait'], flirt: ['okay', 'wow', 'aw', 'oh'], easy: ['okay', 'wow', 'oh'] };
const BUDDY = { banter: ['bro', 'man', 'dude'], hype: ['girl', 'babe', 'bestie'], flirt: [''], easy: [''] };

const pickR = (arr, rng) => arr[Math.floor(rng() * arr.length)];
const cap = (s) => s ? s[0].toUpperCase() + s.slice(1) : s;
const lowerFirst = (s) => (/^I(\s|'|$)/.test(s) || /^[A-Z]{2,}/.test(s) ? s : s ? s[0].toLowerCase() + s.slice(1) : s);

export function fill(text, ctx) {
  const { speaker = 'npc', pair = 'mf', rel = 50, names = {}, rng, mem = {} } = ctx;
  const reg = registerOf(pair);
  const targetG = speaker === 'npc' ? pair[0] : pair[1];          // who the speaker is talking TO
  const band = rel < 45 ? 0 : rel <= 70 ? 1 : 2;
  const L = LOOK[targetG] ?? LOOK.x, selfG = speaker === 'npc' ? pair[1] : pair[0], LS = LOOK[selfG] ?? LOOK.x;
  const val = {
    look: () => { const w = pickR(L.mild[reg] ?? L.mild.easy, rng); if (speaker === 'npc') mem.look = w; return w; },
    last_look: () => mem.look ?? pickR(LS.mild[reg] ?? LS.mild.easy, rng), look_self: () => pickR(LS.mild[reg] ?? LS.mild.easy, rng), look_hi_self: () => pickR(LS.hi, rng), look_hi: () => pickR(L.hi, rng), look_lo: () => pickR(L.lo, rng),
    pet: () => pickR(((PET[targetG] ?? PET.x)[reg] ?? PET.x.easy)[band], rng),
    laugh: () => pickR(LAUGH[reg], rng), hype: () => pickR(HYPE[reg], rng), buddy: () => pickR(BUDDY[reg], rng),
    name: () => (speaker === 'npc' ? names.player : names.npc) ?? '', me: () => (speaker === 'npc' ? names.npc : names.player) ?? '',
    pname: () => names.player ?? '', nname: () => names.npc ?? '',
  };
  let out = text.replace(/\{(\w+)\}/g, (m, k) => (val[k] ? val[k]() : m));
  return tidy(out);
}
export function tidy(t) {
  return t.replace(/\s+([,.!?…])/g, '$1').replace(/([,])\s*([.!?…])/g, '$2').replace(/,\s*$/g, '').replace(/\s{2,}/g, ' ').replace(/^\s*,\s*/, '').trim();
}

const EMOJI_RE = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu;
export const stripEmoji = (t) => t.replace(EMOJI_RE, '').replace(/\s{2,}/g, ' ').trim();
const EMOJI = {
  warm: { good: ['😊', '💛', '✨', '🥰'], neutral: ['🙂', '😊'], bad: ['😕'] },
  shy: { good: ['🙈', '😅', '☺️'], neutral: ['😅'], bad: ['😶', '😬'] },
  sarcastic: { good: ['😏', '😌'], neutral: ['🙄', '😏'], bad: ['🙄', '😒'] },
  playful: { good: ['😂', '😎', '🎉', '😏'], neutral: ['😄', '😜'], bad: ['😭', '😬', '🙃'] },
  lazy: { good: ['😴', '😌'], neutral: ['🛋️', '😑'], bad: ['😑'] },
  blunt: { good: ['👍'], neutral: ['👍'], bad: [] }, formal: { good: [], neutral: [], bad: [] },
  neutral: { good: ['🙂', '👍'], neutral: ['🙂'], bad: ['😐'] },
};

const T = (pre, post) => ({ pre, post });
export const TAGS = {
  warm: { good: T(['aw,', 'honestly,', 'omg wait,', 'you know what?'], ['you made my day.', 'that really meant something.', 'I like talking to you.', "okay I'm smiling now.", 'thank you for that.']),
          neutral: T(['hm,', 'okay,', 'alright,', 'well,'], ["anyway, I'm glad you texted.", 'tell me more?', 'go on.', "I'm listening."]),
          bad: T(['hey,', 'um,', 'okay,', 'oh.'], ["that wasn't very nice.", 'I thought you were kinder than that.', 'that stung a little.', 'I expected better.']) },
  shy: { good: T(['oh!', 'um,', 'aw,', 'okay wow,'], ['…thank you.', 'that actually made me smile.', "I'm blushing, sorry.", "I didn't expect that."]),
         neutral: T(['um,', 'oh,', 'hm,', 'uh,'], ['I guess.', "sorry, I'm awkward.", 'is that okay?', '…yeah.']),
         bad: T(['oh.', 'um…', 'uh…', 'okay…'], ["I'm gonna go quiet now.", 'that hurt a bit, sorry.', "I didn't know what to say to that.", '…ok.']) },
  sarcastic: { good: T(['Okay, fine,', 'Wow,', 'Look at you,', 'Annoyingly,'], ["don't let it go to your head.", 'I hate that it worked.', "you're lucky I'm in a good mood.", 'mark the calendar.']),
               neutral: T(['Sure,', 'Riveting.', 'Oh,', 'Cool story,'], ['truly.', 'thrilling.', 'go on, impress me.', "I'm on the edge of my seat."]),
               bad: T(['Wow.', 'Incredible.', 'Oh great,', 'Bold.'], ['really nailed that one.', 'take a moment.', "I'm so impressed.", 'tragic.']) },
  blunt: { good: T(['Good.', 'Fair.', 'Okay,', 'Not bad.'], ["I'll take it.", 'that worked.', 'keep that up.', 'noted, positively.']),
           neutral: T(['Okay.', 'Fine.', 'Hm.', 'Sure.'], ['Moving on.', "That's all?", 'Whatever works.', 'Next.']),
           bad: T(['No.', 'Nope.', 'Seriously?', "Don't."], ['that was bad.', 'not cool.', 'try again.', "I'm not into that."]) },
  playful: { good: T(['HA!', 'Okay okay,', 'Stoppp,', "Oh you're good,"], ["you're dangerous.", 'do that again.', "I'm still grinning.", 'point to you.']),
             neutral: T(['Hehe,', 'Alright,', 'Oh?', 'Hmm,'], ['nice try though.', "I'll allow it.", 'continue, comedian.', 'almost.']),
             bad: T(['Ooof.', 'Yikes,', 'Ouch,', 'Bruh,'], ['that landed badly.', 'rough crowd, huh.', "let's pretend that didn't happen.", 'I felt that.']) },
  lazy: { good: T(['ha,', 'ok,', 'ngl,', 'honestly,'], ['you woke me up a little.', "that's actually nice.", "I'm not even tired anymore.", 'good one.']),
          neutral: T(['mm,', 'ok,', 'eh,', 'sure,'], ['I guess.', 'whatever.', 'too tired to react properly.', 'cool I guess.']),
          bad: T(['ugh,', 'really,', 'okay,', 'wow,'], ["that's a lot of effort for nothing.", "I can't with that.", "I'm tired.", 'not feeling it.']) },
  formal: { good: T(['Well,', 'Indeed,', 'I must say,', 'Quite,'], ['I am pleased.', 'that was thoughtful.', 'I appreciate it.', 'a pleasure.']),
            neutral: T(['I see.', 'Noted.', 'Very well.', 'Understood.'], ['Please continue.', 'How interesting.', 'I would like to hear more.', 'Thank you.']),
            bad: T(['I must say,', 'Frankly,', 'Regrettably,', 'I do not appreciate that.'], ['I would prefer we change the subject.', 'That was inappropriate.', 'I will not respond to that.', 'Let us be more respectful.']) },
  neutral: { good: T(['Nice,', 'Okay,', 'Haha,', 'Aw,'], ['that was good.', 'thanks.', 'I liked that.', "you're fun."]),
             neutral: T(['Okay,', 'Hm,', 'Alright,', 'Well,'], ['sure.', 'fair enough.', 'I guess.', 'okay then.']),
             bad: T(['Hm,', 'Oh.', 'Okay,', 'Wow,'], ['not great.', 'that was off.', 'not sure how to take that.', 'okay.']) },
};

const TR = (pos, lines) => ({ pos, lines });
export const TRAIT_TAGS = {
  flirtatious: { good: TR('post', ["you're trouble.", 'keep talking. 😏', 'I could get used to this.', 'careful, I might flirt back.']), neutral: TR('post', ['nice try 😏', 'you can do better than that.']), bad: TR('post', ['rough start, cutie.', "that's not how you charm me."]) },
  sensitive: { good: TR('post', ['that actually means a lot to me.', "I'm a bit emotional, sorry."]), bad: TR('post', ['that kinda stung.', "I'm not mad. it just hurt."]) },
  grudge_holder: { bad: TR('post', ['noted.', "I'll remember that."]), neutral: TR('post', ["let's see if you keep that up."]) },
  clingy: { good: TR('post', ["don't leave yet.", "I'm so glad you texted."]), neutral: TR('post', ['please keep talking to me.']), bad: TR('post', ["you're not going anywhere, right?", 'did I do something wrong?']) },
  attention_seeker: { good: TR('post', ['okay yes more attention.', 'say it louder.']), neutral: TR('post', ['I deserve a better line than that.']), bad: TR('post', ['I came here to be adored, not this.']) },
  opportunistic: { good: TR('post', ["okay, you're useful.", 'you might be worth my time.']), neutral: TR('post', ["what's in it for me?"]), bad: TR('post', ['not worth my time.']) },
  perfectionist: { neutral: TR('post', ["I'd have phrased it differently, but okay."]), bad: TR('post', ['that was sloppy.']) },
  homebody: { good: TR('post', ['this is cozy, I could stay here all night.']) },
  thrill_seeker: { good: TR('post', ["now that's a vibe."]) },
  work_focused: { neutral: TR('post', ['sorry, work brain.']), good: TR('post', ["I'm pausing work for this."]) },
  night_owl: { good: TR('post', ["my night-owl brain approves."]) },
  fitness_enthusiast: { good: TR('post', ['I felt that more than my last workout.']) },
  optimistic: { good: TR('post', ['I knew today would be good!']), neutral: TR('post', ["it's fine, tomorrow's better."]), bad: TR('post', ["I'll assume you didn't mean it."]) },
  independent: { neutral: TR('post', ['I do fine on my own, FYI.']), bad: TR('post', ["I don't need this."]) },
  secretive: { neutral: TR('post', ["I'm not telling you everything yet."]), bad: TR('post', ["that's why I don't share things."]) },
  loyal: { good: TR('post', ["I don't say this often, but I trust you."]), bad: TR('post', ["I'm giving you a pass this once."]) },
  protective: { good: TR('post', ["I've got your back, you know that."]), bad: TR('post', ["I'm looking out for you, so let's be straight."]) },
  easily_embarrassed: { good: TR('post', ['okay my face is so hot.']), bad: TR('post', ['please never bring that up again.']) },
  sarcastic: { neutral: TR('post', ['(that was sarcasm. maybe.)']) }, blunt: { bad: TR('post', ["I'm not going to lie to you."]) },
  spontaneous: { good: TR('post', ["let's do something right now."]) }, forgetful: { neutral: TR('post', ['sorry, what were we saying?']) },
  procrastinator: { neutral: TR('post', ["I'll reply properly tomorrow. maybe."]) }, gossip_lover: { good: TR('post', ["I'm telling everyone about this."]) },
  talkative: { good: TR('post', ["and another thing, I could talk about this all night."]) }, friendly: { good: TR('post', ['you seem like such a good person.']) },
  shy: { good: TR('post', ["I'm usually quiet, but with you it's easier."]) },
};
export const PRESET_SIG = {
  social_butterfly: ['ahhh!!', 'tell me everything!!', 'bring everyone!'], quiet_thinker: ["I was just thinking about that.", 'give me a second to process.'],
  walking_commentary: ['(narrating: this is going well.)', "and the crowd goes... politely quiet."], gentle_giant: ["that's sweet of you.", 'I like how steady you are.'],
  hustler: ['time is money.', "let's make it worth it."], free_spirit: ['vibes only.', "let's go with the flow."], worrier: ["sorry if that's weird.", "I'm overthinking this, aren't I?"],
  stoic_professional: ['Noted.', 'Let us be efficient.'], hothead: ['whatever.', "don't push me."], homebody_sweetheart: ["I'm in my blanket cocoon, don't mind me.", 'cozy vibes.'],
};

const EXPAND = [[/it's been/g, 'it has been'], [/that's been/g, 'that has been'], [/can't/g, 'cannot'], [/won't/g, 'will not'], [/don't/g, 'do not'], [/doesn't/g, 'does not'], [/didn't/g, 'did not'], [/isn't/g, 'is not'], [/I'm/g, 'I am'], [/it's/g, 'it is'], [/that's/g, 'that is'],
  [/you're/g, 'you are'], [/I'll/g, 'I will'], [/I've/g, 'I have'], [/what's/g, 'what is'], [/there's/g, 'there is'], [/let's/g, 'let us'], [/gonna/g, 'going to'], [/wanna/g, 'want to'],
  [/kinda/g, 'somewhat'], [/\byeah\b/g, 'yes'], [/\bnope\b/g, 'no'], [/\bokay\b/g, 'alright'], [/\bok\b/g, 'alright'], [/\bgotta\b/g, 'have to'], [/\bidk\b/g, 'I do not know'], [/\bngl\b/g, 'honestly']];
function expandCaps(t) {
  let o = t;
  for (const [re, rep] of EXPAND) { const cs = new RegExp(re.source, 'gi'); o = o.replace(cs, (m) => (m[0] === m[0].toUpperCase() && /[a-z]/i.test(m[0]) ? cap(rep) : rep)); }
  return o;
}
const SLANG = /\b(lol|lmao|haha+|hehe|omg|stoppp|ayo|bruh)\b[,.!]?\s*/gi;
const sentences = (t) => t.match(/[^.!?…]+[.!?…]*/g)?.map(s => s.trim()).filter(Boolean) ?? [t];

function bodyStage(tone, body, rng) {
  if (tone === 'blunt') { const s = sentences(body); let b = s[0]; if (s.length > 1 && b.length < 18 && rng() < .6) b += ' ' + s[1]; return b.replace(/!/g, '.').replace(SLANG, '').replace(/\b(kinda|maybe|I guess|honestly,?|just)\s*/gi, '').trim(); }
  if (tone === 'lazy') { const s = sentences(body); return s.slice(0, rng() < .5 ? 1 : 2).join(' '); }
  return body;
}
function finalStage(tone, t, rng) {
  switch (tone) {
    case 'formal': { let o = expandCaps(t).replace(SLANG, '').replace(/!+/g, '.').replace(/\.{2,}|…/g, '.').replace(/\s{2,}/g, ' ').trim(); o = sentences(o).map(cap).join(' '); return /[.!?]$/.test(o) ? o : o + '.'; }
    case 'lazy': { let o = t.toLowerCase().replace(/\bi\b/g, 'i').replace(/!+/g, '').replace(/\.$/, ''); if (rng() < .35) o = o.replace(/\bhey\b/, 'heyyy').replace(/\bso\b/, 'soo'); return o; }
    case 'shy': { let o = t.toLowerCase().replace(/\bi\b/g, 'I').replace(/!+/g, () => (rng() < .5 ? '…' : '.')); if (rng() < .3 && !/^(um|uh|oh)/.test(o)) o = 'um, ' + o; if (rng() < .25) o = o.replace(/\.$/, '…'); return o; }
    case 'sarcastic': return t.replace(/!+/g, '.').replace(/\bhaha+\b/gi, () => 'ha.');
    case 'playful': { let o = t; if (rng() < .4) o = o.replace(/\.$/, '!'); if (rng() < .15) o = o.replace(/\bhaha+\b/i, 'HAHA'); return o; }
    case 'warm': { let o = t; if (rng() < .3) o = o.replace(/\.$/, '!'); return o; }
    case 'blunt': return t.replace(/!+/g, '.');
    default: return t;
  }
}
const emojiPool = (tone, reception) => EMOJI[tone]?.[reception] ?? [];

const SWAP = [
  [/\byou're welcome\b/i, ['no problem', 'anytime', 'of course', 'happy to']], [/\bthank you\b/i, ['thanks', 'thank you', 'many thanks']], [/\bI love that\b/i, ['love that', 'I really like that', "that's great"]],
  [/\bthat's really kind\b/i, ["that's so kind", "that's really sweet", "that's lovely"]], [/\bthat's so sweet\b/i, ["that's so kind", "that's really nice", "that's adorable"]], [/\bhonestly\b/i, ['truthfully', 'to be fair', 'seriously', 'honestly']],
  [/\bokay, /i, ['alright, ', 'okay, ', 'fine, ', 'right, ']], [/\bI'm blushing\b/i, ["my face is hot", "I'm going red", "I'm blushing"]], [/\bI'm smiling\b/i, ["I'm grinning", "I can't stop smiling", "I'm smiling"]],
  [/\bpolite too, rare\b/i, ['manners too, that\'s rare', 'and polite, I like that', 'polite, how unusual']], [/\bvery funny\b/i, ['hilarious', 'very funny', 'so funny']], [/\bI'm listening\b/i, ["go ahead", "I'm all ears", "I'm listening"]],
  [/\bnice try\b/i, ['good try', 'nice try', 'bold attempt']], [/\bI appreciate that\b/i, ['that means something', 'I appreciate that', 'that matters to me']], [/\bI like that\b/i, ['I really like that', 'that works for me', 'I like that']],
  [/\bmakes sense\b/i, ['fair enough', 'makes sense', 'that tracks']], [/\bI mean it\b/i, ["I'm serious", 'I mean it', "I'm not kidding"]],
];
export function paraphrase(text, rng, p = .42) {
  let o = text;
  for (const [re, alts] of SWAP) if (re.test(o) && rng() < p) { const a = pickR(alts, rng); o = o.replace(re, (m) => (m[0] === m[0].toUpperCase() && /[a-z]/i.test(m[0]) ? cap(a) : a)); }
  return o;
}

export function voice(text, o) {
  const { tone = 'neutral', profile, reception = 'neutral', rng } = o;
  const c = profile?.communication ?? { messageLength: 50, emojiUsage: 40 };
  const traits = profile?.traits ?? [];
  let body = o.noFlavour ? stripEmoji(text) : bodyStage(tone, paraphrase(stripEmoji(text), rng, .42), rng);
  if (o.noFlavour) return tidy(finalStage(tone, body, rng));

  const len = c.messageLength / 100, tags = TAGS[tone]?.[reception] ?? TAGS.neutral[reception];
  const toneMul = tone === 'blunt' ? .45 : tone === 'formal' ? .7 : tone === 'lazy' ? .75 : 1;
  const pPre = (.12 + len * .5) * toneMul, pPost = (.10 + len * .5) * toneMul;
  const startsInterj = /^(hm+|mm+|ha+|haha|hehe|oh|aw+|okay|ugh|um|uh|wow|ooh|yes|no|nope|fine|omg|lol|lmao|stop+|bro|yo|ayo|wait|well|hold on)\b/i.test(body);
  const used = o.usedTags ?? [], avoid = (arr) => { for (let i = 0; i < 6; i++) { const c = pickR(arr, rng); if (!used.includes(c)) return c; } return pickR(arr, rng); };
  let pre = !startsInterj && rng() < pPre ? avoid(tags.pre) : '', post = rng() < pPost ? avoid(tags.post) : '';

  const flav = traits.filter(t => TRAIT_TAGS[t]?.[reception]);
  if (flav.length && rng() < (['formal', 'blunt'].includes(tone) ? .07 : .15)) { const tr = TRAIT_TAGS[pickR(flav, rng)][reception]; const line = avoid(tr.lines); if (!used.includes(line)) { if (tr.pos === 'pre') pre = line; else post = line; } }
  else if (rng() < .07 && PRESET_SIG[profile?.presetId]) { const line = avoid(PRESET_SIG[profile.presetId]); if (!used.includes(line)) post = line; }
  if (o.usedTags) for (const t of [pre, post]) if (t) { o.usedTags.push(t); if (o.usedTags.length > 14) o.usedTags.shift(); }

  if (pre) body = (/[,]$/.test(pre) ? pre + ' ' + lowerFirst(body) : pre + ' ' + body);
  if (post) body = body + ' ' + post;
  let out = tidy(finalStage(tone, body, rng));

  const pool = emojiPool(tone, reception);
  const bad = reception === 'bad' && !['sarcastic', 'playful'].includes(tone);
  if (pool.length && !bad && !/[\u{1F000}-\u{1FAFF}]/u.test(out) && rng() < (c.emojiUsage / 100) * .85) {
    out += ' ' + pickR(pool, rng); if (tone === 'playful' && rng() < .3) out += pickR(pool, rng);
  }
  return out;
}
export function emojiFor(tone, reception, profile, rng, p = .6) {
  const pool = emojiPool(tone, reception); const c = profile?.communication?.emojiUsage ?? 40;
  return pool.length && rng() < (c / 100) * p ? pickR(pool, rng) : '';
}
export const _internals = { sentences, cap, lowerFirst, pickR };
