import base64, io, json, math, os, secrets, sqlite3, time
from pathlib import Path
from flask import Flask, request, session, jsonify, abort, send_from_directory
from werkzeug.security import generate_password_hash, check_password_hash
from PIL import Image, ImageOps

root = Path(__file__).resolve().parent
local = os.environ.get('LOCAL_TEST')=='1' and not os.getenv('RENDER')
app = Flask(__name__, static_folder=None)
secret=os.environ['SECRET_KEY']
if len(secret)<32: raise RuntimeError('Set SECRET_KEY, minimum 32 characters')
app.config.update(SECRET_KEY=secret, MAX_CONTENT_LENGTH=6000000,
                  SESSION_COOKIE_SECURE=not local, SESSION_COOKIE_HTTPONLY=True,
                  SESSION_COOKIE_SAMESITE='Lax', PERMANENT_SESSION_LIFETIME=3600)
if local:
    IntegrityError=sqlite3.IntegrityError
else:
    import certifi
    import psycopg
    from psycopg.rows import dict_row
    IntegrityError=psycopg.IntegrityError

def connect():
    if local:
        c=sqlite3.connect(os.environ['TEST_DB'])
        c.row_factory=sqlite3.Row
        return c
    return psycopg.connect(os.environ['DATABASE_URL'],row_factory=dict_row,
                           sslmode='verify-full',sslrootcert=certifi.where(),connect_timeout=15)

def init():
    pk='INTEGER PRIMARY KEY AUTOINCREMENT' if local else 'SERIAL PRIMARY KEY'
    with connect() as c:
        if not local: c.execute('SELECT pg_advisory_xact_lock(716319)')
        c.execute(f'CREATE TABLE IF NOT EXISTS users(id {pk}, account TEXT NOT NULL, name TEXT, password TEXT, role TEXT, version INT DEFAULT 1)')
        c.execute('CREATE UNIQUE INDEX IF NOT EXISTS account_ci ON users(lower(account))')
        c.execute(f'CREATE TABLE IF NOT EXISTS planes(id {pk}, data TEXT, created TIMESTAMP DEFAULT CURRENT_TIMESTAMP, updated TIMESTAMP DEFAULT CURRENT_TIMESTAMP, editor TEXT, version INT DEFAULT 1)')
        if not c.execute('SELECT 1 FROM users').fetchone():
            password=os.environ.get('ADMIN_PASSWORD','')
            if not 16<=len(password)<=128: raise RuntimeError('Set ADMIN_PASSWORD, 16 to 128 characters')
            marker='?' if local else '%s'
            c.execute(f"INSERT INTO users(account,name,password,role) VALUES('admin','管理者',{marker},'admin')",(generate_password_hash(password),))
            for i,tabs in enumerate([[0,1,2],[0,2],[1,2]]):
                d=dict(name=['AX-01','BX-02','CX-03'][i],kind=['多用途戰機','攔截機','多用途戰機'][i],tabs=tabs,alt=20000+i*5000,
                       specs='虛構教學資料｜單座、雙發動機。所有數值僅供介面測試。',photo='',demo=True,
                       weapons=[dict(name='W-0'+str(n),info='模擬系統 '+str(n),radius=20+10*n,low=5000,high=30000+n*5000) for n in [1,i+2]])
                c.execute(f"INSERT INTO planes(data,editor) VALUES({marker},'admin')",(json.dumps(d),))

def valid(ok,msg='請確認輸入格式與數值範圍'):
    if not ok: raise ValueError(msg)

def field(d,k,size=80,optional=False):
    v=d.get(k,'')
    valid(isinstance(v,str) and len(v)<=size and (optional or v.strip()))
    return v.strip()

def number(d,k,maximum):
    v=d.get(k)
    valid(type(v) in (float,int) and 0<=v<=maximum)
    return v

def plane(d):
    tabs=d['tabs']
    valid(isinstance(tabs,list) and tabs and all(type(i)==int and i in range(3) for i in tabs),'請選擇提示對象')
    ws=[]
    valid(isinstance(d['weapons'],list) and len(d['weapons'])<=50)
    for w in d['weapons']:
        a,b,r=number(w,'low',200000),number(w,'high',200000),number(w,'radius',5000)
        valid(a<b and r>0,'上限須高於下限，射程須大於零')
        ws.append(dict(name=field(w,'name'),info=field(w,'info',2000,True),low=a,high=b,radius=r))
    photo=d.get('photo','')
    if photo:
        try:
            im=Image.open(io.BytesIO(base64.b64decode(photo.split(',',1)[1],validate=True)),formats=['JPEG','PNG','WEBP'])
            valid(im.width*im.height<=20000000)
            im.thumbnail((1280,900))
            buf=io.BytesIO()
            ImageOps.exif_transpose(im).convert('RGB').save(buf,'JPEG',quality=90)
            photo='data:image/jpeg;base64,'+base64.b64encode(buf.getvalue()).decode()
        except Exception: raise ValueError('圖片無法讀取或超過 2,000 萬畫素')
    return dict(name=field(d,'name'),kind=field(d,'kind'),tabs=tabs,alt=number(d,'alt',200000),
                specs=field(d,'specs',5000,True),photo=photo,demo=True,weapons=ws)

@app.after_request
def headers(r):
    r.headers.update({'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"})
    return r

@app.route('/')
@app.route('/<file>')
def index(file='index.html'):
    if file not in ['index.html','style.css','ui.js','jet.svg']: abort(404)
    return send_from_directory(root,file)

fails=[]
@app.post('/api/<op>')
def api(op):
    if request.headers.get('X-CAF')!='1' or not request.is_json: abort(403)
    try:
        if op=='logout':
            session.clear()
            return {}
        if op!='login' and not session.get('uid'):
            return {'error':'請登入'},401
        d=request.json
        valid(isinstance(d,dict))
        with connect() as c:
            def q(sql, args=()):
                return c.execute(sql if local else sql.replace('?', '%s'),args)
            if local: c.execute('BEGIN IMMEDIATE')
            elif op not in ('login','state'): c.execute('SELECT pg_advisory_xact_lock(716319)')
            if op=='login':
                now=time.monotonic()
                fails[:]=[t for t in fails if t>now-60]
                valid(len(fails)<10,'請稍候一分鐘再試')
                valid(isinstance(d.get('password'),str) and len(d['password'])<=128)
                row=q('SELECT * FROM users WHERE lower(account)=lower(?)',(field(d,'account'),)).fetchone()
                if not row or not check_password_hash(row['password'],d['password']):
                    fails.append(now)
                    raise ValueError('帳號或密碼錯誤')
                session.clear()
                session.permanent=True
                session.update(uid=row['id'],ver=row['version'])
            u=q('SELECT * FROM users WHERE id=? AND version=?',(session.get('uid'),session.get('ver'))).fetchone()
            if not u: return {'error':'請重新登入'},401
            admin=u['role']=='admin'
            if op in ('login','state'):
                public=lambda x:{k:x[k] for k in ('id','account','name','role')}
                return jsonify(me=public(u),users=[public(x) for x in q('SELECT * FROM users')] if admin else [],
                  planes=[dict(json.loads(x['data']),**{k:str(x[k]) if k in ('created','updated') else x[k] for k in ('id','created','updated','editor','version')}) for x in q('SELECT * FROM planes ORDER BY id')])
            if op=='profile':
                valid(check_password_hash(u['password'],d['current']),'目前密碼錯誤')
                pw=d['password']
                valid(not pw or 12<=len(pw)<=128,'新密碼需 12 至 128 字元')
                q('UPDATE users SET account=?,name=?,password=?,version=version+1 WHERE id=?',(field(d,'account'),field(d,'name'),generate_password_hash(pw) if pw else u['password'],u['id']))
                session['ver']+=1
                return {}
            if not admin: return {'error':'權限不足'},403
            if op=='add':
                valid(12<=len(d['password'])<=128 and d['role'] in ('admin','user'))
                q('INSERT INTO users(account,name,password,role) VALUES(?,?,?,?)',(field(d,'account'),field(d,'name'),generate_password_hash(d['password']),d['role']))
            elif op in ('role','remove'):
                valid(int(d['id'])!=u['id'],'不可變更自己的權限或刪除自己')
                if op=='remove': q('DELETE FROM users WHERE id=?',(d['id'],))
                else:
                    valid(d['role'] in ('admin','user'))
                    q('UPDATE users SET role=?,version=version+1 WHERE id=?',(d['role'],d['id']))
            elif op=='save':
                values=(json.dumps(plane(d)),u['account'])
                if not d.get('id'):
                    return {'id':q('INSERT INTO planes(data,editor) VALUES(?,?) RETURNING id',values).fetchone()['id']}
                valid(q('UPDATE planes SET data=?,editor=?,updated=CURRENT_TIMESTAMP,version=version+1 WHERE id=? AND version=?',values+(d['id'],d['version'])).rowcount,'資料已變動，請重新整理')
                return {'id':d['id']}
            elif op=='delete':
                valid(q('DELETE FROM planes WHERE id=? AND version=?',(d['id'],d['version'])).rowcount,'請重新整理')
            else: abort(404)
            return {}
    except IntegrityError: return {'error':'帳號已存在'},409
    except ValueError as e: return {'error':str(e) if type(e)==ValueError else '輸入錯誤'},400
    except (TypeError,AttributeError,KeyError): return {'error':'欄位格式錯誤'},400


@app.get('/healthz')
def health():
    return {'status':'ok'}

init()
if __name__=='__main__' and local:
    app.run(host='127.0.0.1',port=5088)
