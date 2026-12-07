import { describe, it, expect } from "vitest";
import {
  emptyScene,
  moveLayer,
  restoreScene,
  sceneSchema,
  updateItem,
} from "../../src/lib/scene";
import { editorialScene } from "../../src/lib/samples";
describe("editable scenes", () => {
  it("preserves all transforms and layer order across serialization", () => {
    const first = editorialScene.items[0];
    const scene = moveLayer(
      updateItem(editorialScene, first.id, {
        x: 71,
        y: 123,
        rotation: 42,
        width: 155,
      }),
      first.id,
      1,
    );
    expect(restoreScene(JSON.stringify(scene))).toEqual(scene);
    expect(scene.items[1]).toMatchObject({ id: first.id, rotation: 42, x: 71 });
    expect(editorialScene.items[0].rotation).toBe(0);
  });
  it("does not wrap a layer past the front or back", () => {
    expect(moveLayer(editorialScene, editorialScene.items[0].id, -1)).toBe(
      editorialScene,
    );
    expect(moveLayer(editorialScene, "unknown", 1)).toBe(editorialScene);
  });
  it("recovers from corrupt drafts and rejects unsupported versions", () => {
    expect(restoreScene("{")).toEqual(emptyScene);
    expect(restoreScene('{"version":2,"items":[]}')).toEqual(emptyScene);
    expect(
      sceneSchema.safeParse({
        version: 1,
        items: [{ ...editorialScene.items[0], width: -4 }],
      }).success,
    ).toBe(false);
  });
  it("rejects oversized scenes and non-finite coordinates", () => {
    expect(
      sceneSchema.safeParse({
        version: 1,
        items: Array(31).fill(editorialScene.items[0]),
      }).success,
    ).toBe(false);
    expect(() =>
      updateItem(editorialScene, editorialScene.items[0].id, { x: NaN }),
    ).toThrow();
  });
});
