"""Worker contract tests with real image decoding/model inference and in-memory I/O."""
import io
import logging
import os
import signal
import unittest
from types import SimpleNamespace
from unittest.mock import patch

os.environ.setdefault("SUPABASE_URL", "http://127.0.0.1:54321")
os.environ.setdefault("SUPABASE_SERVICE_ROLE_KEY", "test-only-key")
from PIL import Image, ImageDraw
import worker

logging.disable(logging.CRITICAL)

class FakeService:
    def __init__(self, raw, deleted=False):
        self.raw, self.deleted = raw, deleted
        self.outputs, self.changes, self.removed = {}, [], []
        self.storage = self
    def from_(self, _bucket): return self
    def download(self, _path): return self.raw
    def upload(self, path, data, _options): self.outputs[path] = data
    def remove(self, paths):
        self.removed.extend(paths)
        for path in paths: self.outputs.pop(path, None)
    def table(self, _name): return self
    def update(self, value): self.changes.append(value); return self
    def eq(self, _column, _value): return self
    def execute(self): return SimpleNamespace(data=[] if self.deleted else [{"id":"test"}])


def fixture(transparent=True):
    image=Image.new("RGBA",(240,320),(255,255,255,0 if transparent else 255))
    ImageDraw.Draw(image).polygon([(70,45),(95,35),(145,35),(170,45),(215,150),(177,168),(155,110),(163,280),(77,280),(85,110),(63,168),(25,150)], fill=(40,60,100,255))
    out=io.BytesIO();image.save(out,format="PNG");return out.getvalue()

class WorkerTests(unittest.TestCase):
    def run_job(self, raw, attempts=1, deleted=False):
        service=FakeService(raw,deleted)
        job={"id":"garment","user_id":"member","object_path":"member/garment/original.png","attempts":attempts}
        with patch.object(worker,"client",service): worker.process(job)
        return service
    def test_transparent_input_is_preserved_and_cropped(self):
        service=self.run_job(fixture())
        self.assertEqual(service.changes[-1]["status"],"ready")
        self.assertEqual(len(service.outputs),2)
        cutout=Image.open(io.BytesIO(service.outputs["member/garment/cutout.png"]))
        self.assertEqual(cutout.mode,"RGBA")
        self.assertLess(cutout.width,240)
        self.assertEqual(cutout.getchannel("A").getextrema(),(0,255))
    def test_real_model_removes_an_opaque_background(self):
        service=self.run_job(fixture(False))
        self.assertEqual(service.changes[-1]["status"],"ready")
        cutout=Image.open(io.BytesIO(service.outputs["member/garment/cutout.png"]))
        minimum, maximum=cutout.getchannel("A").getextrema()
        self.assertLess(minimum,20)
        self.assertGreater(maximum,200)
    def test_bad_files_retry_then_fail(self):
        self.assertEqual(self.run_job(b'not an image').changes[-1]["status"],"queued")
        self.assertEqual(self.run_job(b'not an image',attempts=3).changes[-1]["status"],"failed")
    def test_deleted_job_cleans_outputs(self):
        service=self.run_job(fixture(),deleted=True)
        self.assertEqual(service.outputs,{})
        self.assertEqual(len(service.removed),2)

if __name__ == "__main__":
    signal.signal(signal.SIGALRM,worker.timeout)
    unittest.main()
