"""Entry point of the Fargate worker: runs one node, exit code 0 on success."""
import os
import sys

from .executor import execute

if __name__ == "__main__":
    try:
        execute(os.environ["RUN_ID"], os.environ["NODE_ID"], int(os.environ.get("ATTEMPT", "1")))
    except Exception:
        sys.exit(1)
