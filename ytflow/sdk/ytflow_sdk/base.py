"""The base class every node inherits.

A node is a folder with two files:
  node.json   - the manifest: name, version, ports, config fields, retry policy
  handler.py  - one class that subclasses BaseNode and implements run()

run() gets the values on its input ports and its config, and returns a dict
with one entry per output port. Files travel between nodes as refs:
  {"key": "runs/<run>/<node>/voice.wav", "mime": "audio/wav"}
Use self.ctx.download(ref) and self.ctx.upload(path) to move them.
"""


class NodeError(Exception):
    """A failure that retrying will not fix (bad config, missing key). No retry."""
    retryable = False


class RetryableError(Exception):
    """A failure worth retrying (timeout, rate limit, 5xx). Any other exception also retries."""
    retryable = True


class BaseNode:
    def __init__(self, ctx, manifest):
        self.ctx = ctx
        self.manifest = manifest

    # ---- helpers available to every node ----
    @property
    def log(self):
        return self.ctx.log

    def config_with_defaults(self, config):
        """Fill defaults from the manifest and check required fields."""
        out = dict(config or {})
        for field in self.manifest.get("config", []):
            key = field["key"]
            if out.get(key) in (None, "") and "default" in field:
                out[key] = field["default"]
            if field.get("required") and out.get(key) in (None, ""):
                raise NodeError(f"Setting '{field.get('label', key)}' is required")
            if field.get("type") == "number" and out.get(key) not in (None, ""):
                try:
                    out[key] = float(out[key])
                except (TypeError, ValueError):
                    raise NodeError(f"Setting '{field.get('label', key)}' must be a number")
        return out

    def check_inputs(self, inputs):
        for port in self.manifest.get("inputs", []):
            if port.get("required") and inputs.get(port["name"]) in (None, "", []):
                raise NodeError(f"Input '{port['name']}' is required but nothing is connected to it")
        return inputs

    # ---- the one method a node must implement ----
    def run(self, inputs, config):
        raise NotImplementedError("A node must implement run(inputs, config)")
