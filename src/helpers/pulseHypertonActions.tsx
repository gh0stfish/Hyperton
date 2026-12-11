// Hyperton's reaction pack for PULSE: the things the player does that the people in their life hear about and react to.
// Each contact's reaction (approve, shrug, worry, outrage, schadenfreude...) is decided per person by PULSE; these lines are how
// they say it over Hype. Lines are text messages. Generic lines come from PULSE itself (src/pulse/pulse-reactions-library.mjs).
// {action} is the action's label (for crimes, the charge: "robbery with violence").
import type { PulsePack } from "../pulse/pulse-index.mjs";

export const HYPERTON_REACTIONS: PulsePack = {
  id: "hyperton-reactions",
  actions: {
    // Crimes you were identified committing. The crime's own charge and severity are filled in at the time (see pulseReactions).
    crime_financial: { label: "theft", tags: ["crime"], morality: -45, severity: 40 },
    crime_violent: { label: "assault", tags: ["crime", "violence"], morality: -65, severity: 55 },
    crime_organized: { label: "crew work", tags: ["crime", "defiance"], morality: -50, severity: 50 },
    crime_cyber: { label: "hacking", tags: ["crime"], morality: -40, severity: 40 },
    crime_super: { label: "using your powers for crime", tags: ["crime", "violence", "daring"], morality: -60, severity: 65 },
    // Headlines about the player.
    fought_wraith: { label: "taking on the Wraith", tags: ["daring", "kindness"], morality: 55, severity: 70 },
    awakened_powers: { label: "getting superpowers", tags: ["daring"], morality: 0, severity: 60 },
    became_rich: { label: "becoming a millionaire", tags: ["hard_work"], morality: 10, severity: 35 },
    became_famous: { label: "getting famous", tags: [], morality: 10, severity: 35 },
    unmasked_hero: { label: "being a masked hero", tags: ["daring", "kindness"], morality: 40, severity: 70 },
    unmasked_villain: { label: "being a supervillain", tags: ["crime", "violence", "defiance"], morality: -60, severity: 80 },
  },
  reactionLinesByTag: {
    crime: {
      approve: { neutral: ["Heard about the job. Respect.", "Okay, I'm not saying I approve. I'm saying I'm impressed."], playful: ["Look at you, living dangerously. Cut me in next time?"], blunt: ["Heard what you did. Good. Somebody had to."] },
      amused: { neutral: ["Heard about your little side hustle. Wild.", "{action}?? I'm screaming."], sarcastic: ["A life of crime. Very on brand for you."] },
      indifferent: { neutral: ["Heard about the {action} thing. Not my business.", "People are talking about you. Whatever, I don't judge."] },
      disapprove: { neutral: ["Heard what you did. Please tell me it isn't true.", "The police were asking about you. What's going on?", "{action}? I thought you were better than this."], warm: ["I'm worried about you. Whatever's going on, you can talk to me."], formal: ["I was very disappointed to hear about the {action}."] },
      outraged: { neutral: ["Are you out of your mind?! {action}?!", "Don't text me until you've sorted yourself out.", "I had to hear it from other people. Unbelievable."], blunt: ["You've lost it. Seriously."] },
      fearful: { neutral: ["I don't want any part of whatever you're mixed up in.", "Are the police going to come to my door now?"], shy: ["Um... is it true? I'm kind of scared now."] },
      gleeful: { neutral: ["Ha! Finally, somebody worse than me in this city.", "Oh, the whole block's talking about you now. Love that for me."] },
    },
  },
  reactionLinesByAction: {
    fought_wraith: {
      approve: { neutral: ["You fought THE WRAITH?? Are you insane? Also: amazing.", "Saw you on HeroWatch. You're actually a hero now?!"], warm: ["Saw the news. I'm so proud of you. Are you okay?"] },
      amused: { neutral: ["You vs the Wraith. Iconic. Absolutely unhinged, but iconic."] },
      indifferent: { neutral: ["Saw you on the news. Neat.", "Huh, you were in that Wraith thing? Wild."] },
      disapprove: { neutral: ["You could have DIED. What were you thinking?", "Leave the fighting to Sentinel, please."], warm: ["Please don't do that again. I can't lose you."] },
      fearful: { neutral: ["Please tell me you're okay. I saw the news.", "The Wraith knows your face now. That terrifies me."] },
    },
    awakened_powers: {
      approve: { neutral: ["POWERS?! That's the coolest thing that's ever happened to anyone I know.", "I always knew you were special."] },
      amused: { neutral: ["You have powers now? Can you at least do something useful, like fix my wifi?"] },
      indifferent: { neutral: ["Powers, huh. Cool I guess.", "Saw the thing about the lab. Hope you're alright."] },
      disapprove: { neutral: ["Powers? Please don't do anything stupid with them.", "This is how people end up as villains. Be careful."] },
      fearful: { neutral: ["Is it safe to be around you? Genuinely asking.", "What happened at that lab? Are you safe? Are WE safe?"] },
    },
    became_rich: {
      approve: { neutral: ["A MILLIONAIRE?? So proud of you!", "You did it. You actually did it."] },
      amused: { neutral: ["Lunch is on you forever now. Those are the rules."] },
      indifferent: { neutral: ["Saw you made the Market Ledger. Nice."] },
      disapprove: { neutral: ["Money changes people. Don't let it change you.", "Funny how fast people get rich in this city. Just saying."] },
    },
    became_famous: {
      approve: { neutral: ["You're EVERYWHERE right now. I'm telling everyone I know you."] },
      amused: { neutral: ["Should I start asking for an autograph?"] },
      indifferent: { neutral: ["Saw you in the Spotlight. Cool."] },
      disapprove: { neutral: ["Don't forget where you came from.", "All this attention can't be good for you."] },
    },
    unmasked_hero: {
      approve: { neutral: ["You're a HERO?! All this time?", "I knew there was something going on with you. I'm so proud."] },
      disapprove: { neutral: ["You lied to me for months.", "A secret identity. And you didn't trust me with it?"] },
      fearful: { neutral: ["People will come after you now. After us.", "Everyone knows who you are. Please be careful."] },
      hurt: { neutral: ["I had to find out from HeroWatch. HeroWatch!"] },
    },
    unmasked_villain: {
      outraged: { neutral: ["A villain. You. I don't even know who you are anymore.", "People got hurt because of you."] },
      fearful: { neutral: ["Don't come near my house.", "Please don't hurt anyone else."] },
      disapprove: { neutral: ["How long were you going to keep this from me?", "I defended you to people. I defended you."] },
      amused: { neutral: ["Okay, I hate that I think this is a little bit cool."] },
      gleeful: { neutral: ["Ha! The whole city hates you more than me now. Incredible."] },
    },
  },
};
