/**
 * Pulse Dating & Social Discovery: brand identity.
 * One source of truth for names, colours and P.I.'s voice, so future TV ads, billboards and the 3D version can reuse it.
 */
export const PULSE_SYSTEM_NAME = "P.U.L.S.E." as const;

export const PULSE_BRAND = {
  name: "Pulse",
  full: "Pulse Dating & Social Discovery",
  tagline: "Love isn't blind anymore.",
  ai: {
    name: "P.I.",
    full: "Pulse Intelligence",
    /** How P.I. describes itself. */
    pitch: "I read the data so you don't have to read the red flags.",
  },
  colors: {
    hot: "#ff3d81",
    violet: "#7c4dff",
    amber: "#ffb454",
    ink: "#080e20",
    mint: "#3ddc97",
    yellow: "#ffe04a",
    red: "#ff5d7a",
  },
  gradient: "linear-gradient(135deg, #ff3d81 0%, #7c4dff 60%, #42dcff 120%)",
} as const;

/** P.I. lines used by the app shell. Flag notifications get their own writer later; this is the everyday voice. */
export const PI_LINES = {
  welcome: "Hi! I'm P.I. I'm going to find out who you are, and then who deserves you.",
  assessmentIntro: "Twelve questions. No wrong answers. Some very wrong answers, but we don't judge. (We do record them.)",
  assessmentDone: "Assessment complete. I now know slightly more about you than your friends do.",
  joined: "You're in. Your profile is live and I am already being protective.",
  profileSaved: "Saved. Looking good. Statistically.",
} as const;
