import { Fragment, memo } from "react";
import type { LucideIcon } from "lucide-react";
import {
  NotebookPen, Volume2, ZoomIn, Film, CreditCard, Anchor, Bot, Pickaxe, Radar,
  CloudSun, Cloud, CloudLightning, Sunrise, Lamp, Vote,
  Gem, Skull, Tv,
  TramFront, Activity, Angry, ArrowLeft, ArrowRight, ArrowUpRight, Power, Timer, Play, Watch, Hourglass, AlarmClock, Annoyed, Armchair, Backpack, Ban, Banknote, Bath, Bed, Beef, BicepsFlexed, Bike, Bone, Book, BookOpen,
  Brain, Briefcase, Building, Building2, Cake, CakeSlice, Calendar, Camera, Candy, Car, ChartColumn, Check, Circle,
  CircleCheck, CircleHelp, Clapperboard, ClipboardList, CloudFog, CloudRain, Coffee, Coins, Compass, Construction,
  CookingPot, CupSoda, Dices, Disc3, Dna, Dog, DoorOpen, Drama, Droplet, Drum, Drumstick, Dumbbell, Eye, EyeOff,
  FileText, Fish, Flag, Flame, FlaskConical, Flower2, Footprints, Frown, Gamepad2, Ghost, Glasses, GraduationCap,
  Guitar, Hammer, Hand, HandHeart, Handshake, Headphones, Heart, HeartCrack, HeartHandshake, Hospital, House, IceCreamCone,
  IdCard, Key, Landmark, Laptop, Laugh, Leaf, LifeBuoy, Lightbulb, Lock, Mail, Map, MapPin, Martini, Megaphone, Meh,
  MessageCircle, Mic, Microscope, Monitor, Moon, MoonStar, Music, Music2, Newspaper, Palette, PartyPopper, PersonStanding,
  Pill, Puzzle, Radio, Rocket, Sandwich, Save, Scale, Scissors, Search, Settings, Shield, ShieldHalf, Shirt, ShoppingBag,
  ShoppingCart, Siren, Smartphone, Smile, SmilePlus, Snowflake, Sofa, Soup, Sparkle, Sparkles, Star, Stethoscope, Store,
  Sun, Swords, Tag, Target, ThumbsUp, Ticket, TrainFront, Trees, TriangleAlert, Trophy, Truck, User, Users, Utensils, Wrench, Zap, MessageCircleOff, Ear, Wallet, Volleyball, Package, Cookie, Baby, Contact, FireExtinguisher, Flashlight, Bug, Grab, Pointer, Wind, Crown,
} from "lucide-react";

/**
 * Hyperton has no emoji in its interface: every emoji that reaches the UI (game data, NPC texts, labels) is drawn as a
 * real icon. Each icon is tinted by what it means (food amber, love pink, money green...) so it keeps the colour cue
 * the emoji used to give.
 */

const C = {
  food: "#f39a2b",
  love: "#ff5f8f",
  money: "#3fbf6e",
  mood: "#f3c93e",
  sad: "#7ea8ff",
  bad: "#ff4d5e",
  tech: "#4fc3f7",
  culture: "#b98cff",
  place: "#8ad6ff",
  nature: "#6fd08c",
  neutral: "currentColor",
} as const;

const MAP: Record<string, [LucideIcon, string]> = {
  "🚁": [Radar, C.tech], "🪝": [Anchor, C.tech], "🦺": [ShieldHalf, C.tech], "🫥": [EyeOff, C.tech], "🦾": [Bot, C.tech], "👊": [Swords, C.bad], "⛏": [Pickaxe, C.neutral], "👕": [Shirt, C.neutral],
  "🫂": [HandHeart, C.love], "🚋": [TramFront, C.bad],
  "🩸": [Droplet, C.bad], "📢": [Megaphone, C.mood], "🚲": [Bike, C.tech], "🐶": [Dog, C.food], "🤐": [MessageCircleOff, C.neutral], "📣": [Megaphone, C.bad], "😨": [Frown, C.sad], "🔍": [Search, C.tech], "🕺": [PartyPopper, C.culture], "🙅": [Ban, C.bad], "🍲": [Soup, C.food], "👛": [Wallet, C.money], "👂": [Ear, C.culture], "🏀": [Volleyball, C.food], "👉": [Pointer, C.neutral], "✊": [Grab, C.bad], "📦": [Package, C.food], "🏧": [Landmark, C.money], "🚶": [Footprints, C.neutral], "💰": [Banknote, C.money], "🍪": [Cookie, C.food], "🧒": [Baby, C.love], "📇": [Contact, C.tech], "😈": [Angry, C.bad], "♟": [Crown, C.culture], "🧯": [FireExtinguisher, C.bad], "😮": [Wind, C.sad], "🔦": [Flashlight, C.mood], "🐛": [Bug, C.nature],
  "←": [ArrowLeft, C.neutral], "→": [ArrowRight, C.neutral], "↗": [ArrowUpRight, C.neutral], "⏻": [Power, C.neutral], "⏱": [Timer, C.neutral], "▶": [Play, C.bad], "⌚": [Watch, C.tech], "⏳": [Hourglass, C.mood], "⏰": [AlarmClock, C.bad],
  "💼": [Briefcase, C.neutral], "🧑": [User, C.neutral], "🤝": [Handshake, C.nature], "💻": [Laptop, C.tech], "😏": [SmilePlus, C.mood],
  "🍽": [Utensils, C.food], "🍳": [CookingPot, C.food], "✨": [Sparkles, C.mood], "🩺": [Stethoscope, C.place], "✓": [Check, C.nature],
  "🛋": [Sofa, C.culture], "🎸": [Guitar, C.culture], "😊": [Smile, C.mood], "🙂": [Smile, C.mood], "👍": [ThumbsUp, C.mood],
  "🎉": [PartyPopper, C.mood], "📚": [BookOpen, C.culture], "💃": [PersonStanding, C.culture], "💛": [Heart, C.mood], "😅": [Laugh, C.mood],
  "🙄": [Annoyed, C.sad], "😴": [Bed, C.sad], "🖥": [Monitor, C.tech], "🏠": [House, C.place], "🔒": [Lock, C.neutral], "★": [Star, C.mood],
  "📰": [Newspaper, C.neutral], "🥷": [Swords, C.bad], "🌙": [Moon, C.culture], "💸": [Banknote, C.money], "🏋": [Dumbbell, C.neutral],
  "🏙": [Building2, C.place], "🌆": [Building, C.place], "💵": [Banknote, C.money], "🎯": [Target, C.bad], "🙈": [EyeOff, C.mood],
  "😄": [Laugh, C.mood], "😎": [Glasses, C.mood], "⚡": [Zap, C.mood], "🎵": [Music, C.culture], "🍦": [IceCreamCone, C.food],
  "🏪": [Store, C.place], "🪙": [Coins, C.money], "🏢": [Building2, C.place], "🎓": [GraduationCap, C.culture], "💞": [Heart, C.love],
  "📱": [Smartphone, C.tech], "🌧": [CloudRain, C.sad], "🍜": [Soup, C.food], "🕵": [Search, C.neutral], "🎮": [Gamepad2, C.tech],
  "🎤": [Mic, C.culture], "🎬": [Clapperboard, C.culture], "🎨": [Palette, C.culture], "🦸": [ShieldHalf, C.bad], "🌳": [Trees, C.nature],
  "🎶": [Music2, C.culture], "🧰": [Wrench, C.neutral], "🏬": [Store, C.place], "💬": [MessageCircle, C.tech], "🙏": [HandHeart, C.love],
  "😒": [Annoyed, C.sad], "😂": [Laugh, C.mood], "😜": [Laugh, C.mood], "👋": [Hand, C.mood], "⭐": [Star, C.mood], "⚖": [Scale, C.neutral],
  "🧭": [Compass, C.place], "❤": [Heart, C.love], "🕯": [Flame, C.food], "💪": [BicepsFlexed, C.bad], "🥊": [Swords, C.bad],
  "🔬": [Microscope, C.tech], "🏥": [Hospital, C.bad], "💇": [Scissors, C.culture], "☕": [Coffee, C.food], "💊": [Pill, C.bad],
  "😬": [Frown, C.sad], "😌": [Smile, C.nature], "😑": [Meh, C.sad], "⚙": [Settings, C.neutral], "🧠": [Brain, C.love],
  "🟢": [Circle, C.nature], "🟡": [Circle, C.mood], "👥": [Users, C.neutral], "👨": [User, C.neutral], "🛏": [Bed, C.culture],
  "📋": [ClipboardList, C.neutral], "🚆": [TrainFront, C.place], "📖": [BookOpen, C.culture], "🍸": [Martini, C.culture],
  "💔": [HeartCrack, C.bad], "🚀": [Rocket, C.tech], "🚗": [Car, C.place], "👀": [Eye, C.neutral], "🥾": [Footprints, C.nature],
  "📸": [Camera, C.neutral], "🎲": [Dices, C.culture], "🤲": [HandHeart, C.love], "🌃": [MoonStar, C.culture], "🐕": [Dog, C.food],
  "🚴": [Bike, C.nature], "🧥": [Shirt, C.neutral], "🎭": [Drama, C.culture], "🧁": [CakeSlice, C.love], "🧘": [Leaf, C.nature],
  "🎣": [Fish, C.place], "🛍": [ShoppingBag, C.love], "🏘": [Building, C.place], "🏚": [House, C.sad], "🎈": [PartyPopper, C.bad],
  "💢": [Angry, C.bad], "❓": [CircleHelp, C.neutral], "📍": [MapPin, C.bad], "🫶": [HeartHandshake, C.love], "🤳": [Camera, C.culture],
  "🎂": [Cake, C.love], "🎆": [Sparkle, C.mood], "🛠": [Hammer, C.neutral], "🦴": [Bone, C.neutral], "🚫": [Ban, C.bad],
  "👻": [Ghost, C.neutral], "💌": [Mail, C.love], "📅": [Calendar, C.neutral], "🏆": [Trophy, C.mood], "🌫": [CloudFog, C.sad],
  "❄": [Snowflake, C.place], "🗣": [Megaphone, C.mood], "🏦": [Landmark, C.money], "🛒": [ShoppingCart, C.food], "🥪": [Sandwich, C.food],
  "🍫": [Candy, C.food], "🥤": [CupSoda, C.tech], "💧": [Droplet, C.place], "🍔": [Beef, C.food], "🍛": [Soup, C.food],
  "🌯": [Drumstick, C.food], "🥁": [Drum, C.culture], "📻": [Radio, C.neutral], "💡": [Lightbulb, C.mood], "🔊": [Volume2, C.neutral], "🔎": [ZoomIn, C.neutral], "🎞": [Film, C.neutral], "💳": [CreditCard, C.money], "🧑‍🤝‍🧑": [Users, C.love], "💑": [HeartHandshake, C.love], "🌬": [Wind, C.nature], "🥇": [Trophy, C.mood], "🧪": [FlaskConical, C.nature],
  "🧬": [Dna, C.culture], "🎟": [Ticket, C.mood], "🥰": [Heart, C.love], "😕": [Frown, C.sad], "☺": [Smile, C.mood], "😶": [Meh, C.neutral],
  "😭": [Frown, C.sad], "🙃": [Smile, C.mood], "😐": [Meh, C.neutral], "🔑": [Key, C.mood], "🏷": [Tag, C.money], "📄": [FileText, C.neutral],
  "🪑": [Armchair, C.neutral], "🏗": [Construction, C.mood], "🚚": [Truck, C.neutral], "📓": [NotebookPen, C.culture], "🌤": [CloudSun, C.mood], "☁": [Cloud, C.neutral], "⛈": [CloudLightning, C.bad], "💨": [Wind, C.neutral], "🌅": [Sunrise, C.mood], "🏮": [Lamp, C.love], "🗳": [Vote, C.place], "📺": [Tv, C.tech], "💎": [Gem, C.money], "💀": [Skull, C.bad], "🛡": [Shield, C.place], "☆": [Star, C.neutral],
  "🚩": [Flag, C.bad], "🔥": [Flame, C.bad], "✂": [Scissors, C.neutral], "💜": [Heart, C.culture], "♥": [Heart, C.love],
  "🎧": [Headphones, C.culture], "🎫": [Ticket, C.mood], "✅": [CircleCheck, C.nature], "🪩": [Disc3, C.culture], "🌟": [Star, C.mood],
  "🧩": [Puzzle, C.culture], "💈": [Scissors, C.bad], "🧖": [Bath, C.place], "💥": [Zap, C.bad], "😱": [Frown, C.bad], "⚔": [Swords, C.neutral],
  "🚨": [Siren, C.bad], "🚪": [DoorOpen, C.neutral], "👮": [Shield, C.place], "🗺": [Map, C.place], "🏃": [Footprints, C.nature],
  "🆘": [LifeBuoy, C.bad], "⚠": [TriangleAlert, C.mood], "🪪": [IdCard, C.neutral], "📘": [Book, C.place], "☀": [Sun, C.mood],
  "👤": [User, C.neutral], "🎒": [Backpack, C.neutral], "📊": [ChartColumn, C.tech], "💾": [Save, C.neutral], "🌸": [Flower2, C.love],
  "🏅": [Trophy, C.mood], "🥳": [PartyPopper, C.mood], "😍": [Heart, C.love], "😘": [Heart, C.love], "😉": [SmilePlus, C.mood],
  "😁": [Laugh, C.mood], "🤔": [CircleHelp, C.neutral], "😢": [Frown, C.sad], "😡": [Angry, C.bad], "😤": [Angry, C.bad],
  "🤣": [Laugh, C.mood], "😆": [Laugh, C.mood], "🍕": [Utensils, C.food], "🍻": [Martini, C.food], "🍷": [Martini, C.love],
  "🎁": [PartyPopper, C.love], "💯": [Star, C.bad], "👏": [Hand, C.mood], "🙌": [Hand, C.mood], "😳": [Meh, C.love],
  "🥺": [Frown, C.sad], "😔": [Frown, C.sad], "😞": [Frown, C.sad], "💕": [Heart, C.love], "💖": [Heart, C.love], "💗": [Heart, C.love],
  "🖤": [Heart, C.neutral], "💙": [Heart, C.place], "💚": [Heart, C.nature], "🧡": [Heart, C.food], "🤍": [Heart, C.neutral],
  "🏁": [Flag, C.neutral], "🔔": [Activity, C.mood], "📞": [Smartphone, C.nature], "☎": [Smartphone, C.nature],
};

/** One emoji sequence (with skin tones / ZWJ / variation selectors), or the typographic symbols the game uses. */
export const EMOJI_RE = /(?:\p{Extended_Pictographic}(?:️|‍\p{Extended_Pictographic}|[\u{1F3FB}-\u{1F3FF}])*)|[✓★☆]/gu;

function lookup(emoji: string): [LucideIcon, string] {
  const clean = emoji.replace(/[️\u{1F3FB}-\u{1F3FF}]/gu, "");
  const hit = MAP[clean] ?? MAP[[...clean][0] ?? ""];
  return hit ?? [Sparkles, C.mood];
}

interface GlyphProps {
  /** The emoji this icon stands for (the game data still stores emoji as stable, language-free ids). */
  e: string;
  size?: number | string;
  /** Override the meaning colour (e.g. "currentColor" inside coloured chips). */
  color?: string;
  className?: string;
  strokeWidth?: number;
}

/** Draw an emoji id as its real icon. */
export const Glyph = memo(function Glyph({ e, size = "1.15em", color, className, strokeWidth = 2.4 }: GlyphProps) {
  const [Icon, tint] = lookup(e);
  return (
    <Icon
      className={className}
      size={size}
      color={color ?? tint}
      strokeWidth={strokeWidth}
      aria-hidden="true"
      style={{ display: "inline-block", verticalAlign: "-0.18em", flexShrink: 0 }}
    />
  );
});

/** Render text with every emoji inside it drawn as an inline icon. */
export function IconText({ text, size, color }: { text: string; size?: number | string; color?: string }) {
  if (!text) return null;
  const parts: (string | { e: string })[] = [];
  let last = 0;
  for (const m of text.matchAll(EMOJI_RE)) {
    const i = m.index ?? 0;
    if (i > last) parts.push(text.slice(last, i));
    parts.push({ e: m[0] });
    last = i + m[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return (
    <>
      {parts.map((p, i) => (typeof p === "string" ? <Fragment key={i}>{p}</Fragment> : <Glyph key={i} e={p.e} size={size} color={color} />))}
    </>
  );
}

/** Plain-text version for places that cannot render icons (document titles, aria labels): strips emoji. */
export function stripEmoji(text: string): string {
  return text.replace(EMOJI_RE, "").replace(/\s{2,}/g, " ").trim();
}
