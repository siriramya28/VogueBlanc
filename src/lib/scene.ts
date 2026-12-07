import { z } from "zod";
import type { Scene, SceneItem } from "./types";
export const sceneSchema = z.object({
  version: z.literal(1),
  items: z
    .array(
      z.object({
        id: z.string().min(1).max(100),
        garmentId: z.string().min(1).max(100),
        x: z.number().min(-500).max(1000),
        y: z.number().min(-700).max(1400),
        width: z.number().min(20).max(1000),
        height: z.number().min(20).max(1400),
        rotation: z.number().min(-360).max(360),
      }),
    )
    .max(30),
});
export const emptyScene: Scene = { version: 1, items: [] };
export function moveLayer(scene: Scene, id: string, direction: -1 | 1): Scene {
  const items = [...scene.items];
  const from = items.findIndex((item) => item.id === id);
  const to = from + direction;
  if (from < 0 || to < 0 || to >= items.length) return scene;
  [items[from], items[to]] = [items[to], items[from]];
  return { ...scene, items };
}
export function updateItem(
  scene: Scene,
  id: string,
  patch: Partial<SceneItem>,
): Scene {
  return sceneSchema.parse({
    ...scene,
    items: scene.items.map((item) =>
      item.id === id ? { ...item, ...patch } : item,
    ),
  });
}
export function restoreScene(raw: string | null): Scene {
  if (!raw) return emptyScene;
  try {
    return sceneSchema.parse(JSON.parse(raw));
  } catch {
    return emptyScene;
  }
}
