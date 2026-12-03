import { useEffect, useRef } from "react";
import { Button } from "./Button";
import { getJobs, getInterviewQuestions } from "../helpers/jobsData";
import { getCompany } from "../helpers/companiesData";
import type { GameState } from "../helpers/gameEngine";
import styles from "./InterviewCard.module.css";
import { Glyph } from "./Glyph";

interface InterviewProps {
  state: GameState;
  act: (id: string) => void;
  /** Hide the card without ending the interview. */
  onMinimise: () => void;
}

/** The job interview as a floating card: one question at a time, then the offer. */
export function InterviewCard({ state, act, onMinimise }: InterviewProps) {
  const interview = state.jobInterview;
  const cardRef = useRef<HTMLElement>(null);

  useEffect(() => {
    cardRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onMinimise();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onMinimise]);

  if (!interview) return null;
  const job = getJobs(state.lore).find((j) => j.id === interview.jobId);
  const company = getCompany(interview.companyId);
  if (!job) return null;
  const question = getInterviewQuestions(job.industry)[interview.questionIndex];
  const step = Math.min(3, interview.questionIndex + 1);

  return (
    <div className={styles.backdrop}>
      <section ref={cardRef} tabIndex={-1} className={styles.card} role="dialog" aria-modal="true" aria-label={`Interview for ${job.name}`}>
        <header className={styles.head}>
          <span className={styles.badge} aria-hidden="true"><Glyph e="💼" /></span>
          <div className={styles.title}>
            <span className={styles.kicker}>JOB INTERVIEW</span>
            <h3>{job.name}</h3>
            <p>{company ? company.name : "Local employer"}</p>
          </div>
          <button className={styles.min} onClick={onMinimise} aria-label="Pause interview and hide this card" title="Pause interview">–</button>
        </header>

        <div className={styles.progress}>
          <ol aria-label={`Question ${step} of 3`}>
            {[0, 1, 2].map((i) => (
              <li key={i} className={interview.offerReady || i < interview.questionIndex ? styles.done : i === interview.questionIndex ? styles.now : ""} />
            ))}
          </ol>
          <span>{interview.offerReady ? "Interview complete" : `Question ${step} of 3`} · Score {interview.score}/3</span>
        </div>

        {interview.offerReady ? (
          <div className={styles.body}>
            <div className={styles.offer}>
              <strong>You passed the interview.</strong>
              <p>{interview.score === 3 ? "Perfect score! You'll start with +5 job experience if you accept." : "The company would like to offer you the job."}</p>
            </div>
            <div className={styles.actions}>
              <Button variant="outline" onClick={() => act("jobber:decline")}>Decline</Button>
              <Button onClick={() => act("jobber:accept")}>Accept offer</Button>
            </div>
          </div>
        ) : question ? (
          <div className={styles.body}>
            <p className={styles.prompt}>{question.prompt}</p>
            <div className={styles.options}>
              {question.options.map((option, i) => (
                <button key={i} className={styles.option} onClick={() => act(`jobber:answer:${i}`)}>
                  <span aria-hidden="true">{String.fromCharCode(65 + i)}</span>
                  {option}
                </button>
              ))}
            </div>
            <p className={styles.hint}>Take your time. Pausing keeps your place, and the interview waits for you at Jobber's Office.</p>
          </div>
        ) : null}
      </section>
    </div>
  );
}
