import os, json, sqlite3, secrets, hmac, time
from pathlib import Path
from functools import wraps
from flask import Flask, request, session, jsonify, redirect, url_for, Response, render_template_string, send_from_directory
from werkzeug.security import generate_password_hash, check_password_hash
from werkzeug.middleware.proxy_fix import ProxyFix
import click

ROOT = Path(__file__).resolve().parent
app = Flask(__name__)
app.secret_key = os.environ["SECRET_KEY"]
if len(app.secret_key) < 32:
    raise RuntimeError("SECRET_KEY must be at least 32 characters")
app.config.update(SESSION_COOKIE_HTTPONLY=True, SESSION_COOKIE_SECURE=os.getenv("COOKIE_SECURE","1")=="1", SESSION_COOKIE_SAMESITE="Lax", MAX_CONTENT_LENGTH=4*1024*1024, PERMANENT_SESSION_LIFETIME=86400*7)
app.wsgi_app = ProxyFix(app.wsgi_app, x_proto=1, x_for=1)
DB = Path(os.getenv("DB_PATH", str(ROOT / "data" / "prep.db")))
DB.parent.mkdir(parents=True, exist_ok=True)

def db():
    conn = sqlite3.connect(DB, timeout=10)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys=ON")
    return conn

with db() as c:
    c.execute("PRAGMA journal_mode=WAL")
    c.executescript("""
    CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, username TEXT UNIQUE NOT NULL, password_hash TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS progress(user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, payload TEXT NOT NULL DEFAULT '{}', version INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE IF NOT EXISTS login_attempts(username TEXT NOT NULL, ip TEXT NOT NULL, ts INTEGER NOT NULL);
    CREATE INDEX IF NOT EXISTS attempts_idx ON login_attempts(username,ip,ts);
    """)

@app.cli.command("add-user")
@click.argument("username")
@click.password_option(confirmation_prompt=True)
def add_user(username,password):
    username=username.strip().lower()
    if not username or len(username)>64 or not 12<=len(password)<=256:
        raise click.ClickException("Use a username up to 64 characters and password of at least 12 characters.")
    try:
        with db() as c:
            c.execute("INSERT INTO users(username,password_hash) VALUES(?,?)",(username,generate_password_hash(password)))
    except sqlite3.IntegrityError:
        raise click.ClickException("Username already exists")
    click.echo("Account created.")

@app.cli.command("reset-password")
@click.argument("username")
@click.password_option(confirmation_prompt=True)
def reset_password(username,password):
    if not 12<=len(password)<=256: raise click.ClickException("Use 12 to 256 characters.")
    with db() as c:
        if not c.execute("UPDATE users SET password_hash=? WHERE username=?",(generate_password_hash(password),username.strip().lower())).rowcount:
            raise click.ClickException("Unknown user.")
    click.echo("Password changed; rotate SECRET_KEY if sessions must be revoked.")

def csrf():
    if "csrf" not in session: session["csrf"]=secrets.token_urlsafe(32)
    return session["csrf"]

def valid_csrf(value):
    return isinstance(value,str) and hmac.compare_digest(value,session.get("csrf","")) and bool(session.get("csrf"))

def auth(fn):
    @wraps(fn)
    def wrapped(*args,**kwargs):
        if not session.get("uid"):
            return (jsonify(error="login required"),401) if request.path.startswith("/api/") else redirect(url_for("login"))
        return fn(*args,**kwargs)
    return wrapped

@app.after_request
def headers(r):
    r.headers["Cache-Control"]="no-store"
    r.headers["X-Content-Type-Options"]="nosniff"
    r.headers["X-Frame-Options"]="DENY"
    r.headers["Referrer-Policy"]="same-origin"
    r.headers["Content-Security-Policy"]="default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"
    return r

LOGIN="""<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Staff AI Prep | Sign in</title><style>body{font:16px system-ui;background:#f6f1e7;color:#201c17;margin:0;display:grid;place-items:center;min-height:100vh}main{box-sizing:border-box;width:min(420px,92vw);background:#fffdf8;padding:28px;border:1px solid #e5dccb;border-radius:16px}input,button{box-sizing:border-box;width:100%;padding:12px;margin:8px 0;font:inherit;border:1px solid #d5cbbb;border-radius:8px}button{background:#245c50;color:white;cursor:pointer}label{display:block}</style><main><h1>Staff AI Prep</h1><p>Sign in to your private revision workspace.</p>{% if error %}<p role="alert">{{error}}</p>{% endif %}<form method="post"><input type="hidden" name="csrf" value="{{csrf}}"><label>Username<input name="username" autocomplete="username" required maxlength="64"></label><label>Password<input type="password" name="password" autocomplete="current-password" required maxlength="256"></label><button>Sign in</button></form><small>Accounts are created by the administrator.</small></main></html>"""

@app.route("/login",methods=["GET","POST"])
def login():
    error=None
    if request.method=="POST":
        if not valid_csrf(request.form.get("csrf")): return "Invalid request",403
        username=request.form.get("username","").strip().lower()[:64]
        password=request.form.get("password","")[:256]
        ip=request.remote_addr or "unknown"
        now=int(time.time())
        with db() as c:
            c.execute("DELETE FROM login_attempts WHERE ts<?",(now-900,))
            attempts=c.execute("SELECT count(*) FROM login_attempts WHERE username=? OR ip=?",(username,ip)).fetchone()[0]
            if attempts>=15: return "Too many sign-in attempts. Try again in 15 minutes.",429
            c.execute("INSERT INTO login_attempts VALUES(?,?,?)",(username,ip,now))
            user=c.execute("SELECT * FROM users WHERE username=?",(username,)).fetchone()
        if user and check_password_hash(user["password_hash"],password):
            session.clear()
            session.update(uid=user["id"],username=user["username"],csrf=secrets.token_urlsafe(32))
            session.permanent=True
            return redirect(url_for("index"))
        error="Invalid username or password."
    return render_template_string(LOGIN,csrf=csrf(),error=error)

@app.post("/logout")
@auth
def logout():
    if not valid_csrf(request.form.get("csrf")): return "Invalid request",403
    session.clear()
    return redirect(url_for("login"))

@app.get("/api/state")
@auth
def get_state():
    with db() as c:
        row=c.execute("SELECT payload,version FROM progress WHERE user_id=?",(session["uid"],)).fetchone()
    return jsonify(state=json.loads(row["payload"]) if row else {},version=row["version"] if row else 0)

@app.put("/api/state")
@auth
def put_state():
    if not valid_csrf(request.headers.get("X-CSRF-Token")): return jsonify(error="invalid CSRF token"),403
    data=request.get_json(silent=True)
    if not isinstance(data,dict) or not isinstance(data.get("state"),dict) or type(data.get("version")) is not int:
        return jsonify(error="invalid state"),400
    payload=json.dumps(data["state"],ensure_ascii=False)
    if len(payload.encode("utf-8"))>3*1024*1024: return jsonify(error="state too large"),413
    with db() as c:
        c.execute("INSERT OR IGNORE INTO progress(user_id) VALUES(?)",(session["uid"],))
        result=c.execute("UPDATE progress SET payload=?,version=version+1 WHERE user_id=? AND version=?",(payload,session["uid"],data["version"]))
        if result.rowcount!=1: return jsonify(error="Another device changed your progress. Export unsaved work, then reload."),409
    return jsonify(version=data["version"]+1)

@app.get("/")
@auth
def index():
    # Load the original file, then replace its browser-wide storage adapter.
    page=(ROOT/"index.html").read_text(encoding="utf-8")
    start=page.index('const KEY="staff-prep-90-v1";')
    end=page.index("let lib=",start)
    boot=get_state().get_json()
    boot.update(username=session["username"],csrf=csrf())
    safe=json.dumps(boot,ensure_ascii=True).replace("<","\\u003c").replace(">","\\u003e").replace("&","\\u0026")
    adapter='const BOOT='+safe+';\n'+(ROOT/"state-adapter.js").read_text()
    page=page[:start]+adapter+"\n"+page[end:]
    page=page.replace("new Date().toISOString().slice(0,10)", "(new Date(Date.now()-new Date().getTimezoneOffset()*60000)).toISOString().slice(0,10)")
    page=page.replace("</head>",'<link rel="stylesheet" href="/assets/upgrade.css"></head>',1)
    page=page.replace("</body>",'<script src="/assets/curriculum.js"></script><script src="/assets/upgrade.js"></script></body>',1)
    return Response(page,mimetype="text/html")

@app.get("/assets/<name>")
@auth
def assets(name):
    if name not in {"upgrade.js","upgrade.css","curriculum.js"}: return "Not found",404
    return send_from_directory(ROOT,name)

@app.get("/healthz")
def health():
    return "ok"
