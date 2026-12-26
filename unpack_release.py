"""Unpack the authenticated AdVira release for the Render build."""
import io
import os
from pathlib import Path, PurePosixPath
from zipfile import ZipFile
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

root = Path(__file__).resolve().parent
out = root / 'studio'
sealed = (root / 'studio.zip.enc').read_bytes()
key = bytes.fromhex(os.environ.pop("ADVIRA_RELEASE_KEY"))
content = AESGCM(key).decrypt(sealed[:12], sealed[12:], b"AdVira Studio distribution v1")
with ZipFile(io.BytesIO(content)) as archive:
    paths = [PurePosixPath(p) for p in archive.namelist()]
    if any(p.is_absolute() or '..' in p.parts for p in paths):
        raise ValueError("Invalid archive path")
    if not {'app.py','vision.py','studio.py','web/index.html','requirements-web.txt'} <= set(archive.namelist()):
        raise ValueError("Incomplete release")
    archive.extractall(out)
    print("AdVira release verified and unpacked.")
