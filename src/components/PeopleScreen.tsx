import { ContactList, ContactProfile } from "./NpcViews";
import { InvitesAndFights } from "./BondsPanels";
import { PlanHangout } from "./PlanHangout";
import { LoveFamilyPanel } from "./RomancePanel";
import { buildContacts } from "../helpers/relationships";
import type { ContactRef } from "../helpers/relationships";
import type { GameState } from "../helpers/gameEngine";
import styles from "./PeopleScreen.module.css";

interface PeopleProps {
  state: GameState;
  selected: ContactRef | null;
  onSelect: (contact: ContactRef | null) => void;
  act: (id: string) => void;
  backLabel?: string;
  onCall?: (contact: ContactRef) => void;
}

/** Friends & Family: only relatives and people the player has befriended appear here. */
export function PeopleScreen({ state, selected, onSelect, act, backLabel = "Friends & Family", onCall }: PeopleProps) {
  const { family, friends } = buildContacts(state);
  // Resolve only family and friends, keeping the existing cards and profile design unchanged.
  const contact = selected ? [...family, ...friends].find((c) => c.key === selected.key) || null : null;

  if (contact) return <ContactProfile state={state} contact={contact} act={act} onBack={() => onSelect(null)} backLabel={backLabel} onCall={onCall} />;

  const section = (title: string, list: ContactRef[], empty: string) => (
    <section className={styles.group}>
      <h3>{title}</h3>
      {list.length === 0 ? <p className={styles.empty}>{empty}</p> : <ContactList state={state} contacts={list} onSelect={onSelect} />}
    </section>
  );

  return (
    <div className={styles.screen}>
      <InvitesAndFights state={state} act={act} />
      <LoveFamilyPanel state={state} act={act} />
      <PlanHangout state={state} act={act} />
      {section("FAMILY", family, "No family contacts are listed in your backstory.")}
      {section(`FRIENDS · ${friends.length}`, friends, "You haven't made any friends yet. Meet people at the park, gym, or downtown.")}
    </div>
  );
}
