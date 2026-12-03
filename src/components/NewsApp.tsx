import { useMemo, useState } from "react";
import { Briefcase, ChevronLeft, Clapperboard, Clock, Flame, Landmark, MapPin, Radio, ShieldAlert, ShieldCheck, Siren, Sparkles, Trophy, Zap } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { GameState } from "../helpers/gameEngine";
import { NEWS_OUTLETS, formatNewsDate } from "../helpers/newsSystem";
import type { NewsArticle, NewsCategory, NewsOutlet } from "../helpers/newsSystem";
import styles from "./NewsApp.module.css";

const CATEGORIES: { id: NewsCategory; Icon: LucideIcon }[] = [
  { id: "Top Stories", Icon: Flame },
  { id: "Politics", Icon: Landmark },
  { id: "Business", Icon: Briefcase },
  { id: "Crime", Icon: Siren },
  { id: "Sports", Icon: Trophy },
  { id: "Entertainment", Icon: Clapperboard },
  { id: "Superheroes", Icon: Zap },
  { id: "Other", Icon: Sparkles },
];

const OUTLET_COLORS = ["#d4152e", "#1f6feb", "#8b4dff", "#0e9f6e", "#e2780c", "#d6336c", "#0891b2", "#4b5563"];
const outletOf = (id: string): NewsOutlet => NEWS_OUTLETS.find((o) => o.id === id) || NEWS_OUTLETS[0];
const outletColor = (id: string) => OUTLET_COLORS[Math.max(0, NEWS_OUTLETS.findIndex((o) => o.id === id)) % OUTLET_COLORS.length];
const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();

function OutletMark({ outlet, size = 34 }: { outlet: NewsOutlet; size?: number }) {
  return (
    <span className={styles.mark} style={{ width: size, height: size, background: outletColor(outlet.id), fontSize: size * 0.36 }} aria-hidden="true">
      {initials(outlet.name)}
    </span>
  );
}

function Trust({ outlet }: { outlet: NewsOutlet }) {
  const filled = Math.max(1, Math.round(outlet.reliability / 20));
  const tone = outlet.reliability >= 85 ? styles.trustHigh : outlet.reliability >= 65 ? styles.trustMid : styles.trustLow;
  return (
    <span className={`${styles.trust} ${tone}`} title={`Reliability ${outlet.reliability} out of 100`} aria-label={`Reliability ${outlet.reliability} out of 100`}>
      {Array.from({ length: 5 }, (_, i) => <i key={i} className={i < filled ? styles.pipOn : ""} />)}
    </span>
  );
}

function Status({ item }: { item: NewsArticle }) {
  return item.verified ? (
    <span className={styles.verified}><ShieldCheck size={12} /> Confirmed</span>
  ) : (
    <span className={styles.unconfirmed}><ShieldAlert size={12} /> Unconfirmed</span>
  );
}

function ArticleCard({ item, onOpen }: { item: NewsArticle; onOpen: (id: string) => void }) {
  const outlet = outletOf(item.outletId);
  return (
    <button className={styles.card} onClick={() => onOpen(item.id)}>
      <OutletMark outlet={outlet} />
      <span className={styles.cardBody}>
        <span className={styles.cardMeta}><b>{outlet.name}</b><small>{formatNewsDate(item.day, item.hour)}</small></span>
        <strong>{item.headline}</strong>
        <span className={styles.cardSub}>{item.summary}</span>
        <span className={styles.cardFoot}><span className={styles.tag}>{item.category}</span><Status item={item} /></span>
      </span>
    </button>
  );
}

function Reader({ item, articles, onBack, onOpen }: { item: NewsArticle; articles: NewsArticle[]; onBack: () => void; onOpen: (id: string) => void }) {
  const outlet = outletOf(item.outletId);
  const paragraphs = item.body.split(/\n+/).filter((p) => p.trim());
  const more = articles.filter((a) => a.outletId === item.outletId && a.id !== item.id).slice(0, 3);
  const weak = outlet.reliability < 65;
  return (
    <div className={styles.reader}>
      <header className={styles.readerBar}>
        <button className={styles.back} onClick={onBack}><ChevronLeft size={17} /> Back</button>
        <span className={styles.tag}>{item.category}</span>
      </header>
      <article className={styles.paper}>
        <h2>{item.headline}</h2>
        <div className={styles.byline}>
          <OutletMark outlet={outlet} size={40} />
          <div>
            <strong>{outlet.name}</strong>
            <span><Clock size={11} /> {formatNewsDate(item.day, item.hour)}{item.location ? <> · <MapPin size={11} /> {item.location}</> : null}</span>
          </div>
        </div>
        <div className={styles.badges}><Status item={item} /><span className={styles.trustRow}>Reliability <Trust outlet={outlet} /> {outlet.reliability}/100</span></div>
        {weak && <p className={styles.warn}>{outlet.name} has a mixed track record. Treat this story with caution.</p>}
        <p className={styles.lede}>{item.summary}</p>
        {paragraphs.map((p, i) => <p key={i}>{p}</p>)}
        <p className={styles.voice}>{outlet.name}: {outlet.voice}</p>
      </article>
      {more.length > 0 && (
        <section className={styles.more}>
          <h3>More from {outlet.name}</h3>
          {more.map((a) => <button key={a.id} onClick={() => onOpen(a.id)}><strong>{a.headline}</strong><small>{formatNewsDate(a.day, a.hour)}</small></button>)}
        </section>
      )}
    </div>
  );
}

/** Hyperton News: a newsroom-style feed, a sources guide, and a full article reader. */
export function NewsApp({ state, onHome }: { state: GameState; onHome: () => void }) {
  const [tab, setTab] = useState<"latest" | "sources">("latest");
  const [category, setCategory] = useState<NewsCategory>("Top Stories");
  const [source, setSource] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);

  const articles = useMemo(() => [...(state.newsArticles || [])].sort((a, b) => b.day - a.day || b.hour - a.hour), [state.newsArticles]);
  const pool = category === "Top Stories" ? articles.filter((x) => ["Top Stories", "Superheroes", "Politics", "Business"].includes(x.category)) : articles.filter((x) => x.category === category);
  const visible = pool.filter((x) => !source || x.outletId === source).slice(0, 40);
  const open = openId ? articles.find((a) => a.id === openId) || null : null;
  const breaking = articles[0];

  if (open) {
    return (
      <div className={styles.app}>
        <Reader item={open} articles={articles} onBack={() => setOpenId(null)} onOpen={setOpenId} />
      </div>
    );
  }

  const [feature, ...rest] = visible;
  const featureOutlet = feature ? outletOf(feature.outletId) : null;

  return (
    <div className={styles.app}>
      <header className={styles.masthead}>
        <button className={styles.backIcon} onClick={onHome} aria-label="Back to home screen"><ChevronLeft size={18} /></button>
        <div className={styles.logo}>
          <span aria-hidden="true">H</span>
          <div><strong>HYPERTON NEWS</strong><small>Day {state.day} · {String(Math.floor(state.hour)).padStart(2, "0")}:00</small></div>
        </div>
        <span className={styles.live}><i /> LIVE</span>
      </header>

      {breaking && (
        <div className={styles.ticker} aria-label={`Breaking: ${breaking.headline}`}>
          <span><Radio size={12} /> BREAKING</span>
          <div><p>{breaking.headline} · {outletOf(breaking.outletId).name}</p></div>
        </div>
      )}

      {tab === "latest" && (
        <nav className={styles.chips} aria-label="Categories">
          {CATEGORIES.map(({ id, Icon }) => (
            <button key={id} className={category === id ? styles.chipOn : styles.chip} onClick={() => setCategory(id)}><Icon size={13} /> {id}</button>
          ))}
        </nav>
      )}

      <div className={styles.body}>
        {tab === "latest" ? (
          <>
            {source && (
              <p className={styles.filter}>Showing only <b>{outletOf(source).name}</b> <button onClick={() => setSource(null)}>Clear</button></p>
            )}
            {feature && featureOutlet ? (
              <>
                <button className={styles.feature} onClick={() => setOpenId(feature.id)}>
                  <span className={styles.featureTag}>{feature.category.toUpperCase()}</span>
                  <strong>{feature.headline}</strong>
                  <span className={styles.featureSub}>{feature.summary}</span>
                  <span className={styles.featureFoot}>
                    <OutletMark outlet={featureOutlet} size={26} />
                    <b>{featureOutlet.name}</b>
                    <small>{formatNewsDate(feature.day, feature.hour)}</small>
                    <Status item={feature} />
                  </span>
                </button>
                {rest.map((item) => <ArticleCard key={item.id} item={item} onOpen={setOpenId} />)}
              </>
            ) : (
              <div className={styles.empty}><b>No headlines here yet</b><span>New stories arrive as each day passes in Hyperton.</span></div>
            )}
          </>
        ) : (
          <>
            <p className={styles.intro}>Not every outlet is equally reliable. Tap one to read only its stories.</p>
            {NEWS_OUTLETS.map((o) => (
              <button key={o.id} className={styles.outlet} onClick={() => { setSource(o.id); setCategory("Top Stories"); setTab("latest"); }}>
                <OutletMark outlet={o} size={42} />
                <span className={styles.outletBody}>
                  <strong>{o.name}</strong>
                  <small>{o.voice}</small>
                  <span className={styles.trustRow}><Trust outlet={o} /> {o.reliability}/100 reliable</span>
                </span>
              </button>
            ))}
          </>
        )}
      </div>

      <nav className={styles.tabbar} aria-label="News sections">
        <button className={tab === "latest" ? styles.tabOn : styles.tab} onClick={() => setTab("latest")}><Flame size={18} /><span>Latest</span></button>
        <button className={tab === "sources" ? styles.tabOn : styles.tab} onClick={() => setTab("sources")}><Radio size={18} /><span>Sources</span></button>
      </nav>
    </div>
  );
}
