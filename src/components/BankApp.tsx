import { useState } from "react";
import { ChevronLeft, Home, Landmark, PiggyBank, Receipt, ShieldCheck, Stethoscope, Wallet, ArrowDownToLine, ArrowUpFromLine, CreditCard, CircleDollarSign } from "lucide-react";
import { AppLogo } from "./AppIcons";
import type { GameState } from "../helpers/gameEngine";
import styles from "./BankApp.module.css";

const money = (n: number) => `$${Math.round(n).toLocaleString()}`;

interface BankProps {
  state: GameState;
  onHome: () => void;
  act: (id: string) => void;
}

type Tab = "overview" | "transfer" | "credit";

export function BankApp({ state, onHome, act }: BankProps) {
  const [tab, setTab] = useState<Tab>("overview");
  const [amount, setAmount] = useState("100");
  const [notice, setNotice] = useState("");
  const numericAmount = Math.max(0, Math.floor(Number(amount) || 0));
  const owed = state.loan + state.rentArrears + state.medicalDebt;
  const net = state.money + state.savings - owed;
  const debts = [
    { key: "loan", label: "Bank loan", note: state.loanOverdueDays > 0 ? `Overdue by ${state.loanOverdueDays} day(s)` : state.loanDueDay > 0 ? `Due by Day ${state.loanDueDay}` : "Personal credit", Icon: Landmark, value: state.loan, action: "repay" },
    { key: "rent", label: "Rent arrears", note: "Outstanding housing costs", Icon: Home, value: state.rentArrears, action: "rent" },
    { key: "medical", label: "Medical debt", note: "Hospital bills", Icon: Stethoscope, value: state.medicalDebt, action: "medical" },
  ].filter((d) => d.value > 0);
  const run = (action: string, value: number | "all") => {
    if (value !== "all" && (!Number.isFinite(value) || value <= 0)) {
      setNotice("Enter an amount greater than zero.");
      return;
    }
    act(`mobilebank:${action}:${value}`);
    setNotice("Banking request submitted. Check your updated balance.");
  };

  return (
    <div className={styles.app}>
      <header className={styles.header}>
        <button className={styles.back} onClick={onHome} aria-label="Back to home screen"><ChevronLeft size={18} /></button>
        <div className={styles.brand}><AppLogo id="bank" size={26} /><strong>Hyperton Bank</strong></div>
        <span className={styles.secure}><ShieldCheck size={13} /> Secure</span>
      </header>
      <div className={styles.body}>
        <section className={styles.balance}>
          <small>Total available balance</small>
          <strong>{money(state.money + state.savings)}</strong>
          <div className={styles.split}>
            <span><Wallet size={13} /> Cash {money(state.money)}</span>
            <span><PiggyBank size={13} /> Savings {money(state.savings)}</span>
          </div>
        </section>
        <nav className={styles.tabs} aria-label="Bank sections">
          <button className={tab === "overview" ? styles.activeTab : ""} onClick={() => setTab("overview")}>Overview</button>
          <button className={tab === "transfer" ? styles.activeTab : ""} onClick={() => setTab("transfer")}>Move money</button>
          <button className={tab === "credit" ? styles.activeTab : ""} onClick={() => setTab("credit")}>Credit & debt</button>
        </nav>
        {notice && <p className={styles.notice} role="status">{notice}</p>}
        {tab === "overview" && <>
          <div className={styles.sectionHead}><h3>Accounts</h3></div>
          <section className={styles.list}>
            <div className={styles.item}><span className={styles.tile}><Wallet size={18} /></span><span className={styles.text}><strong>Everyday account</strong><small>Available cash for daily spending</small></span><b>{money(state.money)}</b></div>
            <div className={styles.item}><span className={styles.tile}><PiggyBank size={18} /></span><span className={styles.text}><strong>Savings account</strong><small>Earns interest through the game’s daily savings system</small></span><b>{money(state.savings)}</b></div>
          </section>
          <div className={styles.quickActions}>
            <button onClick={() => setTab("transfer")}><ArrowDownToLine size={17} /> Deposit / withdraw</button>
            <button onClick={() => setTab("credit")}><CircleDollarSign size={17} /> Loans & repayments</button>
          </div>
          <div className={styles.sectionHead}><h3>Outstanding payments</h3></div>
          {debts.length === 0 ? <p className={styles.clear}>You have no outstanding debts.</p> : <section className={styles.list}>{debts.map(({ key, label, note, Icon, value }) => <div className={`${styles.item} ${styles.debt}`} key={key}><span className={styles.tile}><Icon size={18} /></span><span className={styles.text}><strong>{label}</strong><small>{note}</small></span><b>{money(value)}</b></div>)}</section>}
          <section className={styles.net}><Receipt size={16} /><span>Net worth</span><strong className={net < 0 ? styles.negative : ""}>{net < 0 ? "−" : ""}{money(Math.abs(net))}</strong></section>
        </>}
        {tab === "transfer" && <>
          <div className={styles.sectionHead}><h3>Move money between accounts</h3></div>
          <section className={styles.actionCard}>
            <label htmlFor="bank-amount">Amount</label>
            <div className={styles.amountInput}><span>$</span><input id="bank-amount" type="number" min="1" step="1" value={amount} onChange={(e) => setAmount(e.target.value)} /></div>
            <small>Cash available: {money(state.money)} · Savings: {money(state.savings)}</small>
            <div className={styles.actionButtons}>
              <button disabled={numericAmount <= 0 || numericAmount > state.money} onClick={() => run("deposit", numericAmount)}><ArrowDownToLine size={16} /> Deposit to savings</button>
              <button disabled={numericAmount <= 0 || numericAmount > state.savings} onClick={() => run("withdraw", numericAmount)}><ArrowUpFromLine size={16} /> Withdraw to cash</button>
            </div>
            <button className={styles.textAction} onClick={() => run("deposit", "all")} disabled={state.money <= 0}>Deposit all available cash</button>
            <button className={styles.textAction} onClick={() => run("withdraw", "all")} disabled={state.savings <= 0}>Withdraw all savings</button>
          </section>
          <p className={styles.fine}>Mobile transfers between your own accounts are available anytime and do not advance the game clock.</p>
        </>}
        {tab === "credit" && <>
          <div className={styles.sectionHead}><h3>Personal credit</h3></div>
          <section className={styles.actionCard}>
            <div className={styles.creditMetric}><span>Current loan</span><strong>{money(state.loan)}</strong></div>
            <div className={styles.creditMetric}><span>Available credit</span><strong>{money(Math.max(0, 300 + state.lore.tierIndex * 700 + state.reputation * 10 - state.loan))}</strong></div>
            <div className={styles.creditMetric}><span>Loan due</span><strong>{state.loan > 0 ? `Day ${state.loanDueDay}` : "—"}</strong></div>
            <label htmlFor="loan-amount">Loan or repayment amount</label>
            <div className={styles.amountInput}><span>$</span><input id="loan-amount" type="number" min="1" step="1" value={amount} onChange={(e) => setAmount(e.target.value)} /></div>
            <div className={styles.actionButtons}>
              <button disabled={numericAmount <= 0 || numericAmount > Math.max(0, 300 + state.lore.tierIndex * 700 + state.reputation * 10 - state.loan) || state.loanOverdueDays > 0} onClick={() => run("loan", numericAmount)}><CreditCard size={16} /> Apply for loan</button>
              <button disabled={numericAmount <= 0 || numericAmount > state.loan || numericAmount > state.money} onClick={() => run("repay", numericAmount)}>Repay loan</button>
            </div>
            <small>Loans carry 1.5% daily interest and are due after seven in-game days. Overdue loans restrict new borrowing.</small>
          </section>
          <div className={styles.sectionHead}><h3>Other outstanding bills</h3></div>
          {debts.filter((d) => d.key !== "loan").length === 0 ? <p className={styles.clear}>No rent or medical debt outstanding.</p> : <section className={styles.list}>{debts.filter((d) => d.key !== "loan").map((d) => <div className={styles.debtPayment} key={d.key}><div><strong>{d.label}</strong><small>{money(d.value)} outstanding</small></div><button disabled={state.money <= 0} onClick={() => run(d.action, Math.min(state.money, d.value))}>Pay {money(Math.min(state.money, d.value))}</button></div>)}</section>}
        </>}
      </div>
    </div>
  );
}
