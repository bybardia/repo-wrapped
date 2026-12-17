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

function pluralize(count: number, singular: string): string {
  return count === 1 ? singular : `${singular}s`;
}

export function formatCount(count: number, singular: string): string {
  return `${count.toLocaleString()} ${pluralize(count, singular)}`;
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
  const repoName = name ?? data.repo.fullName;

  return (
    <div className="rw-card-content rw-intro">
      <p className="rw-kicker">A year in open source</p>
      <p className="rw-intro-owner">{owner}</p>
      <h1
        className="rw-repo-name"
        aria-label={repoName}
        style={{
          "--repo-name-size": `${Math.min(15, 200 / repoName.length)}cqi`,
        } as CSSProperties}
      >
        {repoName.split("").map((letter, index) => (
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
      <p className="rw-count-label">{pluralize(count, "commit")}</p>
      <p className="rw-supporting">One year. A thousand tiny leaps.</p>
    </div>
  );
}

function getHeatmapWeeks(data: RepoWrapped) {
  const start = new Date(`${data.periodStart}T00:00:00Z`);

  return data.commitsByWeek.map((commits, week) => {
    const weekStart = new Date(start.valueOf() + week * 7 * 86400000);

    return {
      commits,
      days: data.commitsByDay.slice(week * 7, week * 7 + 7),
      weekStart: weekStart.toISOString().slice(0, 10),
    };
  });
}

function getHeatmapMonths(periodStart: string) {
  const start = new Date(`${periodStart}T00:00:00Z`);
  const end = new Date(start.valueOf() + 363 * 86400000);
  const labels: Array<{ name: string; weekIndex: number }> = [];
  let month = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 1));

  while (month <= end) {
    labels.push({
      name: new Intl.DateTimeFormat("en", {
        month: "short",
        timeZone: "UTC",
      }).format(month),
      weekIndex: Math.max(
        0,
        Math.floor((month.valueOf() - start.valueOf()) / (7 * 86400000)),
      ),
    });
    month = new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth() + 1, 1));
  }

  for (const weekIndex of [0, 26]) {
    const weekStart = new Date(start.valueOf() + weekIndex * 7 * 86400000);
    const name = new Intl.DateTimeFormat("en", {
      month: "short",
      timeZone: "UTC",
    }).format(weekStart);
    if (!labels.some((label) => label.weekIndex === weekIndex)) {
      labels.push({ name, weekIndex });
    }
  }

  return labels.sort((first, second) => first.weekIndex - second.weekIndex);
}

function formatStoryDate(date: string) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${date}T00:00:00Z`));
}

function CommitHeatmapCard({ data }: StoryCardProps) {
  const weeks = getHeatmapWeeks(data);
  const months = getHeatmapMonths(data.periodStart);
  const peak = Math.max(1, ...data.commitsByDay);
  const weekdayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const weekRows = [weeks.slice(0, 26), weeks.slice(26, 52)];

  return (
    <div className="rw-card-content rw-heatmap">
      <p className="rw-kicker">52 weeks of showing up</p>
      <h2 className="rw-title">A year in little squares.</h2>
      <div className="rw-heatmap-rows" role="img" aria-label="Commit activity by day">
        {weekRows.map((row, rowIndex) => {
          const firstWeek = rowIndex * 26;
          const rowMonths = months.filter(
            ({ weekIndex }) =>
              weekIndex >= firstWeek && weekIndex < firstWeek + row.length,
          );
          return (
            <div className="rw-heatmap-row" key={`row-${rowIndex}`}>
              <div className="rw-months" aria-hidden="true">
                {rowMonths.map(({ name: monthName, weekIndex }) => (
                  <span
                    className="rw-month"
                    key={`${monthName}-${weekIndex}`}
                    style={{
                      "--month-offset": `${((weekIndex - firstWeek) / 26) * 100}%`,
                      transform: weekIndex === firstWeek ? "none" : "translateX(-50%)",
                    } as CSSProperties}
                  >
                    {monthName}
                  </span>
                ))}
              </div>
              <div className="rw-heatmap-grid">
                {row.map((week, weekIndex) => (
                  <div
                    className="rw-heatmap-week"
                    key={week.weekStart}
                    style={{
                      "--week-delay": `${(firstWeek + weekIndex) * 22}ms`,
                    } as CSSProperties}
                  >
                    {week.days.map((commits, weekday) => {
                      const date = new Date(
                        new Date(`${week.weekStart}T00:00:00Z`).valueOf() +
                          weekday * 86400000,
                      )
                        .toISOString()
                        .slice(0, 10);
                      const commitCount = formatCount(commits, "commit");

                      return (
                        <span
                          aria-label={`${date}, ${weekdayNames[weekday]}: ${commitCount}`}
                          className="rw-heatmap-cell"
                          data-level={Math.min(4, Math.ceil((commits / peak) * 4))}
                          key={date}
                          title={commitCount}
                        />
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          );
        })}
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

function getBusiestMonthParts(data: RepoWrapped) {
  const match = data.busiestMonth.name.match(/^(.*?)(?:\s+(\d{4}))?$/);
  return {
    month: match?.[1].trim() || data.busiestMonth.name,
    year:
      match?.[2] ??
      new Date(`${data.periodStart}T00:00:00Z`).getUTCFullYear().toString(),
  };
}

function BusiestCard({ data }: StoryCardProps) {
  const { month, year } = getBusiestMonthParts(data);
  const day = formatStoryDate(data.busiestDay.date);

  return (
    <div className="rw-card-content rw-busiest">
      <p className="rw-kicker">The momentum moment</p>
      <div className="rw-milestone">
        <span className="rw-milestone-value">{data.busiestMonth.commits}</span>
        <span className="rw-milestone-label">
          {pluralize(data.busiestMonth.commits, "commit")} in
        </span>
        <strong
          className="rw-milestone-title"
          style={{
            "--month-name-size": `${Math.min(18, 220 / month.length)}cqi`,
          } as CSSProperties}
        >
          {month}
        </strong>
        <span className="rw-milestone-year">{year}</span>
      </div>
      <div className="rw-busiest-divider" aria-hidden="true">
        <span />
        <span>✳</span>
        <span />
      </div>
      <div className="rw-milestone rw-day-milestone">
        <strong className="rw-milestone-title">{day}</strong>
        <span className="rw-milestone-label">
          busiest day · {formatCount(data.busiestDay.commits, "commit")}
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
      <p className="rw-streak-label">
        {pluralize(data.longestStreakDays, "day")} in a row
      </p>
      <div className="rw-streak-track" aria-hidden="true">
        <span style={{ transform: `scaleX(${growth})` }} />
      </div>
      <p className="rw-supporting">A little spark turned into a streak.</p>
    </div>
  );
}

const PERSONA_COPY: Record<
  RepoWrapped["persona"],
  { subtitle: string; footer: string }
> = {
  "Night Owl": {
    subtitle: "Your best ideas come after dark.",
    footer: "The night shift is your superpower.",
  },
  "Early Bird": {
    subtitle: "You get your best work in before the day gets loud.",
    footer: "The early push sets your day in motion.",
  },
  "9-to-5er": {
    subtitle: "You build with a steady workday rhythm.",
    footer: "Focused hours, steady progress.",
  },
  "Weekend Warrior": {
    subtitle: "Weekends are your creative playground.",
    footer: "You save the big ideas for your own time.",
  },
  "Quiet Year": {
    subtitle: "A quiet stretch gives the next idea room to grow.",
    footer: "Whenever you’re ready, the next chapter starts here.",
  },
};

function PersonaCard({ data }: StoryCardProps) {
  const max = Math.max(1, ...data.punchCard.flat());
  const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const copy = PERSONA_COPY[data.persona];

  return (
    <div className="rw-card-content rw-persona">
      <p className="rw-kicker">Your commit personality</p>
      <h2 className="rw-persona-title">You’re a {data.persona}</h2>
      <p className="rw-supporting">{copy.subtitle}</p>
      <div
        className="rw-punch-card"
        role="img"
        aria-label={`${data.persona} activity by weekday and hour; peak hour ${data.peakHour}:00`}
      >
        {data.punchCard.map((hours, weekday) => (
          <div className="rw-punch-row" key={weekdays[weekday]}>
            <span className="rw-punch-day">{weekdays[weekday]}</span>
            <div className="rw-punch-hours">
              {hours.map((commits, hour) => (
                <i
                  aria-hidden="true"
                  className="rw-punch-dot"
                  data-peak={hour === data.peakHour ? "true" : undefined}
                  key={hour}
                  style={{
                    "--dot-opacity": `${Math.max(14, Math.round((commits / max) * 100))}%`,
                    "--dot-delay": `${-Math.round((commits / max) * 1000)}ms`,
                  } as CSSProperties}
                  title={`${weekdays[weekday]} ${hour}:00 · ${formatCount(commits, "commit")}`}
                />
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="rw-hour-labels" aria-hidden="true">
        <span>00</span><span>06</span><span>12</span><span>18</span><span>23</span>
      </div>
      <p className="rw-supporting rw-persona-foot">{copy.footer}</p>
    </div>
  );
}

function LanguagesCard({ data }: StoryCardProps) {
  return (
    <div className="rw-card-content rw-languages">
      <p className="rw-kicker">Your code, in color</p>
      <h2 className="rw-title">Fluent in making.</h2>
      <div className="rw-language-list">
        {data.languages.length > 0 ? (
          data.languages.map((language, index) => (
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
          ))
        ) : (
          <p className="rw-empty-state">No language data available yet.</p>
        )}
      </div>
      <p className="rw-supporting">One repo. Many ways to build.</p>
    </div>
  );
}

function ContributorsCard({ data }: StoryCardProps) {
  return (
    <div className="rw-card-content rw-contributors">
      <p className="rw-kicker">Better, together</p>
      <h2 className="rw-title">
        {data.topContributors.length === 1
          ? "The person behind it."
          : "The people behind it."}
      </h2>
      <div className="rw-contributor-list">
        {data.topContributors.length > 0 ? (
          data.topContributors.map((contributor, index) => (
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
                <span>{formatCount(contributor.commits, "commit")}</span>
              </div>
              <span className="rw-contributor-rank">
                {String(index + 1).padStart(2, "0")}
              </span>
            </div>
          ))
        ) : (
          <p className="rw-empty-state">No contributors to show for this period.</p>
        )}
      </div>
    </div>
  );
}

export function SummaryCard({ data }: StoryCardProps) {
  const peakWeek = Math.max(1, ...data.commitsByWeek);
  const { month, year } = getBusiestMonthParts(data);
  const topContributors = data.topContributors.slice(0, 3);

  return (
    <article
      className="rw-summary"
      aria-label={`${data.repo.fullName} year in review`}
      style={{ "--accent": ACCENTS[8] } as CSSProperties}
    >
      <header className="rw-summary-heading">
        <p className="rw-summary-wordmark">Repo Wrapped</p>
        <p className="rw-summary-repo">{data.repo.fullName}</p>
      </header>
      <div className="rw-summary-total">
        <strong>{data.totalCommits.toLocaleString()}</strong>
        <span>{pluralize(data.totalCommits, "commit")}</span>
      </div>
      <div className="rw-summary-stats">
        <div>
          <strong>{formatCount(data.longestStreakDays, "day")}</strong>
          <span>longest streak</span>
        </div>
        <div>
          <strong>{month}</strong>
          <span>{year} · {formatCount(data.busiestMonth.commits, "commit")}</span>
        </div>
        <div>
          <strong>{data.persona}</strong>
          <span>commit persona</span>
        </div>
        <div>
          <strong>{formatStoryDate(data.busiestDay.date)}</strong>
          <span>{formatCount(data.busiestDay.commits, "commit")} in one day</span>
        </div>
      </div>
      <div className="rw-summary-languages">
        <strong>Languages</strong>
        {data.languages.length > 0 ? (
          data.languages.slice(0, 3).map((language) => (
            <span key={language.name} title={`${language.name} ${language.percent}%`}>
              {language.name} {language.percent}%
            </span>
          ))
        ) : (
          <span>No language data</span>
        )}
      </div>
      <section className="rw-summary-contributors" aria-label="Top contributors">
        <h3>
          {topContributors.length > 0
            ? `Top ${formatCount(topContributors.length, "contributor")}`
            : "Top contributors"}
        </h3>
        {topContributors.length > 0 ? (
          topContributors.map((contributor) => (
            <div className="rw-summary-contributor" key={contributor.login}>
              <img alt="" src={contributor.avatarUrl} />
              <strong>{contributor.login}</strong>
              <span>{formatCount(contributor.commits, "commit")}</span>
            </div>
          ))
        ) : (
          <p className="rw-empty-state">No contributors to show</p>
        )}
      </section>
      <div className="rw-summary-activity">
        <p>52 weeks of making</p>
        <div
          className="rw-summary-sparkline"
          role="img"
          aria-label="Commit activity across 52 weeks"
        >
          {data.commitsByWeek.map((commits, index) => (
            <span
              className="rw-summary-bar"
              key={`week-${index}`}
              style={
                {
                  "--bar-height": `${Math.max(4, (commits / peakWeek) * 100)}%`,
                } as CSSProperties
              }
            />
          ))}
        </div>
      </div>
      <p className="rw-summary-url">bybardia.github.io/repo-wrapped</p>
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
