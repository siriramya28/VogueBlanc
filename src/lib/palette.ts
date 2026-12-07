export function rgbToHsl(hex: string): [number, number, number] {
  if (!/^#[\da-f]{6}$/i.test(hex)) return [0, 0, 0];
  const [r, g, b] = [1, 3, 5].map(
    (i) => parseInt(hex.slice(i, i + 2), 16) / 255,
  );
  const max = Math.max(r, g, b),
    min = Math.min(r, g, b),
    d = max - min;
  const l = (max + min) / 2;
  if (!d) return [0, 0, l];
  const h =
    max === r
      ? (g - b) / d + (g < b ? 6 : 0)
      : max === g
        ? (b - r) / d + 2
        : (r - g) / d + 4;
  return [h * 60, d / (1 - Math.abs(2 * l - 1)), l];
}
export function harmony(colors: string[]): {
  title: string;
  description: string;
} {
  const hues = colors
    .map(rgbToHsl)
    .filter(([, s, l]) => s > 0.18 && l > 0.12 && l < 0.9)
    .map(([h]) => h);
  if (!colors.length)
    return {
      title: "Your palette starts here",
      description: "Add a piece to explore the colors of your look.",
    };
  if (!hues.length)
    return {
      title: "Quiet neutrals",
      description:
        "A restrained palette. Let texture and silhouette do the talking.",
    };
  const distances = hues.flatMap((h, i) =>
    hues.slice(i + 1).map((other) => {
      const d = Math.abs(h - other);
      return Math.min(d, 360 - d);
    }),
  );
  const widest = Math.max(0, ...distances);
  if (widest <= 20)
    return {
      title: "Tonal harmony",
      description:
        "Related hues create a cohesive look. Try contrasting textures for depth.",
    };
  if (widest <= 60)
    return {
      title: "Analogous palette",
      description:
        "Neighboring colors feel connected while adding a little movement.",
    };
  if (distances.some((d) => d >= 150))
    return {
      title: "Complementary contrast",
      description:
        "Opposing hues bring energy. Try letting one color take the lead.",
    };
  return {
    title: "Expressive mix",
    description:
      "A varied palette with room for personality. A repeated accent can tie it together.",
  };
}
export async function extractColor(src: string): Promise<string> {
  const image = new Image();
  image.crossOrigin = "anonymous";
  image.src = src;
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(image, 0, 0, 64, 64);
  const data = ctx.getImageData(0, 0, 64, 64).data;
  const bins = new Map<string, { count: number; sum: number[] }>();
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 128) continue;
    const rgb = [data[i], data[i + 1], data[i + 2]];
    const key = rgb.map((v) => Math.floor(v / 32)).join(",");
    const bin = bins.get(key) || { count: 0, sum: [0, 0, 0] };
    bin.count++;
    rgb.forEach((v, k) => (bin.sum[k] += v));
    bins.set(key, bin);
  }
  const dominant = [...bins.values()].sort((a, b) => b.count - a.count)[0];
  return dominant
    ? "#" +
        dominant.sum
          .map((v) =>
            Math.round(v / dominant.count)
              .toString(16)
              .padStart(2, "0"),
          )
          .join("")
    : "#808080";
}
