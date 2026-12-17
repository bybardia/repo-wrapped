import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import type { RepoWrapped } from "../types";
import "./StoryPlayer.css";

const STORY_DURATION = 5000;
const ACCENTS = [
  "#ff5c8a",
  "#b4f34a",
  "#62e9dd",
  "#ffb84d",
  "#ff704d",
  "#b38aff",
  "#55c8ff",
  "#f47fff",
  "#f6f0dc",
];

interface StoryCardProps {
  data: RepoWrapped;
}

function useReducedMotion() {
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  return reducedMotion;
}

function IntroCard({ data }: StoryCardProps) {
  const [owner, name] = data.repo.fullName.split("/");

  return (
    <div className="rw-card-content rw-intro">
      <p className="rw-kicker">A year in open source</p>
      <p className="rw-intro-owner">{owner}</p>
      <h1 className="rw-repo-name" aria-label={name ?? data.repo.fullName}>
        {(name ?? data.repo.fullName).split("").map((letter, index) => (
          <span
            aria-hidden="true"
            className="rw-letter"
            key={`${letter}-${index}`}
            style={{ "--letter-delay": `${index * 42 + 140}ms` } as CSSProperties}
          >
            {letter === "-" ? "\u2011" : letter}
          </span>
        ))}
      </h1>
      <p className="rw-intro-caption">Your year, in commits.</p>
      <div className="rw-orbit" aria-hidden="true" />
    </div>
  );
}

function CommitCountCard({ data, active }: StoryCardProps & { active: boolean }) {
  const reducedMotion = useReducedMotion();
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (!active) {
      setCount(0);
      return;
    }
    if (reducedMotion) {
      setCount(data.totalCommits);
      return;
    }

    let frame = 0;
    const start = performance.now();
    const duration = 1500;
    const animate = (now: number) => {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - (1 - progress) ** 4;
      setCount(Math.round(data.totalCommits * eased));
      if (progress < 1) frame = requestAnimationFrame(animate);
    };
    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, [active, data.totalCommits, reducedMotion]);

  return (
    <div className="rw-card-content rw-commit-count">
      <p className="rw-kicker">Every little thing adds up</p>
      <strong className="rw-count" aria-live="off">
        {count.toLocaleString()}
      </strong>
      <p className="rw-count-label">commits</p>
      <p className="rw-supporting">One year. A thousand tiny leaps.</p>
    </div>
  );
}

function getHeatmapWeeks(data: RepoWrapped) {
  const start = new Date(`${data.periodStart}T00:00:00Z`);

  return data.commitsByWeek.map((commits, week) => {
    const weekStart = new Date(start.valueOf() + week * 7 * 86400000);
    const previousWeekStart =
      week === 0
        ? null
        : new Date(start.valueOf() + (week - 1) * 7 * 86400000);
    const month =
      week === 0 || weekStart.getUTCMonth() !== previousWeekStart?.getUTCMonth()
        ? new Intl.DateTimeFormat("en", {
            month: "short",
            timeZone: "UTC",
          }).format(weekStart)
        : "";

    return {
      commits,
      month,
      days: data.commitsByDay.slice(week * 7, week * 7 + 7),
      weekStart: weekStart.toISOString().slice(0, 10),
    };
  });
}

function CommitHeatmapCard({ data }: StoryCardProps) {
  const weeks = getHeatmapWeeks(data);
  const peak = Math.max(1, ...data.commitsByDay);
  const weekdayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  return (
    <div className="rw-card-content rw-heatmap">
      <p className="rw-kicker">52 weeks of showing up</p>
      <h2 className="rw-title">A year in little squares.</h2>
      <div className="rw-months" aria-hidden="true">
        {weeks.map((week, index) => (
          <span
            className="rw-month"
            key={week.weekStart}
            style={{ "--month-offset": `${(index / 52) * 100}%` } as CSSProperties}
          >
            {week.month}
          </span>
        ))}
      </div>
      <div className="rw-heatmap-grid" role="img" aria-label="Commit activity by day">
        {weeks.map((week, weekIndex) => (
          <div
            className="rw-heatmap-week"
            key={week.weekStart}
            style={{ "--week-delay": `${weekIndex * 22}ms` } as CSSProperties}
          >
            {week.days.map((commits, weekday) => {
              const date = new Date(
                new Date(`${week.weekStart}T00:00:00Z`).valueOf() +
                  weekday * 86400000,
              )
                .toISOString()
                .slice(0, 10);
              return (
              <span
                aria-label={`${date}, ${weekdayNames[weekday]}: ${commits} commits`}
                className="rw-heatmap-cell"
                data-level={Math.min(4, Math.ceil((commits / peak) * 4))}
                key={date}
                title={`${commits} commits`}
              />
              );
            })}
          </div>
        ))}
      </div>
      <div className="rw-heatmap-legend" aria-hidden="true">
        <span>Less</span>
        {[0, 1, 2, 3, 4].map((level) => (
          <i className="rw-heatmap-cell" data-level={level} key={level} />
        ))}
        <span>More</span>
      </div>
    </div>
  );
}

function BusiestCard({ data }: StoryCardProps) {
  const day = new Date(`${data.busiestDay.date}T00:00:00Z`).toLocaleDateString(
    "en",
    { month: "short", day: "numeric", timeZone: "UTC" },
  );

  return (
    <div className="rw-card-content rw-busiest">
      <p className="rw-kicker">The momentum moment</p>
      <div className="rw-milestone">
        <span className="rw-milestone-value">{data.busiestMonth.commits}</span>
        <span className="rw-milestone-label">commits in</span>
        <strong className="rw-milestone-title">{data.busiestMonth.name}</strong>
      </div>
      <div className="rw-busiest-divider" aria-hidden="true">
        <span />
        <span>✳</span>
        <span />
      </div>
      <div className="rw-milestone rw-day-milestone">
        <strong className="rw-milestone-title">{day}</strong>
        <span className="rw-milestone-label">
          busiest day · {data.busiestDay.commits} commits
        </span>
      </div>
    </div>
  );
}

function StreakCard({ data, active }: StoryCardProps & { active: boolean }) {
  const reducedMotion = useReducedMotion();
  const [growth, setGrowth] = useState(reducedMotion ? 1 : 0);

  useEffect(() => {
    if (!active) {
      setGrowth(0);
      return;
    }
    if (reducedMotion) {
      setGrowth(1);
      return;
    }

    let frame = 0;
    const start = performance.now();
    const animate = (now: number) => {
      const progress = Math.min((now - start) / 1250, 1);
      setGrowth(1 - (1 - progress) ** 3);
      if (progress < 1) frame = requestAnimationFrame(animate);
    };
    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, [active, reducedMotion]);

  return (
    <div className="rw-card-content rw-streak">
      <p className="rw-kicker">Couldn’t stop, wouldn’t stop</p>
      <span className="rw-flame" aria-hidden="true">🔥</span>
      <strong className="rw-streak-number">{data.longestStreakDays}</strong>
      <p className="rw-streak-label">days in a row</p>
      <div className="rw-streak-track" aria-hidden="true">
        <span style={{ transform: `scaleX(${growth})` }} />
      </div>
      <p className="rw-supporting">A little spark turned into a streak.</p>
    </div>
  );
}

function PersonaCard({ data }: StoryCardProps) {
  const max = Math.max(1, ...data.punchCard.flat());
  const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  return (
    <div className="rw-card-content rw-persona">
      <p className="rw-kicker">Your commit personality</p>
      <h2 className="rw-persona-title">You’re a {data.persona}</h2>
      <p className="rw-supporting">
        {data.peakHour.toString().padStart(2, "0")}:00 is your power hour.
      </p>
      <div
        className="rw-punch-card"
        role="img"
        aria-label={`${data.persona} activity by weekday and hour`}
      >
        {data.punchCard.map((hours, weekday) => (
          <div className="rw-punch-row" key={weekdays[weekday]}>
            <span className="rw-punch-day">{weekdays[weekday]}</span>
            <div className="rw-punch-hours">
              {hours.map((commits, hour) => (
                <i
                  aria-hidden="true"
                  className="rw-punch-dot"
                  key={hour}
                  style={{
                    "--dot-opacity": `${Math.max(14, Math.round((commits / max) * 100))}%`,
                  } as CSSProperties}
                  title={`${weekdays[weekday]} ${hour}:00 · ${commits} commits`}
                />
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="rw-hour-labels" aria-hidden="true">
        <span>00</span><span>06</span><span>12</span><span>18</span><span>23</span>
      </div>
      <p className="rw-supporting rw-persona-foot">
        Every dot is a tiny late-night idea.
      </p>
    </div>
  );
}

function LanguagesCard({ data }: StoryCardProps) {
  return (
    <div className="rw-card-content rw-languages">
      <p className="rw-kicker">Your code, in color</p>
      <h2 className="rw-title">Fluent in making.</h2>
      <div className="rw-language-list">
        {data.languages.map((language, index) => (
          <div className="rw-language" key={language.name}>
            <div className="rw-language-label">
              <strong>{language.name}</strong>
              <span>{language.percent}%</span>
            </div>
            <div
              className="rw-language-track"
              role="img"
              aria-label={`${language.name}: ${language.percent}%`}
            >
              <span
                style={
                  {
                    "--bar-percent": `${language.percent}%`,
                    "--language-delay": `${index * 120 + 180}ms`,
                  } as CSSProperties
                }
              />
            </div>
          </div>
        ))}
      </div>
      <p className="rw-supporting">One repo. Many ways to build.</p>
    </div>
  );
}

function ContributorsCard({ data }: StoryCardProps) {
  return (
    <div className="rw-card-content rw-contributors">
      <p className="rw-kicker">Better, together</p>
      <h2 className="rw-title">The people behind it.</h2>
      <div className="rw-contributor-list">
        {data.topContributors.map((contributor, index) => (
          <div
            className="rw-contributor"
            key={contributor.login}
            style={{ "--contributor-delay": `${index * 95 + 100}ms` } as CSSProperties}
          >
            <img
              alt=""
              className="rw-avatar"
              src={contributor.avatarUrl}
              loading="lazy"
            />
            <div className="rw-contributor-info">
              <strong>{contributor.login}</strong>
              <span>{contributor.commits.toLocaleString()} commits</span>
            </div>
            <span className="rw-contributor-rank">
              {String(index + 1).padStart(2, "0")}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function SummaryCard({ data }: StoryCardProps) {
  return (
    <article
      className="rw-summary"
      aria-label={`${data.repo.fullName} year in review`}
      style={{ "--accent": ACCENTS[8] } as CSSProperties}
    >
      <p className="rw-summary-eyebrow">A year well committed</p>
      <h2 className="rw-summary-repo">{data.repo.fullName}</h2>
      <div className="rw-summary-total">
        <strong>{data.totalCommits.toLocaleString()}</strong>
        <span>commits</span>
      </div>
      <div className="rw-summary-stats">
        <div>
          <strong>{data.longestStreakDays}</strong>
          <span>day streak</span>
        </div>
        <div>
          <strong>{data.busiestMonth.name}</strong>
          <span>{data.busiestMonth.commits} commits</span>
        </div>
        <div>
          <strong>{data.persona}</strong>
          <span>commit persona</span>
        </div>
      </div>
      <p className="rw-summary-busiest-day">
        Peak day <strong>{data.busiestDay.date}</strong>
        <span>{data.busiestDay.commits} commits</span>
      </p>
      <div className="rw-summary-languages">
        {data.languages.slice(0, 4).map((language) => (
          <span key={language.name}>{language.name} {language.percent}%</span>
        ))}
      </div>
      <div className="rw-summary-contributors">
        {data.topContributors.slice(0, 5).map((contributor) => (
          <img
            alt=""
            key={contributor.login}
            src={contributor.avatarUrl}
            title={contributor.login}
          />
        ))}
        <span>
          {data.topContributors
            .slice(0, 2)
            .map(({ login }) => login)
            .join(" · ")}
        </span>
      </div>
      <span className="rw-summary-mark" aria-hidden="true">RW / 52</span>
    </article>
  );
}

interface CardDefinition {
  render: (data: RepoWrapped, active: boolean) => ReactNode;
  accent: string;
  label: string;
}

const CARD_DEFINITIONS: CardDefinition[] = [
  { render: (data) => <IntroCard data={data} />, accent: ACCENTS[0], label: "Your repository" },
  {
    render: (data, active) => <CommitCountCard data={data} active={active} />,
    accent: ACCENTS[1],
    label: "Total commits",
  },
  { render: (data) => <CommitHeatmapCard data={data} />, accent: ACCENTS[2], label: "Commit heatmap" },
  { render: (data) => <BusiestCard data={data} />, accent: ACCENTS[3], label: "Busiest times" },
  {
    render: (data, active) => <StreakCard data={data} active={active} />,
    accent: ACCENTS[4],
    label: "Longest streak",
  },
  { render: (data) => <PersonaCard data={data} />, accent: ACCENTS[5], label: "Commit persona" },
  { render: (data) => <LanguagesCard data={data} />, accent: ACCENTS[6], label: "Languages" },
  { render: (data) => <ContributorsCard data={data} />, accent: ACCENTS[7], label: "Contributors" },
  { render: (data) => <SummaryCard data={data} />, accent: ACCENTS[8], label: "The year in review" },
];

export interface StoryPlayerProps {
  data: RepoWrapped;
}

export function StoryPlayer({ data }: StoryPlayerProps) {
  const [current, setCurrent] = useState(0);
  const [progress, setProgress] = useState(0);
  const [paused, setPaused] = useState(false);
  const pointerStart = useRef<number | null>(null);
  const suppressClick = useRef(false);
  const elapsedRef = useRef(0);

  function goTo(index: number) {
    const next = Math.max(0, Math.min(index, CARD_DEFINITIONS.length - 1));
    elapsedRef.current = 0;
    setCurrent(next);
    setProgress(0);
    setPaused(false);
  }

  useEffect(() => {
    elapsedRef.current = 0;
    setProgress(0);
  }, [current]);

  useEffect(() => {
    if (paused) return;

    let frame = 0;
    let previousFrame: number | null = null;
    const animate = (now: number) => {
      if (previousFrame !== null) elapsedRef.current += now - previousFrame;
      previousFrame = now;
      const nextProgress = Math.min(elapsedRef.current / STORY_DURATION, 1);
      setProgress(nextProgress);
      if (nextProgress >= 1) {
        if (current < CARD_DEFINITIONS.length - 1) {
          setCurrent((index) => index + 1);
        } else {
          setPaused(true);
        }
        return;
      }
      frame = requestAnimationFrame(animate);
    };
    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, [current, paused]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.target instanceof HTMLElement &&
        (event.target.isContentEditable ||
          ["INPUT", "TEXTAREA", "SELECT"].includes(event.target.tagName))
      ) {
        return;
      }
      if (event.key === "ArrowRight" || event.key === "ArrowDown") {
        event.preventDefault();
        goTo(current + 1);
      } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
        event.preventDefault();
        goTo(current - 1);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [current]);

  function onPointerDown(event: PointerEvent<HTMLElement>) {
    if (event.button !== 0) return;
    pointerStart.current = performance.now();
    suppressClick.current = false;
    setPaused(true);
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function onPointerUp() {
    if (pointerStart.current !== null) {
      suppressClick.current = performance.now() - pointerStart.current >= 180;
    }
    pointerStart.current = null;
    setPaused(false);
  }

  function onStageClick(event: MouseEvent<HTMLElement>) {
    if (suppressClick.current) {
      suppressClick.current = false;
      return;
    }
    const bounds = event.currentTarget.getBoundingClientRect();
    goTo(event.clientX < bounds.left + bounds.width * 0.3 ? current - 1 : current + 1);
  }

  return (
    <section
      className="rw-player-shell"
      aria-label="Repository story"
      style={{ "--accent": CARD_DEFINITIONS[current].accent } as CSSProperties}
    >
      <div
        className="rw-player"
        onClick={onStageClick}
        onPointerCancel={onPointerUp}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        role="region"
        aria-roledescription="story player"
        aria-label={`${CARD_DEFINITIONS[current].label}, story ${current + 1} of ${CARD_DEFINITIONS.length}`}
      >
        <div className="rw-progress" aria-label={`Story ${current + 1} of ${CARD_DEFINITIONS.length}`}>
          {CARD_DEFINITIONS.map((card, index) => (
            <span className="rw-progress-track" key={card.label}>
              <span
                className="rw-progress-fill"
                style={{
                  width:
                    index < current
                      ? "100%"
                      : index === current
                        ? `${progress * 100}%`
                        : "0%",
                }}
              />
            </span>
          ))}
        </div>
        <div className="rw-card" key={current}>
          {CARD_DEFINITIONS[current].render(data, true)}
        </div>
        <div className="rw-player-footer" aria-hidden="true">
          <span>{paused ? "Paused" : "Tap to continue"}</span>
          <span>{String(current + 1).padStart(2, "0")} / 09</span>
        </div>
        <button
          aria-label="Previous story"
          className="rw-hit-zone rw-hit-zone-prev"
          onClick={(event) => {
            event.stopPropagation();
            if (suppressClick.current) {
              suppressClick.current = false;
              return;
            }
            goTo(current - 1);
          }}
          type="button"
        />
        <button
          aria-label="Next story"
          className="rw-hit-zone rw-hit-zone-next"
          onClick={(event) => {
            event.stopPropagation();
            if (suppressClick.current) {
              suppressClick.current = false;
              return;
            }
            goTo(current + 1);
          }}
          type="button"
        />
      </div>
      <p className="rw-player-hint">Use ← → keys · hold to pause</p>
    </section>
  );
}
