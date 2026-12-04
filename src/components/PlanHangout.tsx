import { useState } from "react";
import { CalendarPlus } from "lucide-react";
import { HANGOUTS, planBlocker, planTargets } from "../helpers/bonds";
import type { GameState } from "../helpers/gameEngine";
import { dateFromDay } from "../helpers/hypertonCalendar";
import styles from "./PlanHangout.module.css";

const at = (h: number) => `${String(h).padStart(2, "0")}:00`;

/**
 * Plan a hangout: what, when, and (on the People page) with whom. The person answers straight away;
 * a yes goes on the calendar and works like any invitation: be there on time.
 */
export function PlanHangout({ state, act, contactKey }: { state: GameState; act: (id: string) => void; contactKey?: string }) {
  const people = planTargets(state);
  const [who, setWho] = useState(contactKey ?? people[0]?.key ?? "");
  const [what, setWhat] = useState(HANGOUTS[0].id);
  const [offset, setOffset] = useState(1);
  const h = HANGOUTS.find((x) => x.id === what)!;
  const hours = h.hours.filter((x) => offset > 0 || x > state.hour);
  const [hour, setHour] = useState(h.hours[0]);
  const chosenHour = hours.includes(hour) ? hour : hours[0];
  const person = people.find((p) => p.key === (contactKey ?? who));
  if (!person) return null;
  const blocked = planBlocker(state, person.key);
  const first = person.display.split(" ")[0];
  const days = Array.from({ length: 7 }, (_, i) => ({ i, label: i === 0 ? "Today" : i === 1 ? "Tomorrow" : dateFromDay(state.day + i).weekdayShort }));
  return (
    <section className={styles.plan} aria-label={`Plan a hangout with ${person.display}`}>
      <h3><CalendarPlus size={14} /> PLAN A HANGOUT{contactKey ? ` WITH ${first.toUpperCase()}` : ""}</h3>
      {!contactKey && (
        <label className={styles.who}>
          <span>With</span>
          <select value={who} onChange={(e) => setWho(e.target.value)}>
            {people.map((p) => <option key={p.key} value={p.key}>{p.display}{p.relation && p.relation !== p.display ? ` (${p.relation})` : ""}</option>)}
          </select>
        </label>
      )}
      <div className={styles.chips} role="group" aria-label="What">
        {HANGOUTS.map((x) => <button key={x.id} type="button" aria-pressed={x.id === what} className={x.id === what ? styles.on : ""} onClick={() => setWhat(x.id)}>{x.label}{x.cost ? ` · $${x.cost}` : ""}</button>)}
      </div>
      <div className={styles.chips} role="group" aria-label="Day">
        {days.map((d) => <button key={d.i} type="button" aria-pressed={d.i === offset} className={d.i === offset ? styles.on : ""} onClick={() => setOffset(d.i)}>{d.label}</button>)}
      </div>
      <div className={styles.chips} role="group" aria-label="Time">
        {hours.length ? hours.map((x) => <button key={x} type="button" aria-pressed={x === chosenHour} className={x === chosenHour ? styles.on : ""} onClick={() => setHour(x)}>{at(x)}</button>) : <small>No times left today. Pick another day.</small>}
      </div>
      <button type="button" className={styles.ask} disabled={!!blocked || chosenHour === undefined} onClick={() => act(`bonds:plan:${what}:${offset}:${chosenHour}:${person.key}`)}>
        Ask {first}
      </button>
      {blocked && <small className={styles.why}>{blocked}</small>}
    </section>
  );
}
