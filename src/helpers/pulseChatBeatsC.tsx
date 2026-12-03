// @ts-nocheck
// Pulse chat beats C: dates, deep talk, boundaries, repair, relationship talk.
// Options with plan:true set the "plan agreed" flag when the NPC reaction is good or neutral.
import { o, beat } from './pulseChatBeatsA';

export const BEATS_C = [

beat('date_pitch', 'plans', {
  _: ["okay, I'm going to be brave: do you want to meet up? like in person.", "so... we've been texting a lot. want to actually hang out?", "this is going well, so I'll say it: let's meet. coffee? dinner? your pick."],
  shy: ["um, would you maybe want to meet? sorry. you can say no. I'm kind of terrified."], blunt: ["Let's meet. I'm free this week."], formal: ["I would like to suggest that we meet in person. Would you be amenable?"],
  lazy: ["we should meet. somewhere with couches."], playful: ["DATE?? DATE. say yes."], sarcastic: ["So. do we keep pretending we don't want to meet, or...?"],
}, [
  o('yes', "Yes. I'd love to.", 'supportive', [["okay!! I'm so happy. you pick the day.", "yay. I was nervous you'd say no."], ["okay. good. let's figure it out.", "alright, cool."], ["...hm, that sounded flat.", "okay. if you're sure."]], { spark: 2, plan: true, set: { date_agreed: true } }),
  o('pick', "Pick the place. I'll be there.", 'charming', [["oh, I like confident. okay, I have an idea.", "{laugh} dangerous. I'm choosing the best place."], ["mm. okay.", "fine, I'll think."], ["...that's not very decisive.", "ugh, I wanted your opinion."]], { stats: { charisma: .6, looks: .3 }, spark: 2, plan: true, set: { date_agreed: true } }),
  o('dinner', "Dinner. Somewhere good. My treat.", 'charming', [["okay, now I'm impressed.", "oh. wow. yes. I'm in."], ["mm, nice offer.", "that's generous."], ["...you don't have to impress me with money.", "that feels like a lot."]], { stats: { money: .8, charisma: .4 }, req: { money: 150 }, spark: 2.5, plan: true, set: { date_agreed: true, paid_dinner: true } }),
  o('coffee', "Coffee first. Low pressure.", 'practical', [["okay, that's perfect. I'm in.", "yes. I like that you thought of that."], ["mm. okay, fine.", "sure. coffee works."], ["...so, not a date?", "that's a bit boring."]], { spark: .8, plan: true, set: { date_agreed: true } }),
  o('slow', "Not yet. I want to know you better first.", 'honest', [["that's actually really respectful. okay.", "okay, I like that. let's keep talking."], ["fine. I understand.", "okay. no rush."], ["...okay. that stings a little.", "right. okay."]], { spark: -.3, set: { went_slow: true } }),
  o('no', "Sorry, I'm not looking to meet.", 'blunt', [["okay. thank you for being honest.", "fair enough. I respect it."], ["...okay. noted.", "mm. alright."], ["...wow. ouch.", "then why are we talking?"]], { spark: -2, kind: 'reject' }),
], { entry: false, weight: 3, minRel: 62, needsSpark: 4, once: true }),

beat('deep_question', 'deep', {
  _: ["can I ask you something a bit deeper? what are you actually scared of?", "okay serious one: what do you want people to remember you for?", "what's something you've never told anyone? I'll start if you want."],
  shy: ["um, can I ask something personal? you don't have to answer."], blunt: ["Real question. What are you afraid of?"], formal: ["May I ask you a personal question? What worries you most?"],
}, [
  o('fear', "Being ordinary. Ending up someone nobody remembers.", 'honest', [["I think about that too. thank you for saying it.", "that's so real. you're not ordinary."], ["hm. okay. interesting.", "I get that."], ["...that's heavy.", "okay. that's a lot."]], { spark: 1.2, set: { opened_up: true } }),
  o('fear2', "Losing the people I love.", 'honest', [["that's... that hit me. same.", "oh. wow. okay, I'm touched."], ["mm. okay, I understand.", "that makes sense."], ["...that's a bit much.", "okay."]], { spark: 1, set: { opened_up: true } }),
  o('joke2', "Spiders. And the sound of my own alarm.", 'funny', [["{laugh} fair. both valid.", "okay, I needed a joke after that question."], ["mm. okay.", "ha."], ["...that's dodging.", "serious answers only."]], { stats: { charisma: .5 } }),
  o('flip', "Ask me after you answer it.", 'teasing', [["okay, fair. mine is also failing quietly.", "{laugh} sneaky. fine. mine is..."], ["mm. okay.", "hmm."], ["...okay, wow.", "that's avoiding it."]], { stats: { charisma: .5 } }),
  o('skip', "I'd rather not get into that.", 'dismissive', [["okay. that's fine, no pressure.", "I understand. thank you for saying that."], ["mm. okay.", "fair."], ["...okay. so, closed off.", "that feels cold."]], { spark: -.8 }),
  o('open', "Honestly, I'm scared you'll get bored of me.", 'charming', [["...I'm not bored. at all. promise.", "oh. no. that's not happening."], ["mm. let's see.", "I'm not sure."], ["...that's a bit clingy.", "okay, that's a lot."]], { stats: { charisma: .4 }, req: { rel: [65, 100] }, spark: 2, set: { opened_up: true } }),
], { entry: false, weight: 2.4, minRel: 58, needsSpark: 1 }),

beat('dream', 'deep', {
  _: ["where do you see yourself in five years? don't say 'in a good place', that's a cop-out.", "if money wasn't a problem, what would you do with your life?", "what's the one thing you want to have done before you're 40?"],
  blunt: ["Five years from now. Go."], shy: ["um, what do you want out of life? sorry, big question."], formal: ["What are your long-term ambitions?"],
}, [
  o('boss', "Running my own thing. I'm building toward it.", 'boastful', [["okay, ambitious! I love that.", "that's attractive, honestly."], ["mm. okay.", "good luck."], ["...that sounds like a lot of work.", "okay."]], { stats: { money: .5, charisma: .3 }, spark: .8 }),
  o('quiet', "Something quiet. A small house, a dog, someone to come home to.", 'honest', [["aw. okay, that's beautiful.", "same. that's the dream."], ["mm. nice.", "okay."], ["...boring.", "so little ambition?"]], { spark: 1 }),
  o('world', "See the world. Never stay in one place for long.", 'honest', [["ooh. take me with you.", "I love that."], ["mm, nice.", "okay."], ["...that sounds lonely.", "commitment issues?"]], { spark: .3 }),
  o('unknown', "Honestly, I have no idea.", 'honest', [["that's refreshing. no one has it figured out.", "okay, honest. same."], ["mm. okay.", "fair."], ["...that's a bit lost.", "hm."]], {}),
  o('you3', "Somewhere I get to keep talking to you.", 'charming', [["okay, that's so sweet.", "oh. wow. I'm smiling at my phone."], ["mm. smooth.", "that's quite a line."], ["...that's too much.", "ugh, cheesy."]], { stats: { charisma: .7, looks: .2 }, req: { rel: [65, 100] }, spark: 2.5 }),
], { entry: false, weight: 2, minRel: 50 }),

beat('dating_style', 'deep', {
  _: ["so what are you looking for on here? be honest, I won't judge.", "serious question: are you here for something real, or just for fun?", "what does your ideal relationship look like?"],
  blunt: ["What are you looking for. Straight answer."], shy: ["um, what are you looking for? sorry, I'm a bit nervous asking."], formal: ["May I ask what you are hoping to find on this app?"], playful: ["WHAT ARE WE DOING HERE?? love? chaos? a free dinner?"],
}, [
  o('real3', "Something real. I'm tired of games.", 'honest', [["thank you. me too, honestly.", "okay, I respect that so much."], ["mm. good.", "okay."], ["...that sounds intense.", "slow down."]], { spark: 1.2 }),
  o('fun', "Just seeing where it goes. No labels.", 'honest', [["okay, that works for me.", "mm, I like flexible."], ["fair. okay.", "hm."], ["...so you're not serious. ok.", "that's a no for me."]], { spark: .2, set: { casual: true } }),
  o('friend', "Honestly? Friends first, and see what happens.", 'honest', [["that's the healthiest answer I've heard.", "oh. yes. I love that."], ["mm. okay.", "fair."], ["...so, not interested.", "okay."]], { spark: .2 }),
  o('dinners', "A free dinner. And maybe a soulmate.", 'funny', [["{laugh} honest and funny. dangerous.", "that's the correct order."], ["ha. okay.", "mm."], ["...okay, shallow.", "um."]], { stats: { charisma: .5 } }),
  o('you4', "I'm here for you now, apparently.", 'charming', [["...okay, wow. that's cute.", "stop. I'm blushing."], ["mm. smooth.", "ha."], ["...that's too much, too soon.", "ew."]], { stats: { charisma: .7, looks: .3 }, req: { rel: [60, 100] }, spark: 2.5 }),
], { entry: true, weight: 1.8, minRel: 45 }),

beat('exes', 'deep', ["okay, any exes I should know about? I'm just curious, not jealous. much.", "so what happened with your last relationship? only if you want to share.", "red flags check: how long since your last relationship?"], [
  o('long', "A long time. I took time to heal.", 'honest', [["good. that's a healthy answer.", "okay, thank you. I respect that."], ["mm. okay.", "fair."], ["...ok, that's a lot of baggage.", "hm."]], { spark: .5 }),
  o('bad2', "It ended badly. I'd rather not relive it.", 'honest', [["that's okay. I'm sorry you went through that.", "no worries. I'm not going to push."], ["mm. understandable.", "okay."], ["...that sounds messy.", "okay. red flag? maybe."]], {}),
  o('nice', "We're friends now. Good terms.", 'honest', [["that's actually a good sign.", "mature. I like that."], ["mm. okay.", "fair."], ["...so you're still close? hm.", "okay."]], {}),
  o('joke3', "I don't have exes. I have 'plot twists'.", 'funny', [["{laugh} I'm stealing that.", "okay, that was good."], ["ha. okay.", "mm."], ["...so many?", "um."]], { stats: { charisma: .5 } }),
  o('you5', "Doesn't matter. You're what matters now.", 'charming', [["...okay, that was smooth.", "oh. wow. that's sweet."], ["mm. okay.", "dodged."], ["...that avoids the question.", "ugh, answer it."]], { stats: { charisma: .6, looks: .2 }, spark: 1.2 }),
], { entry: true, weight: 1.4, minRel: 55 }),

beat('dare', 'games', ["truth or dare? you can only pick one.", "okay, game: I ask a truth, you ask a truth. loser buys the first coffee.", "dare you to send me the most embarrassing photo in your camera roll."], [
  o('truth', "Truth. I've got nothing to hide.", 'honest', [["okay. what's your most irrational fear?", "good. first question: favourite lie you told?"], ["fine. go.", "okay."], ["...boring pick.", "mm."]], { spark: .3 }),
  o('dare2', "Dare. Bring it.", 'boastful', [["okay, I dare you to text your ex. kidding. I dare you to sing a line.", "{laugh} brave. let me think."], ["hm. okay.", "fine."], ["...okay, don't regret it.", "ugh."]], { stats: { charisma: .6 }, spark: .6 }),
  o('both2', "Both. Surprise me.", 'charming', [["okay, I like the energy.", "{laugh} you're brave."], ["mm. okay.", "ha."], ["...can't do both.", "rules."]], { stats: { charisma: .5 }, spark: .5 }),
  o('pass', "Pass. I don't play games.", 'dismissive', [["fair. no pressure.", "okay, boring, but fair."], ["mm. okay.", "fine."], ["...wow. no fun at all.", "okay."]], { spark: -.5 }),
  o('swap', "How about a truth-for-a-truth, but you go first?", 'practical', [["ok, deal. I'm brave. go.", "alright. here's mine..."], ["mm. okay.", "fine."], ["...stop negotiating.", "ugh."]], {}),
], { entry: true, weight: 1.4, minRel: 40 }),

beat('moving_fast', 'boundary', {
  _: ["I really like talking to you, but can we slow down a little? I don't want to rush anything.", "this is great, but I'm someone who needs time. is that okay?", "I like you. I also need things to move at my pace. can you handle that?"],
  blunt: ["I like you. I'm not going to move fast. Okay?"], shy: ["um, I really like this, but I get nervous when things move quickly. sorry."], formal: ["I appreciate this connection, but I would prefer we proceed more slowly."],
}, [
  o('ok', "Of course. Whatever pace works for you.", 'supportive', [["thank you. that means so much.", "okay, that's exactly the answer I wanted."], ["good. thanks.", "okay."], ["...okay. that was quick, you didn't mean it.", "hm."]], { spark: 1.2, set: { respected_pace: true } }),
  o('understand', "I understand. I'm not in a rush either.", 'honest', [["good. then we're on the same page.", "thank you. really."], ["mm. okay.", "fine."], ["...okay, good.", "hm."]], { spark: .6, set: { respected_pace: true } }),
  o('push', "Come on, what are you afraid of?", 'pushy', [["okay, I'm afraid of this exact conversation.", "...please don't push."], ["I said slow. I meant slow.", "mm."], ["...I told you my boundary. don't.", "that's exactly what I was afraid of."]], { spark: -2.5, kind: 'pressure' }),
  o('joke4', "Slow? I move at the speed of a Windows update.", 'funny', [["{laugh} perfect. we're compatible.", "okay, that actually made me relax."], ["mm. okay.", "ha."], ["...don't joke about this.", "not funny."]], { stats: { charisma: .5 }, spark: .6 }),
  o('leave', "Then maybe this isn't for me.", 'blunt', [["...okay. I understand. thank you for being honest.", "oh. okay. take care."], ["mm. okay.", "fair."], ["...wow. okay. bye.", "right. fine."]], { spark: -3, kind: 'reject' }),
], { entry: false, weight: 2.6, minRel: 45, needsSpark: 3, once: true }),

beat('misunderstanding', 'repair', {
  _: ["hey, quick thing. something you said earlier kind of bugged me. can we talk about it?", "I've been thinking about what you said, and it didn't sit right. can I be honest?", "okay, this might be me overthinking, but that comment earlier... did you mean it?"],
  blunt: ["That comment earlier. Not okay. Explain."], shy: ["um, I didn't want to say anything, but what you said earlier hurt a bit..."], formal: ["I must raise something. A remark you made earlier troubled me."],
}, [
  o('sorry', "You're right. I'm sorry. I shouldn't have said that.", 'supportive', [["thank you. that means a lot. let's move on.", "okay, I appreciate you saying that."], ["okay. thanks.", "alright."], ["...it's a bit late for that.", "mm. okay."]], { spark: .8, rel: 3, set: { apologised: true }, clearsFlag: 'rude' }),
  o('explain', "I didn't mean it that way. Let me explain.", 'honest', [["okay. I'm listening.", "alright, go ahead."], ["mm. okay.", "fine."], ["...that sounds like an excuse.", "hmm."]], { clearsFlag: 'rude' }),
  o('joke5', "Wow. Was I that bad? I'll try to be better.", 'funny', [["{laugh} okay, that's a good answer.", "fine. I forgive you."], ["ha. okay.", "mm."], ["...don't joke about it.", "not funny."]], { stats: { charisma: .5 } }),
  o('dismiss', "You're overthinking it.", 'dismissive', [["...okay, maybe I am. sorry.", "mm. maybe."], ["...hm.", "okay."], ["...wow. so you won't listen?", "that's exactly why I'm upset."]], { spark: -1, kind: 'rude' }),
  o('defend', "I was just being honest.", 'blunt', [["fair. but honesty can be kind too.", "okay, I get it."], ["mm. okay.", "fair."], ["...that's not an apology.", "wow. okay."]], { spark: -.5 }),
], { entry: false, weight: 6, needsFlag: 'rude', once: false }),

beat('ghost_check', 'repair', {
  _: ["hey, you went quiet. are we good?", "did I scare you off? you went silent for a bit.", "just checking in. you disappeared on me."],
  blunt: ["You vanished. Why."], shy: ["um, did I say something wrong? you stopped replying..."], sarcastic: ["Oh, you're alive. cool. thanks for the heads-up."],
}, [
  o('busy2', "Sorry, work blew up. I'm back now.", 'honest', [["no problem! just wanted to make sure.", "okay, good. I was worried."], ["mm. okay.", "fine."], ["...okay, a text would've been nice.", "hmm."]], { spark: .3 }),
  o('real4', "I just needed a minute. Not you, I promise.", 'honest', [["thank you for telling me. that's mature.", "okay. I get it. take your space."], ["mm. okay.", "fine."], ["...okay, that's vague.", "hmm."]], {}),
  o('missed2', "Missed you, actually. Were you waiting?", 'charming', [["...maybe a little.", "okay, yes. I was."], ["mm. okay.", "hmm."], ["...that's a bit much.", "ugh."]], { stats: { charisma: .6, looks: .2 }, spark: 1.2 }),
  o('forgot', "Oh, I forgot to reply. My bad.", 'dismissive', [["{laugh} honest. okay, fine.", "ha. I'll allow it."], ["mm. okay.", "fine."], ["...that's not great.", "wow. okay."]], { spark: -1 }),
  o('apology2', "I'm sorry, I'm terrible at texting.", 'supportive', [["it's fine! I'm terrible too.", "okay. apology accepted."], ["mm. okay.", "fine."], ["...it's the third time.", "hmm."]], { spark: .3 }),
], { entry: false, weight: 3, needsFlag: 'long_pause' }),

beat('npc_apology', 'repair', ["hey, I owe you an apology. I was off earlier.", "I snapped at you and I'm sorry. it wasn't about you.", "I'm sorry about before. I've been in a mood and it showed."], [
  o('accept', "No worries. Thanks for saying it.", 'supportive', [["thank you. you're kind.", "that's very generous. thank you."], ["okay. good.", "alright."], ["...okay. I'd have liked more.", "hm."]], { spark: .5, rel: 2 }),
  o('joke6', "Apology accepted. Cookies required though.", 'funny', [["{laugh} deal. two cookies.", "okay, I'll bake. badly."], ["ha. okay.", "mm."], ["...cookies?", "okay."]], { stats: { charisma: .4 } }),
  o('hurt', "It did hurt, a bit. But thank you.", 'honest', [["I know. I'm really sorry.", "I'll do better. promise."], ["mm. okay.", "fair."], ["...okay. I said sorry.", "hm."]], { spark: .3 }),
  o('forget', "Forget it. We all have off days.", 'supportive', [["you're really good at this.", "thank you. I appreciate that."], ["okay.", "fine."], ["...okay.", "hmm."]], { spark: .4, rel: 1 }),
], { entry: false, weight: 0 }),

beat('relationship_talk', 'deep', {
  _: ["okay, I'm going to say something scary: what are we?", "I've been trying not to ask, but... where is this going?", "do you feel what I feel, or am I imagining this?"],
  shy: ["um, I really like you. I don't know how to say it better. do you?"], blunt: ["What are we. Straight answer."], formal: ["I believe we should discuss the nature of our connection."], playful: ["so... we're a thing? we're a thing. right? say yes."],
}, [
  o('yes2', "I feel it too. I'd like to see where this goes.", 'honest', [["okay. okay. I'm smiling like an idiot.", "oh my god, yes. same."], ["okay. good. me too.", "alright."], ["...hm. I expected more.", "okay."]], { spark: 3, plan: true, set: { we_are_a_thing: true } }),
  o('slow2', "I like you a lot. Let's take it one step at a time.", 'honest', [["perfect. that's exactly what I wanted to hear.", "yes. step by step."], ["mm. okay.", "fair."], ["...so, not sure then.", "hmm."]], { spark: 1 }),
  o('joke7', "Are we labelling this? I haven't had coffee.", 'funny', [["{laugh} okay, fair. but... seriously?", "stop. answer me."], ["ha. okay.", "mm."], ["...not the time for jokes.", "I asked a real question."]], { stats: { charisma: .5 } }),
  o('unsure', "I'm not sure yet. Is that okay?", 'honest', [["honestly? it's okay. thank you for being honest.", "yeah. okay. I respect that."], ["mm. okay.", "fine."], ["...okay. that hurts.", "right."]], { spark: -.5 }),
  o('friends', "Honestly, I see us as really good friends.", 'blunt', [["okay. thank you for being honest. I'm glad we're friends.", "I think I needed to hear that. friends is good."], ["mm. okay.", "fine."], ["...wow. okay. ouch.", "right."]], { spark: -2, set: { friendzoned: true } }),
  o('kiss', "Meet me and I'll show you.", 'charming', [["...okay, fine. you win.", "oh. yeah. when?"], ["mm. maybe.", "hmm."], ["...too forward.", "no."]], { stats: { charisma: .8, looks: .5 }, req: { charisma: 55, looks: 50, rel: [75, 100] }, spark: 3, plan: true }),
], { entry: false, weight: 7, minRel: 70, needsSpark: 5, once: true }),

beat('jealousy', 'repair', ["who's the person in your last photo? just curious. not jealous. okay, a bit.", "I saw you liked someone's pic. no reason I'm mentioning it. okay, some reason.", "random question: are you talking to anyone else on here?"], [
  o('only', "Just you. I'm not interested in anyone else.", 'honest', [["okay, good. I'm relieved.", "that's what I hoped you'd say."], ["mm. okay.", "fine."], ["...you hesitated, though.", "hmm."]], { spark: 1.2, rel: 2 }),
  o('talking', "I've talked to a couple of people. It's early.", 'honest', [["okay. honest. I appreciate that.", "fair, same. thanks for telling me."], ["mm. okay.", "fair."], ["...that stings.", "okay."]], { spark: -.3 }),
  o('tease3', "Aww, are you jealous? That's cute.", 'teasing', [["{laugh} maybe. a bit. don't enjoy it.", "okay, fine. a little."], ["mm. no.", "hmm."], ["...not cute. don't mock me.", "wow."]], { stats: { charisma: .5 }, spark: .5 }),
  o('mine', "That's my cousin. Relax.", 'honest', [["okay, phew. I'm sorry.", "{laugh} I'm so embarrassed."], ["mm. okay.", "fine."], ["...okay, sure.", "hmm."]], { spark: .3 }),
  o('defensive', "Why do you care?", 'blunt', [["...because I like you, obviously.", "ugh, fine, because I care."], ["mm. okay.", "hm."], ["...wow. okay.", "that's cold."]], { spark: -1 }),
], { entry: true, weight: 1.2, minRel: 60, needsSpark: 3 }),

];
