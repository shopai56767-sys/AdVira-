import os,time,re,secrets,uuid
import psycopg
from psycopg.rows import dict_row
from flask import Flask,request,session,jsonify,Response
from werkzeug.security import generate_password_hash,check_password_hash
app=Flask(__name__,static_folder='public',static_url_path='')
app.config.update(SECRET_KEY=os.environ['SECRET_KEY'],SESSION_COOKIE_SECURE=True,SESSION_COOKIE_SAMESITE='Lax',MAX_CONTENT_LENGTH=2200000)
def connect():
 return psycopg.connect(os.environ['DATABASE_URL'],row_factory=dict_row,connect_timeout=8)
with connect() as db:
 db.execute("""CREATE TABLE IF NOT EXISTS accounts(uid text primary key,pw text not null);
 CREATE TABLE IF NOT EXISTS trials(uid text,token text,primary key(uid,token));
 CREATE TABLE IF NOT EXISTS payments(id text primary key,uid text,name text,phone text,tier int,amount int,created bigint,status text default 'pending',expires bigint,receipt bytea);
 CREATE UNIQUE INDEX IF NOT EXISTS one_pending ON payments(uid) WHERE status='pending';
 CREATE TABLE IF NOT EXISTS limits(k text primary key,n int,until_at bigint)""")
@app.get('/')
def home():return app.send_static_file('index.html')
@app.get('/health')
def health():return 'ok'
@app.after_request
def secure(r):
 r.headers.update({'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'no-referrer'})
 return r
def fail(msg,status=400):return jsonify(error=msg),status
@app.post('/api/<path>')
def api(path):
 if request.headers.get('X-AdVira')!='1' or request.headers.get('Sec-Fetch-Site')=='cross-site':return fail('Нет доступа',403)
 data=request.get_json(force=True,silent=True) or {} if path!='submit' else {}
 if not isinstance(data,dict):return fail('Ошибка запроса')
 now=int(time.time()*1000)
 prices=[0,49,99,149]
 if path=='logout':
  session.clear()
  return {}
 with connect() as db:
  def q(s,*args):return db.execute(s,args)
  if path in ('register','login','list','check','decide','submit'):
   ip=request.headers.get('X-Forwarded-For',request.remote_addr).split(',')[-1].strip()
   n=q("""INSERT INTO limits VALUES(%s,1,%s) ON CONFLICT(k) DO UPDATE SET n=CASE WHEN limits.until_at<%s THEN 1 ELSE limits.n+1 END,until_at=GREATEST(limits.until_at,CASE WHEN limits.until_at<%s THEN excluded.until_at ELSE 0 END) RETURNING n""",ip+path,now+60000,now,now).fetchone()['n']
   if n>(6 if path in ('login','register','submit') else 90):return fail('Подожди минуту',429)
  if path in ('register','login'):
   u=str(data.get('user','')).strip().lower()
   pw=str(data.get('password',''))
   if not re.fullmatch('[a-z0-9_.-]{4,48}',u) or not 10<=len(pw)<=128:return fail('Логин 4–48 латинских букв, цифр или ._- и пароль от 10 символов')
   if path=='register':
    if not q('INSERT INTO accounts VALUES(%s,%s) ON CONFLICT DO NOTHING',u,generate_password_hash(pw)).rowcount:return fail('Логин занят')
   else:
    row=q('SELECT pw FROM accounts WHERE uid=%s',u).fetchone()
    if not row or not check_password_hash(row['pw'],pw):return fail('Проверь логин и пароль')
   session.clear()
   session['uid']=u
   session.permanent=True
  uid=session.get('uid')
  if not uid:return fail('Войди или зарегистрируйся',401)
  if not q('SELECT uid FROM accounts WHERE uid=%s FOR UPDATE',uid).fetchone():return fail('Войди снова',401)
  def state():
   active=q("SELECT tier,expires FROM payments WHERE uid=%s AND status='accepted' AND expires>%s ORDER BY expires DESC LIMIT 1",uid,now).fetchone() or dict(tier=0,expires=0)
   last=q('SELECT status,tier,created FROM payments WHERE uid=%s ORDER BY created DESC LIMIT 1',uid).fetchone()
   return dict(**active,user=uid,last=last,prices=prices,remaining=3-q('SELECT count(*) n FROM trials WHERE uid=%s',uid).fetchone()['n'])
  s=state()
  if path in ('status','login','register'):return s
  tier=s['tier']
  if path in ('photo','export'):
   token=str(data.get('token',''))
   if not tier:
    if not re.fullmatch('[a-f0-9-]{36}',token):return fail('Загрузи фото заново')
    if not s['remaining'] and not q('SELECT 1 FROM trials WHERE uid=%s AND token=%s',uid,token).fetchone():return fail('Пробные фото закончились. Выбери тариф.',402)
   if tier<2 and data.get('multi') or tier==1 and (data.get('three') or data.get('length',0)>15):return fail('Нужен Pro или Max')
   if tier<3 and data.get('quality',0)>2:return fail('Выбери Full HD или Max')
   if not tier:q('INSERT INTO trials VALUES(%s,%s) ON CONFLICT DO NOTHING',uid,token)
   return state()
  if path=='submit':
   f=request.form
   t=f.get('tier',type=int)
   name=f.get('name','').strip()
   phone=re.sub(r'[ ()-]','',f.get('phone',''))
   if t not in (1,2,3) or tier and t!=tier or not 1<=len(name)<=64 or not re.fullmatch(r'\+?\d{7,15}',phone):return fail('Проверь данные')
   if (s['last'] or {}).get('status')=='pending':return fail('Уже на проверке')
   b=request.files['receipt'].read()
   if not b.startswith(bytes([255,216,255])) or len(b)>2000000:return fail('Выбери JPEG до 2 МБ')
   q('INSERT INTO payments(id,uid,name,phone,tier,amount,created,receipt) VALUES(%s,%s,%s,%s,%s,%s,%s,%s)',str(uuid.uuid4()),uid,name,phone,t,prices[t],now,b)
   return state()
  if not secrets.compare_digest(str(data.get('pin','')).encode(),os.environ['ADMIN_PASSWORD'].encode()):return fail('Неверный пароль администратора',403)
  if path=='list':
   return jsonify(q("SELECT id,name,phone,tier,amount,created,status,expires FROM payments ORDER BY (status='pending') DESC,created DESC LIMIT 21 OFFSET %s",max(0,int(data.get('page',0)))*20).fetchall())
  i=str(data.get('id',''))
  row=q("SELECT * FROM payments WHERE id=%s AND status='pending' FOR UPDATE",i).fetchone()
  if not row:return fail('Заявка не найдена',404)
  if path=='check':return Response(row['receipt'],mimetype='image/jpeg')
  d=data.get('decision')
  if path!='decide' or d not in ('accepted','rejected'):return fail('Ошибка решения')
  exp=None
  if d=='accepted':
   exp=max(now,q("SELECT max(expires) e FROM payments WHERE uid=%s AND status='accepted'",row['uid']).fetchone()['e'] or 0)+2592000000
  q('UPDATE payments SET status=%s,expires=%s,receipt=NULL WHERE id=%s',d,exp,i)
  return dict(ok=True)
