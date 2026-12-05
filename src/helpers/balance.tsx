// Every tunable number for superpower origins, hero registration, crime and the law, in one place.
//
// The design brief (Dec 2026) says no probabilities, reputation thresholds or cooldowns have been approved yet,
// apart from the five-day registration retake and the five critical failures that cost a licence.
// Everything marked PLACEHOLDER is a working value so the systems run: change it here, nowhere else.

export const BALANCE = {
  origins: {
    /** CONFIRMED by the creator: one power per character, no mutation. Not a tunable, listed for clarity. */
    maxPowers: 1,
    /** PLACEHOLDER. Sessions in one Aether research study at the lab. */
    studySessions: 3,
    /** PLACEHOLDER. Pay per study session. */
    studyPay: 40,
    /** PLACEHOLDER. Chance the final session of a study awakens a power. */
    studyAwakenChance: 0.06,
    /** PLACEHOLDER. Chance a session leaves you feeling unwell instead. */
    studySideEffectChance: 0.15,
    /** PLACEHOLDER. Days before the lab recruits for a new study after one ends. */
    studyCooldownDays: 15,
    /** PLACEHOLDER. Studies a single character can join in a lifetime. */
    studiesPerLife: 6,
    /** Each finished study raises the next one's awakening chance by this much: a pity timer for the dedicated. */
    studyAwakenStep: 0.08,
    /** Daily chance of an Aether accident for an unpowered regular at the lab (3+ visits), once per life. */
    accidentChance: 0.002,
    /** PLACEHOLDER. Old long shots, now kept here: a public tour, a lab staff anomaly survey, a market "serum". */
    tourAwakenChance: 0.005,
    investigateAwakenChance: 0.025,
    serumAwakenChance: 0.005,
    /** PLACEHOLDER. Government recruitment: how desperate counts as desperate. */
    govDebtThreshold: 4000,
    govIllnessSeverity: 2,
    govHealthThreshold: 25,
    /** PLACEHOLDER. Daily chance of an approach while desperate, and days between approaches. */
    govOfferChance: 0.05,
    govOfferCooldownDays: 45,
    /** PLACEHOLDER. Days an offer stays open. */
    govOfferDays: 3,
    /** PLACEHOLDER. Outcome weights for the procedure (normalised). */
    govOutcomes: { success: 0.3, unstable: 0.25, harmful: 0.4, fatal: 0.05 },
  },
  gear: {
    /** PLACEHOLDER. Condition lost per failed fight with gear in play. */
    wearOnFail: 18,
    /** PLACEHOLDER. Chance a failed mission beat costs you a random piece of gear (it can be found again). */
    loseOnFailChance: 0.08,
    /** PLACEHOLDER. Daily chance of a home break-in that takes a piece of gear (cheap housing only). */
    burglaryChance: 0.02,
    /** PLACEHOLDER. Chance a scrapyard search turns up a lost item of yours, or a salvage part. */
    scrapFindLost: 0.35,
    scrapFindPart: 0.45,
    /** PLACEHOLDER. Skill levels the unpowered need before a mask makes sense. */
    trainedFighting: 3,
    trainedFitness: 2,
  },
  registration: {
    /** CONFIRMED: days before a failed applicant can retake the test. */
    retakeDays: 5,
    /** CONFIRMED: qualifying critical mission failures that revoke a licence. */
    criticalFailuresToRevoke: 5,
    /** PLACEHOLDER. Mission danger that makes a call "critical" for a registered hero. */
    criticalDanger: 4,
    /** PLACEHOLDER. Practical challenges passed, and assessment score (0–100) needed. */
    passChallengesPowered: 2,
    passChallengesUnpowered: 2,
    passScorePowered: 40,
    passScoreUnpowered: 55,
    /** PLACEHOLDER. Odds penalty in the practical test for applicants without a power. */
    unpoweredPenalty: 0.1,
    /** PLACEHOLDER. Fee for an official Power Watch assignment done well. */
    assignmentFee: 220,
    applicationFee: 50,
  },
  crime: {
    /** PLACEHOLDER. Criminal reputation tiers (lower bound). Labels are the brief's proposed model. */
    tiers: [
      { min: 0, label: "Nobody" },
      { min: 10, label: "Street Criminal" },
      { min: 30, label: "Notorious" },
      { min: 55, label: "Infamous" },
      { min: 80, label: "Most Wanted" },
    ],
    /** PLACEHOLDER. Days without crime before reputation starts to fade, and how fast. */
    decayGraceDays: 5,
    decayPerDay: 1,
    /** PLACEHOLDER. Police attention (0–100) that cools every day you stay clean. */
    wantedCoolPerDay: 3,
    /** PLACEHOLDER. Above this, detectives come asking. */
    investigateAt: 45,
    investigateChance: 0.25,
    /** PLACEHOLDER. Reputation and money needed to found an organisation. */
    orgMinRep: 30,
    orgCost: 1500,
    orgMaxMembers: 6,
    recruitCost: 200,
    /** PLACEHOLDER. Criminal reputation needed to get into the hideout and the pawn shop's back room. */
    hideoutRep: 10,
    backRoomRep: 5,
    /** PLACEHOLDER. Daily chance a rival crew moves on your territory. */
    rivalChance: 0.08,
  },
  law: {
    /** PLACEHOLDER. Daily chance of being framed while you have enemies (rival crew, the Wraith, high fame). */
    frameChance: 0.01,
    frameCooldownDays: 40,
    /** PLACEHOLDER. Cost of a defence lawyer. */
    lawyerCost: 400,
    /** PLACEHOLDER. Days in prison per point of charge severity, before a guilty plea discount. */
    daysPerSeverity: 2,
    guiltyPleaDiscount: 0.5,
    /** PLACEHOLDER. Base odds and penalty for escape attempts. */
    escapeBase: 0.12,
    escapeFailExtraDays: 4,
  },
} as const;

export type Balance = typeof BALANCE;
