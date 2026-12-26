"""Сервер студии AdVira."""
from pathlib import Path
import tempfile, os

import threading
from typing import Annotated, Literal
from fastapi import FastAPI, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from starlette.background import BackgroundTask
from PIL import Image
from director import plan
from render import read_photo, encode

ROOT = Path(__file__).resolve().parent
STATIC = ROOT / "static"
MAX = 12 * 1024 * 1024
lock = threading.Lock()
app = FastAPI(title="AdVira Studio",docs_url=None, redoc_url=None, openapi_url=None)
HOST=os.getenv("RENDER_EXTERNAL_HOSTNAME","localhost")
app.mount("/static", StaticFiles(directory=STATIC), name="static")
Motion = Literal["auto","in","out","pan"]
Effect = Literal["auto","plain","light","dust"]
Ratio = Literal["4:5","9:16","1:1","16:9"]

@app.middleware("http")
async def limit(request, call_next):
    from fastapi.responses import JSONResponse
    if request.method == "POST":
        size = request.headers.get("content-length","")
        if not size.isdecimal() or int(size)>MAX+65536:
            return JSONResponse({"detail":"Максимальный размер фото 12 МБ."}, status_code=413)
        origin = request.headers.get("origin")
        if origin and origin != "https://"+HOST and not (HOST == "localhost" and origin == str(request.base_url).rstrip("/")):
            return JSONResponse({"detail":"Откройте страницу студии и повторите попытку."}, status_code=403)
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Referrer-Policy"] = "no-referrer"
    if request.method == "POST":
        response.headers["Cache-Control"] = "no-store"
    return response

@app.get("/healthz")
def health():
    return {"status":"ok"}

@app.get("/")
def home():
    return FileResponse(STATIC / "index.html")

@app.post("/api/plan")
def analyze(prompt: Annotated[str, Form(max_length=400)]="",
            motion: Annotated[Motion, Form()]="auto", effect: Annotated[Effect, Form()]="auto"):
    return plan(prompt, motion, effect)

@app.post("/api/video", response_class=FileResponse)
def video(photo: UploadFile, prompt: Annotated[str, Form(max_length=400)]="",
          ratio: Annotated[Ratio, Form()]="4:5", seconds: Annotated[int, Form()]=6,
          motion: Annotated[Motion, Form()]="auto", effect: Annotated[Effect, Form()]="auto"):
    if seconds not in (6,10,15):
        raise HTTPException(422,"Выберите 6, 10 или 15 секунд.")
    if not lock.acquire(False):
        raise HTTPException(429,"Уже создаётся другой ролик. Попробуйте чуть позже.")
    try:
        raw = photo.file.read(MAX+1)
        if len(raw)>MAX:
            raise HTTPException(413,"Максимальный размер фото 12 МБ.")
        try:
            image = read_photo(raw)
        except (OSError,ValueError,SyntaxError,Image.DecompressionBombError) as error:
            raise HTTPException(400,"Проверьте фото. Нужен JPEG, PNG или WebP от 48 пикселей до 20 Мп.") from error
        temp = tempfile.TemporaryDirectory(prefix="advira-")
        path = Path(temp.name)/"AdVira.mp4"
        try:
            encode(image, plan(prompt,motion,effect), ratio, seconds, path)
            return FileResponse(path,filename=path.name,media_type="video/mp4",
                                background=BackgroundTask(temp.cleanup))
        except Exception as error:
            temp.cleanup()
            raise HTTPException(500,"Ошибка кодирования. Проверьте установку FFmpeg с libx264.") from error
    finally:
        lock.release()

from store import probe
@app.on_event('startup')
def check_services():
    probe()
