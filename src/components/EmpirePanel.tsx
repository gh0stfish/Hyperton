import { useState } from "react";
import { Building2, Cpu, Gem, HandHeart, Landmark, LineChart, Rocket } from "lucide-react";
import type { GameState } from "../helpers/gameEngine";
import {
  CTO_WAGE, IPO_MIN, PROJECTS, PROPERTIES, PROPERTY_KINDS, TICKERS, TICKER_IDS, VENTURE_FOUNDING, businessesValue, empireOf, holdingValue, money,
  portfolioValue, projectChance, projectLock, propertyValue, trustOffer, trustValue, ventureStakeValue, ventureValuation,
} from "../helpers/empire";
import { netWorth } from "../helpers/legacy";
import styles from "./EmpirePanel.module.css";

const pct = (now: number, then: number) => (then > 0 ? ((now / then - 1) * 100) : 0);

function Spark({ values }: { values: number[] }) {
  if (values.length < 2) return null;
  const min = Math.min(...values), max = Math.max(...values);
  const pts = values.map((v, i) => `${(i / (values.length - 1)) * 60},${16 - ((v - min) / (max - min || 1)) * 14 - 1}`).join(" ");
  const up = values[values.length - 1] >= values[0];
  return <svg className={styles.spark} viewBox="0 0 60 16" aria-hidden="true"><polyline points={pts} fill="none" stroke={up ? "var(--success, #2e9e5b)" : "var(--error, #d0453a)"} strokeWidth="1.5" /></svg>;
}

/** Stocks, property, your own company, a family trust and giving it away. */
export function EmpirePanel({ state, act }: { state: GameState; act: (id: string) => void }) {
  const e = empireOf(state);
  const v = e.venture;
  const [company, setCompany] = useState("");
  const offer = trustOffer(state);
  const cash = Math.max(0, state.money);
  const rows: [string, number][] = [
    ["Cash and savings", state.money + state.savings],
    ["Stocks and bonds", portfolioValue(e)],
    ["Rental property", propertyValue(e)],
    ["Your businesses", businessesValue(state)],
    [v ? `${v.name} (${Math.round(v.stake * 100)}%)` : "Your company", ventureStakeValue(v)],
    ["Family trust", trustValue(e)],
  ];

  return (
    <div className={styles.wrap}>
      <section className={styles.panel}>
        <h3><Gem size={14} /> NET WORTH · {money(netWorth(state))}</h3>
        <ul className={styles.table}>{rows.filter(([, x]) => x !== 0).map(([k, x]) => <li key={k}><span>{k}</span><b>{money(x)}</b></li>)}</ul>
        <p className={styles.hint}>Savings pay about 8% a year on the first $50k, 3% to $1M and 1% above. Real fortunes come from owning things that grow: companies, property, markets.{e.lastIncome ? ` Yesterday your holdings ${e.lastIncome >= 0 ? "paid" : "cost"} ${money(Math.abs(e.lastIncome))}.` : ""}</p>
      </section>

      <section className={styles.panel}>
        <h3><LineChart size={14} /> MARKETS</h3>
        <p className={styles.hint}>Trades use cash, with a 0.5% fee. Prices move every day and markets occasionally crash.</p>
        <ul className={styles.list}>
          {TICKER_IDS.map((t) => {
            const h = e.holdings.find((x) => x.ticker === t);
            const hist = e.history[t];
            const change = pct(e.prices[t], hist[Math.max(0, hist.length - 6)]);
            return (
              <li key={t} className={styles.item}>
                <div className={styles.itemHead}>
                  <div><b>{TICKERS[t].name}</b> <small>{t}</small><small className={styles.block}>{TICKERS[t].blurb}</small></div>
                  <div className={styles.price}><Spark values={hist} /><b>{money(e.prices[t])}</b><small className={change >= 0 ? styles.up : styles.down}>{change >= 0 ? "+" : ""}{change.toFixed(1)}% / 5d</small></div>
                </div>
                {h && <small className={styles.block}>You own {money(holdingValue(e, h))} ({h.shares.toFixed(2)} shares). {holdingValue(e, h) >= h.cost ? `Up ${money(holdingValue(e, h) - h.cost)}` : `Down ${money(h.cost - holdingValue(e, h))}`}.</small>}
                <div className={styles.row}>
                  {[1_000, 10_000, 100_000, 1_000_000].map((x) => <button key={x} type="button" disabled={cash < x} onClick={() => act(`empire:buy:${t}:${x}`)}>Buy {money(x)}</button>)}
                  {h && <button type="button" className={styles.no} onClick={() => act(`empire:sell:${t}:all`)}>Sell all</button>}
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <section className={styles.panel}>
        <h3><Building2 size={14} /> PROPERTY</h3>
        <p className={styles.hint}>Rental buildings pay rent every day after upkeep, about 9% a year, and change in value with the market. Paid in cash.</p>
        <div className={styles.row}>
          {PROPERTY_KINDS.map((k) => <button key={k} type="button" disabled={cash < PROPERTIES[k].price * 0.9} title={PROPERTIES[k].blurb} onClick={() => act(`empire:property:${k}`)}>{PROPERTIES[k].emoji} {PROPERTIES[k].name} · {money(PROPERTIES[k].price)}</button>)}
        </div>
        {e.properties.length > 0 && (
          <ul className={styles.list}>
            {e.properties.slice(-12).map((p) => (
              <li key={p.id} className={styles.line}>
                <span>{PROPERTIES[p.kind].emoji} {PROPERTIES[p.kind].name}{state.day < p.vacantUntil ? " · empty" : ""}</span>
                <span>{money(p.value)} <small>(paid {money(p.paid)})</small></span>
                <button type="button" onClick={() => act(`empire:sellprop:${p.id}`)}>Sell</button>
              </li>
            ))}
            {e.properties.length > 12 && <li className={styles.hint}>…and {e.properties.length - 12} more.</li>}
          </ul>
        )}
      </section>

      <section className={styles.panel}>
        <h3><Cpu size={14} /> YOUR COMPANY</h3>
        {!v ? (
          <>
            <p className={styles.hint}>Found a technology company for {money(VENTURE_FOUNDING)}. Fund research to give it products, grow its profits, build a powered suit in your own lab, then take it public. Investors want a founder with technology 2, coding 2 or intelligence 3.</p>
            <div className={styles.row}>
              <input className={styles.input} value={company} maxLength={40} placeholder="Company name" onChange={(ev) => setCompany(ev.target.value)} />
              <button type="button" className={styles.yes} disabled={company.trim().length < 3 || cash < VENTURE_FOUNDING} onClick={() => act(`empire:found:${company.trim()}`)}>Found it</button>
            </div>
          </>
        ) : (
          <>
            <ul className={styles.table}>
              <li><span>Profit</span><b>{money(v.profit)} a day</b></li>
              <li><span>Valuation</span><b>{money(ventureValuation(v))}</b></li>
              <li><span>Your stake</span><b>{Math.round(v.stake * 100)}%{v.public ? " · public" : " · private"}</b></li>
            </ul>
            {v.active && <p className={styles.news}><Rocket size={14} /> Working on the {PROJECTS.find((p) => p.id === v.active!.id)!.name}: results in {Math.max(0, v.active.doneDay - state.day)} days ({Math.round(v.active.chance * 100)}% odds).</p>}
            <ul className={styles.list}>
              {PROJECTS.map((p) => {
                const done = v.done.includes(p.id);
                const lock = done ? null : projectLock(state, p);
                return (
                  <li key={p.id} className={styles.line}>
                    <span><b>{done ? "✓ " : ""}{p.name}</b><small className={styles.block}>{p.desc}{p.profit ? ` +${money(p.profit)}/day.` : ""}</small></span>
                    {!done && <button type="button" disabled={!!lock || !!v.active || cash < p.cost} title={lock ?? `${Math.round(projectChance(state, p) * 100)}% odds`} onClick={() => act(`empire:project:${p.id}`)}>{lock ? lock : `Fund · ${money(p.cost)} · ${p.days}d`}</button>}
                  </li>
                );
              })}
            </ul>
            <div className={styles.row}>
              <button type="button" onClick={() => act("empire:cto")}>{v.cto ? "Let your CTO go" : `Hire a CTO · ${money(CTO_WAGE)}/day`}</button>
              {!v.public && <button type="button" className={styles.yes} disabled={ventureValuation(v) < IPO_MIN} onClick={() => act("empire:ipo")}>{ventureValuation(v) < IPO_MIN ? `IPO at ${money(IPO_MIN)}` : "Take it public"}</button>}
              {v.public && <button type="button" disabled={v.stake <= 0.2} onClick={() => act("empire:sellstake")}>Sell 5% of the company</button>}
              {v.suit > 0 && <button type="button" onClick={() => act("empire:suit")}>Service the Mark {v.suit} suit</button>}
            </div>
          </>
        )}
      </section>

      {(offer || e.trust.claimed) && (
        <section className={styles.panel}>
          <h3><Landmark size={14} /> FAMILY TRUST</h3>
          {!e.trust.claimed ? (
            <>
              <p className={styles.hint}>Your family set aside a fortune for you, and shares in {offer!.firm}. It vests at 21.</p>
              <div className={styles.row}><button type="button" className={styles.yes} disabled={state.age < 21} onClick={() => act("empire:trust")}>{state.age < 21 ? "Vests at 21" : "Meet the family lawyer"}</button></div>
            </>
          ) : (
            <>
              <ul className={styles.table}>
                <li><span>Trust fund</span><b>{money(e.trust.value)}</b></li>
                <li><span>{e.trust.firm} shares</span><b>{money(e.trust.family)}</b></li>
              </ul>
              <div className={styles.row}>
                <button type="button" className={styles.yes} onClick={() => act("empire:draw")}>Draw 5% this month</button>
                <button type="button" onClick={() => act("empire:sellfamily")}>Sell 10% of the family shares</button>
              </div>
            </>
          )}
        </section>
      )}

      <section className={styles.panel}>
        <h3><HandHeart size={14} /> GIVE IT AWAY</h3>
        <p className={styles.hint}>Donations raise your reputation and make you happier. {e.given ? `You've given ${money(e.given)} so far.` : ""}</p>
        <div className={styles.row}>
          {[1_000, 50_000, 1_000_000, 100_000_000].map((x) => <button key={x} type="button" disabled={cash < x} onClick={() => act(`empire:give:${x}`)}>Give {money(x)}</button>)}
        </div>
      </section>
    </div>
  );
}
