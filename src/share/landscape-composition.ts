export const landscapeCanvasSize = {
  width: 1200,
  height: 675,
} as const;

export function getLandscapeImageBounds(
  imageWidth: number,
  imageHeight: number,
): { x: number; y: number; width: number; height: number } {
  if (imageWidth <= 0 || imageHeight <= 0) {
    throw new Error("The vertical image has invalid dimensions.");
  }

  const scale = landscapeCanvasSize.height / imageHeight;
  const width = imageWidth * scale;
  return {
    x: (landscapeCanvasSize.width - width) / 2,
    y: 0,
    width,
    height: landscapeCanvasSize.height,
  };
}

export async function composeLandscapeImage(verticalImageUrl: string): Promise<string> {
  const image = new Image();
  await new Promise<void>((resolve, reject) => {
    image.onload = () => resolve();
    image.onerror = () => reject(new Error("The vertical image could not be loaded."));
    image.src = verticalImageUrl;
  });

  const canvas = document.createElement("canvas");
  canvas.width = landscapeCanvasSize.width;
  canvas.height = landscapeCanvasSize.height;
  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("A canvas context is unavailable.");
  }

  const background = context.createLinearGradient(
    0,
    0,
    landscapeCanvasSize.width,
    landscapeCanvasSize.height,
  );
  background.addColorStop(0, "#111827");
  background.addColorStop(1, "#302046");
  context.fillStyle = background;
  context.fillRect(0, 0, canvas.width, canvas.height);

  const bounds = getLandscapeImageBounds(image.naturalWidth, image.naturalHeight);
  context.drawImage(image, bounds.x, bounds.y, bounds.width, bounds.height);
  context.fillStyle = "#fff4d2";
  context.font = "600 18px sans-serif";
  context.textAlign = "left";
  context.textBaseline = "top";
  context.fillText("Repo Wrapped", 24, 24);

  return canvas.toDataURL("image/png");
}
