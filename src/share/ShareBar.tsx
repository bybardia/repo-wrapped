import { useState } from "react";
import { toPng } from "html-to-image";
import { createRepoShareUrl, isValidRepoFullName } from "./share-url";
import "./share-bar.css";

const cardSizes = [
  { width: 1080, height: 1920 },
  { width: 1200, height: 675 },
] as const;

export type ShareBarProps = {
  target: HTMLElement | null;
  repoFullName: string;
};

async function prepareAvatarImages(target: HTMLElement): Promise<void> {
  const targetImage = target.matches("img") ? [target as HTMLImageElement] : [];
  const images = [
    ...targetImage,
    ...target.querySelectorAll<HTMLImageElement>("img"),
  ].filter((image) => {
    try {
      return new URL(image.src).hostname === "avatars.githubusercontent.com";
    } catch {
      return false;
    }
  });

  await Promise.all(
    images.map(
      (image) =>
        new Promise<void>((resolve, reject) => {
          if (image.crossOrigin !== "anonymous") {
            const source = image.src;
            image.crossOrigin = "anonymous";
            image.src = source;
          }

          if (image.complete) {
            if (image.naturalWidth > 0) {
              resolve();
            } else {
              reject(new Error("A GitHub avatar could not be loaded."));
            }
            return;
          }

          image.addEventListener("load", () => resolve(), { once: true });
          image.addEventListener(
            "error",
            () => reject(new Error("A GitHub avatar could not be loaded.")),
            { once: true },
          );
        }),
    ),
  );
}

function downloadPng(dataUrl: string, fileName: string): void {
  const link = document.createElement("a");
  link.download = fileName;
  link.href = dataUrl;
  link.click();
}

export function ShareBar({ target, repoFullName }: ShareBarProps) {
  const [exporting, setExporting] = useState(false);
  const [message, setMessage] = useState("");
  const canShare = isValidRepoFullName(repoFullName);

  async function handleDownload() {
    if (!target || exporting) return;

    setExporting(true);
    setMessage("");
    try {
      await prepareAvatarImages(target);
      const images = await Promise.all(
        cardSizes.map(({ width, height }) =>
          toPng(target, {
            width,
            height,
            canvasWidth: width,
            canvasHeight: height,
            cacheBust: true,
          }),
        ),
      );
      const fileBase = repoFullName.replace(/[^A-Za-z0-9-]+/g, "-");
      images.forEach((image, index) => {
        const { width, height } = cardSizes[index];
        downloadPng(image, `${fileBase}-${width}x${height}.png`);
      });
      setMessage("Your share images are ready.");
    } catch {
      setMessage("Couldn't create the images. Check your connection and try again.");
    } finally {
      setExporting(false);
    }
  }

  function handleShareOnX() {
    if (!canShare) return;

    const intentUrl = new URL("https://twitter.com/intent/tweet");
    intentUrl.searchParams.set("text", "My repo's year, wrapped 🎁");
    intentUrl.searchParams.set("url", createRepoShareUrl(repoFullName));
    window.open(intentUrl.toString(), "_blank", "noopener,noreferrer");
  }

  return (
    <div className="share-bar">
      <button
        className="share-bar__button share-bar__button--primary"
        type="button"
        onClick={handleDownload}
        disabled={!target || exporting}
      >
        {exporting ? "Creating images…" : "Download card"}
      </button>
      <button
        className="share-bar__button"
        type="button"
        onClick={handleShareOnX}
        disabled={!canShare}
      >
        Share on X
      </button>
      <span className="share-bar__message" role="status" aria-live="polite">
        {message}
      </span>
    </div>
  );
}
