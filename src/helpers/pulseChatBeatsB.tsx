// @ts-nocheck
// Pulse chat beats B: daily life, work and money, hobbies, taste, pair-specific beats.
import { o, beat } from './pulseChatBeatsA';

export const BEATS_B = [

beat('day_talk', 'feelings', {
  _: ["how was your day, really? not the 'fine' version.", "so what's been the best and worst part of your day?", "tell me one good thing that happened today."],
  shy: ["um, how was your day? you don't have to answer if it's long."], blunt: ["How was your day. Honestly."], formal: ["How has your day been so far?"], lazy: ["how was your day. short version. I'm sleepy."],
}, [
  o('good', "Honestly pretty good. I even smiled at a stranger.", 'honest', [["that's adorable. the stranger's day is made.", "love that. it's the little things."], ["nice. glad it was good.", "okay, wholesome."], ["...okay, no need to brag about it.", "hm, so smug."]], { spark: .3 }),
  o('bad', "It was rough. Everything went wrong.", 'honest', [["I'm sorry. want to talk about it?", "aw, that sucks. I'm here."], ["ugh, I'm sorry.", "that sounds awful."], ["...that's a lot to dump on me.", "mm, I'm not in the mood for that."]], { to: { good: 'rough_day', neutral: 'rough_day', bad: 'hey_basic' } }),
  o('funny', "My coffee spilled on my shirt and I just stared at it.", 'funny', [["{laugh} the way I can picture it.", "stop, that's me every morning."], ["oh no. been there.", "ha, classic."], ["...okay?", "hm, that's it?"]], { stats: { charisma: .4 } }),
  o('you', "Better now that you texted.", 'charming', [["okay, that's cute.", "aw, okay, you win."], ["smooth.", "mm, nice."], ["...okay, that was cheesy.", "too much."]], { stats: { charisma: .6, looks: .2 }, spark: 1.5 }),
  o('plain', "Same as always. Boring.", 'dismissive', [["{laugh} honest. mine too.", "okay, let's make it less boring."], ["same, same.", "mm, yeah."], ["...great. thanks for the effort.", "wow, riveting."]], {}),
], { entry: true, weight: 3 }),

beat('rough_day', 'feelings', {
  _: ["ugh, today has been awful. do you have a minute?", "can I vent for a second? it's been a lot.", "everything is piling up and I need someone to listen. you free?"],
  shy: ["um... I had a bad day. can I talk to you a bit?"], blunt: ["Bad day. I need to vent."], formal: ["I have had a difficult day. May I tell you about it?"], playful: ["Today tried to defeat me. I need backup!"], lazy: ["today drained me. you got a minute?"],
}, [
  o('listen', "Of course. I'm listening.", 'supportive', [["thank you. honestly, that's all I needed.", "okay, you're good at this."], ["thanks. okay, so...", "alright, here goes."], ["...hm, you sound distracted.", "never mind."]], { spark: 1, to: { good: 'deep_question', neutral: 'day_talk', bad: 'hey_basic' } }),
  o('plan', "What's the biggest thing? We'll tackle it one step at a time.", 'practical', [["okay, that's actually helpful. thank you.", "yes. one step. you're right."], ["mm. okay, sure.", "I'm not sure it works like that."], ["...I wasn't looking for a plan, I just needed to talk.", "ugh, don't fix me."]], { to: 'work_talk' }),
  o('cheer', "Want a terrible joke or a distraction?", 'funny', [["{laugh} distraction. please. go.", "okay, a bad joke is exactly what I need."], ["maybe later.", "I'll pass for now."], ["...I'm not in the mood for jokes.", "that's not helpful."]], { stats: { charisma: .6 } }),
  o('tough', "Everyone has bad days. It'll pass.", 'dismissive', [["you're right. I'm overreacting.", "okay, fair. it will pass."], ["...yeah, I guess.", "mm. sure."], ["wow. that's not very comforting.", "that was cold."]], { spark: -1 }),
  o('treat', "Let me take you out this weekend. My treat.", 'charming', [["...honestly? yes. I'd like that.", "oh. that's really sweet. okay."], ["maybe. let me see.", "that's kind. I'll think about it."], ["that's not what I need right now.", "slow down a bit."]], { stats: { money: .6, charisma: .5 }, req: { rel: [60, 100], money: 80 }, spark: 2, to: { good: 'date_pitch', neutral: 'weekend', bad: 'hey_basic' } }),
  o('hug', "Wish I could give you a hug right now.", 'supportive', [["aw. that actually helps.", "okay, you're making me tear up."], ["that's sweet.", "thank you."], ["...okay, that's a bit much.", "hm, awkward."]], { stats: { charisma: .3 }, req: { rel: [50, 100] }, spark: 1.5 }),
], { entry: true, weight: 2.4, minRel: 35 }),

beat('work_talk', 'work', {
  _: ["so what do you actually do for work? I've been guessing.", "tell me about your job. is it as boring as mine?", "what's your work situation? are you thriving or surviving?"],
  blunt: ["What do you do for work."], formal: ["May I ask what you do for a living?"], shy: ["um, what do you do for work? if that's okay to ask."],
}, [
  o('proud', "I'm doing well. I actually like what I do.", 'honest', [["that's amazing. I love when people are proud of their work.", "okay, that's attractive, honestly."], ["nice. that's rare.", "good for you."], ["...okay, you're bragging.", "mm. I envy you, I guess."]], { stats: { money: .3, charisma: .3 }, spark: .5 }),
  o('survive', "Surviving. Barely.", 'honest', [["ha, same. we're survivors.", "I feel that. solidarity."], ["yeah, same.", "mm. it's tough out there."], ["...so negative.", "okay, what a vibe."]], {}),
  o('boss', "I'm basically running the place. Don't tell my boss.", 'boastful', [["{laugh} the confidence! I want to meet your boss.", "okay, that's funny."], ["mm. sure.", "bold."], ["...okay, that's not funny.", "I can't tell if you're lying."]], { stats: { charisma: .5, money: .3 } }),
  o('quit', "Honestly, I'm thinking about quitting.", 'honest', [["that's brave to say. want to talk about it?", "ooh. what would you do instead?"], ["hmm. that's a big step.", "okay."], ["...that's irresponsible.", "that sounds risky."]], { to: 'dream' }),
  o('ask2', "I'll tell you mine if you tell me yours.", 'curious', [["fine. deal. you first.", "ha, okay."], ["mm. okay.", "fine."], ["...that's annoying.", "no, tell me."]], {}),
  o('meh', "It's a job. Nothing special.", 'dismissive', [["fair. work isn't everything.", "{laugh} same, honestly."], ["mm, yeah.", "okay."], ["...okay, thanks for nothing.", "that's an empty answer."]], {}),
], { entry: true, weight: 2.4 }),

beat('money_talk', 'money', {
  _: ["so are you the saving type or the 'treat yourself' type?", "okay random: what's the most you've ever spent on something dumb?", "money question. are you stable or winging it?"],
  blunt: ["Be honest. Are you good with money?"], formal: ["May I ask how you approach your finances?"], shy: ["um, sorry, is it rude to ask about money? I'm curious."],
}, [
  o('save', "Saver. I plan everything.", 'practical', [["okay, responsible. attractive, honestly.", "I respect that so much."], ["good for you.", "mm, sensible."], ["...boring. sorry.", "okay, no spontaneity at all?"]], { stats: { money: .4 }, spark: .3 }),
  o('treat', "Treat yourself, always. You only live once.", 'boastful', [["{laugh} love it. my kind of person.", "okay, I'm into that energy."], ["mm. okay, but careful.", "that's risky."], ["...that sounds irresponsible.", "I don't love that."]], { stats: { money: .5, charisma: .3 } }),
  o('broke', "Honestly, money's tight right now.", 'honest', [["thank you for being honest. that's not a bad thing.", "hey, that's okay. we've all been there."], ["mm, I get it.", "that happens."], ["...oh. okay.", "that's kind of a worry."]], { stats: { money: -1 }, spark: -.5, set: { admitted_broke: true } }),
  o('rich2', "I'm doing really well. Last month I closed a big deal.", 'boastful', [["wow, okay. impressive.", "okay, now I'm curious. tell me more."], ["nice. congratulations.", "mm, good for you."], ["...are you telling me that to impress me?", "okay, that's a bit much."]], { stats: { money: 1 }, req: { money: 1500 }, spark: 1, set: { flashed_money: true } }),
  o('dumb', "I once bought a $300 jacket I never wore.", 'funny', [["{laugh} I need to see this jacket.", "stop, I did that with boots."], ["mm. that's a lot.", "oof."], ["...that's wasteful, no?", "I wouldn't."]], { stats: { money: .3, charisma: .4 } }),
  o('deflect', "Money isn't everything.", 'honest', [["true. I like that answer.", "yes. that's what I think too."], ["mm. true.", "easy to say."], ["...that's what people say when they don't have it.", "okay."]], {}),
], { entry: true, weight: 1.8, minRel: 40 }),

beat('hobbies', 'hobbies', {
  _: ["what do you do for fun? like when nobody's watching.", "okay, hobbies. give me one normal one and one weird one.", "what's a hobby you'd quit your job for?"],
  shy: ["um, what do you like doing in your free time? I'm kind of boring."], blunt: ["Hobbies. Go."], formal: ["What pastimes do you enjoy?"], lazy: ["what do you do for fun? sleeping doesn't count. well it does."],
}, [
  o('gym', "Gym. I'm obsessed. Moving is my therapy.", 'honest', [["okay, I respect the discipline.", "you've got to show me your routine."], ["good for you.", "mm, I'm not a gym person."], ["...so you're one of those.", "I'm tired just hearing it."]], { stats: { looks: .4 }, to: 'banter_gym' }),
  o('games', "Video games, mostly. And pizza.", 'honest', [["{laugh} okay, my kind of person.", "yes! what are you playing?"], ["fine. everyone does that.", "mm, okay."], ["...okay, that's a bit lazy.", "I don't get games."]], {}),
  o('cook', "I cook. Badly, but with confidence.", 'funny', [["okay I need to see the disaster.", "{laugh} I'll be your taste-tester."], ["mm. confidence is something.", "okay."], ["...that sounds dangerous.", "um, no."]], { stats: { charisma: .4 } }),
  o('weird', "I collect weird facts and use them at parties.", 'funny', [["okay, tell me one. now.", "I love that. I'm a trivia person too."], ["hm. okay, interesting.", "that's nerdy."], ["...so you're the annoying guy at parties.", "that sounds insufferable."]], { stats: { charisma: .5 } }),
  o('travel', "Exploring new places. I dream of travelling.", 'charming', [["ooh, where to next?", "okay, adventure partner. I love that."], ["nice. I'd love to.", "mm, sounds expensive."], ["...must be nice.", "I can't afford that."]], { stats: { money: .3 }, to: 'travel' }),
  o('nothing', "Honestly? I don't have any.", 'dismissive', [["{laugh} honest. relatable.", "okay, then we find you one."], ["mm. okay.", "that's sad."], ["...that's boring.", "seriously? nothing?"]], {}),
], { entry: true, weight: 3 }),

beat('music', 'taste', {
  _: ["what's on your playlist right now? be honest, no 'a bit of everything'.", "what song is stuck in your head today?", "tell me your guilty pleasure song. no judgement. okay, some judgement."],
  shy: ["um, what do you listen to? I'm nervous about my taste."], blunt: ["Your top song. Right now."], formal: ["What have you been listening to lately?"], playful: ["MUSIC. what are we vibing to?"],
}, [
  o('pop', "Mostly pop. Shamelessly.", 'honest', [["yes! no shame, pop is great.", "okay, same. we can scream-sing together."], ["fine. it's catchy.", "mm, okay."], ["...of course.", "wow, basic."]], {}),
  o('indie', "Whatever sad indie thing's on repeat.", 'honest', [["oh, a feeler. I love that.", "okay, you have good taste."], ["mm, nice.", "okay."], ["...pretentious.", "too moody for me."]], {}),
  o('rap', "Hip-hop all day. Nothing else hits.", 'boastful', [["okay, that's a vibe.", "send me your top 3."], ["mm. okay, good.", "not my thing, but fine."], ["...not really my thing.", "too loud for me."]], {}),
  o('embarrass', "My guilty pleasure is a boy band from 2009.", 'funny', [["{laugh} wait, which one? I need to know.", "I'm obsessed with this answer."], ["ha. okay.", "that's brave."], ["...okay, that's weird.", "cringe."]], { stats: { charisma: .4 } }),
  o('none', "I listen to podcasts, not music.", 'dismissive', [["huh, okay. which ones?", "that's interesting, actually."], ["mm. okay.", "that's odd."], ["...boring.", "so no taste. okay."]], {}),
  o('share', "I'll send you my playlist. Warning: it's a journey.", 'charming', [["okay! I'm so ready.", "aw, you'd do that? yes."], ["mm. sure.", "okay, send it."], ["...I'll check later.", "ugh, I don't have time."]], { stats: { charisma: .4 }, spark: 1 }),
], { entry: true, weight: 2.4 }),

beat('food', 'taste', {
  _: ["important question: pizza or tacos? choose wisely, I'm judging.", "what's your go-to takeaway order? it says a lot about a person.", "okay, would you rather eat pasta every day for a year or never have it again?"],
  lazy: ["what's for dinner. I need ideas that require zero effort."], blunt: ["Pizza or tacos. Pick."], formal: ["I am curious: what is your preferred cuisine?"], playful: ["FOOD DEBATE. pizza or tacos. fight me."],
}, [
  o('pizza', "Pizza. No contest.", 'blunt', [["the correct answer. I'm so relieved.", "okay, we can be friends."], ["mm. basic but fine.", "okay."], ["...tacos are better, I can't.", "wrong answer, sorry."]], {}),
  o('tacos', "Tacos, obviously.", 'blunt', [["finally, a person of culture.", "yes! tacos for life."], ["mm. okay.", "fair."], ["...no way.", "ew, wrong."]], {}),
  o('both', "Why choose? Pizza tacos.", 'funny', [["{laugh} I hate that I'd eat that.", "oh my god. genius. disgusting."], ["...okay, is that real?", "mm, weird."], ["ew, no.", "that's a crime."]], { stats: { charisma: .5 } }),
  o('cook2', "I'll cook for you and settle it.", 'charming', [["okay, now I'm interested.", "wait, you cook? you're hired."], ["mm, we'll see.", "that's a big promise."], ["...that's forward.", "okay, slow down."]], { stats: { charisma: .5, money: .2 }, req: { rel: [55, 100] }, spark: 2 }),
  o('plain2', "I don't care. Food is food.", 'dismissive', [["{laugh} the most honest answer.", "ha, fair."], ["mm. okay.", "okay, no opinions."], ["...ugh, boring.", "no personality?"]], {}),
  o('take', "Takeaway tonight? You pick, I'll pay.", 'charming', [["okay, that's the best offer I've had all week.", "yes. I'm choosing the most expensive thing."], ["mm. maybe.", "it's a school night."], ["...you're moving fast.", "no thanks."]], { stats: { money: .5, charisma: .3 }, req: { money: 40, rel: [50, 100] }, spark: 1.5, to: { good: 'date_pitch', neutral: 'weekend', bad: 'hey_basic' } }),
], { entry: true, weight: 2.6 }),

beat('weekend', 'plans', {
  _: ["got any plans this weekend? or are you doing the nothing special?", "weekend's coming. what's the plan, or is there no plan?", "I'm free this weekend and bored of my own company. you?"],
  lazy: ["weekend. plan: horizontal. you?"], blunt: ["Weekend plans?"], formal: ["Do you have any plans for the weekend?"], shy: ["um, any plans this weekend? sorry, I don't mean to pry."],
}, [
  o('free', "Totally free. Why, are you inviting me somewhere?", 'teasing', [["...maybe. I haven't decided.", "{laugh} okay, I might be."], ["mm, maybe.", "let's see."], ["ha, no.", "don't assume."]], { stats: { charisma: .5, looks: .2 }, spark: 1, to: { good: 'date_pitch', neutral: 'hobbies', bad: 'hey_basic' } }),
  o('busy', "Busy, sadly. Work stuff.", 'practical', [["ah, okay. next time then.", "that's fine, rest up."], ["okay.", "fair."], ["...okay, no problem.", "sure, noted."]], {}),
  o('relax', "Recharging. A quiet weekend sounds perfect.", 'honest', [["same! that sounds perfect.", "ugh, yes. low effort weekend."], ["okay, fair.", "I get that."], ["...boring.", "that's sad."]], {}),
  o('adventure', "Hiking, maybe. Want to come along?", 'charming', [["okay, that sounds fun, actually.", "yes! I'm in, tell me more."], ["mm. maybe.", "sounds tiring."], ["...um, no.", "I don't know you that well."]], { stats: { charisma: .5, looks: .3 }, req: { rel: [55, 100] }, spark: 2, to: { good: 'date_pitch', neutral: 'date_pitch', bad: 'hey_basic' } }),
  o('surprise', "I'll surprise you. Be ready Saturday.", 'pushy', [["okay, that's kind of exciting. I'm in.", "ugh, fine. I love surprises."], ["mm. I want details.", "slow down."], ["...no. I don't like being told.", "that's controlling."]], { stats: { charisma: .6, money: .3 }, req: { rel: [70, 100] }, spark: 2 }),
], { entry: true, weight: 2.4 }),

beat('travel', 'taste', ["if you could teleport anywhere right now, where?", "dream trip. no budget. go.", "okay, mountains or beach? there's a right answer and I'll tell you if you're wrong."], [
  o('beach', "Beach. Always.", 'blunt', [["yes! sun, sand, nothing to do.", "same. a hammock and a drink."], ["mm. okay.", "fine."], ["...mountains are better.", "wrong."]], {}),
  o('mount', "Mountains. Fresh air and silence.", 'honest', [["ooh, I love that. peaceful.", "okay, yes. cozy cabin."], ["fair.", "mm."], ["...so cold.", "too quiet."]], {}),
  o('city', "A big, loud city. I want neon and noodles.", 'funny', [["okay, that's a vibe. I'm in.", "yes. street food and neon."], ["mm. exhausting.", "fine."], ["...too much.", "no, thanks."]], { stats: { charisma: .3 } }),
  o('with', "Anywhere, as long as it's with you.", 'charming', [["okay, that's... actually sweet.", "oh, stop. you're making me blush."], ["mm. smooth.", "cheesy, but okay."], ["...too soon.", "okay, that's weird."]], { stats: { charisma: .7, looks: .3 }, req: { rel: [65, 100] }, spark: 2.5 }),
  o('fly', "Honestly I'd take a first-class ticket anywhere.", 'boastful', [["{laugh} okay, spoiled.", "oh, fancy. I'd say yes."], ["mm. nice.", "must be nice."], ["...that's showy.", "okay, wow."]], { stats: { money: .7 }, req: { money: 500 }, spark: .5 }),
], { entry: true, weight: 1.6 }),

beat('pets', 'taste', ["dog person or cat person? this will determine our entire future.", "do you have a pet? or want one? tell me everything.", "I'm 80% sure I'd marry anyone with a golden retriever."], [
  o('dog', "Dog. Loyal and chaotic. Like me.", 'honest', [["I love that. okay, you pass.", "yes!! a dog person. wonderful."], ["fine, fair.", "mm. okay."], ["...cats are better.", "ugh, dogs are loud."]], {}),
  o('cat', "Cat. They judge me and I respect it.", 'honest', [["{laugh} the correct answer.", "yes. a cat person. I trust you."], ["mm. okay.", "fair."], ["...so aloof.", "I'm allergic."]], {}),
  o('none', "No pets. My landlord says no.", 'practical', [["aww. someday.", "that's sad. okay, we can adopt in spirit."], ["mm. okay.", "fair."], ["...boring.", "okay."]], {}),
  o('both', "Both. Zoo. I want a zoo.", 'funny', [["{laugh} I'll be your zookeeper.", "that's the dream."], ["ha. okay.", "mm."], ["...that's too chaotic.", "no."]], { stats: { charisma: .4 } }),
  o('pic', "I'll send you a photo of mine. Prepare to melt.", 'charming', [["YES. send. now.", "oh my god, yes please."], ["okay, go on.", "mm, sure."], ["...I'm not sure I care.", "okay."]], { stats: { charisma: .3 }, spark: .8 }),
], { entry: true, weight: 1.6 }),

beat('embarrassing', 'feelings', ["okay, most embarrassing thing that happened to you recently. I need a good one.", "tell me something embarrassing about you. I'll go after, promise.", "I once waved back at someone who wasn't waving at me. your turn."], [
  o('story2', "I once called my boss 'mum'. In a meeting.", 'funny', [["{laugh} STOP. I'm crying.", "oh no. that's top-tier."], ["ha. okay. that's bad.", "oof."], ["...that sounds painful.", "okay, awkward."]], { stats: { charisma: .6 }, spark: 1 }),
  o('no', "No chance. I have a reputation to protect.", 'boastful', [["{laugh} okay, mysterious.", "fair. I respect the cover-up."], ["mm. fine.", "boring."], ["...so I shared and you didn't? rude.", "that's not fair."]], {}),
  o('real', "Honestly? I cried at a dog food ad last week.", 'honest', [["oh I love that. I'd cry too.", "that's adorable, honestly."], ["mm. okay.", "fair."], ["...okay, that's a bit much.", "um, okay."]], { spark: .6 }),
  o('you2', "You first. Then I'll decide if you're safe.", 'teasing', [["{laugh} fair. okay, here's mine.", "okay, deal."], ["mm. fine.", "ugh, okay."], ["...that's not how this works.", "wow, okay."]], { stats: { charisma: .5 } }),
  o('rep', "Everything I do is embarrassing. Pick one.", 'funny', [["{laugh} oh that's a mood.", "same. we're a mess."], ["ha. okay.", "mm."], ["...so dramatic.", "mm. okay."]], { stats: { charisma: .3 } }),
], { entry: true, weight: 1.8, minRel: 35 }),

beat('would_you_rather', 'games', {
  _: ["would you rather: only ever whisper, or only ever shout?", "would you rather: be able to fly but only 1 metre off the ground, or breathe underwater but only in baths?", "would you rather: know the date you die, or the cause?"],
  playful: ["WOULD YOU RATHER: eat a lemon whole or sit through an hour of opera."],
}, [
  o('a', "Whisper. I'm a mysterious person.", 'funny', [["{laugh} okay, I'm into it.", "yes. whisper-voice, very sexy."], ["ha. okay.", "mm."], ["...so you're boring.", "that sounds annoying."]], { stats: { charisma: .3 } }),
  o('b', "Shout. Everyone needs to hear me.", 'boastful', [["{laugh} respect.", "okay, that's very you."], ["mm. okay.", "loud."], ["...ugh, no.", "that's exhausting."]], {}),
  o('c', "Neither, that's a trap.", 'blunt', [["{laugh} smart. you saw through it.", "okay, genius."], ["boo, play along.", "mm, fine."], ["...you're no fun.", "ugh, don't be like that."]], {}),
  o('d', "Depends. What's the prize?", 'practical', [["a kiss. kidding. an ice cream.", "ooh. good question. a free dinner."], ["mm. nothing, sorry.", "just glory."], ["...it's a game.", "just pick."]], { spark: .3 }),
  o('e', "You pick for me. I trust you.", 'charming', [["okay, now I'm honoured.", "aw, okay. I'll choose wisely."], ["mm. okay.", "that's a lot of trust."], ["...ugh, no.", "no, you decide."]], { stats: { charisma: .4 }, spark: 1 }),
], { entry: true, weight: 1.6 }),

beat('hottake', 'games', ["hot take: cereal is soup. defend yourself.", "unpopular opinion time. mine is that pineapple on pizza is correct. yours?", "I need your most controversial but harmless opinion. go."], [
  o('agree', "Cereal is soup. It's cold soup with crunch.", 'funny', [["thank you!! finally.", "{laugh} I've been saying this for years."], ["hm. okay, fine.", "weird."], ["...no, that's wrong.", "I'm disappointed."]], { stats: { charisma: .3 } }),
  o('disagree', "Wrong. Cereal is a salad. Fight me.", 'teasing', [["{laugh} oh, it's on.", "okay, I like the chaos."], ["mm. fine.", "ha."], ["...wow. no.", "I'm not arguing."]], { stats: { charisma: .5 } }),
  o('real2', "Mine: texting is better than calling.", 'honest', [["YES. phone calls are scary.", "same. I need warning for calls."], ["hm, I don't mind calling.", "mm. okay."], ["...that's the worst take.", "I'm a caller. sorry."]], {}),
  o('spicy', "People who put ketchup on everything have no taste.", 'blunt', [["finally, someone who gets it.", "yes!! ketchup monsters."], ["hm. I like ketchup.", "mm."], ["...rude. I love ketchup.", "wow. judgy."]], {}),
  o('deep2', "My take: you should never reply 'k'.", 'honest', [["{laugh} that's a crime. agreed.", "yes. the worst."], ["mm. fair.", "okay."], ["...ha. that's me, sorry.", "okay."]], {}),
], { entry: true, weight: 1.6 }),

beat('gossip', 'smalltalk', ["okay, small drama: my coworker took my lunch AND my chair. thoughts?", "I need an unbiased judge. my friend cancelled on me for the third time. am I overreacting?", "so, tiny scandal at work. do you want the juicy version?"], [
  o('judge', "Absolutely not overreacting. Give me details.", 'supportive', [["see?! thank you.", "okay, you get me."], ["hm, okay.", "mm. well."], ["...you don't even know the story.", "that's lazy."]], { spark: .5 }),
  o('devil', "Playing devil's advocate: maybe they had a reason.", 'honest', [["okay, fair. I hate that you're right.", "ugh. maybe."], ["mm. maybe.", "okay, hold on."], ["...whose side are you on?", "wow, thanks."]], {}),
  o('chaos', "Revenge. Replace their coffee with decaf.", 'funny', [["{laugh} EVIL. I love it.", "stop, I'm doing that."], ["ha. maybe.", "mm."], ["...that's petty.", "no."]], { stats: { charisma: .5 } }),
  o('juicy', "Juicy version, please. I'm popcorn-ready.", 'curious', [["okay, buckle up.", "{laugh} so this started on Monday..."], ["hm. okay.", "fine."], ["...it's not that exciting.", "okay."]], {}),
  o('skip', "I don't really do gossip.", 'dismissive', [["fair. that's mature, honestly.", "okay, respect."], ["mm. okay.", "fair."], ["...so boring.", "wow."]], {}),
], { entry: true, weight: 1.4 }),

beat('banter_gym', 'banter', {
  _: ["okay {buddy}, what's your bench? be honest. I'll know if you lie.", "gym talk: leg day or skip leg day? this decides your character.", "I'm judging your gym attendance by your texting speed. go."],
  blunt: ["Bench. Squat. Deadlift. Numbers."], playful: ["BRO. leg day? yes or no."],
}, [
  o('big', "Heavy enough that your question is insulting.", 'boastful', [["{laugh} okay okay, big talker.", "alright, I'll believe you. barely."], ["mm. prove it.", "sure."], ["...yikes. I'm out.", "ego check."]], { stats: { looks: .5, charisma: .3 }, pairs: ['mm', 'ff'], spark: .3 }),
  o('lie', "Honestly? I just go for the sauna.", 'funny', [["{laugh} that's the real gym.", "the best part, to be fair."], ["ha. okay.", "mm."], ["...so you don't work out.", "okay."]], { stats: { charisma: .5 }, pairs: ['mm', 'ff'] }),
  o('legs', "Never skip leg day. Chicken legs are for chickens.", 'funny', [["{laugh} correct.", "ha. okay, I respect it."], ["mm, fine.", "ok."], ["...rude.", "okay."]], { stats: { charisma: .4 } }),
  o('teach', "Come with me. I'll show you.", 'charming', [["okay, deal. sunday?", "oh, okay. I'm in."], ["mm. maybe.", "I'll think."], ["...nah, I'm good.", "no thanks."]], { stats: { looks: .3, charisma: .4 }, req: { rel: [55, 100] }, spark: 1.5, to: { good: 'date_pitch', neutral: 'weekend', bad: 'hey_basic' } }),
  o('rest', "Rest days are underrated.", 'honest', [["agreed. recovery is gold.", "yes. sleep is the best supplement."], ["mm. true.", "fair."], ["...that's just laziness.", "ok."]], {}),
], { entry: true, weight: 2.6, pairs: ['mm', 'ff'], minRel: 30 }),

beat('outfit_check', 'looks', {
  _: ["okay, outfit check! this or that? I'm indecisive and need a verdict.", "I'm trying on three outfits and I hate all of them. help.", "rate my fit from 1 to 10. no 7s."],
  shy: ["um, I'm wearing this to meet people. does it look okay? sorry, I'm anxious."], blunt: ["Rate my outfit. 1-10."], playful: ["OUTFIT. CHECK. 1 to 10, no mercy."],
}, [
  o('ten', "10. No notes. You're glowing.", 'supportive', [["stoooop. you're the best.", "okay, I needed that confidence."], ["aw. thanks.", "mm, you're sweet."], ["...you didn't even look.", "that was lazy."]], { stats: { charisma: .3 }, pairs: ['ff', 'mf', 'fm'], spark: .8 }),
  o('eight', "8. The jacket is doing the heavy lifting.", 'honest', [["{laugh} honest. I love it.", "okay, okay, fair. I'll keep the jacket."], ["hm. okay.", "fair."], ["...ouch. an 8?", "okay."]], { pairs: ['ff', 'mf', 'fm'] }),
  o('three', "3. But I'd still be seen with you.", 'teasing', [["{laugh} rude and sweet. I'll take it.", "wow. okay. that's fair."], ["...okay.", "mm."], ["wow. that stung.", "no."]], { stats: { charisma: .6 }, pairs: ['ff', 'mf', 'fm'], spark: .5 }),
  o('whatever', "Whatever you wear works.", 'charming', [["aw, stop. I'm melting.", "okay, you're smooth."], ["mm. thanks.", "you say that to everyone."], ["...that's not helpful.", "ugh."]], { stats: { charisma: .5, looks: .2 }, spark: 1.2 }),
  o('pic2', "Send photos. I'll be your judge.", 'curious', [["okay, one second.", "yes, here goes. be kind."], ["mm. maybe.", "I'll think."], ["...forget it.", "no."]], { spark: .6 }),
], { entry: true, weight: 2.6, pairs: ['ff', 'mf', 'fm'], minRel: 30 }),

beat('first_impression', 'looks', {
  _: ["okay, honest first impression of me? I'm braced.", "if you had to describe me in three words, what would they be?", "what did you think of me the first time you saw my profile?"],
  shy: ["um, what was your first impression? sorry, I can't help overthinking."], blunt: ["First impression. Be honest."], playful: ["FIRST IMPRESSION. no lying."],
}, [
  o('cute', "Honestly? I thought you were out of my league.", 'charming', [["...okay, wow. that's a cute thing to say.", "stop, no. you're sweet."], ["mm. nice.", "flattering."], ["...that's a bit much.", "a bit sappy."]], { stats: { looks: .5, charisma: .5 }, spark: 1.5, pairs: ['mf', 'fm', 'ff'] }),
  o('words', "Funny, interesting, and a little dangerous.", 'teasing', [["{laugh} dangerous? I love that.", "okay, I'll take dangerous."], ["hm. maybe.", "dangerous, okay."], ["...that's a weird thing to say.", "ugh."]], { stats: { charisma: .6 } }),
  o('honest2', "I thought you looked kind. That's what I noticed.", 'honest', [["aw. that's honestly my favourite thing to hear.", "that means more than a compliment on my face."], ["hm. thank you.", "okay."], ["...okay, I guess.", "not so exciting."]], { spark: .8 }),
  o('mean', "I thought you looked bored.", 'blunt', [["{laugh} I was! it was a Monday.", "okay, accurate."], ["mm. okay.", "fair."], ["...wow. thanks.", "rude."]], { spark: -.3 }),
  o('mystery2', "I thought: I need to know this person.", 'charming', [["okay. that's it, I'm swooning.", "oh. wow. okay, same."], ["mm. smooth.", "cute."], ["...that's too intense.", "slow down."]], { stats: { charisma: .7, looks: .3 }, req: { charisma: 50, rel: [50, 100] }, spark: 2 }),
], { entry: true, weight: 1.8, minRel: 40 }),

];
