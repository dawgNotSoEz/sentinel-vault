from pathlib import Path
import sys
import threading
import time
import os
import uvicorn
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from starlette.middleware.trustedhost import TrustedHostMiddleware

root = Path(__file__).resolve().parent
sys.path.insert(0, (root / 'backend.txt').read_text(encoding='utf-8-sig').strip())
from app.main import app
from app.db.session import engine
from sqlalchemy import text

web = root / "web"
with engine.connect() as conn:
    conn.execute(text("SELECT id FROM users LIMIT 1"))
app.add_middleware(TrustedHostMiddleware, allowed_hosts=["127.0.0.1"])
app.mount("/assets", StaticFiles(directory=web / "assets"), name="assets")

@app.get("/favicon.svg", include_in_schema=False)
def favicon():
    return FileResponse(web / "favicon.svg")

@app.get("/", include_in_schema=False)
@app.get("/login", include_in_schema=False)
@app.get("/settings", include_in_schema=False)
@app.get("/keys", include_in_schema=False)
@app.get("/users", include_in_schema=False)
@app.get("/audit", include_in_schema=False)
def dashboard():
    return FileResponse(web / "index.html")

server = uvicorn.Server(uvicorn.Config(app,host="127.0.0.1",port=3217,access_log=False,proxy_headers=False))
stop = root / "stop.request"
pid = root / "server.pid"
def watch():
    while not stop.exists():
        time.sleep(.5)
    server.should_exit = True

stop.unlink(missing_ok=True)
pid.write_text(str(os.getpid()))
threading.Thread(target=watch, daemon=True).start()
try:
    server.run()
finally:
    pid.unlink(missing_ok=True)
    stop.unlink(missing_ok=True)
