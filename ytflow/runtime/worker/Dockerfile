# Runs every node whose manifest says runtime: worker (render, OpenCode) as a container task.
# Portable: the same image runs on Fargate, on your own server with docker, or anywhere else.
FROM public.ecr.aws/docker/library/node:22-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends \
      python3 python3-pip ffmpeg fonts-noto-core fonts-dejavu-core chromium git ca-certificates curl \
    && rm -rf /var/lib/apt/lists/*
RUN pip3 install --no-cache-dir --break-system-packages boto3 requests pillow numpy
RUN npm install -g opencode-ai && opencode --version || true
ENV PYTHONPATH=/app CHROME_PATH=/usr/bin/chromium PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium HOME=/root
WORKDIR /app
COPY sdk/ytflow_sdk /app/ytflow_sdk
CMD ["python3", "-m", "ytflow_sdk.worker_main"]
