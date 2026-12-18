"""Lambda runtime for nodes whose manifest says runtime: lambda."""
import os

import boto3

from ytflow_sdk.executor import execute

MODEL_DIR = os.environ.get("KOKORO_DIR", "/tmp/kokoro")
MODEL_PREFIX = os.environ.get("MODEL_PREFIX", "")


def fetch_models():
    """Big model files live in S3 (models/...) and are copied to /tmp once per warm Lambda."""
    if not MODEL_PREFIX:
        return
    os.makedirs(MODEL_DIR, exist_ok=True)
    s3 = boto3.client("s3")
    bucket = os.environ["ARTIFACT_BUCKET"]
    for f in ("kokoro-v1.0.int8.onnx", "voices-v1.0.bin"):
        dest = os.path.join(MODEL_DIR, f)
        if not os.path.exists(dest):
            s3.download_file(bucket, MODEL_PREFIX + f, dest + ".part")
            os.rename(dest + ".part", dest)


def handler(ev, _ctx):
    if ev.get("nodeType", "kokoro_voice") == "kokoro_voice":
        fetch_models()
    return execute(ev["runId"], ev["nodeId"], int(ev.get("attempt", 1)))
