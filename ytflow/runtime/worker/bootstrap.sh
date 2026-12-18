#!/bin/bash
# Starts a worker on a plain public base image (node:22-bookworm-slim), for accounts that can't build images.
# On your own server you'd use runtime/worker/Dockerfile instead and skip this.
set -e
export DEBIAN_FRONTEND=noninteractive
apt-get update -qq
apt-get install -y -qq --no-install-recommends python3 python3-pip ffmpeg fonts-noto-core fonts-dejavu-core ca-certificates git curl >/dev/null
pip3 install -q --no-cache-dir --break-system-packages boto3 requests pillow numpy
mkdir -p /app && cd /app
python3 -c "import boto3,os,zipfile;boto3.client('s3').download_file(os.environ['ARTIFACT_BUCKET'],os.environ['CORE_KEY'],'/app/core.zip');zipfile.ZipFile('/app/core.zip').extractall('/app')"
export PYTHONPATH=/app
exec python3 -m ytflow_sdk.worker_main
