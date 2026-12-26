"""Private link between the studio and its managed database and receipt storage."""
import os, secrets, logging, httpx
from fastapi import HTTPException
from cryptography.fernet import Fernet
from functools import lru_cache

@lru_cache
def cipher():
    return Fernet(os.environ['BILLING_FERNET'])

@lru_cache
def client():
    return httpx.Client(timeout=15, headers={
        'OAI-Sites-Authorization':'Bearer '+os.environ['STORE_AUTH'],
        'X-Store-Key':os.environ['STORE_KEY']})

def call(op, **params):
    try:
        r=client().post(os.environ['STORE_URL']+'/records', json=dict(op=op,**params))
        r.raise_for_status()
        return r.json()
    except Exception as exc:
        code=getattr(getattr(exc,'response',None),'status_code',None)
        logging.error("Storage %s: %s %s",op,type(exc).__name__,code)
        raise HTTPException(503,'Хранилище недоступно. Повторите через минуту.') from None

def probe():
    if not call("ping").get("ok"):
        raise RuntimeError('Database unavailable')
    token=secrets.token_hex(16)
    payload=cipher().encrypt(b"storage test").decode()
    try:
        call("put",id=token,data=payload)
        if call("read",id=token).get("data") != payload:
            raise RuntimeError('Object storage unavailable')
    finally:
        call("remove",id=token)
    print("AdVira: database and receipt storage ready",flush=True)
