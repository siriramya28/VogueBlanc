export const categories = [
  "Top",
  "Bottom",
  "Outerwear",
  "Footwear",
  "Accessory",
] as const;
export type Category = (typeof categories)[number];
export type Garment = {
  id: string;
  name: string;
  category: Category;
  color: string;
  src: string;
  status?: "queued" | "processing" | "ready" | "failed";
  object_path?: string;
  cutout_path?: string | null;
  error?: string | null;
};
export type SceneItem = {
  id: string;
  garmentId: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
};
export type Scene = { version: 1; items: SceneItem[] };
export type Outfit = {
  id: string;
  title: string;
  event_id: string | null;
  scene: Scene;
  updated_at?: string;
};
export type FashionEvent = {
  id: string;
  title: string;
  city: string;
  venue: string;
  category: string;
  starts_at: string;
  description: string;
  dress_code: string;
  capacity: number;
  available: number;
  image: string;
  published: boolean;
  demo: boolean;
};
export type Reservation = {
  id: string;
  event_id: string;
  created_at: string;
  status: "active" | "cancelled";
};
export type Lookbook = {
  id: string;
  title: string;
  handle: string;
  image_path: string;
  user_id?: string;
};
