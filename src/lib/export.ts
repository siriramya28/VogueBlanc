import type { Garment, Scene } from "./types";
export async function renderLookbook(
  scene: Scene,
  garments: Garment[],
  title: string,
  handle: string,
  eventTitle?: string,
): Promise<Blob> {
  if (!scene.items.length)
    throw new Error("Add at least one garment before exporting.");
  await document.fonts.ready;
  const images = await Promise.all(
    scene.items.map(async (item) => {
      const garment = garments.find((g) => g.id === item.garmentId);
      if (!garment)
        throw new Error(
          "A garment in this look is no longer available. Remove it before exporting.",
        );
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.src = garment.src;
      await img.decode();
      return img;
    }),
  );
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1920;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#f6f4ef";
  ctx.fillRect(0, 0, 1080, 1920);
  ctx.fillStyle = "#25251f";
  ctx.textAlign = "center";
  ctx.font = "48px Georgia";
  ctx.fillText("VOGUEBLANC", 540, 110);
  ctx.font = "18px Arial";
  ctx.fillText("A  C O N S I D E R E D  W A Y  T O  S H O W  U P", 540, 154);
  ctx.strokeStyle = "#cec9bd";
  ctx.beginPath();
  ctx.moveTo(70, 195);
  ctx.lineTo(1010, 195);
  ctx.stroke();
  ctx.save();
  ctx.translate(40, 250);
  ctx.scale(2, 2);
  ctx.beginPath();
  ctx.rect(0, 0, 500, 700);
  ctx.clip();
  scene.items.forEach((item, index) => {
    ctx.save();
    ctx.translate(item.x, item.y);
    ctx.rotate((item.rotation * Math.PI) / 180);
    ctx.drawImage(images[index], 0, 0, item.width, item.height);
    ctx.restore();
  });
  ctx.restore();
  ctx.fillStyle = "#25251f";
  ctx.font = "52px Georgia";
  ctx.fillText(title.trim().slice(0, 50) || "A look of my own", 540, 1710, 920);
  ctx.font = "24px Arial";
  ctx.fillText(eventTitle?.slice(0, 80) || "THE PERSONAL EDIT", 540, 1770, 920);
  ctx.fillStyle = "#66665d";
  ctx.font = "22px Arial";
  ctx.fillText(
    handle
      ? "@" + handle.replace(/^@/, "").slice(0, 40)
      : "STYLED WITH VOGUEBLANC",
    540,
    1840,
  );
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) =>
        blob ? resolve(blob) : reject(new Error("Could not create the image.")),
      "image/png",
    ),
  );
}
export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
