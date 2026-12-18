"""What a node gets as self.ctx: files, keys and logging.

Nodes only ever call these methods, so they don't know where they run.
Context is the interface; AwsContext (S3 + Parameter Store) and LocalContext
(a local folder + env vars) implement it. Moving off AWS means writing one more
subclass, for example for MinIO + a .env file on your own server.
"""
import mimetypes
import os
import time


class Context:
    def __init__(self, run_id, node_id, workdir):
        self.run_id = run_id
        self.node_id = node_id
        self.workdir = workdir
        self.logs = []
        os.makedirs(workdir, exist_ok=True)

    def log(self, msg):
        line = f"{time.strftime('%H:%M:%S')} {msg}"
        print(line, flush=True)
        self.logs.append(line[:500])
        del self.logs[:-60]

    def path(self, name):
        p = os.path.join(self.workdir, name)
        os.makedirs(os.path.dirname(p), exist_ok=True)
        return p

    def file_key(self, name):
        return f"runs/{self.run_id}/{self.node_id}/{name}"

    # storage and secrets: implemented per platform
    def get_key(self, name):
        raise NotImplementedError

    def upload(self, local_path, mime=None, name=None, extra=None):
        raise NotImplementedError

    def download(self, ref, name=None):
        raise NotImplementedError

    def share_link(self, ref, seconds=3600):
        raise NotImplementedError


class AwsContext(Context):
    KEY_PREFIX = "/ytflow/keys/"
    _clients = {}

    def __init__(self, run_id, node_id, bucket, workdir):
        super().__init__(run_id, node_id, workdir)
        self.bucket = bucket

    @classmethod
    def _c(cls, name):
        if name not in cls._clients:
            import boto3
            from botocore.config import Config
            if name == "s3":
                # SigV4 + regional endpoint: newer buckets reject old-style signed links.
                region = os.environ.get("AWS_REGION") or os.environ.get("AWS_DEFAULT_REGION")
                cls._clients[name] = boto3.client("s3", region_name=region, config=Config(signature_version="s3v4", s3={"addressing_style": "virtual"}))
            else:
                cls._clients[name] = boto3.client(name)
        return cls._clients[name]

    def get_key(self, name):
        ssm = self._c("ssm")
        try:
            return ssm.get_parameter(Name=self.KEY_PREFIX + name, WithDecryption=True)["Parameter"]["Value"]
        except ssm.exceptions.ParameterNotFound:
            return None

    def upload(self, local_path, mime=None, name=None, extra=None):
        key = self.file_key(name or os.path.basename(local_path))
        mime = mime or mimetypes.guess_type(local_path)[0] or "application/octet-stream"
        self._c("s3").upload_file(local_path, self.bucket, key, ExtraArgs={"ContentType": mime})
        ref = {"key": key, "mime": mime}
        ref.update(extra or {})
        return ref

    def download(self, ref, name=None):
        dest = self.path(name or os.path.basename(ref["key"]))
        self._c("s3").download_file(self.bucket, ref["key"], dest)
        return dest

    def share_link(self, ref, seconds=3600):
        return self._c("s3").generate_presigned_url("get_object", Params={"Bucket": self.bucket, "Key": ref["key"]},
                                                     ExpiresIn=seconds)
