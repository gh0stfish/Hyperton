import { ChevronLeft, Clock, MapPin, ShoppingBag } from "lucide-react";
import { AppLogo } from "./AppIcons";
import { DELIVERY_MEALS, totalHours } from "../helpers/gameEngine";
import type { GameState } from "../helpers/gameEngine";
import styles from "./FoodApp.module.css";
import { Glyph } from "./Glyph";

const FEE = 8;

interface FoodProps {
  state: GameState;
  act: (id: string) => void;
  onHome: () => void;
}

/** Food delivery: order a meal from your phone and it arrives when you're home. */
export function FoodApp({ state, act, onHome }: FoodProps) {
  const pending = state.pendingDelivery;
  const hoursLeft = pending ? Math.max(0, pending.dueAt - totalHours(state)) : 0;

  return (
    <div className={styles.app}>
      <header className={styles.header}>
        <button className={styles.back} onClick={onHome} aria-label="Back to home screen"><ChevronLeft size={18} /></button>
        <div className={styles.brand}>
          <AppLogo id="delivery" size={26} />
          <strong>Hyperton Eats</strong>
        </div>
        <span />
      </header>

      <div className={styles.body}>
        <section className={styles.deliverTo}>
          <MapPin size={15} />
          <div>
            <small>Deliver to</small>
            <strong>Your apartment</strong>
          </div>
        </section>

        {pending ? (
          <section className={styles.track}>
            <div className={styles.trackHead}>
              <span aria-hidden="true"><Glyph e={pending.item.emoji} /></span>
              <div>
                <strong>{pending.item.name}</strong>
                <small>{hoursLeft > 0 ? `Arriving in about ${hoursLeft} hour${hoursLeft === 1 ? "" : "s"}` : "Your driver is here"}</small>
              </div>
            </div>
            <ol className={styles.steps} aria-label="Order progress">
              <li className={styles.done}><i /> Order placed</li>
              <li className={styles.done}><i /> Preparing</li>
              <li className={hoursLeft === 0 ? styles.done : styles.now}><i /> On the way</li>
              <li><i /> Delivered</li>
            </ol>
            <p className={styles.note}>The delivery is handed over when you're back at your apartment.</p>
          </section>
        ) : (
          <>
            <div className={styles.sectionHead}>
              <h3>Popular near you</h3>
              <small>${FEE} delivery fee</small>
            </div>
            <ul className={styles.list}>
              {DELIVERY_MEALS.map((meal) => {
                const total = meal.price + FEE;
                const short = state.money < total;
                return (
                  <li key={meal.id} className={styles.card}>
                    <span className={styles.photo} aria-hidden="true"><Glyph e={meal.emoji} /></span>
                    <div className={styles.info}>
                      <strong>{meal.name}</strong>
                      <small>{meal.desc}</small>
                      <span className={styles.meta}><Clock size={11} /> About 1 hour</span>
                    </div>
                    <div className={styles.buy}>
                      <b>${total}</b>
                      <button disabled={short} onClick={() => act(`delivery:order:${meal.id}`)}>
                        <ShoppingBag size={13} /> {short ? "Need more" : "Order"}
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
            <p className={styles.note}>Price shown includes the ${FEE} delivery fee. You pay once, when you order.</p>
          </>
        )}
      </div>
    </div>
  );
}
