"""Durable garment worker. Credentials stay in this server process, never the browser."""
import io
import logging
import os
import signal
import time
from collections import Counter

from PIL import Image, ImageOps
from rembg import new_session, remove
from supabase import create_client

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
Image.MAX_IMAGE_PIXELS = 25_000_000
client = create_client(os.environ["SUPABASE_URL"], os.environ["SUPABASE_SERVICE_ROLE_KEY"])
SESSION = None


def timeout(_signum, _frame):
    raise TimeoutError("Image processing exceeded its time limit")


def dominant_color(image):
    thumb = image.copy()
    thumb.thumbnail((64, 64))
    pixels = [(r // 32, g // 32, b // 32) for r, g, b, a in thumb.getdata() if a > 127]
    if not pixels:
        return "#808080"
    values = Counter(pixels).most_common(1)[0][0]
    return "#" + "".join(f"{v * 32 + 16:02x}" for v in values)


def process(job):
    global SESSION
    output_paths = []
    try:
        signal.alarm(180)
        raw = client.storage.from_("wardrobe").download(job["object_path"])
        if len(raw) > 10 * 1024 * 1024:
            raise ValueError("File exceeds 10 MB")
        image = Image.open(io.BytesIO(raw))
        if image.format not in ("PNG", "JPEG", "WEBP"):
            raise ValueError("Unsupported image type")
        if image.width * image.height > 25_000_000:
            raise ValueError("Image exceeds 25 megapixels")
        image = ImageOps.exif_transpose(image).convert("RGBA")
        image.thumbnail((1600, 1600))
        # Already isolated PNGs preserve their supplied alpha channel.
        if image.getchannel("A").getextrema()[0] < 255:
            cutout = image
        else:
            if SESSION is None:
                SESSION = new_session("u2netp")
            cutout = remove(image, session=SESSION).convert("RGBA")
        bbox = cutout.getchannel("A").getbbox()
        if not bbox:
            raise ValueError("No foreground detected")
        cutout = cutout.crop(bbox)
        base = f'{job["user_id"]}/{job["id"]}'
        for filename, size in (("cutout.png", (1600, 1600)), ("thumbnail.png", (320, 320))):
            output = cutout.copy()
            output.thumbnail(size)
            buf = io.BytesIO()
            output.save(buf, format="PNG")  # Fresh PNG: original EXIF/metadata is not copied.
            path = f"{base}/{filename}"
            client.storage.from_("wardrobe").upload(path, buf.getvalue(), {"content-type": "image/png", "upsert": "true"})
            output_paths.append(path)
        result = client.table("garments").update({"status": "ready", "cutout_path": output_paths[0], "thumbnail_path": output_paths[1], "color": dominant_color(cutout), "error": None, "locked_at": None}).eq("id", job["id"]).eq("status", "processing").eq("attempts", job["attempts"]).execute()
        if not result.data:
            client.storage.from_("wardrobe").remove(output_paths)
        logging.info("Processed garment %s", job["id"])
    except Exception:
        logging.exception("Garment processing failed: %s", job["id"])
        if output_paths:
            try:
                client.storage.from_("wardrobe").remove(output_paths)
            except Exception:
                logging.exception("Output cleanup failed")
        client.table("garments").update({"status": "failed" if job["attempts"] >= 3 else "queued", "locked_at": None, "error": "Could not isolate this garment. Retry or use the original image."}).eq("id", job["id"]).eq("attempts", job["attempts"]).execute()
    finally:
        signal.alarm(0)


if __name__ == "__main__":
    signal.signal(signal.SIGALRM, timeout)
    logging.info("VogueBlanc image worker started")
    while True:
        try:
            jobs = client.rpc("claim_garment").execute().data
            if jobs:
                process(jobs[0])
            else:
                time.sleep(5)
        except Exception:
            logging.exception("Worker iteration failed; retrying in 10 seconds")
            time.sleep(10)
