import { BedDouble, Building2, CreditCard, House, KeyRound, Shirt, Smile } from "lucide-react";
import { HOMES, OUTFITS, canBuy, canRent, creditLabel, creditOf, currentHome, housingBill, livingOf, outfitOf, saleValue } from "../helpers/housing";
import type { Home } from "../helpers/housing";
import type { GameState } from "../helpers/gameEngine";
import styles from "./HousingPanel.module.css";

const money = (n: number) => `$${Math.round(n).toLocaleString()}`;

function Listing({ state, act, home }: { state: GameState; act: (id: string) => void; home: Home }) {
  const here = currentHome(state)?.id === home.id;
  const rent = canRent(state, home);
  const buy = canBuy(state, home);
  return (
    <li className={`${styles.listing} ${here ? styles.here : ""}`}>
      <div className={styles.listHead}>
        <strong>{home.name}</strong>
        <small>{home.area}</small>
      </div>
      <p>{home.blurb}</p>
      <div className={styles.stats}>
        <span><BedDouble size={13} /> Sleep {home.sleep === 1 ? "normal" : home.sleep > 1 ? `+${Math.round((home.sleep - 1) * 100)}%` : `${Math.round((home.sleep - 1) * 100)}%`}</span>
        <span><Smile size={13} /> Mood {home.mood >= 0 ? `+${home.mood}` : home.mood}</span>
        <span><CreditCard size={13} /> {home.minCredit ? `${home.minCredit}+ credit` : "No checks"}</span>
      </div>
      {here ? <span className={styles.badge}>YOU LIVE HERE</span> : (
        <div className={styles.row}>
          <button type="button" disabled={!rent.ok} title={rent.why} onClick={() => act(`home:rent:${home.id}`)}>
            <KeyRound size={14} /> Rent · {money(home.rent)}/day{home.deposit ? ` + ${money(home.deposit)} deposit` : ""}
          </button>
          {home.price > 0 && (
            <button type="button" className={styles.buy} disabled={!buy.ok} title={buy.why} onClick={() => act(`home:buy:${home.id}`)}>
              <House size={14} /> Buy · {money(home.price)} ({money(buy.down)} down)
            </button>
          )}
        </div>
      )}
      {!here && (() => {
        const notes = [!rent.ok ? rent.why : "", home.price > 0 && !buy.ok && buy.why !== rent.why ? `To buy: ${buy.why[0].toLowerCase()}${buy.why.slice(1)}` : ""].filter(Boolean);
        return notes.length ? <small className={styles.why}>{notes.join(" ")}</small> : null;
      })()}
    </li>
  );
}

/** Properties & housing: where you live, your credit, the market and your wardrobe. */
export function HousingPanel({ state, act }: { state: GameState; act: (id: string) => void }) {
  const l = livingOf(state);
  const home = currentHome(state);
  const bill = housingBill(state);
  const score = creditOf(state);
  const sale = saleValue(state);
  const outfit = outfitOf(state);
  const atHome = state.location === "home";
  return (
    <div className={styles.wrap}>
      <section className={styles.current}>
        <div className={styles.icon}><Building2 size={26} /></div>
        <div>
          <strong>{state.housing.name}</strong>
          <small>{home ? home.area : "Where your story started"} · {state.housing.kind === "owned" ? "owned" : "rented"}</small>
          <small>Daily: {money(bill.base)} {state.housing.kind === "owned" ? "upkeep" : "rent and essentials"}{bill.mortgage ? ` + ${money(bill.mortgage)} mortgage` : ""}</small>
          {l.mortgage > 0 && <small>Mortgage left: {money(l.mortgage)}</small>}
          {state.rentArrears > 0 && <small className={styles.warn}>Arrears {money(state.rentArrears)} · {state.rentMissedDays} days. After 9 you lose the place.</small>}
        </div>
      </section>
      {sale && (
        <button type="button" className={styles.sell} onClick={() => act("home:sell")}>
          Sell for {money(sale.price)}{sale.owed ? ` (you keep ${money(sale.price - sale.owed)})` : ""}
        </button>
      )}

      <section className={styles.credit}>
        <div className={styles.creditHead}>
          <span>CREDIT SCORE</span>
          <b>{score}</b>
          <em>{creditLabel(score)}</em>
        </div>
        <div className={styles.meter}><i style={{ width: `${((score - 300) / 550) * 100}%` }} /></div>
        <small>Pay every bill on time and it climbs. Arrears, overdue loans and evictions knock it down. Better homes and bigger loans need a better score.</small>
      </section>

      <h3>ON THE MARKET</h3>
      <ul className={styles.list}>
        {HOMES.map((h) => <Listing key={h.id} state={state} act={act} home={h} />)}
      </ul>

      <h3><Shirt size={14} /> WARDROBE</h3>
      <p className={styles.hint}>Wearing: <b>{outfit.name}</b>. {outfit.effect} {atHome ? "" : "Change at home."} Buy more at Threadline, Downtown.</p>
      <div className={styles.wardrobe}>
        {OUTFITS.filter((o) => l.wardrobe.includes(o.id)).map((o) => (
          <button key={o.id} type="button" className={o.id === outfit.id ? styles.worn : ""} disabled={!atHome || o.id === outfit.id} onClick={() => act(`wardrobe:wear:${o.id}`)}>
            <Shirt size={14} /> {o.name}
          </button>
        ))}
      </div>
    </div>
  );
}
