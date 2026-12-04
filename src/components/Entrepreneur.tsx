import { useMemo, useState } from "react";
import { Button } from "./Button";
import { Badge } from "./Badge";
import { Input } from "./Input";
import { Progress } from "./Progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./Select";
import type { GameState } from "../helpers/gameEngine";
import { BUSINESS_CATEGORIES, CATEGORY_META, MAX_BUSINESSES, PREMISES_META, activateBusiness, applyBusinessAction, calculateBusinessSetupCost, generateBusinessSuppliers, isGoodFit, normalizeBusiness, sellValue, suggestedPrice, validateCompanyName } from "../helpers/businessSystem";
import type { BusinessAction, BusinessCategory, BusinessSupplier, OwnedBusiness, PremisesClass, PremisesDeal } from "../helpers/businessSystem";
import { toast } from "../helpers/toast";
import { CompanyDashboard } from "./CompanyDashboard";
import styles from "./Entrepreneur.module.css";
import { Glyph } from "./Glyph";

interface Props { state: GameState; onChange: (next: GameState, message: string) => void; }
type Step = "list" | "category" | "details" | "premises" | "confirm" | "product" | "suppliers" | "detail";

const CREATE_FLOW = ["Industry", "Details", "Location", "Review"];
const SETUP_FLOW = ["Product", "Distributor"];
const CLASSES: PremisesClass[] = ["Low Class", "Mid Class", "Fancy"];
const SUPPLIER_TAGS = ["Cheapest", "Best value", "Premium"];
const fmt = (n: number) => `$${Math.round(n).toLocaleString()}`;
const emojiFor = (category: BusinessCategory) => CATEGORY_META[category]?.emoji || "🏢";

function Stepper({ labels, current }: { labels: string[]; current: number }) {
  return (
    <ol className={styles.stepper} aria-label="Progress">
      {labels.map((label, i) => (
        <li key={label} className={`${styles.step} ${i < current ? styles.stepDone : ""} ${i === current ? styles.stepActive : ""}`} aria-current={i === current ? "step" : undefined}>
          <span className={styles.stepDot}>{i < current ? <Glyph e="✓" color="currentColor" /> : i + 1}</span>
          <span className={styles.stepLabel}>{label}</span>
        </li>
      ))}
    </ol>
  );
}

function Meter({ label, value }: { label: string; value: number }) {
  return (
    <div className={styles.meterRow}>
      <span>{label}</span>
      <Progress value={value} />
      <b>{value}</b>
    </div>
  );
}

export function Entrepreneur({ state, onChange }: Props) {
  const businesses = state.businesses || [];
  const [step, setStep] = useState<Step>(businesses.length ? "list" : "category");
  const [category, setCategory] = useState<BusinessCategory>("Food & Hospitality");
  const [businessType, setBusinessType] = useState("Restaurant");
  const [name, setName] = useState("");
  const [locationClass, setLocationClass] = useState<PremisesClass>("Low Class");
  const [deal, setDeal] = useState<PremisesDeal>("rent");
  const [activeId, setActiveId] = useState<string | null>(null);
  const [pickedProduct, setPickedProduct] = useState("");

  const active = activeId ? businesses.find((b) => b.id === activeId) : undefined;
  const categoryData = BUSINESS_CATEGORIES.find((c) => c.name === category) || BUSINESS_CATEGORIES[0];
  const costs = useMemo(() => calculateBusinessSetupCost(businessType, locationClass, deal), [businessType, locationClass, deal]);
  const fromCost = useMemo(() => Object.fromEntries(BUSINESS_CATEGORIES.map((c) => [c.name, Math.min(...c.examples.map((x) => calculateBusinessSetupCost(x, "Low Class", "rent").total))])) as Record<BusinessCategory, number>, []);
  const classTotals = useMemo(() => Object.fromEntries(CLASSES.map((c) => [c, calculateBusinessSetupCost(businessType, c, deal).total])) as Record<PremisesClass, number>, [businessType, deal]);
  const rentCost = calculateBusinessSetupCost(businessType, locationClass, "rent").premisesCost;
  const buyCost = calculateBusinessSetupCost(businessType, locationClass, "buy").premisesCost;
  const nameError = name.trim() ? validateCompanyName(name, businesses.map((b) => b.name)) : null;
  const blocked = state.dead || state.hospitalUntil > 0;
  const shortfall = Math.max(0, costs.total - state.money);

  const activeProducts = BUSINESS_CATEGORIES.find((c) => c.name === active?.category)?.products || [];
  const firstFit = active ? activeProducts.find((p) => isGoodFit(active.businessType, p)) : undefined;
  const selectedProduct = pickedProduct || active?.product || firstFit || activeProducts[0] || "";
  const suppliers = active ? generateBusinessSuppliers(active.product, active.id, active.businessType, active.locationClass) : [];
  const [confirmCancel, setConfirmCancel] = useState(false);

  const patchBusiness = (id: string, patch: Partial<OwnedBusiness>, message: string) => {
    onChange({ ...state, businesses: businesses.map((b) => (b.id === id ? { ...b, ...patch } : b)) }, message);
  };

  const handleBusinessAction = (action: BusinessAction) => {
    if (!active) return;
    const result = applyBusinessAction(state.money, active, action);
    if (!result.ok) { toast.error(result.message); return; }
    const nextBusinesses = result.business
      ? businesses.map((b) => b.id === active.id ? result.business! : b)
      : businesses.filter((b) => b.id !== active.id);
    onChange({ ...state, money: result.money, businesses: nextBusinesses }, result.message);
    if (result.message) toast.success(result.message);
    if (!result.business) { setActiveId(null); setConfirmCancel(false); setStep(nextBusinesses.length ? "list" : "category"); }
  };

  const beginNew = () => {
    setName(""); setDeal("rent"); setLocationClass("Low Class"); setPickedProduct("");
    setStep("category");
  };

  const startCompany = () => {
    if (blocked) { toast.error("You can't register a company right now."); return; }
    const error = validateCompanyName(name, businesses.map((b) => b.name));
    if (error) { toast.error(error); return; }
    if (businesses.length >= MAX_BUSINESSES) { toast.error("You've reached the company limit."); return; }
    if (state.money < costs.total) { toast.error(`You need ${fmt(costs.total - state.money)} more.`); return; }
    const id = `company-${state.day}-${Math.floor(state.hour * 2)}-${Math.random().toString(36).slice(2, 8)}`;
    const company: OwnedBusiness = { id, name: name.trim().slice(0, 40), category, businessType, locationClass, premisesDeal: deal, premisesName: costs.premisesName, setupCost: costs.total, startedDay: state.day, product: "", supplier: null, status: "setup" };
    onChange({ ...state, money: state.money - costs.total, businesses: [...businesses, company] }, `${company.name} has been registered. Setup costs: ${fmt(costs.total)}. Choose what the company will sell or produce next.`);
    toast.success(`${company.name} registered`);
    setActiveId(id);
    setPickedProduct(categoryData.products.find((p) => isGoodFit(businessType, p)) || categoryData.products[0] || "");
    setConfirmCancel(false);
    setStep("product");
  };

  const confirmProduct = () => {
    if (!active || !selectedProduct) return;
    const changed = active.status === "operating" && active.product !== selectedProduct;
    if (changed) {
      const b = normalizeBusiness(active);
      const clearance = Math.round(b.stock * (b.supplier?.unitPrice ?? 0) * 0.5);
      patchBusiness(active.id, { product: selectedProduct, supplier: null, status: "setup", stock: 0, cash: b.cash + clearance },
        `${active.name} is switching its main product to ${selectedProduct}.${clearance > 0 ? ` Old stock was cleared out for ${fmt(clearance)}.` : ""} Choose a new distributor to reopen.`);
    } else if (active.product !== selectedProduct) {
      patchBusiness(active.id, { product: selectedProduct }, "");
    }
    setStep("suppliers");
  };

  const selectSupplier = (supplier: BusinessSupplier) => {
    if (!active) return;
    const switching = active.status === "operating";
    // A brand-new company (never traded, never had a supplier) gets its starter stock, even if the game was reloaded mid-setup.
    const brandNew = active.status === "setup" && !active.supplier && !(active.ledger?.length) && !active.totalRevenue && !active.cash;
    const updated: OwnedBusiness = brandNew
      ? activateBusiness(active, supplier, state.day)
      : { ...normalizeBusiness({ ...active, supplier }), supplier, status: "operating", price: suggestedPrice({ supplier }) };
    patchBusiness(active.id, updated, switching
      ? `${active.name} switched its ${active.product} supplier to ${supplier.name}. Prices were reset to the fair market level.`
      : `${active.name} signed ${supplier.name} for ${active.product} and received a starter stock. Trading begins tomorrow: set your price, hire staff and restock.`);
    toast.success(switching ? `Now buying from ${supplier.name}` : `${active.name} is open for business`);
    setStep("detail");
  };

  const openCompany = (b: OwnedBusiness) => {
    setActiveId(b.id);
    setPickedProduct(b.product);
    setConfirmCancel(false);
    setStep(b.status === "setup" ? (b.product ? "suppliers" : "product") : "detail");
  };

  const showHero = step === "list" || step === "category";

  return (
    <div className={styles.wrap}>
      <div className={styles.hero}>
        <span className={styles.heroIcon}><Glyph e="🏢" /></span>
        <div className={styles.heroText}>
          <h3>ENTREPRENEUR</h3>
          <p>{showHero ? "Build a company. Make it yours." : active ? active.name : "Starting a new company"}</p>
        </div>
        <div className={styles.cash}><small>CASH</small><b>{fmt(state.money)}</b></div>
      </div>

      {blocked && <p className={styles.warning}>{state.dead ? "This life has ended." : "You're in hospital. Business matters can wait until you're discharged."}</p>}

      {step === "list" && (
        <section className={styles.panel}>
          <div className={styles.rowBetween}>
            <h4 className={styles.title}>YOUR COMPANIES</h4>
            <Badge variant="secondary">{businesses.length}/{MAX_BUSINESSES}</Badge>
          </div>
          <div className={styles.stack}>
            {businesses.map((b) => (
              <button key={b.id} className={styles.companyCard} onClick={() => openCompany(b)}>
                <span className={styles.companyEmoji}><Glyph e={emojiFor(b.category)} /></span>
                <span className={styles.companyBody}>
                  <strong>{b.name}</strong>
                  <small>{b.businessType} · {b.locationClass}</small>
                </span>
                <Badge variant={b.status === "operating" ? "success" : b.status === "closed" ? "destructive" : "warning"}>{b.status === "operating" ? "Operating" : b.status === "closed" ? "Closed" : "Finish setup"}</Badge>
                <span className={styles.chevron}>›</span>
              </button>
            ))}
          </div>
          <Button disabled={blocked || businesses.length >= MAX_BUSINESSES} onClick={beginNew}>{businesses.length >= MAX_BUSINESSES ? "Company limit reached" : "＋ Start another business"}</Button>
        </section>
      )}

      {step === "category" && (
        <section className={styles.panel}>
          {businesses.length > 0 && <Button size="sm" variant="ghost" className={styles.back} onClick={() => setStep("list")}><Glyph e="←" /> Your companies</Button>}
          <Stepper labels={CREATE_FLOW} current={0} />
          <h4 className={styles.title}>{businesses.length ? "START ANOTHER BUSINESS" : "START YOUR FIRST BUSINESS"}</h4>
          <p className={styles.hint}>Choose an industry. You'll pick the exact business next.</p>
          <div className={styles.stack}>
            {BUSINESS_CATEGORIES.map((item) => (
              <button key={item.name} className={styles.catCard} onClick={() => { setCategory(item.name); setBusinessType(item.examples[0]); setStep("details"); }}>
                <span className={styles.catEmoji}><Glyph e={CATEGORY_META[item.name].emoji} /></span>
                <span className={styles.catBody}>
                  <strong>{item.name}</strong>
                  <small>{CATEGORY_META[item.name].blurb}</small>
                  <span className={styles.chips}>{item.examples.slice(0, 3).map((x) => <i key={x} className={styles.chip}>{x}</i>)}</span>
                </span>
                <span className={styles.catFrom}><small>from</small><b>{fmt(fromCost[item.name])}</b></span>
              </button>
            ))}
          </div>
        </section>
      )}

      {step === "details" && (
        <section className={styles.panel}>
          <Button size="sm" variant="ghost" className={styles.back} onClick={() => setStep("category")}><Glyph e="←" /> Industries</Button>
          <Stepper labels={CREATE_FLOW} current={1} />
          <h4 className={styles.title}><Glyph e={CATEGORY_META[category].emoji} /> {category}</h4>
          <div className={styles.field}>
            <label className={styles.label}>What are you starting?</label>
            <Select value={businessType} onValueChange={setBusinessType}>
              <SelectTrigger><SelectValue placeholder="Choose a business" /></SelectTrigger>
              <SelectContent>
                {categoryData.examples.map((x) => <SelectItem key={x} value={x}>{x} · from {fmt(calculateBusinessSetupCost(x, "Low Class", "rent").total)}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className={styles.field}>
            <div className={styles.rowBetween}><label className={styles.label}>Company name</label><small className={styles.counter}>{name.length}/40</small></div>
            <Input value={name} maxLength={40} placeholder="e.g. Neon Rose Bakery" onChange={(e) => setName(e.target.value)} aria-invalid={!!nameError} />
            {nameError && <p className={styles.error}>{nameError}</p>}
          </div>
          <Button disabled={!name.trim() || !!nameError} onClick={() => setStep("premises")}>Continue</Button>
        </section>
      )}

      {step === "premises" && (
        <section className={styles.panel}>
          <Button size="sm" variant="ghost" className={styles.back} onClick={() => setStep("details")}><Glyph e="←" /> Company details</Button>
          <Stepper labels={CREATE_FLOW} current={2} />
          <h4 className={styles.title}>Where will {name.trim() || "it"} trade?</h4>
          <p className={styles.hint}>Location class affects rent, purchase price and the customers you can attract.</p>
          <div className={styles.stack}>
            {CLASSES.map((c) => (
              <button key={c} aria-pressed={locationClass === c} className={`${styles.choice} ${locationClass === c ? styles.choiceOn : ""}`} onClick={() => setLocationClass(c)}>
                <span className={styles.choiceEmoji}><Glyph e={PREMISES_META[c].emoji} /></span>
                <span className={styles.choiceBody}><strong>{c}</strong><small>{PREMISES_META[c].blurb}</small></span>
                <span className={styles.choicePrice}><small>est. total</small><b>{fmt(classTotals[c])}</b></span>
              </button>
            ))}
          </div>
          <label className={styles.label}>Premises</label>
          <div className={styles.grid2}>
            <button aria-pressed={deal === "rent"} className={`${styles.choice} ${styles.choiceCol} ${deal === "rent" ? styles.choiceOn : ""}`} onClick={() => setDeal("rent")}>
              <strong><Glyph e="🔑" /> Rent space</strong><small>Two months upfront, then daily rent</small><b>{fmt(rentCost)}</b>
            </button>
            <button aria-pressed={deal === "buy"} className={`${styles.choice} ${styles.choiceCol} ${deal === "buy" ? styles.choiceOn : ""}`} onClick={() => setDeal("buy")}>
              <strong><Glyph e="🏷️" /> Buy space</strong><small>Tiny upkeep · sells back for 85%</small><b>{fmt(buyCost)}</b>
            </button>
          </div>
          <Button onClick={() => setStep("confirm")}>Review setup cost</Button>
        </section>
      )}

      {step === "confirm" && (
        <section className={styles.panel}>
          <Button size="sm" variant="ghost" className={styles.back} onClick={() => setStep("premises")}><Glyph e="←" /> Edit location</Button>
          <Stepper labels={CREATE_FLOW} current={3} />
          <div className={styles.summary}>
            <span className={styles.companyEmoji}><Glyph e={emojiFor(category)} /></span>
            <span className={styles.companyBody}><strong>{name.trim()}</strong><small>{businessType} · {locationClass} · {deal === "rent" ? "Rented" : "Owned"} {costs.premisesName.toLowerCase()}</small></span>
          </div>
          <div className={styles.costs}>
            <div className={styles.costRow}><span><Glyph e="🏬" /> Premises · {deal === "rent" ? "2 months rent" : "purchase"}</span><b>{fmt(costs.premisesCost)}</b></div>
            <div className={styles.costRow}><span><Glyph e="⚙️" /> Business setup</span><b>{fmt(costs.setup)}</b></div>
            <div className={styles.costRow}><span><Glyph e="📄" /> Registration</span><b>{fmt(costs.registration)}</b></div>
            <div className={styles.costRow}><span><Glyph e="🪑" /> Furnishing & equipment</span><b>{fmt(costs.furnishing)}</b></div>
            <div className={styles.totalRow}><span>TOTAL STARTUP COST</span><b>{fmt(costs.total)}</b></div>
          </div>
          <div className={styles.afford}>
            <div className={styles.rowBetween}><span>Your cash</span><b>{fmt(state.money)}</b></div>
            <Progress value={Math.min(100, Math.round((state.money / Math.max(1, costs.total)) * 100))} />
            {shortfall > 0
              ? <p className={styles.error}>You need {fmt(shortfall)} more. Try a cheaper location or renting.</p>
              : <p className={styles.hint}>Cash after setup: <b>{fmt(state.money - costs.total)}</b></p>}
          </div>
          <Button disabled={blocked || shortfall > 0} onClick={startCompany}>Start company · {fmt(costs.total)}</Button>
        </section>
      )}

      {step === "product" && active && (
        <section className={styles.panel}>
          <Stepper labels={SETUP_FLOW} current={0} />
          <h4 className={styles.title}>What will {active.name} sell?</h4>
          <p className={styles.hint}>Choose the main product your company will source. Products that suit a {active.businessType.toLowerCase()} draw more customers.</p>
          <div className={styles.grid2}>
            {activeProducts.map((p) => (
              <button key={p} aria-pressed={selectedProduct === p} className={`${styles.choice} ${styles.choiceCol} ${selectedProduct === p ? styles.choiceOn : ""}`} onClick={() => setPickedProduct(p)}>
                <strong>{p}</strong>
                <small>{isGoodFit(active.businessType, p) ? `★ Best fit for a ${active.businessType.toLowerCase()}` : "Off-brief · fewer customers"}</small>
              </button>
            ))}
          </div>
          <Button disabled={!selectedProduct} onClick={confirmProduct}>Find distributors</Button>
          {active.status === "setup" && (
            <div className={styles.cancelBox}>
              {confirmCancel
                ? <><span>Close {active.name} and recover {fmt(sellValue(normalizeBusiness(active)))}?</span><div className={styles.rowBetween}><Button size="sm" variant="ghost" onClick={() => setConfirmCancel(false)}>Keep it</Button><Button size="sm" variant="destructive" disabled={blocked} onClick={() => handleBusinessAction({ type: "sell" })}>Close company</Button></div></>
                : <Button size="sm" variant="ghost" onClick={() => setConfirmCancel(true)}>Changed your mind? Close this company</Button>}
            </div>
          )}
        </section>
      )}

      {step === "suppliers" && active && (
        <section className={styles.panel}>
          <Button size="sm" variant="ghost" className={styles.back} onClick={() => setStep(active.status === "operating" ? "detail" : "product")}><Glyph e="←" /> {active.status === "operating" ? "Back to company" : "Change product"}</Button>
          <Stepper labels={SETUP_FLOW} current={1} />
          <h4 className={styles.title}>Choose a distributor</h4>
          <p className={styles.hint}>Suppliers for {active.product}. Lower prices may mean lower quality.</p>
          <div className={styles.stack}>
            {suppliers.map((s, i) => (
              <button key={s.id} className={`${styles.supplier} ${active.supplier?.name === s.name ? styles.choiceOn : ""}`} onClick={() => selectSupplier(s)}>
                <div className={styles.rowBetween}>
                  <strong>{s.name}</strong>
                  <i className={styles.tag}>{SUPPLIER_TAGS[i] || "Option"}</i>
                </div>
                <div className={styles.price}>{fmt(s.unitPrice)} <small>/ unit</small></div>
                <Meter label="Quality" value={s.quality} />
                <Meter label="Reputation" value={s.reputation} />
                <span className={styles.cta}>{active.supplier?.name === s.name ? "Current supplier" : <>Choose supplier <Glyph e="→" /></>}</span>
              </button>
            ))}
          </div>
          {active.status === "setup" && (
            <div className={styles.cancelBox}>
              {confirmCancel
                ? <><span>Close {active.name} and recover {fmt(sellValue(normalizeBusiness(active)))}?</span><div className={styles.rowBetween}><Button size="sm" variant="ghost" onClick={() => setConfirmCancel(false)}>Keep it</Button><Button size="sm" variant="destructive" disabled={blocked} onClick={() => handleBusinessAction({ type: "sell" })}>Close company</Button></div></>
                : <Button size="sm" variant="ghost" onClick={() => setConfirmCancel(true)}>Changed your mind? Close this company</Button>}
            </div>
          )}
        </section>
      )}

      {step === "detail" && active && (
        <CompanyDashboard
          business={active}
          emoji={emojiFor(active.category)}
          skillLevel={state.skills?.business?.level || 0}
          money={state.money}
          blocked={blocked}
          onAction={handleBusinessAction}
          onChangeSupplier={() => setStep("suppliers")}
          onChangeProduct={() => { setPickedProduct(active.product); setStep("product"); }}
          onBack={() => setStep("list")}
        />
      )}
    </div>
  );
}
