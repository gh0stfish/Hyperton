import { Baby, Gem, Heart, HeartCrack, HeartHandshake, Home, Moon, PartyPopper, ScrollText, Sparkles, Users } from "lucide-react";
import type { GameState } from "../helpers/gameEngine";
import type { ContactRef } from "../helpers/relationships";
import {
  COMMITTED, DATE_SPOTS, RINGS, TOGETHER, WEDDINGS, bondFor, childAge, childCost, childStage, childSupport, isLockedKey, romanceBlock, romanceOf,
  type DateSpot, type RingTier, type RomanceBond, type WeddingTier,
} from "../helpers/romance";
import { formatDateShort } from "../helpers/hypertonCalendar";
import styles from "./RomancePanel.module.css";

const STAGE_LABEL: Record<RomanceBond["stage"], string> = {
  flirting: "Flirting", dating: "Dating", exclusive: "Together", engaged: "Engaged", married: "Married", fling: "Fling", ex: "Ex", divorced: "Ex-spouse",
};

function Meter({ label, value }: { label: string; value: number }) {
  return (
    <div className={styles.meter}>
      <span>{label}</span>
      <span className={styles.track}><span style={{ width: `${Math.round(value)}%` }} /></span>
      <b>{Math.round(value)}</b>
    </div>
  );
}

/** Romance actions on a friend's or coworker's profile. Locals (Jobber, Leadtool) and family never show it. */
export function RomancePanel({ state, contact, act }: { state: GameState; contact: ContactRef; act: (id: string) => void }) {
  if (contact.special || contact.family || contact.group === "local" || contact.group === "family" || isLockedKey(contact.key)) return null;
  const bond = bondFor(state, contact.key);
  const block = romanceBlock(state, { key: contact.key, name: contact.display, group: contact.group === "work" ? "work" : "friend" });
  if (block && !bond) return null;
  const key = contact.key;
  const name = contact.display.split(" ")[0];
  const stage = bond?.stage;
  const together = !!stage && (TOGETHER.includes(stage) || stage === "fling");
  const committed = !!stage && COMMITTED.includes(stage);
  const btn = (id: string, label: React.ReactNode, opts: { disabled?: boolean; tone?: "yes" | "no" } = {}) => (
    <button type="button" className={opts.tone ? styles[opts.tone] : undefined} disabled={opts.disabled} onClick={() => act(id)}>{label}</button>
  );

  return (
    <section className={styles.panel}>
      <h3><Heart size={14} /> ROMANCE{stage ? ` · ${STAGE_LABEL[stage].toUpperCase()}` : ""}</h3>
      {bond && !bond.notInterested && (
        <div className={styles.meters}>
          <Meter label="Attraction" value={bond.attraction} />
          {bond.stage !== "flirting" && <Meter label="Love" value={bond.love} />}
        </div>
      )}
      {bond?.notInterested && <p className={styles.hint}>{name} isn't into people like you, romantically. You can still be great friends.</p>}
      {contact.group === "work" && !together && <p className={styles.hint}>Workplace romance: if a flirt goes badly, HR may hear about it.</p>}

      <div className={styles.row}>
        {(!stage || stage === "flirting" || stage === "ex" || stage === "divorced" || stage === "fling") && btn(`romance:flirt:${key}`, <><Sparkles size={14} /> Flirt</>, { disabled: bond?.lastFlirtDay === state.day })}
        {(!together || stage === "fling") && stage !== "ex" && stage !== "divorced" && btn(`romance:askout:${key}`, <><Heart size={14} /> Ask {name} out</>, { disabled: !bond || bond.notInterested })}
      </div>

      {together && (
        <>
          <h4>GO OUT</h4>
          <div className={styles.row}>
            {(Object.keys(DATE_SPOTS) as DateSpot[]).map((id) => btn(`romance:date:${id}:${key}`, <>{DATE_SPOTS[id].label} · ${DATE_SPOTS[id].cost}</>, { disabled: state.money < DATE_SPOTS[id].cost || bond!.lastDateDay === state.day }))}
          </div>
        </>
      )}

      {bond && !bond.notInterested && stage !== "ex" && stage !== "divorced" && (
        <details className={styles.private}>
          <summary><Moon size={14} /> Behind closed doors</summary>
          <p className={styles.hint}>Private, at home, and between adults. Nothing explicit is shown. Unprotected nights can lead to a pregnancy, with or without a ring.</p>
          <div className={styles.row}>
            {btn(`romance:intimate:protected:${key}`, <>Spend the night (protected)</>, { disabled: state.location !== "home" })}
            {btn(`romance:intimate:unprotected:${key}`, <>Spend the night (unprotected)</>, { disabled: state.location !== "home" })}
            {committed && btn(`romance:intimate:baby:${key}`, <><Baby size={14} /> Try for a baby</>, { disabled: state.location !== "home" })}
          </div>
          {state.location !== "home" && <p className={styles.hint}>Head home first.</p>}
        </details>
      )}

      {stage === "dating" && <div className={styles.row}>{btn(`romance:exclusive:${key}`, <><HeartHandshake size={14} /> Make it official</>, { tone: "yes" })}</div>}
      {committed && !bond!.cohabiting && <div className={styles.row}>{btn(`romance:movein:${key}`, <><Home size={14} /> Ask {name} to move in</>)}</div>}
      {stage === "exclusive" && (
        <>
          <h4>PROPOSE</h4>
          <div className={styles.row}>
            {(Object.keys(RINGS) as RingTier[]).map((id) => btn(`romance:propose:${id}:${key}`, <><Gem size={14} /> {RINGS[id].label} · ${RINGS[id].cost.toLocaleString()}</>, { disabled: state.money < RINGS[id].cost }))}
          </div>
        </>
      )}
      {stage === "engaged" && (
        <>
          <h4>THE WEDDING</h4>
          <div className={styles.row}>
            {!bond!.prenup && btn(`romance:prenup:${key}`, <><ScrollText size={14} /> Ask for a prenup</>)}
            {(Object.keys(WEDDINGS) as WeddingTier[]).map((id) => btn(`romance:wedding:${id}:${key}`, <><PartyPopper size={14} /> {WEDDINGS[id].label} · ${WEDDINGS[id].cost.toLocaleString()}</>, { disabled: state.money < WEDDINGS[id].cost, tone: "yes" }))}
          </div>
          {bond!.prenup && <p className={styles.hint}>Prenup signed: a divorce would cost you a tenth of your money, not half.</p>}
        </>
      )}
      {stage === "married" && <p className={styles.hint}>Married since {formatDateShort(bond!.stageDay)}{bond!.prenup ? " (with a prenup)" : ""}. {name} adds about ${bond!.income} a day to the household.</p>}

      {bond && together && (
        <details className={styles.private}>
          <summary><HeartCrack size={14} /> End it</summary>
          <div className={styles.row}>
            {stage === "married" ? btn(`romance:divorce:${key}`, <>File for divorce</>, { tone: "no" }) : btn(`romance:breakup:${key}`, <>Break up with {name}</>, { tone: "no" })}
          </div>
        </details>
      )}
    </section>
  );
}

/** People screen: your love life and your family at a glance. */
export function LoveFamilyPanel({ state, act }: { state: GameState; act: (id: string) => void }) {
  const r = romanceOf(state);
  const partners = r.bonds.filter((b) => TOGETHER.includes(b.stage) || b.stage === "fling");
  const kids = r.children;
  return (
    <section className={styles.panel}>
      <h3><Users size={14} /> LOVE & FAMILY</h3>
      <div className={styles.row}>
        <span className={styles.label}>Interested in</span>
        {(["women", "men", "everyone"] as const).map((v) => (
          <button key={v} type="button" className={r.interestedIn === v ? styles.active : undefined} onClick={() => act(`romance:orientation:${v}`)}>{v[0].toUpperCase() + v.slice(1)}</button>
        ))}
      </div>
      {partners.length === 0 ? (
        <p className={styles.hint}>Single. Flirt with a friend or coworker from their profile, or try the P.U.L.S.E dating app.</p>
      ) : (
        <ul className={styles.list}>
          {partners.map((b) => (
            <li key={b.key}><b>{b.name}</b> · {STAGE_LABEL[b.stage]}{b.cohabiting ? " · lives with you" : ""} · love {Math.round(b.love)}{b.betrayals.length > 0 && COMMITTED.includes(b.stage) ? " · doesn't know about the others" : ""}</li>
          ))}
        </ul>
      )}
      {r.pregnancies.filter((p) => p.known).map((p) => (
        <p key={p.id} className={styles.news}>
          <Baby size={14} /> {p.adoption ? `Adoption: your child arrives in ${Math.max(0, p.dueDay - state.day)} days.` : `${p.carrier === "you" ? "You're" : `${p.otherName.split(" ")[0]} is`} pregnant. Due in ${Math.max(0, p.dueDay - state.day)} days.`}
        </p>
      ))}
      {kids.length > 0 && (
        <>
          <h4>CHILDREN</h4>
          <ul className={styles.kids}>
            {kids.map((c) => {
              const age = childAge(state, c);
              const cost = childCost(state, c) + childSupport(state, c);
              return (
                <li key={c.id}>
                  <div>
                    <b>{c.name}</b> · {childStage(age)}, {age}{c.adopted ? " · adopted" : ""}
                    <small>{c.custody === "them" ? `Lives with ${c.otherParentName.split(" ")[0] || "their other parent"}` : c.custody === "both" ? `Lives with you and ${c.otherParentName.split(" ")[0]}` : "Lives with you"}{cost ? ` · $${cost}/day` : ""} · bond {Math.round(c.bond)}</small>
                  </div>
                  <button type="button" disabled={c.lastTimeDay === state.day} onClick={() => act(`romance:child:${c.id}`)}>Spend time</button>
                </li>
              );
            })}
          </ul>
        </>
      )}
      {r.supportArrears > 0 && (
        <div className={styles.row}>
          <span className={styles.warn}>Child support overdue: ${Math.round(r.supportArrears).toLocaleString()}</span>
          <button type="button" className={styles.yes} disabled={state.money <= 0} onClick={() => act("romance:support")}>Pay what you can</button>
        </div>
      )}
      <details className={styles.private}>
        <summary><Baby size={14} /> Adopt a child</summary>
        <p className={styles.hint}>$6,000 in agency fees. They want a steady income or real savings and a clean record. Single parents welcome.</p>
        <div className={styles.row}><button type="button" disabled={state.money < 6000} onClick={() => act("romance:adopt")}>Start an adoption</button></div>
      </details>
    </section>
  );
}
