import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent

# Read .env.local if present
env_local = BASE_DIR / ".env.local"
if env_local.exists():
    with open(env_local, "r", encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if not line or line.startswith("#"):
                continue
            if "=" in line:
                k, v = line.split("=", 1)
                v = v.strip().strip("'").strip('"')
                os.environ.setdefault(k.strip(), v)

DATABASE_URL = os.getenv(
    "DATABASE_URL",
    "postgresql://postgres:Aman20042006!%40%23@localhost:5432/shopping_mart"
)
SESSION_SECRET = os.getenv(
    "SESSION_SECRET",
    "shopping_mart_session_secret_998877665544332211_xyz"
)
JWT_ALGORITHM = "HS256"
