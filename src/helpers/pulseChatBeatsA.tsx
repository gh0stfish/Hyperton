// @ts-nocheck
// Pulse chat beats A: looks, flirting, banter, small talk. Helpers o() and beat() build options and beats.
export const A = (x) => (x == null ? [] : [].concat(x));
export const o = (id, text, style, react = [], extra = {}) =>
  ({ id, t: A(text), style, react: { good: A(react[0]), neutral: A(react[1]), bad: A(react[2]) }, ...extra });
export const beat = (id, topic, say, options, extra = {}) =>
  ({ id, topic, say: Array.isArray(say) ? { _: say } : say, options, ...extra });

export const BEATS_A = [

beat('looks_compliment', 'looks', {
  _: ["Hey {pname}, you look {look}.", "Okay I just saw your pic again and, you look {look}.", "Not to be weird but you look {look} in your profile pic.", "{pname}. you look {look}. that's it, that's the text.", "{hype}, you look {look}. just saying."],
  shy: ["um, hey... you look {look}. sorry, that just came out.", "I've been looking at your pic for ten minutes. you look {look}. sorry."],
  blunt: ["You look {look}. Thought you should know.", "Your pic. You look {look}. That's all."],
  formal: ["Good evening. I wanted to mention that you look {look} in your photograph."],
  sarcastic: ["Oh great, another {look} person ruining my day. hi.", "So apparently you look {look}. who allowed that?"],
  lazy: ["hey. you look {look}. ok that's all I've got, I'm tired.", "ngl you look {look}. anyway, hi."],
  playful: ["WAIT. you look {look}?? who gave you permission?", "HELLO. {look}?? in this economy??"],
  warm: ["Hey you, you look {look} today.", "I just wanted to tell you that you look {look}."],
}, [
  o('know', "Yeah, I know.", 'boastful', [["lol confident much?", "okay, can't argue with that.", "the confidence. I'm into it."], ["...okay. modest, aren't we.", "confident much?", "wow. zero humility."], ["wow. humble much?", "yikes. I take it back.", "and just like that, it's gone."]], { stats: { looks: .6, charisma: .3 }, spark: 1, to: { good: 'ego_play', neutral: 'hey_basic', bad: 'roast_banter' } }),
  o('dont', "You don't.", 'dismissive', [["{laugh} rude, but you're funny. I'm not buying it though.", "oof. okay. I'll try harder next time."], ["...okay. I thought you'd be nicer.", "wow, ouch. okay."], ["wow. ouch.", "I was trying to be nice.", "okay, I'm out."]], { spark: -1, kind: 'rude', to: { good: 'roast_banter', neutral: 'hey_basic', bad: 'hey_basic' } }),
  o('joking', ["You're joking.", "You're kidding, right?"], 'honest', [["I'm not joking! why would I joke about that?", "no! I mean it. you look really good."], ["I'm serious, yeah.", "why is that so hard to believe?"], ["...you don't have to be weird about it.", "if you don't want a compliment, just say so."]], { to: 'insecure' }),
  o('shit', ["I look like shit.", "I look like trash today, honestly."], 'honest', [["stop, you don't. rough day?", "hey, no. you look great. what happened?"], ["you really think so? I disagree.", "hm. I think you're wrong."], ["that's a lot to say to a compliment.", "okay wow, self-deprecation. cool."]], { spark: 0, to: { good: 'rough_day', neutral: 'rough_day', bad: 'hey_basic' } }),
  o('thanks', "Thank you.", 'supportive', [["you're welcome. polite too, rare.", "aw, you're welcome."], ["you're welcome.", "np."], ["...that's it? just thank you?", "okay, you don't have to be so formal."]], { spark: .5 }),
  o('mirror', "You look {look} too.", 'charming', [["okay now I'm blushing. stop.", "aw, stop. you're making this too easy."], ["smooth. mirroring me, huh.", "{laugh} the classic."], ["...you haven't even seen me, have you?", "that was lazy, honestly."]], { stats: { looks: .6, charisma: .2 }, spark: 1.5 }),
  o('charging', "Careful, I'm about to start charging for compliments.", 'funny', [["{laugh} what's your price? I'm curious.", "okay, what's the rate?"], ["ha. you'd be broke.", "pricey. I'll think about it."], ["...okay, that's a weird thing to say.", "I wasn't asking for a quote."]], { stats: { charisma: .8 }, req: { charisma: 55 }, spark: 1 }),
  o('only', "Only {last_look}? I was going for {look_hi_self}.", 'boastful', [["ugh, fine, you win. happy now?", "okay, okay. you're a lot."], ["lol, trying hard.", "someone's confident."], ["...wow. that's a lot of ego.", "okay, I take it back."]], { stats: { looks: 1 }, req: { looks: 70 }, spark: 1.5 }),
], { entry: true, weight: 5, minRel: 0, maxRel: 80 }),

beat('insecure', 'looks', ["can I ask why you'd think that? you really do look good.", "do people not tell you that enough?", "why is it so hard to believe? genuinely asking."], [
  o('see', "I just don't see it.", 'honest', [["well, I do. and I'm pretty observant.", "that's okay. I'll keep telling you until you do."], ["hm. that's a shame, then.", "I can't fix that for you, but I meant it."], ["okay... that's kind of sad to hear.", "I'm not sure how to respond to that."]], { spark: .5 }),
  o('down', "I've been down lately.", 'honest', [["I'm sorry, that sucks. want to talk about it?", "hey, thank you for telling me. I'm here."], ["oh. that's rough. I'm sorry.", "that sounds hard."], ["...okay, that got heavy fast.", "I'm not sure I'm the right person for that."]], { to: { good: 'rough_day', neutral: 'rough_day', bad: 'hey_basic' } }),
  o('believe', "Okay, I'll believe you. Thank you.", 'supportive', [["good. that's all I wanted.", "see? progress."], ["alright. I'll take it.", "okay, good."], ["you don't sound convinced, but okay.", "mm. we'll see."]], { spark: .5 }),
  o('nice', "You're just being nice.", 'dismissive', [["I'm not! I'm picky, trust me.", "nope. I don't compliment to be nice."], ["I'm honestly not.", "I really don't do that."], ["...you're making this hard.", "okay, I'll stop then."]], {}),
  o('fine', "{laugh} fine, I'm hot, you're right.", 'funny', [["there it is.", "{laugh} okay, now we're talking."], ["ha. that was quick.", "mm, confidence unlocked."], ["...that was a fast flip.", "so was that sarcasm?"]], { stats: { charisma: .6, looks: .3 }, req: { charisma: 45 }, spark: 1 }),
], { weight: 0 }),

beat('ego_play', 'looks', ["okay but are you always this sure of yourself, or only with me?", "so you're a confident one. does it ever backfire?", "alright mister confidence, what's your actual weakness?"], [
  o('always', "Always. Life's easier that way.", 'boastful', [["{laugh} fair, I respect it.", "okay, valid philosophy."], ["mm. must be nice.", "sure, easy for you to say."], ["...that sounds exhausting for the people around you.", "okay, that's kind of arrogant."]], { stats: { charisma: .5 } }),
  o('onlyyou', "Only when someone like you is looking.", 'charming', [["okay smooth, I'm smiling.", "oh you're good."], ["cute.", "mm, pretty line."], ["that was too much.", "I hate lines like that."]], { stats: { looks: .4, charisma: .7 }, req: { charisma: 50 }, spark: 2 }),
  o('weak', "Honestly? I overthink everything.", 'honest', [["see, that's actually relatable.", "I like that you said that."], ["huh. okay, good to know.", "honest. I'll take it."], ["okay, so the confidence was an act?", "hm, that was quick."]], { spark: .3 }),
  o('tell', "You tell me. What do you see?", 'curious', [["someone with a smirk and zero fear. keep going.", "someone who's fun and knows it."], ["okay, someone interesting.", "I see a talker."], ["a person who answers questions with questions.", "I see someone who dodges."]], { spark: .5 }),
  o('food', "My weakness is a 2am burrito.", 'funny', [["{laugh} the real hero of the story.", "stop, mine is nachos."], ["ha, same.", "okay that's relatable, ngl."], ["...okay, weird flex.", "I'm not sure how to respond to that."]], { stats: { charisma: .5 } }),
], { weight: 0 }),

beat('hey_basic', 'smalltalk', {
  _: ["hey, what are you up to?", "hey you. what's going on?", "hi. random, but what are you doing right now?", "heyyy. what's your night looking like?", "{hype}, I was just about to text you. what are you up to?"],
  shy: ["um, hey. what are you up to? sorry, I'm bad at starting conversations."],
  blunt: ["Hey. What are you doing?", "Hi. You busy?"], formal: ["Good evening. How are you spending your day?"],
  lazy: ["hey. what are you doing. I'm on the couch.", "sup. nothing happening on my end. you?"],
  sarcastic: ["Wow, you exist. what's your riveting plan today?"], playful: ["Yo yo yo. what trouble are you in?", "heyyy, what are we getting into today?"],
}, [
  o('nothing', "Nothing much. You?", 'curious', [["same, honestly. let's talk then.", "perfect, I wanted a conversation anyway."], ["same. nothing at all.", "okay, boring night for both of us."], ["...okay. riveting.", "that's not a great start, is it."]], { spark: .2 }),
  o('work', "Just got off work, I'm wiped.", 'honest', [["ugh, I know that feeling. rest, you earned it.", "you should be proud of yourself, honestly."], ["same. work is the worst.", "mm, long day then."], ["...okay, no need to vent at me.", "wow, grumpy."]], { to: { good: 'work_talk', neutral: 'day_talk', bad: 'hey_basic' } }),
  o('bored', "Bored out of my mind. Entertain me?", 'funny', [["{laugh} challenge accepted.", "okay, I'm very entertaining. brace yourself."], ["entertain you? what am I, a circus?", "hmm, I'll try."], ["...I'm not your entertainment, you know.", "that's a lot to ask."]], { stats: { charisma: .4 }, to: { good: 'bored', neutral: 'bored', bad: 'hey_basic' } }),
  o('thinking', "Honestly? Thinking about texting you.", 'charming', [["okay, you're good at this.", "stop, that's cute."], ["{laugh} smooth.", "mm, sure you were."], ["that's too forward for me.", "okay, I don't know about that."]], { stats: { charisma: .6, looks: .3 }, spark: 1.5 }),
  o('missed', "Why, did you miss me?", 'teasing', [["maybe a little. don't let it go to your head.", "{laugh} a tiny bit. okay, a lot."], ["don't get ahead of yourself.", "mm, we'll see."], ["ha. no.", "that was presumptuous."]], { stats: { charisma: .5, looks: .2 }, spark: 1 }),
  o('rich', "Working on getting rich. You?", 'boastful', [["ambitious. I love that.", "okay, I respect the hustle."], ["sure. good luck.", "everyone's trying that."], ["...so you're one of those.", "okay, money talk already?"]], { stats: { money: .6, charisma: .2 }, to: { good: 'money_talk', neutral: 'hobbies', bad: 'hey_basic' } }),
], { entry: true, weight: 4 }),

beat('bored', 'smalltalk', ["I'm so bored I started organising my fridge by colour. save me.", "okay I'm bored. give me something. a game, a fun fact, a conspiracy.", "rate my boredom level: I just reread the back of a shampoo bottle."], [
  o('twenty', "Let's play 20 questions.", 'curious', [["yes! I'm thinking of... a person. go.", "okay, deal. I go first."], ["okay, sure. be kind.", "fine, I'm in."], ["...no, I hate 20 questions.", "that's a kid's game, no?"]], { to: { good: 'would_you_rather', neutral: 'would_you_rather', bad: 'hey_basic' } }),
  o('bet', "Bet I can make you laugh in 3 messages.", 'funny', [["oh you're on. I never laugh.", "okay okay, go ahead."], ["pff. I'll hold you to that.", "okay, challenge noted."], ["...that's a bold promise.", "I'm not in the mood to be tested."]], { stats: { charisma: .8 }, req: { charisma: 40 }, spark: 1 }),
  o('rec', "Go watch something and tell me what you picked.", 'practical', [["good call. okay. what should I watch?", "okay, I'll find something and report back."], ["mm, maybe.", "I've watched everything."], ["that's boring advice.", "I was hoping for something better."]], { to: 'music' }),
  o('call', "Want to call? I'm bored too.", 'charming', [["...okay maybe. you have a nice voice?", "oh, bold. I'm actually down."], ["maybe later, I'm not ready.", "texting's more comfortable."], ["I'm not ready for that yet.", "that's moving fast, no?"]], { stats: { charisma: .5, looks: .2 }, req: { rel: [50, 100] }, spark: 1.5 }),
  o('story', "Okay, I'll tell you the dumbest thing I did this week.", 'funny', [["{laugh} please. I need this.", "yes. go. I'm all ears."], ["okay, I'm listening.", "hm, go on."], ["...I'm not sure I want to hear it.", "that sounds long."]], { to: 'embarrassing' }),
  o('nope', "Sorry, I'm bored too. No ideas.", 'dismissive', [["{laugh} fair, we're a mess.", "okay, we can be bored together."], ["mm, so what now?", "then why did you reply?"], ["...great. that helps a lot.", "wow, thanks for nothing."]], {}),
], { entry: true, weight: 2.5 }),

beat('photo_request', 'looks', {
  _: ["can I see a recent pic? I wanna put a face to the conversation.", "send a selfie? not a profile one, a real one.", "okay I'm curious, what do you actually look like right now?"],
  shy: ["um, would it be weird if I asked for a photo? sorry."], blunt: ["Send a pic."], formal: ["Might I request a recent photograph?"], playful: ["PIC OR IT DIDN'T HAPPEN. send one."],
}, [
  o('send', "Sure. Here's one from today.", 'supportive', [["oh wow. okay. yes. that's a good one.", "hold on, hold on. you look better than your profile."], ["nice! thanks for sending it.", "okay, there you are."], ["...that's it? okay.", "hm, I expected something different."]], { stats: { looks: 1 }, spark: 2, set: { sent_pic: true } }),
  o('you', "Only if you send one first.", 'teasing', [["{laugh} fine, fair. here you go.", "okay okay, you drive a hard bargain."], ["mm, stubborn. okay maybe.", "fine, but you're next."], ["...okay, that was a bit much.", "no, forget it."]], { stats: { charisma: .5 }, spark: .5 }),
  o('earn', "You'll have to earn it.", 'charming', [["oh? challenge accepted.", "okay, now I really want it."], ["is that a game?", "mm, we'll see."], ["...I don't do games.", "that's annoying, honestly."]], { stats: { charisma: .7, looks: .3 }, req: { charisma: 50 }, spark: 1.5 }),
  o('shy', "I'm not great in photos, honestly.", 'honest', [["I'm sure you're better than you think.", "you don't have to send one, but I'd love to see you."], ["that's okay. no pressure.", "alright, no worries."], ["...oh. okay. that's a letdown.", "mm. should I be worried?"]], { stats: { looks: -.3 } }),
  o('later', "Let's save that for a call. Keep the mystery.", 'charming', [["ooh, mysterious. I like it.", "alright. I'm intrigued."], ["hmm. okay.", "fine, I'll wait."], ["hmm, mystery can mean something's off.", "that's a bit suspicious, honestly."]], { stats: { charisma: .5 }, spark: .5, set: { mystery: true } }),
  o('no', "No, I don't send pics to strangers.", 'blunt', [["fair. that's smart, actually. I respect that.", "good boundaries. okay."], ["okay. understandable.", "fair enough."], ["wow. okay. rude.", "I'm not a stranger, am I?"]], { spark: -.5 }),
], { entry: false, weight: 2.5, minRel: 45 }),

beat('roast_banter', 'banter', {
  _: ["no offence, but your bio is so try-hard.", "I'm not saying you're boring, I'm saying your hobbies are.", "okay you texted like a LinkedIn message. relax.", "you type like you're filling out a form. loosen up."],
  playful: ["Your profile pic says 'I own a guitar and I'm not afraid to mention it.' 🎸"], blunt: ["Your bio reads like a CV. Seriously."], shy: ["um, don't be mad, but your bio is kind of cringey? sorry."],
  formal: ["I mean no offence, but your profile reads somewhat stiff."], lazy: ["your bio took me three seconds to read and I'm already bored, sorry."],
}, [
  o('ouch', "Ouch. I thought we were friends.", 'funny', [["we are! this is how I show it.", "{laugh} okay, you win. I'll be nicer."], ["mm. we're getting there.", "okay, fair."], ["...okay, I don't love that tone.", "wow. okay. no need to guilt-trip."]], { stats: { charisma: .5 }, spark: .5 }),
  o('roast', "Says the person whose bio is three emojis and a pizza slice.", 'teasing', [["{laugh} okay okay, that's accurate.", "stop, you got me. the pizza is my personality."], ["mm. fair, I suppose.", "okay, touché."], ["wow. low blow.", "you went for the bio? bold."]], { stats: { charisma: .8 }, req: { charisma: 45 }, spark: 1.5, kind: 'roast' }),
  o('true', "Honestly, you're not wrong.", 'honest', [["I like that you can admit it.", "okay, now I respect you."], ["fair. self-aware at least.", "huh, interesting."], ["...so you agree? that's kind of sad.", "I'm confused now."]], {}),
  o('fix', "Teach me how to fix it, then.", 'curious', [["okay, rule one: no 'I love to travel'.", "ooh, a project! I accept."], ["hm. maybe.", "that's a big ask."], ["I don't have time to fix people.", "that's not my job."]], { spark: .5 }),
  o('rude', "Wow. Rude.", 'blunt', [["{laugh} okay, fair. I'm sorry. I just love teasing.", "okay, okay, I take it back."], ["mm. you'll live.", "it's a joke, relax."], ["...wow, are you always this sensitive?", "that's overreacting a bit."]], {}),
  o('flirt', "You looked at my profile long enough to judge it. Interesting.", 'charming', [["...okay, caught. I looked a lot.", "ugh, fine. I looked more than once."], ["I look at everyone's.", "mm, don't read into it."], ["ew, no. don't flatter yourself.", "...okay, wow."]], { stats: { charisma: .8, looks: .2 }, req: { charisma: 55 }, spark: 2 }),
], { entry: true, weight: 2, minRel: 35 }),

beat('compliment_personality', 'looks', ["okay real talk, you're way easier to talk to than I expected.", "I don't say this to everyone, but you're actually funny.", "you're the first person I've talked to all week who didn't bore me."], [
  o('same', "Same. I didn't expect this either.", 'honest', [["right? it's weirdly easy.", "aw, I love that. we match."], ["huh. good surprise, then.", "okay, nice."], ["...so you expected me to be bad?", "wow, thanks."]], { spark: 1 }),
  o('know2', "I get that a lot. I'm a delight.", 'boastful', [["{laugh} okay, delightful and humble.", "ha. confidence level: 100."], ["sure. we'll see.", "mm. okay."], ["don't push it.", "wow, ego much?"]], { stats: { charisma: .6 } }),
  o('thanks2', "That means a lot, thank you.", 'supportive', [["aw, I mean it.", "you deserve to hear it."], ["of course.", "np."], ["...I think you're laying it on a bit thick.", "okay, calm down."]], { spark: .5 }),
  o('tease2', "Careful. You'll fall for me.", 'teasing', [["...too late? kidding. maybe.", "{laugh} I'll risk it."], ["mm. slow down.", "lol, confident."], ["ew, no.", "okay, too soon."]], { stats: { charisma: .7, looks: .3 }, spark: 2 }),
  o('ask', "What gave you that impression?", 'curious', [["honestly? your replies are always thoughtful.", "you listen. that's rare."], ["hmm. I just feel it.", "your vibe."], ["...ugh, don't analyse it.", "I was just being nice."]], { spark: .5 }),
], { entry: true, weight: 1.8, minRel: 55 }),

beat('morning', 'smalltalk', {
  _: ["good morning! did you sleep okay?", "morning. I need coffee and a good reason to get up. do you have one?", "{pname}. morning. dream anything weird?"],
  lazy: ["mornin. 10 more minutes. no more."], blunt: ["Morning. Slept 4 hours. You?"], formal: ["Good morning. I trust you slept well."], shy: ["um, morning. did you sleep okay? sorry, is it too early to text?"],
}, [
  o('slept', "Slept like a rock. You?", 'curious', [["same! I feel unstoppable.", "oh nice. I slept pretty well too."], ["okay. fine, I guess.", "meh, not great."], ["...okay, thanks for the update.", "that's all?"]], {}),
  o('coffee', "Coffee is my reason. Yours?", 'funny', [["{laugh} that's the right answer.", "okay, same. we're coffee people."], ["mm. coffee's fine.", "I'm more of a tea person."], ["...okay, a bit basic.", "mm, ok."]], { stats: { charisma: .3 } }),
  o('dream', "I dreamt you texted me first. So... here we are.", 'charming', [["wait, was it a good dream?", "okay, that's cute."], ["{laugh} sure, sure.", "mm, a bit much for 8am."], ["that's a bit much for the morning.", "...okay, slow down."]], { stats: { charisma: .7, looks: .2 }, spark: 2, req: { rel: [40, 100] } }),
  o('tired', "Barely. I need a nap already.", 'honest', [["same, we're a mess.", "aw, you should rest."], ["ugh, I feel it.", "same."], ["...it's morning, don't start.", "well, that's cheerful."]], {}),
  o('busy', "Morning. Can't chat long, running late.", 'practical', [["no worries! go, go.", "okay, text me later."], ["alright. later then.", "okay."], ["...okay, why did you reply?", "cool, bye."]], { to: { good: 'day_talk', neutral: 'day_talk', bad: 'hey_basic' } }),
], { entry: true, weight: 1.8, openOnly: true }),

beat('late_night', 'smalltalk', {
  _: ["can't sleep. what's keeping you up?", "it's late and my brain is loud. are you awake?", "okay I'm the kind of tired where everything feels deep. talk to me."],
  lazy: ["can't sleep. don't say 'just close your eyes'."], shy: ["um, are you still up? sorry if it's late."], blunt: ["Can't sleep. You up?"], formal: ["I find myself unable to sleep. Are you awake?"],
}, [
  o('up', "I'm up. What's on your mind?", 'supportive', [["so many things. but talking to you helps.", "aw, thanks for staying up."], ["oh, you know. stuff.", "mm, just thinking."], ["...okay, that's a lot of questions.", "I'm too tired for questions."]], { spark: 1, to: { good: 'deep_question', neutral: 'day_talk', bad: 'hey_basic' } }),
  o('same', "Same. Let's be insomniacs together.", 'charming', [["deal. this is oddly cozy.", "{laugh} best offer I've had."], ["mm, sure.", "okay, we can try."], ["...I don't know about that.", "I just want to sleep."]], { stats: { charisma: .5 }, spark: 1.5 }),
  o('joke', "Want a bad joke to knock you out?", 'funny', [["{laugh} yes. make it terrible.", "okay, I need this."], ["go ahead, I guess.", "hmm. try me."], ["...no, thanks.", "I'm not in the mood."]], { stats: { charisma: .5 } }),
  o('sleep', "Honestly, you should sleep.", 'practical', [["you're right. but I want to talk more.", "okay mom. kidding. thanks."], ["mm. fair.", "I know. I can't."], ["...wow. rude.", "don't tell me what to do."]], { spark: -.3 }),
  o('call2', "Want to call until you fall asleep?", 'charming', [["...honestly, yes? that sounds nice.", "oh. okay. yeah. I'd like that."], ["maybe. not tonight.", "mm, I'm not ready yet."], ["that's too fast for me.", "I barely know you."]], { stats: { charisma: .6, looks: .2 }, req: { rel: [60, 100] }, spark: 2.5, set: { night_call: true } }),
], { entry: true, weight: 1.6, minRel: 40, openOnly: true }),

beat('meme', 'smalltalk', ["I just sent you a meme. did it land? I need an honest review.", "okay I saw something that reminded me of you and it's so dumb. rate my taste.", "so I made a very specific joke about your profile. don't judge."], [
  o('lol', "{laugh} I'm dead. Send more.", 'funny', [["yes!! finally, someone who gets it.", "okay, I'm sending ten more."], ["ha. nice.", "okay, good."], ["...that was a bit much.", "hm, okay."]], {}),
  o('meh', "Honestly? Not my humour.", 'honest', [["oh. fair. what is your humour?", "okay, I'll recalibrate."], ["alright. noted.", "mm. fair."], ["wow. okay.", "that's a bit harsh, no?"]], {}),
  o('reply', "Replying with a better meme.", 'teasing', [["{laugh} oh it's a war now.", "bring it."], ["we'll see.", "okay, I'll judge it."], ["...is this a competition?", "okay. wow."]], { stats: { charisma: .6 } }),
  o('explain', "I don't get it. Explain?", 'curious', [["no, if I explain it, it's dead.", "{laugh} it's okay, you'll get it later."], ["it's an inside joke type thing.", "ugh, now it's not funny."], ["...never mind.", "okay, forget it."]], {}),
  o('save', "Saved it. It's going in my camera roll.", 'supportive', [["okay, that's the nicest thing.", "aw. I'm honoured."], ["lol okay.", "that's kind of cute."], ["...okay, weird.", "uh, fine."]], { spark: .5 }),
], { entry: true, weight: 1.4 }),

];
