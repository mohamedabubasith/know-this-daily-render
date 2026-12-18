"""Run a node on your own computer, without AWS: files live in a local folder."""
import mimetypes
import os
import shutil

from .context import Context


class LocalContext(Context):
    """Same methods as the cloud Context. Keys come from env vars YTFLOW_KEY_<NAME>."""

    def __init__(self, store, node_id="local"):
        super().__init__("local", node_id, os.path.join(store, "_work", node_id))
        self.store = store

    def get_key(self, name):
        return os.environ.get("YTFLOW_KEY_" + name)

    def upload(self, local_path, mime=None, name=None, extra=None):
        key = self.file_key(name or os.path.basename(local_path))
        dest = os.path.join(self.store, key)
        os.makedirs(os.path.dirname(dest), exist_ok=True)
        shutil.copy(local_path, dest)
        ref = {"key": key, "mime": mime or mimetypes.guess_type(local_path)[0] or "application/octet-stream"}
        ref.update(extra or {})
        return ref

    def download(self, ref, name=None):
        dest = self.path(name or os.path.basename(ref["key"]))
        src = ref["key"] if os.path.isabs(ref["key"]) else os.path.join(self.store, ref["key"])
        shutil.copy(src, dest)
        return dest

    def share_link(self, ref, seconds=3600):
        return "file://" + os.path.join(self.store, ref["key"])
