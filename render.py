"""Анимация фотографии и потоковая запись кадров в FFmpeg."""
import io
import math
import random
import shutil
import subprocess
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageOps

FPS = 24
SIZES = {"4:5": (864, 1080), "9:16": (720, 1280), "1:1": (1080, 1080),
         "16:9": (1280, 720)}

def binary():
    if system := shutil.which("ffmpeg"):
        return system
    import imageio_ffmpeg
    return imageio_ffmpeg.get_ffmpeg_exe()

def read_photo(data):
    with Image.open(io.BytesIO(data), formats=["JPEG","PNG","WEBP"]) as img:
        if img.width * img.height > 20_000_000 or min(img.size) < 48:
            raise ValueError("Нужна фотография до 20 Мп, от 48 пикселей по каждой стороне.")
        img.thumbnail((2500,2500))
        img = ImageOps.exif_transpose(img)
        rgba = img.convert("RGBA")
        photo = Image.new("RGB", img.size, "#FAF7F1")
        photo.paste(rgba, mask=rgba.getchannel("A"))
        return photo

def compose(photo, size):
    # Сохраняем пропорции. Для сильно отличающихся форматов заполняем поля.
    w, h = size
    difference = (photo.width / photo.height) / (w / h)
    if .88 <= difference <= 1.13:
        return ImageOps.fit(photo, size, method=Image.Resampling.LANCZOS)
    small = ImageOps.fit(photo, (w//8,h//8)).filter(ImageFilter.GaussianBlur(7))
    bg = small.resize(size)
    main = ImageOps.contain(photo, size, method=Image.Resampling.LANCZOS)
    bg.paste(main, ((w-main.width)//2, (h-main.height)//2))
    return bg

def frames(photo, settings, ratio, seconds):
    w, h = SIZES[ratio]
    source = compose(photo, (w,h))
    motion, effect = settings["motion"], settings["effect"]
    if effect == "light":
        # Маленькая маска мягкого света движется по диагонали.
        y,x = np.mgrid[0:144,0:144].astype('float32')/144
        axis = x + .39*y
    if effect == "dust":
        rng = random.Random(15)
        motes = [(rng.random(),rng.random(),rng.uniform(.08,.45),
                  rng.random()*6.28, rng.uniform(.8,3.1)) for _ in range(54)]
    count = seconds*FPS
    for i in range(count):
        t = i/(count-1)
        ease = (1-math.cos(math.pi*t)) / 2
        if motion == "pan":
            z = 1.145 + .026*math.sin(t*math.pi)
            cx = ease if not settings["reverse"] else 1-ease
        else:
            z = 1 + .225*(ease if motion == "in" else 1-ease)
            cx = .5 + .06*math.sin(2*math.pi*t)
        dx,dy = w-w/z, h-h/z
        left, top = dx*cx, dy*(.5+.04*math.sin(math.pi*t))
        frame = source.resize((w,h), Image.Resampling.BILINEAR,
                              box=(left,top,left+w/z,top+h/z))
        if effect == "light":
            distance = axis - (2.18*t-.4)
            alpha = 42*np.exp(-(distance/.175)**2) + 14*np.exp(-(distance/.04)**2)
            mask = Image.fromarray(alpha.astype('uint8')).resize((w,h))
            frame.paste((255,249,221),(0,0,w,h),mask)
        if effect == "dust":
            draw = ImageDraw.Draw(frame,'RGBA')
            for px,py,v,phase,r in motes:
                u = (px + .03*math.sin(phase+t*4))*w
                a = ((py - v*t)%1)*h
                power = (.5+.5*math.cos(phase+13*t))**2
                for radius,opacity in [(r*3,26),(r*1.7,62),(r,232)]:
                    draw.ellipse((u-radius,a-radius,u+radius,a+radius),
                                 fill=(255,241,178,int(opacity*power)))
        yield frame

def encode(photo, settings, ratio, seconds, path: Path):
    w,h = SIZES[ratio]
    cmd = [binary(), "-hide_banner","-loglevel","error","-y","-f","rawvideo",
           "-pix_fmt","rgb24","-s",f"{w}x{h}","-r",str(FPS),"-i","pipe:0",
           "-an","-c:v","libx264","-threads","2","-preset","ultrafast","-crf","19",
           "-pix_fmt","yuv420p","-movflags","+faststart",str(path)]
    with subprocess.Popen(cmd, stdin=subprocess.PIPE) as process:
        try:
            for frame in frames(photo, settings, ratio, seconds):
                process.stdin.write(frame.tobytes())
            process.stdin.close()
            if process.wait(timeout=45):
                raise RuntimeError("FFmpeg")
        finally:
            if process.poll() is None:
                process.kill()
