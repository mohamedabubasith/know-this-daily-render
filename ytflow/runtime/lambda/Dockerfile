# Runs every node whose manifest says runtime: lambda (voice, stock media, telegram, ...).
FROM public.ecr.aws/lambda/python:3.12
RUN pip install --no-cache-dir "kokoro-onnx==0.6.1" soundfile requests pillow numpy boto3
RUN mkdir -p /opt/kokoro && cd /opt/kokoro && \
    python -c "import urllib.request as u; b='https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/'; [u.urlretrieve(b+f, f) for f in ('kokoro-v1.0.int8.onnx','voices-v1.0.bin')]" && ls -la
ENV KOKORO_DIR=/opt/kokoro HOME=/tmp
COPY sdk/ytflow_sdk ${LAMBDA_TASK_ROOT}/ytflow_sdk
COPY core/noderunner.py ${LAMBDA_TASK_ROOT}/noderunner.py
CMD ["noderunner.handler"]
