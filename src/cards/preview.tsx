import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { sampleRepoWrapped } from "../fixtures/sample";
import "../style.css";
import { StoryPlayer } from "./StoryPlayer";

const rootElement = document.getElementById("root");

if (!rootElement) {
  throw new Error("Story preview root element was not found");
}

document.body.style.minHeight = "100svh";
document.body.style.display = "grid";
document.body.style.placeItems = "center";
rootElement.style.width = "100%";
rootElement.style.minHeight = "100svh";
rootElement.style.display = "grid";
rootElement.style.placeItems = "center";

createRoot(rootElement).render(
  <StrictMode>
    <StoryPlayer data={sampleRepoWrapped} />
  </StrictMode>,
);
