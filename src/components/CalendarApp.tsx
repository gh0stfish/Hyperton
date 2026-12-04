import { useMemo, useState } from "react";
import { inviteCalendarEntries } from "../helpers/bonds";
import { CalendarDays, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from "lucide-react";
import type { GameState } from "../helpers/gameEngine";
import {
  DAYS_PER_MONTH,
  DAYS_PER_WEEK,
  ENTRY_KINDS,
  MONTHS,
  MONTHS_PER_YEAR,
  WEEKDAYS,
  collectCalendarEntries,
  dateFromDay,
  dayFromDate,
  daysUntilNext,
  entriesForDate,
  formatDate,
} from "../helpers/hypertonCalendar";
import type { CalendarEntry } from "../helpers/hypertonCalendar";
import styles from "./CalendarApp.module.css";

interface CalendarAppProps {
  state: GameState;
  onHome: () => void;
}

/** The phone's Calendar app. Everything it shows comes from the Hyperton Calendar helpers and the game's date. */
export function CalendarApp({ state, onHome }: CalendarAppProps) {
  const today = dateFromDay(state.day);
  const [view, setView] = useState({ year: today.year, monthIndex: today.monthIndex });
  const [selectedDay, setSelectedDay] = useState(state.day);

  const entries = useMemo(() => [...collectCalendarEntries(state), ...inviteCalendarEntries(state)], [state.name, state.birthday, state.calendarEntries, state.bonds]);

  const shiftMonth = (delta: number) =>
    setView((v) => {
      const total = (v.year - 1) * MONTHS_PER_YEAR + v.monthIndex + delta;
      if (total < 0) return v;
      return { year: Math.floor(total / MONTHS_PER_YEAR) + 1, monthIndex: total % MONTHS_PER_YEAR };
    });
  const shiftYear = (delta: number) => setView((v) => ({ ...v, year: Math.max(1, v.year + delta) }));
  const goToday = () => {
    setView({ year: today.year, monthIndex: today.monthIndex });
    setSelectedDay(state.day);
  };

  const weeks = Array.from({ length: DAYS_PER_MONTH / DAYS_PER_WEEK }, (_, w) =>
    Array.from({ length: DAYS_PER_WEEK }, (_, d) => w * DAYS_PER_WEEK + d + 1),
  );

  const selected = dateFromDay(selectedDay);
  const selectedEntries = entriesForDate(entries, selected);
  const kindsInUse = Array.from(new Set(entries.map((e) => e.kind)));
  const viewingTodayMonth = view.year === today.year && view.monthIndex === today.monthIndex;

  const describe = (e: CalendarEntry) => {
    if (e.recurrence === "yearly" && e.monthIndex !== undefined && e.dayOfMonth !== undefined) {
      const until = daysUntilNext(e.monthIndex, e.dayOfMonth, state.day);
      const isSelectedToday = selectedDay === state.day && until === 0;
      return isSelectedToday ? "Today" : until === 0 ? "Repeats every year" : `Repeats every year · next in ${until} ${until === 1 ? "day" : "days"}`;
    }
    return e.day !== undefined && e.day >= state.day ? (e.day === state.day ? "Today" : `In ${e.day - state.day} days`) : "";
  };

  return (
    <div className={styles.root}>
      <header className={styles.bar}>
        <button className={styles.back} onClick={onHome}>
          <ChevronLeft size={18} /> Home
        </button>
        <h3>Calendar</h3>
        <button className={styles.todayBtn} onClick={goToday} disabled={viewingTodayMonth && selectedDay === state.day} aria-label="Jump to today">
          Today
        </button>
      </header>

      <div className={styles.body}>
        <div className={styles.nav}>
          <div className={styles.navGroup}>
            <button aria-label="Previous year" onClick={() => shiftYear(-1)} disabled={view.year <= 1}>
              <ChevronsLeft size={16} />
            </button>
            <button aria-label="Previous month" onClick={() => shiftMonth(-1)} disabled={view.year <= 1 && view.monthIndex === 0}>
              <ChevronLeft size={16} />
            </button>
          </div>
          <div className={styles.title}>
            <strong>{MONTHS[view.monthIndex]}</strong>
            <span>Year {view.year}</span>
          </div>
          <div className={styles.navGroup}>
            <button aria-label="Next month" onClick={() => shiftMonth(1)}>
              <ChevronRight size={16} />
            </button>
            <button aria-label="Next year" onClick={() => shiftYear(1)}>
              <ChevronsRight size={16} />
            </button>
          </div>
        </div>

        <div className={styles.weekdays} aria-hidden>
          {WEEKDAYS.map((d) => (
            <span key={d.name}>{d.short}</span>
          ))}
        </div>

        <div className={styles.grid} role="grid" aria-label={`${MONTHS[view.monthIndex]}, Year ${view.year}`}>
          {weeks.map((row, w) => (
            <div className={styles.week} role="row" key={w}>
              {row.map((dom) => {
                const absolute = dayFromDate(view.year, view.monthIndex, dom);
                const date = dateFromDay(absolute);
                const here = entriesForDate(entries, date);
                const isToday = absolute === state.day;
                const isPast = absolute < state.day;
                const isSelected = absolute === selectedDay;
                const special = here[0];
                return (
                  <button
                    key={dom}
                    role="gridcell"
                    aria-selected={isSelected}
                    aria-label={`${formatDate(absolute)}${isToday ? ", today" : ""}${here.length ? `, ${here.map((e) => e.title).join(", ")}` : ""}`}
                    className={[
                      styles.cell,
                      isToday ? styles.today : "",
                      isPast ? styles.past : "",
                      isSelected ? styles.selected : "",
                      special ? styles.special : "",
                    ].join(" ")}
                    style={special ? { ["--kind" as string]: ENTRY_KINDS[special.kind].color } : undefined}
                    onClick={() => setSelectedDay(absolute)}
                  >
                    <span className={styles.num}>{dom}</span>
                    {special && <span className={styles.mark} aria-hidden>{ENTRY_KINDS[special.kind].emoji}</span>}
                    {here.length > 1 && <span className={styles.more} aria-hidden>+{here.length - 1}</span>}
                  </button>
                );
              })}
            </div>
          ))}
        </div>

        <section className={styles.detail} aria-live="polite">
          <div className={styles.detailHead}>
            <CalendarDays size={14} />
            <strong>{formatDate(selectedDay)}</strong>
            {selectedDay === state.day && <em>Today</em>}
          </div>
          {selectedEntries.length === 0 ? (
            <p className={styles.empty}>Nothing scheduled.</p>
          ) : (
            <ul className={styles.list}>
              {selectedEntries.map((e) => (
                <li key={e.id} style={{ ["--kind" as string]: ENTRY_KINDS[e.kind].color }}>
                  <span className={styles.badge} aria-hidden>{ENTRY_KINDS[e.kind].emoji}</span>
                  <span className={styles.entryText}>
                    <b>{e.title}</b>
                    <small>{[ENTRY_KINDS[e.kind].label, describe(e)].filter(Boolean).join(" · ")}</small>
                    {e.note && <small>{e.note}</small>}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {kindsInUse.length > 0 && (
          <div className={styles.legend}>
            {kindsInUse.map((k) => (
              <span key={k} style={{ ["--kind" as string]: ENTRY_KINDS[k].color }}>
                <i aria-hidden /> {ENTRY_KINDS[k].emoji} {ENTRY_KINDS[k].label}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
