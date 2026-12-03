/** Named, recurring characters who aren't family, friends or coworkers. Shared by the engine and the UI. */
export interface LocalNpc {
  id: string;
  name: string;
  title: string;
  /** Location id where this person can be found. Omit if they can be reached anywhere. */
  place?: string;
  defaultScore: number;
  description: string;
  portrait: "grandmother" | "leadtool";
}

/** The guide's name as shown to the player. The NPC id ("leadtool") stays fixed so saves keep working. */
export const GUIDE_NAME = "Leadtool";

export const LOCAL_NPCS: LocalNpc[] = [
  {
    id: "jobber",
    name: "Jobber",
    title: "Employment consultant",
    place: "jobber",
    defaultScore: 40,
    description: "An elderly employment consultant who runs Jobber's Office. The whole city thinks she is a superhero, and she has never corrected them.",
    portrait: "grandmother",
  },
  {
    id: "leadtool",
    name: GUIDE_NAME,
    title: "Self-appointed guide",
    defaultScore: 60,
    description: "Loud, lead-grey and weirdly loyal. You met him when the Elbow Clan hijacked your train, and he has appointed himself your guide to Hyperton ever since.",
    portrait: "leadtool",
  },
];

export const localNpc = (id: string): LocalNpc | undefined => LOCAL_NPCS.find((n) => n.id === id);