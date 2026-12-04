import { useState } from "react";
import { Button } from "./Button";
import { Badge } from "./Badge";
import { Progress } from "./Progress";
import type { BusinessAction, OwnedBusiness } from "../helpers/businessSystem";
import {
  CAMPAIGN_COST, CAMPAIGN_DAYS, HIRE_COST, MAX_LEVEL, WAGE, dailyCapacity, dailyFixedCosts, expectedDemand, maxStaff,
  isGoodFit, normalizeBusiness, priceLabel, priceRatio, sellBreakdown, stockCapacity, suggestedPrice, upgradeCost,
} from "../helpers/businessSystem";
import styles from "./CompanyDashboard.module.css";
import { Glyph } from "./Glyph";

interface Props {
  business: OwnedBusiness;
  emoji: string;
  skillLevel?: number;
  money: number;
  blocked: boolean;
  onAction: (action: BusinessAction) => void;
  onChangeSupplier: () => void;
  onChangeProduct: () => void;
  onBack: () => void;
}

const fmt = (n: number) => `${n < 0 ? "−" : ""}$${Math.abs(Math.round(n)).toLocaleString()}`;

export function CompanyDashboard({ business, emoji, skillLevel = 0, money, blocked, onAction, onChangeSupplier, onChangeProduct, onBack }: Props) {
  const [confirmSell, setConfirmSell] = useState(false);
  const b = normalizeBusiness(business);
  const closed = b.status === "closed";
  const off = blocked || closed;
  const unit = b.supplier?.unitPrice ?? 0;
  const suggested = suggestedPrice(b);
  const ratio = priceRatio(b);
  const label = priceLabel(ratio);
  const step = Math.max(1, Math.round(suggested * 0.05));
  const fixed = dailyFixedCosts(b);
  const capacity = dailyCapacity(b.staff, b.level);
  const cap = stockCapacity(b.level);
  const room = cap - b.stock;
  const estDemand = expectedDemand(b, skillLevel);
  const sale = sellBreakdown(b);
  const fit = isGoodFit(b.businessType, b.product);
  const estSold = Math.min(estDemand, capacity, b.stock);
  const estProfit = estSold * (b.price - unit) - fixed.total;
  const last = b.ledger[b.ledger.length - 1];
  const week = b.ledger.slice(-7);
  const maxAbs = Math.max(1, ...week.map((r) => Math.abs(r.profit)));
  const walletCash = Math.max(0, b.cash);
  const canPay = (cost: number) => money + walletCash >= cost;
  const restockButtons = [10, 25, 9999].map((qty) => {
    const real = Math.min(qty, room);
    return { qty, real, label: qty === 9999 ? "Fill" : `+${qty}`, cost: real * unit };
  });

  return (
    <section className={styles.dash}>
      <Button size="sm" variant="ghost" className={styles.back} onClick={onBack}><Glyph e="←" /> Your companies</Button>

      <div className={styles.head}>
        <span className={styles.emoji}><Glyph e={emoji} /></span>
        <span className={styles.headBody}>
          <strong>{b.name}</strong>
          <small>{b.businessType} · {b.locationClass} · Level {b.level}</small>
        </span>
        <Badge variant={closed ? "destructive" : "success"}>{closed ? "Closed" : "Operating"}</Badge>
      </div>

      {closed && <p className={styles.alert}>This company closed after five days of unpaid bills. Sell off what's left to recover some money.</p>}
      {!closed && b.cash < 0 && <p className={styles.alert}>Overdrawn by {fmt(-b.cash)}. Deposit money within {Math.max(1, 5 - b.distressDays)} day(s) or the company closes.</p>}
      {!closed && b.stock === 0 && <p className={styles.alert}>Out of stock. Customers can't buy anything until you restock.</p>}

      <div className={styles.tiles}>
        <div className={styles.tile}><small>COMPANY CASH</small><b className={b.cash < 0 ? styles.neg : styles.gold}>{fmt(b.cash)}</b><span>Revenue lands here</span></div>
        <div className={styles.tile}><small>YESTERDAY</small><b className={!last ? "" : last.profit < 0 ? styles.neg : styles.pos}>{last ? fmt(last.profit) : "—"}</b><span>{last ? `${last.sold} sold · Day ${last.day}` : "Trading starts tomorrow"}</span></div>
        <div className={styles.tile}><small>REPUTATION</small><b>{Math.round(b.reputation)}</b><span>Drives customer numbers</span></div>
        <div className={styles.tile}><small>LIFETIME PROFIT</small><b className={b.totalProfit < 0 ? styles.neg : styles.pos}>{fmt(b.totalProfit)}</b><span>{fmt(b.totalRevenue)} revenue</span></div>
      </div>

      {!closed && (
        <div className={styles.forecast}>
          <small>TODAY'S OUTLOOK</small>
          <p>About <b>{estDemand}</b> customers expected · you can serve <b>{Math.min(capacity, b.stock)}</b> · estimated profit <b className={estProfit < 0 ? styles.neg : styles.pos}>{fmt(estProfit)}</b> after {fmt(fixed.total)} daily costs.</p>
        </div>
      )}

      <div className={styles.block}>
        <div className={styles.blockHead}><h4>PRICING</h4><small>Fair price {fmt(suggested)} · cost {fmt(unit)}</small></div>
        <div className={styles.stepper}>
          <Button size="icon-md" variant="outline" disabled={off || b.price <= 1} aria-label="Lower price" onClick={() => onAction({ type: "price", price: b.price - step })}>−</Button>
          <div className={styles.priceBox}><b>{fmt(b.price)}</b><small>per unit · {fmt(b.price - unit)} margin</small></div>
          <Button size="icon-md" variant="outline" disabled={off} aria-label="Raise price" onClick={() => onAction({ type: "price", price: b.price + step })}>+</Button>
        </div>
        <p className={`${styles.tone} ${styles[label.tone]}`}>{label.text}</p>
      </div>

      <div className={styles.block}>
        <div className={styles.blockHead}><h4>STOCK</h4><small>{b.stock} / {cap} units · {b.product || "no product"}{b.product && !fit ? " · off-brief" : ""}</small></div>
        <Progress value={Math.round((b.stock / cap) * 100)} />
        <div className={styles.row3}>
          {restockButtons.map((r) => (
            <Button key={r.label} size="sm" variant="outline" disabled={off || r.real <= 0 || !canPay(r.cost)} onClick={() => onAction({ type: "restock", qty: r.qty })}>
              {r.label}<span className={styles.sub}>{r.real > 0 ? fmt(r.cost) : "full"}</span>
            </Button>
          ))}
        </div>
        <label className={styles.toggle}>
          <input type="checkbox" checked={b.autoRestock} disabled={off} onChange={(e) => onAction({ type: "autorestock", on: e.target.checked })} />
          <span><b>Auto-restock</b> · reorder every night from company cash (never your wallet)</span>
        </label>
        <p className={styles.note}>Manual orders are paid from company cash first, then your wallet.</p>
      </div>

      <div className={styles.block}>
        <div className={styles.blockHead}><h4>TEAM</h4><small>{b.staff} / {maxStaff(b.level)} staff · serves {capacity}/day</small></div>
        <div className={styles.row2}>
          <Button size="sm" variant="outline" disabled={off || b.staff >= maxStaff(b.level) || !canPay(HIRE_COST)} onClick={() => onAction({ type: "hire" })}>Hire<span className={styles.sub}>{fmt(HIRE_COST)} · {fmt(WAGE)}/day</span></Button>
          <Button size="sm" variant="ghost" disabled={off || b.staff <= 0} onClick={() => onAction({ type: "fire" })}>Let one go</Button>
        </div>
        <p className={styles.note}>Daily costs: {fmt(fixed.upkeep)} {b.premisesDeal === "rent" ? "rent" : "upkeep"} + {fmt(fixed.wages)} wages.</p>
      </div>

      <div className={styles.block}>
        <div className={styles.blockHead}><h4>GROWTH</h4><small>Level {b.level} / {MAX_LEVEL}</small></div>
        <div className={styles.row2}>
          <Button size="sm" variant="outline" disabled={off || b.campaignDays > 0 || !canPay(CAMPAIGN_COST)} onClick={() => onAction({ type: "campaign" })}>
            {b.campaignDays > 0 ? `Campaign · ${b.campaignDays}d left` : "Marketing"}<span className={styles.sub}>{b.campaignDays > 0 ? "+30% customers" : `${fmt(CAMPAIGN_COST)} · ${CAMPAIGN_DAYS} days`}</span>
          </Button>
          <Button size="sm" variant="outline" disabled={off || b.level >= MAX_LEVEL || !canPay(upgradeCost(b))} onClick={() => onAction({ type: "upgrade" })}>
            {b.level >= MAX_LEVEL ? "Max level" : "Upgrade"}<span className={styles.sub}>{b.level >= MAX_LEVEL ? "fully built out" : `${fmt(upgradeCost(b))} · +25% demand`}</span>
          </Button>
        </div>
      </div>

      <div className={styles.block}>
        <div className={styles.blockHead}><h4>MONEY</h4><small>Wallet {fmt(money)}</small></div>
        <div className={styles.row3}>
          <Button size="sm" variant="outline" disabled={blocked || b.cash <= 0} onClick={() => onAction({ type: "withdraw" })}>Withdraw<span className={styles.sub}>{fmt(Math.max(0, b.cash))}</span></Button>
          <Button size="sm" variant="outline" disabled={off || money < 100} onClick={() => onAction({ type: "deposit", amount: 100 })}>Deposit<span className={styles.sub}>$100</span></Button>
          <Button size="sm" variant="outline" disabled={off || money < 500} onClick={() => onAction({ type: "deposit", amount: 500 })}>Deposit<span className={styles.sub}>$500</span></Button>
        </div>
      </div>

      <div className={styles.block}>
        <div className={styles.blockHead}><h4>LAST {week.length || 7} DAYS</h4><small>Daily profit</small></div>
        {week.length === 0 ? <p className={styles.note}>No trading history yet. Reports appear after the first full day.</p> : (
          <>
            <div className={styles.bars}>
              {week.map((r) => (
                <div key={r.day} className={styles.barCol} title={`Day ${r.day}: ${fmt(r.profit)}`}>
                  <i className={r.profit >= 0 ? styles.barUp : styles.barDown} style={{ height: `${Math.max(8, (Math.abs(r.profit) / maxAbs) * 100)}%` }} />
                  <small>{r.day}</small>
                </div>
              ))}
            </div>
            <p className={styles.note}>{last?.note}</p>
          </>
        )}
      </div>

      {b.supplier && (
        <div className={styles.block}>
          <div className={styles.blockHead}><h4>SUPPLIER</h4><small>{fmt(unit)} / unit</small></div>
          <p className={styles.note}><b>{b.supplier.name}</b> · quality {b.supplier.quality}/100 · reputation {b.supplier.reputation}/100</p>
          <div className={styles.row2}>
            <Button size="sm" variant="outline" disabled={off} onClick={onChangeSupplier}>Change supplier</Button>
            <Button size="sm" variant="outline" disabled={off} onClick={onChangeProduct}>Change product</Button>
          </div>
        </div>
      )}

      <div className={styles.danger}>
        <div><strong>Sell company</strong><small>Offer {fmt(sale.total)}{sale.property ? ` · premises ${fmt(sale.property)}` : ""} · fit-out {fmt(sale.fitOut)}{sale.stock ? ` · stock ${fmt(sale.stock)}` : ""}{sale.cash ? ` · cash ${fmt(sale.cash)}` : ""}</small></div>
        {confirmSell
          ? <div className={styles.row2}><Button size="sm" variant="ghost" onClick={() => setConfirmSell(false)}>Keep it</Button><Button size="sm" variant="destructive" disabled={blocked} onClick={() => onAction({ type: "sell" })}>Confirm sale</Button></div>
          : <Button size="sm" variant="outline" disabled={blocked} onClick={() => setConfirmSell(true)}>Sell</Button>}
      </div>
    </section>
  );
}
