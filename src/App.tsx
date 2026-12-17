import { useState, type FormEvent } from "react";
import { sampleRepoWrapped } from "./fixtures/sample";

export default function App() {
  const [repoUrl, setRepoUrl] = useState("https://github.com/vercel/next.js");

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
  }

  return (
    <main className="page">
      <section className="hero" aria-labelledby="page-title">
        <p className="eyebrow">A year in open source</p>
        <h1 id="page-title">
          Your repository,
          <br />
          <span>wrapped.</span>
        </h1>
        <p className="intro">
          Meet the moments, milestones, and people behind a year of commits.
        </p>
        <form className="repo-form" onSubmit={handleSubmit}>
          <label className="visually-hidden" htmlFor="repo-url">
            Public GitHub repository URL
          </label>
          <input
            id="repo-url"
            type="url"
            value={repoUrl}
            onChange={(event) => setRepoUrl(event.target.value)}
            placeholder="https://github.com/owner/repo"
          />
          <button type="submit">See the story</button>
        </form>
        <p className="hint">Any public GitHub repository · last 12 months</p>
      </section>

      <section className="preview" aria-label="Sample repository story">
        <div className="preview-heading">
          <div>
            <p className="eyebrow">Your sample story</p>
            <h2>{sampleRepoWrapped.repo.fullName}</h2>
          </div>
          <a
            href={sampleRepoWrapped.repo.htmlUrl}
            target="_blank"
            rel="noreferrer"
            aria-label={`Open ${sampleRepoWrapped.repo.fullName} on GitHub`}
          >
            ↗
          </a>
        </div>
        <p className="description">{sampleRepoWrapped.repo.description}</p>
        <div className="stats">
          <div className="stat">
            <strong>{sampleRepoWrapped.totalCommits.toLocaleString()}</strong>
            <span>commits</span>
          </div>
          <div className="stat">
            <strong>{sampleRepoWrapped.longestStreakDays} days</strong>
            <span>longest streak</span>
          </div>
          <div className="stat">
            <strong>{sampleRepoWrapped.persona}</strong>
            <span>commit persona</span>
          </div>
        </div>
      </section>
    </main>
  );
}
