// Type declarations for the parts of the real `pulse-npc` package (github.com/gh0stfish/PULSE) that the playground uses.
// PULSE ships plain ES modules without types; these describe the shapes its methods actually return (checked by
// tests/api-compat.test.ts against the installed engine). Fields not listed here are still present at runtime.
declare module "pulse-npc" {
  export const PULSE_VERSION: string;
  export const PRESETS: Array<{ id: string; label?: string; [k: string]: unknown }>;
  export const TRAITS: Record<string, unknown>;
  export const SLIDER_IDS: string[];
  export const COMM_IDS: string[];
  export const EMOTIONS: string[];
  export const NPC_ACTIONS: string[];
  export const BELIEF_SOURCES: Record<string, number>;
  export const TIES: Record<string, number>;
  export const PERCEPTION: { range: number; salienceBoost: number };
  export function definePack(pack: Record<string, unknown>): Record<string, unknown>;
  export function makeRng(seed: string): () => number;

  export interface Profile {
    version: number;
    presetId: string;
    personality: Record<string, number>;
    traits: string[];
    communication: Record<string, number>;
  }
  export interface NpcSnapshot {
    stateVersion: number;
    id: string;
    name: string;
    profile: Profile;
    relationship: { value: number; trust: number };
    emotions: { v: Record<string, number>; at: number };
    contact: { lastAt: number | null };
    conversation: { active: unknown; log: unknown[]; seq: number };
    initiation: Record<string, unknown> & { pending: { threadId: string; sentAt: number } | null; unanswered: number };
    flags: Record<string, unknown>;
    circumstances: Record<string, unknown>;
    attitudes: Record<string, number>;
    people?: Record<string, Person>;
    memoryCount: number;
    beliefCount?: number;
  }
  export interface Person { trust?: number; closeness?: number; tie?: string }
  export interface EmotionView {
    values: Record<string, number>;
    mood: number;
    emotion: string;
    intensity: number;
    mode: string;
    visibility: number;
    label: string;
  }
  export interface Belief {
    id: string;
    subject: string;
    relation: string;
    object: string | null;
    negated: boolean;
    confidence: number;
    source: string; // saw | told | heard | inferred | system | backstory
    from: string | null;
    locked: boolean;
    isLie: boolean;
    secret: boolean;
    exposed?: boolean;
    tags: string[];
    firstAt: number;
    updatedAt: number;
    evidence: number;
    episodes: string[];
    origins: string[];
    rule: string | null;
  }
  export interface BeliefChange extends Partial<Belief> {
    change: string;
    before: number | null;
    effect?: string;
  }
  export interface Recalled {
    id: string;
    kind: string;
    summary: string;
    strength: number;
    relevance: number;
    importance: number;
    tags: string[];
    data: Record<string, any> | null;
    at: number;
  }
  export interface WitnessResult {
    npcId: string;
    duplicate?: boolean;
    noticed?: boolean;
    chance?: number;
    source?: string;
    memoryId?: string;
    beliefs?: BeliefChange[];
    contradictions?: unknown[];
    surprise?: number;
    cornered?: boolean;
    emotions?: Record<string, number>;
  }
  export interface ObserveResult {
    eventId: string;
    at: number;
    understood: boolean;
    facts: Record<string, unknown> | null;
    text: string | null;
    witnesses: WitnessResult[];
  }
  export interface InformResult {
    ok: boolean;
    npcId: string;
    from?: string | null;
    rule?: string;
    reason?: string;
    duplicate?: boolean;
    eventId?: string;
    source?: string;
    weight?: number;
    memoryId?: string;
    beliefs?: BeliefChange[];
    contradictions?: unknown[];
    surprise?: number;
    cornered?: boolean;
    emotions?: Record<string, number>;
  }
  export interface ReactResult {
    npcId: string;
    action: string;
    tags: string[];
    reaction: string;
    stance: number;
    intensity: number;
    behaviour: string | null;
    speaks: boolean;
    lines: string[];
    tone: string;
    personal: string | null;
    witnessed: boolean;
    seenBefore: number;
    followUp: string | null;
    factors: Array<[string, number]>;
    effects: unknown;
    applied: boolean;
    blocked?: unknown[];
  }
  export interface InteractResult {
    npcId: string;
    intent: string;
    outcome: string;
    tone: string;
    text: string;
    altActivity?: string | null;
    explanation: Record<string, unknown>;
    effects: Record<string, unknown>;
    relationship: { value: number; trust: number };
    emotion: Record<string, unknown>;
    events: PulseEvent[];
    closedConversation?: string | null;
    blocked?: unknown[];
  }
  export interface ConversationView {
    ok?: boolean;
    reason?: string;
    conversationId?: string;
    threadId?: string;
    nodeId?: string;
    initiator?: string;
    npcText?: string;
    tone?: string;
    remark?: string | null;
    options?: Array<{ id: string; text: string; style: string; intent?: string }>;
    playerLine?: string | null;
  }
  export interface ChooseResult {
    ok?: boolean;
    reason?: string;
    ended: boolean;
    view?: ConversationView;
    choice?: Record<string, unknown>;
    result?: string;
    closingText?: string;
    consequences?: Record<string, unknown>;
    events?: PulseEvent[];
  }
  export interface PulseEvent { type: string; npcId: string; at: number; [k: string]: unknown }
  export interface Initiation {
    npcId: string;
    threadId: string;
    kind: string;
    slot: string;
    score: number;
    probability: number;
    reasons: unknown[];
    preview: { text: string; tone: string };
  }
  export interface Decision { kind: string; choice: string; probability?: number; probabilities?: Record<string, number>; [k: string]: unknown }
  export interface PulseState { pulseVersion: string; stateVersion: number; seed: string; packs: string[]; npcs: unknown[]; pendingEvents: unknown[]; world?: unknown; eventSeq?: number }

  export class Pulse {
    constructor(options?: Record<string, unknown>);
    seed: string;
    registerNpc(spec: Record<string, unknown>): NpcSnapshot;
    removeNpc(id: string): boolean;
    hasNpc(id: string): boolean;
    npcIds(): string[];
    getNpc(id: string): NpcSnapshot;
    setRelationship(id: string, value: number, trust?: number): { value: number; trust: number };
    setCircumstances(id: string, flags: Record<string, unknown>): Record<string, unknown>;
    setFlags(id: string, flags: Record<string, unknown>): Record<string, unknown>;
    drainEvents(): PulseEvent[];
    clockInfo(opts: { now: number }): { now: number; day: number; hour: number; slot: string; quiet: boolean; hoursPerDay: number };
    describeContent(): Record<string, unknown>;

    react(id: string, action: string | Record<string, unknown>, opts: Record<string, unknown>): ReactResult;
    reactAll(ids: string[] | "all", action: string | Record<string, unknown>, opts: Record<string, unknown>): ReactResult[];
    opinionOf(id: string, opts: { now: number }): { value: number; label: string; trust: number; sentiment: number; grievance: number; warmth: number };
    setAttitudes(id: string, map: Record<string, number | null>): Record<string, number>;
    attitudes(id: string): { conformity: number; tags: Record<string, number> };

    interact(id: string, intent: string, opts: Record<string, unknown>): InteractResult;
    decide(id: string, kind: string, situation: Record<string, unknown>, opts: Record<string, unknown>): Decision;
    topics(id: string, opts: { now: number }): Array<{ threadId: string; label: string; category: string; ok: boolean; reason?: string }>;
    startConversation(id: string, opts: Record<string, unknown>): ConversationView;
    currentConversation(id: string): unknown;
    getConversationView(id: string, opts: { now: number }): ConversationView;
    chooseOption(id: string, optionId: string, opts: { now: number }): ChooseResult;
    endConversation(id: string, opts: { now: number }): ChooseResult;

    updateEmotion(id: string, stimulus: Record<string, unknown>, opts: { now: number }): { changes: Record<string, number>; state: EmotionView };
    getEmotion(id: string, opts: { now: number }): EmotionView;
    recordEvent(id: string, event: Record<string, unknown>, opts: { now: number }): Record<string, unknown>;
    tick(id: string, opts: { now: number }): { brokenPromises: string[] };
    tickAll(opts: { now: number }): Record<string, { brokenPromises: string[] }>;

    pollInitiations(opts: Record<string, unknown>): Initiation[];
    inspectInitiation(id: string, opts: { now: number }): Record<string, any>;
    openInitiation(id: string, opts: { now: number }): ConversationView;
    pendingInitiation(id: string): { threadId: string; sentAt: number } | null;

    setWorld(card: Record<string, unknown>): Record<string, any>;
    getWorld(): Record<string, any>;
    checkAction(action: string, opts?: Record<string, unknown>): { ok: boolean; rule?: string; reason?: string };
    checkLine(line: unknown, opts?: Record<string, unknown>): { ok: boolean; rule?: string; reason?: string };

    observe(event: Record<string, unknown>, opts: { now: number }): ObserveResult;
    inform(id: string, fact: Record<string, unknown>, opts: { now: number }): InformResult;
    believe(id: string, spec: Record<string, unknown>, opts?: { now?: number }): Belief;
    beliefs(id: string, query?: Record<string, unknown>): Belief[];
    setPerson(id: string, otherId: string, entry: Person | null): Person | null;
    people(id: string): Record<string, Person>;

    recall(id: string, query: Record<string, unknown>): Recalled[];
    facts(id: string): Record<string, unknown>;
    remember(id: string, spec: Record<string, unknown>): unknown;
    memorySummary(id: string, opts: { now: number }): Record<string, number>;
    explain(id: string, opts: { now: number }): Record<string, any>;

    exportNpc(id: string): unknown;
    importNpc(data: unknown, opts?: { replace?: boolean; now?: number }): NpcSnapshot;
    exportState(): PulseState;
    importState(state: unknown, opts?: { now?: number }): string[];
  }
}

declare const __PULSE_COMMIT__: string;
