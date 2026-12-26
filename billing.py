import re, hmac, os, io, time, secrets, json, hashlib, threading
from collections import deque
from fastapi import APIRouter, Request, Response, Form, UploadFile, HTTPException
from fastapi.responses import FileResponse
from cryptography.fernet import InvalidToken
from pathlib import Path
from store import call, cipher
from render import read_photo
from PIL import Image
from typing import Literal

router=APIRouter()
PLANS={"START":(100,10),"PRO":(250,30),"BUSINESS":(500,80)}
MONTH=30*86400
USER="av_account"
ADMIN="av_admin"
_attempts={}
_guard=threading.Lock()

def now(): return int(time.time())

def check(ok,msg,code=400):
    if not ok: raise HTTPException(code,msg)

def throttle(key,limit,period):
    with _guard:
        hits=_attempts.setdefault(key,deque())
        while hits and hits[0]<=now()-period: hits.popleft()
        check(len(hits)<limit,"Слишком много попыток. Попробуйте позже.",429)
        hits.append(now())
        if len(_attempts)>2000:
            for k in list(_attempts):
                if not _attempts[k] or _attempts[k][-1]<now()-3600: del _attempts[k]

def password(p,salt=None):
    salt=salt or secrets.token_hex(16)
    return salt+":"+hashlib.pbkdf2_hmac("sha256",p.encode(),bytes.fromhex(salt),600000).hex()

def matches(p,stored):
    return hmac.compare_digest(password(p,stored.split(":")[0]),stored)

def ident(value):
    return hmac.digest(os.environ['ID_KEY'].encode(),value.encode(),"sha256").hex()

def seal(data):
    return cipher().encrypt(json.dumps(data,ensure_ascii=False).encode()).decode()

def unpack(data): return json.loads(cipher().decrypt(data.encode()))

def load(uid):
    row=call("get",id=uid)
    return (unpack(row['data']),row['revision']) if row.get("data") else ({},0)

def save(uid,u,rev):
    req=u.get("request",{})
    result=call("save",id=uid,rev=rev,data=seal(u),state=req.get("state","none"),stamp=req.get("date",0))
    check(result.get('ok'),"Данные уже изменились. Обновите страницу.",409)

def cookie(response,name,uid,ttl):
    response.set_cookie(name,seal([name,uid]),max_age=ttl,secure=True,httponly=True,samesite="lax",path="/")

def session(request,admin=False,optional=False):
    name=ADMIN if admin else USER
    try:
        key,uid=json.loads(cipher().decrypt(request.cookies.get(name,"").encode(),ttl=1800 if admin else MONTH))
        if key==name and uid: return uid
    except (InvalidToken,ValueError,TypeError): pass
    if optional: return None
    raise HTTPException(401,"Войдите в аккаунт." if not admin else "Войдите как администратор.")

def view(u):
    tier=u.get('tier','')
    if tier and u["expires"]>now():
        maximum=PLANS[tier][1]
        left=max(0,maximum-u["used"])
    elif tier:
        maximum=left=0
    else:
        tier="TRIAL"
        maximum=3
        left=max(0,3-u['trial'])
    req=u.get('request',{})
    return dict(phone=u['phone'],tier=tier,expires=u.get("expires",0),maximum=maximum,left=left,
        state=req.get('state',''),choice=req.get('choice',''),payment=os.environ['PAY_NUMBER'])

def current(request):
    uid=session(request)
    u,rev=load(uid)
    check(u,"Войдите заново.",401)
    return uid,u,rev

def consume(uid,u,rev):
    v=view(u)
    check(v["left"]>0,"Лимит исчерпан. Выберите тариф.",402)
    u["trial" if v["tier"]=="TRIAL" else "used"]+=1
    save(uid,u,rev)

@router.get("/api/me")
def me(request:Request):
    if not session(request,optional=True): return {"tier":"GUEST"}
    return view(current(request)[1])

@router.post("/api/account")
def account(request:Request,response:Response,action:Literal["login","create"]=Form(),phone:str=Form(max_length=25),pin:str=Form(max_length=128)):
    phone=re.sub(r"[\s()-]","",phone)
    if re.fullmatch(r"\d{8}",phone):phone="993"+phone
    phone="+"+phone.removeprefix("+")
    check(re.fullmatch(r"\+[1-9]\d{7,14}",phone),"Укажите номер с кодом страны.")
    uid=ident(phone)
    throttle("account:"+uid,10,600)
    throttle("access:"+request.client.host,50,600)
    u,rev=load(uid)
    if action=="create":
        check(not u,"Номер уже зарегистрирован. Нажмите «Войти».",409)
        check(len(pin)>=8,"Придумайте пароль от 8 символов.")
        throttle("signup:"+request.client.host,6,3600)
        u=dict(phone=phone,password=password(pin),trial=0,used=0)
        save(uid,u,0)
    else:
        check(u and matches(pin,u['password']),"Неверный номер или пароль.",401)
    cookie(response,USER,uid,MONTH)
    return view(u)

@router.post("/api/logout")
def logout(response:Response):
    response.delete_cookie(USER)
    return {"ok":True}

@router.post("/api/payment")
def submit(request:Request,receipt:UploadFile,choice:str=Form(),name:str=Form(max_length=70),sender:str=Form(max_length=30)):
    uid,u,rev=current(request)
    throttle("submit:"+uid,6,3600)
    check(choice in PLANS,"Выберите тариф.")
    check(u.get("request",{}).get("state")!="pending","У вас уже есть заявка на проверке.",409)
    check(not u.get("tier") or not view(u)['left'],"Сначала используйте доступные видео.",409)
    check(len(name.strip())>=2 and re.fullmatch(r"[+()0-9 -]{7,30}",sender) and len(re.sub(r"\D","",sender))>=7,"Укажите имя и номер отправителя.")
    data=receipt.file.read(8*1024**2+1)
    check(len(data)<=8*1024**2,"Размер чека до 8 МБ.",413)
    try:
        img=read_photo(data)
        img.thumbnail((1600,1600))
        buf=io.BytesIO()
        img.save(buf,"JPEG",quality=85,optimize=True)
    except (OSError,SyntaxError,ValueError,Image.DecompressionBombError):
        raise HTTPException(400,"Загрузите читаемое фото чека в JPG, PNG или WebP до 20 Мп.")
    rid=secrets.token_hex(16)
    u['request']=dict(rid=rid,choice=choice,price=PLANS[choice][0],sender=sender.strip(),name=name.strip(),date=now(),state="pending")
    call("put",id=rid,data=cipher().encrypt(buf.getvalue()).decode())
    try: save(uid,u,rev)
    except HTTPException as exc:
        if exc.status_code==409: call("remove",id=rid)
        raise
    return view(u)

def admin_creds():
    a,r=load(ident("admin"))
    return a.get("password",os.environ["ADMIN_HASH"]),r

def protected(request):
    tag=session(request,True)
    key,_=admin_creds()
    check(hmac.compare_digest(tag,ident(key)),"Войдите повторно.",401)

@router.get("/admin")
def admin_page():
    return FileResponse(Path(__file__).parent/'static/admin.html')

@router.post("/api/admin/login")
def enter(response:Response,pin:str=Form(max_length=128)):
    throttle("admin",5,900)
    key,_=admin_creds()
    check(matches(pin,key),"Неверный пароль.",401)
    with _guard: _attempts.pop("admin",None)
    cookie(response,ADMIN,ident(key),1800)
    return {"ok":True}

@router.post("/api/admin/password")
def change(request:Request,response:Response,old:str=Form(max_length=128),new:str=Form(max_length=128)):
    protected(request)
    throttle("admin-change",5,900)
    key,r=admin_creds()
    check(matches(old,key) and len(new)>=12,"Проверьте текущий пароль. Новый должен содержать не менее 12 символов.")
    fresh=password(new)
    save(ident("admin"),{"password":fresh},r)
    cookie(response,ADMIN,ident(fresh),1800)
    return {"ok":True}

@router.post("/api/admin/logout")
def admin_exit(response:Response):
    response.delete_cookie(ADMIN)
    return {"ok":True}

@router.get("/api/admin/requests")
def inbox(request:Request,state:Literal['pending','approved','rejected']='pending',offset:int=0):
    protected(request)
    rows=call("list",state=state,offset=max(0,offset))['items']
    items=[]
    for row in rows[:30]:
        u=unpack(row['data'])
        items.append(dict(**u['request'],phone=u['phone'],uid=row['id'],expires=u.get('expires',0)))
    return dict(items=items,more=len(rows)>30)

def application(request,uid,rid):
    protected(request)
    check(re.fullmatch("[0-9a-f]{64}",uid) and re.fullmatch("[0-9a-f]{32}",rid),"Нет заявки.",404)
    u,rev=load(uid)
    req=u.get("request",{})
    check(req.get('rid')==rid and req.get('state')=='pending',"Заявка уже обработана или не найдена.",409)
    return u,rev,req

@router.get("/api/admin/check/{uid}/{rid}")
def check_image(request:Request,uid:str,rid:str):
    application(request,uid,rid)
    data=call("read",id=rid).get("data")
    check(data,"Фото не найдено.",404)
    return Response(cipher().decrypt(data.encode()), media_type='image/jpeg')

@router.post("/api/admin/decision")
def decide(request:Request,uid:str=Form(),rid:str=Form(),decision:Literal['approved','rejected']=Form()):
    u,rev,req=application(request,uid,rid)
    req.update(state=decision,reviewed=now())
    if decision=="approved":
        u.update(tier=req['choice'],used=0,expires=now()+MONTH)
    save(uid,u,rev)
    try: call("remove",id=rid)
    except HTTPException: pass
    return {"ok":True}
