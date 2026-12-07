"use client";
import { useEffect, useRef, useState } from "react";
import {
  Stage,
  Layer,
  Image as CanvasImage,
  Transformer,
  Rect,
  Text,
} from "react-konva";
import type Konva from "konva";
import useImage from "use-image";
import {
  ArrowDown,
  ArrowUp,
  Check,
  Download,
  Plus,
  Redo2,
  Save,
  Trash2,
  Undo2,
  Copy,
  Globe,
  Move,
} from "lucide-react";
import {
  categories,
  type FashionEvent,
  type Garment,
  type Scene,
  type SceneItem,
} from "@/lib/types";
import { emptyScene, moveLayer, updateItem } from "@/lib/scene";
import { harmony } from "@/lib/palette";
import { downloadBlob, renderLookbook } from "@/lib/export";

type Props = {
  garments: Garment[];
  initialScene: Scene;
  initialTitle: string;
  initialEvent: string;
  events: FashionEvent[];
  handle: string;
  onSave: (scene: Scene, title: string, eventId: string) => Promise<void>;
  onPublish: (blob: Blob, title: string) => Promise<void>;
  notify: (message: string) => void;
};
function Piece({
  item,
  garment,
  selected,
  onSelect,
  onChange,
}: {
  item: SceneItem;
  garment?: Garment;
  selected: boolean;
  onSelect: () => void;
  onChange: (patch: Partial<SceneItem>) => void;
}) {
  const [image] = useImage(garment?.src || "", "anonymous");
  const ref = useRef<Konva.Image>(null);
  const transformer = useRef<Konva.Transformer>(null);
  useEffect(() => {
    if (selected && ref.current) transformer.current?.nodes([ref.current]);
  }, [selected, image]);
  if (!garment)
    return (
      <Text
        x={item.x}
        y={item.y}
        width={item.width}
        text="Missing garment — select its layer to remove"
        fontSize={14}
        fill="#8c3939"
        onClick={onSelect}
        onTap={onSelect}
      />
    );
  return (
    <>
      <CanvasImage
        ref={ref}
        image={image}
        {...item}
        draggable
        onClick={onSelect}
        onTap={onSelect}
        onDragStart={onSelect}
        onDragEnd={(e) =>
          onChange({
            x: Math.max(-200, Math.min(480, Math.round(e.target.x() / 5) * 5)),
            y: Math.max(-300, Math.min(680, Math.round(e.target.y() / 5) * 5)),
          })
        }
        onTransformEnd={() => {
          const node = ref.current!;
          const width = Math.min(
            1000,
            Math.max(20, node.width() * node.scaleX()),
          );
          const height = Math.min(
            1400,
            Math.max(20, node.height() * node.scaleY()),
          );
          node.scaleX(1);
          node.scaleY(1);
          onChange({
            x: Math.max(-500, Math.min(1000, node.x())),
            y: Math.max(-700, Math.min(1400, node.y())),
            width,
            height,
            rotation: node.rotation(),
          });
        }}
      />
      {selected && (
        <Transformer
          ref={transformer}
          flipEnabled={false}
          rotateEnabled
          anchorSize={11}
          borderStroke="#636a4e"
          anchorStroke="#636a4e"
          anchorFill="#fff"
          keepRatio
          enabledAnchors={[
            "top-left",
            "top-right",
            "bottom-left",
            "bottom-right",
          ]}
          boundBoxFunc={(oldBox, newBox) =>
            Math.abs(newBox.width) < 20 ||
            Math.abs(newBox.height) < 20 ||
            Math.abs(newBox.width) > 1000 ||
            Math.abs(newBox.height) > 1400
              ? oldBox
              : newBox
          }
        />
      )}
    </>
  );
}
export default function Studio({
  garments,
  initialScene,
  initialTitle,
  initialEvent,
  events,
  handle,
  onSave,
  onPublish,
  notify,
}: Props) {
  const [scene, setScene] = useState<Scene>(initialScene);
  const [selected, setSelected] = useState<string | null>(null);
  const [title, setTitle] = useState(initialTitle || "Untitled look");
  const [eventId, setEventId] = useState(initialEvent);
  const [category, setCategory] = useState("All");
  const [past, setPast] = useState<Scene[]>([]);
  const [future, setFuture] = useState<Scene[]>([]);
  const [width, setWidth] = useState(500);
  const [busy, setBusy] = useState(false);
  const [draftStatus, setDraftStatus] = useState("");
  const frame = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) =>
      setWidth(Math.min(500, entry.contentRect.width)),
    );
    observer.observe(frame.current!);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    try {
      localStorage.setItem("vb-draft", JSON.stringify(scene));
      localStorage.setItem("vb-draft-title", title);
      localStorage.setItem("vb-draft-event", eventId);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- Reflect the result of writing to external browser storage.
      setDraftStatus("Draft saved on this device");
    } catch {
      setDraftStatus("Device storage unavailable — save to your account");
    }
  }, [scene, title, eventId]);

  const commit = (next: Scene) => {
    if (next === scene) return;
    setPast((p) => [...p.slice(-39), scene]);
    setFuture([]);
    setScene(next);
  };
  const item = scene.items.find((i) => i.id === selected);
  const change = (patch: Partial<SceneItem>) => {
    if (selected) commit(updateItem(scene, selected, patch));
  };
  const palette = [
    ...new Set(
      scene.items
        .map((i) => garments.find((g) => g.id === i.garmentId)?.color)
        .filter((c): c is string => !!c),
    ),
  ];
  const feedback = harmony(palette);
  const action = async (fn: () => Promise<void>) => {
    setBusy(true);
    try {
      await fn();
    } catch (error) {
      notify(
        error instanceof Error
          ? error.message
          : "Something went wrong. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  };
  const exportImage = () =>
    renderLookbook(
      scene,
      garments,
      title,
      handle,
      events.find((e) => e.id === eventId)?.title,
    );
  const add = (garment: Garment) => {
    if (scene.items.length >= 30) {
      notify("A look can contain up to 30 pieces.");
      return;
    }
    const id = crypto.randomUUID();
    commit({
      ...scene,
      items: [
        ...scene.items,
        {
          id,
          garmentId: garment.id,
          x: 155,
          y: 160,
          width: 190,
          height: 225,
          rotation: 0,
        },
      ],
    });
    setSelected(id);
  };
  return (
    <div className="studio-layout">
      <aside className="garment-panel">
        <div className="panel-heading">
          <h3>Your pieces</h3>
          <span>{garments.length}</span>
        </div>
        <p className="muted small">Select a piece to add it to the canvas.</p>
        <div className="mini-tabs">
          {["All", ...categories].map((c) => (
            <button
              key={c}
              className={category === c ? "active" : ""}
              onClick={() => setCategory(c)}
            >
              {c}
            </button>
          ))}
        </div>
        <div className="garment-grid">
          {garments
            .filter((g) => category === "All" || g.category === category)
            .map((g) => (
              <button
                className="garment-card"
                key={g.id}
                onClick={() => add(g)}
              >
                <div>
                  <img src={g.src} alt="" />
                  <span className="add-piece">
                    <Plus size={14} />
                  </span>
                </div>
                <span>{g.name}</span>
                <small>{g.category}</small>
              </button>
            ))}
        </div>
      </aside>
      <section className="canvas-panel" aria-label="Outfit canvas">
        <div className="canvas-toolbar">
          <span className="eyebrow">THE STYLING CANVAS</span>
          <div className="inline">
            <button
              className="icon-button"
              aria-label="Undo"
              disabled={!past.length}
              onClick={() => {
                setFuture([scene, ...future]);
                setScene(past[past.length - 1]);
                setPast(past.slice(0, -1));
              }}
            >
              <Undo2 size={17} />
            </button>
            <button
              className="icon-button"
              aria-label="Redo"
              disabled={!future.length}
              onClick={() => {
                setPast([...past, scene]);
                setScene(future[0]);
                setFuture(future.slice(1));
              }}
            >
              <Redo2 size={17} />
            </button>
          </div>
        </div>
        <div ref={frame} className="canvas-frame">
          <Stage
            width={width}
            height={width * 1.4}
            scaleX={width / 500}
            scaleY={width / 500}
            onMouseDown={(e) => {
              if (
                e.target === e.target.getStage() ||
                e.target.name() === "background"
              )
                setSelected(null);
            }}
            onTouchStart={(e) => {
              if (
                e.target === e.target.getStage() ||
                e.target.name() === "background"
              )
                setSelected(null);
            }}
          >
            <Layer>
              <Rect name="background" width={500} height={700} fill="#f4f2ec" />
              {!scene.items.length && (
                <Text
                  x={70}
                  y={310}
                  width={360}
                  align="center"
                  text="Every great look starts\nwith a single piece."
                  fontFamily="Georgia"
                  fontSize={27}
                  lineHeight={1.5}
                  fill="#8a887d"
                  listening={false}
                />
              )}
              {scene.items.map((i) => (
                <Piece
                  key={i.id}
                  item={i}
                  garment={garments.find((g) => g.id === i.garmentId)}
                  selected={selected === i.id}
                  onSelect={() => setSelected(i.id)}
                  onChange={(patch) => commit(updateItem(scene, i.id, patch))}
                />
              ))}
            </Layer>
          </Stage>
        </div>
        <div className="canvas-foot">
          <span>
            <Move size={13} /> Drag to arrange · select to transform
          </span>
          <button
            className="text-button"
            disabled={!scene.items.length}
            onClick={() => {
              commit(emptyScene);
              setSelected(null);
            }}
          >
            Clear canvas
          </button>
        </div>
      </section>
      <aside className="details-panel">
        <div className="panel-heading">
          <h3>The details</h3>
          <span>01 / EDIT</span>
        </div>
        <label>
          Look name
          <input
            value={title}
            maxLength={50}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Give your look a name"
          />
        </label>
        <label>
          Dress for an occasion
          <select value={eventId} onChange={(e) => setEventId(e.target.value)}>
            <option value="">Just for me</option>
            {events.map((e) => (
              <option key={e.id} value={e.id}>
                {e.title}
              </option>
            ))}
          </select>
        </label>
        <div className="palette-card">
          <span className="eyebrow">COLOR NOTES</span>
          <div className="swatches">
            {palette.map((c) => (
              <span key={c} style={{ background: c }} title={c} />
            ))}
          </div>
          <h3>{feedback.title}</h3>
          <p>{feedback.description}</p>
          <small>A color observation, never a style rule.</small>
        </div>
        <div className="layer-panel">
          <div className="panel-heading">
            <h3>Layers</h3>
            <small>FRONT TO BACK</small>
          </div>
          {[...scene.items].reverse().map((i) => (
            <button
              key={i.id}
              className={"layer-row " + (selected === i.id ? "selected" : "")}
              onClick={() => setSelected(i.id)}
            >
              <span>
                {garments.find((g) => g.id === i.garmentId)?.name ||
                  "Missing garment"}
              </span>
              {selected === i.id && <Check size={14} />}
            </button>
          ))}
          {!scene.items.length && (
            <p className="small muted">Your pieces will appear here.</p>
          )}
        </div>
        {item && (
          <div className="transform-controls">
            <label>
              Position X
              <input
                aria-label="Position X"
                type="range"
                min={-200}
                max={480}
                value={item.x}
                onChange={(e) => change({ x: +e.target.value })}
              />
            </label>
            <label>
              Position Y
              <input
                aria-label="Position Y"
                type="range"
                min={-300}
                max={680}
                value={item.y}
                onChange={(e) => change({ y: +e.target.value })}
              />
            </label>
            <label>
              Size
              <input
                aria-label="Garment size"
                type="range"
                min={40}
                max={450}
                value={item.width}
                onChange={(e) =>
                  change({
                    width: +e.target.value,
                    height: Math.min(
                      1400,
                      Math.max(
                        20,
                        (item.height * +e.target.value) / item.width,
                      ),
                    ),
                  })
                }
              />
            </label>
            <label>
              Rotation · {Math.round(item.rotation)}°
              <input
                aria-label="Rotation"
                type="range"
                min={-180}
                max={180}
                value={item.rotation}
                onChange={(e) => change({ rotation: +e.target.value })}
              />
            </label>
            <div className="inline">
              <button
                className="icon-button"
                aria-label="Move layer forward"
                onClick={() => commit(moveLayer(scene, item.id, 1))}
              >
                <ArrowUp size={17} />
              </button>
              <button
                className="icon-button"
                aria-label="Move layer backward"
                onClick={() => commit(moveLayer(scene, item.id, -1))}
              >
                <ArrowDown size={17} />
              </button>
              <button
                className="icon-button"
                aria-label="Duplicate garment"
                disabled={scene.items.length >= 30}
                onClick={() => {
                  const id = crypto.randomUUID();
                  commit({
                    ...scene,
                    items: [
                      ...scene.items,
                      { ...item, id, x: Math.min(480, item.x + 15) },
                    ],
                  });
                  setSelected(id);
                }}
              >
                <Copy size={17} />
              </button>
              <button
                className="icon-button"
                aria-label="Remove garment"
                onClick={() => {
                  commit({
                    ...scene,
                    items: scene.items.filter((i) => i.id !== item.id),
                  });
                  setSelected(null);
                }}
              >
                <Trash2 size={17} />
              </button>
            </div>
          </div>
        )}
        <button
          className="button dark full"
          disabled={busy || !scene.items.length}
          onClick={() => action(() => onSave(scene, title, eventId))}
        >
          <Save size={16} /> Save look
        </button>
        <button
          className="button full"
          disabled={busy || !scene.items.length}
          onClick={() =>
            action(async () => {
              downloadBlob(await exportImage(), "vogueblanc-lookbook.png");
              notify("Your 1080 × 1920 lookbook is ready.");
            })
          }
        >
          <Download size={16} /> Export lookbook
        </button>
        <button
          className="text-button publish"
          disabled={busy || !scene.items.length}
          onClick={() =>
            action(async () => onPublish(await exportImage(), title))
          }
        >
          <Globe size={14} /> Publish to the community
        </button>
        <p className="small muted save-status" role="status">
          {busy ? "Working on your look…" : draftStatus}
        </p>
      </aside>
    </div>
  );
}
