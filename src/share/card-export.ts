import { toPng } from "html-to-image";

const cardBackgroundColor = "#111116";

export async function createVerticalCardPng(target: HTMLElement): Promise<string> {
  await document.fonts.ready;
  const image = await toPng(target, {
    pixelRatio: 1920 / target.offsetHeight,
    backgroundColor: cardBackgroundColor,
    style: {
      position: "static",
      left: "0",
      top: "0",
      transform: "none",
      margin: "0",
    },
  });

  await assertImageHasContent(image);
  return image;
}

async function assertImageHasContent(dataUrl: string): Promise<void> {
  const image = new Image();
  await new Promise<void>((resolve, reject) => {
    image.onload = () => resolve();
    image.onerror = () => reject(new Error("The card image could not be checked."));
    image.src = dataUrl;
  });

  const canvas = document.createElement("canvas");
  canvas.width = 32;
  canvas.height = 32;
  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("A canvas context is unavailable.");
  }

  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
  for (let index = 0; index < data.length; index += 4) {
    if (
      data[index] !== 17 ||
      data[index + 1] !== 17 ||
      data[index + 2] !== 22 ||
      data[index + 3] !== 255
    ) {
      return;
    }
  }

  throw new Error("The exported card image is blank.");
}
