import os
import re
from flask import Flask, request, session
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address
from sqlalchemy import create_engine, text
from sqlalchemy.exc import IntegrityError
from werkzeug.security import generate_password_hash, check_password_hash

app = Flask(__name__)

app.config.update(
    SECRET_KEY=os.environ["SECRET_KEY"],
    SESSION_COOKIE_NAME="__Host-nexus",
    SESSION_COOKIE_SECURE=True,
    SESSION_COOKIE_HTTPONLY=True,
    SESSION_COOKIE_SAMESITE="Lax",
    MAX_CONTENT_LENGTH=8192,
    PERMANENT_SESSION_LIFETIME=86400,
)

url = re.sub(
    r"^postgres(ql)?://",
    "postgresql+psycopg://",
    os.environ["DATABASE_URL"]
)

db = create_engine(url, pool_pre_ping=True)

with db.begin() as conn:
    conn.execute(text("""
        CREATE TABLE IF NOT EXISTS nexus_users (
            username VARCHAR(32) PRIMARY KEY,
            digest TEXT NOT NULL
        )
    """))

limiter = Limiter(
    get_remote_address,
    app=app,
    storage_uri="memory://"
)

dummy = generate_password_hash(os.urandom(32).hex())


@app.after_request
def private(response):
    response.headers["Cache-Control"] = "private, no-store"
    return response


@app.errorhandler(429)
def limited(error):
    return {"error": "Too many attempts. Try again later."}, 429


@app.get("/")
def home():
    return {"message": "NEXUS AI Backend Running"}


@app.get("/api/system")
def system():
    return {
        "status": "online",
        "apps": [],
        "platform": "cloud"
    }


@app.get("/api/auth/me")
def me():
    name = session.get("username")

    with db.connect() as conn:
        exists = conn.scalar(
            text("SELECT 1 FROM nexus_users LIMIT 1")
        )

        current = conn.scalar(
            text("SELECT username FROM nexus_users WHERE username=:name"),
            {"name": name}
        ) if name else None

    return {
        "user": {"username": current} if current else None,
        "has_users": bool(exists)
    }


@app.post("/api/auth/logout")
def logout():
    if request.headers.get("X-Nexus") != "1":
        return {"error": "Invalid request"}, 403

    session.clear()
    return {"ok": True}


@app.post("/api/auth/login")
@app.post("/api/auth/register")
@limiter.limit("10 per minute")
def authenticate():

    if request.headers.get("X-Nexus") != "1" or not request.is_json:
        return {"error": "Invalid request"}, 403

    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return {"error": "Invalid request"}, 400

    name = data.get("username")
    password = data.get("password")

    if not isinstance(name, str) or not re.fullmatch(
        r"[a-zA-Z0-9_.-]{3,32}", name.strip()
    ):
        return {"error": "Enter a valid username (3-32 characters)."}, 400

    name = name.strip().lower()

    if not isinstance(password, str) or not 12 <= len(password) <= 256:
        return {"error": "Password must contain 12-256 characters."}, 400

    if request.path.endswith("/register"):

        digest = generate_password_hash(password)

        try:
            with db.begin() as conn:
                conn.execute(
                    text("""
                        INSERT INTO nexus_users (username, digest)
                        VALUES (:name, :digest)
                    """),
                    {"name": name, "digest": digest}
                )

        except IntegrityError:
            return {"error": "Username already exists."}, 409

    else:

        with db.connect() as conn:
            digest = conn.scalar(
                text("SELECT digest FROM nexus_users WHERE username=:name"),
                {"name": name}
            )

        if not check_password_hash(digest or dummy, password) or not digest:
            return {"error": "Incorrect username or password."}, 401

    session.clear()
    session.permanent = True
    session["username"] = name

    return {"user": {"username": name}}


@app.get("/api/docs")
@app.get("/api/voice")
@app.get("/api/models")
def initial_lists():

    if not session.get("username"):
        return {"error": "Sign in first."}, 401

    return {"models": []} if request.path == "/api/models" else []

import json
import uuid
import time
import http.client
from flask import Response

with db.begin() as conn:
    conn.execute(text("""CREATE TABLE IF NOT EXISTS nexus_chats (
        id VARCHAR(32) PRIMARY KEY, owner_name VARCHAR(32) NOT NULL,
        title TEXT NOT NULL, history TEXT NOT NULL,
        updated BIGINT NOT NULL, revision INTEGER NOT NULL DEFAULT 0
    )"""))
    conn.execute(text("CREATE INDEX IF NOT EXISTS nexus_owner ON nexus_chats(owner_name, updated)"))


@app.before_request
def chat_guard():
    if request.path.startswith(("/api/chats", "/api/chat/", "/api/cancel/")):
        if not session.get("username"):
            return {"error": "Sign in first."}, 401
        if request.method != "GET" and request.headers.get("X-Nexus") != "1":
            return {"error": "Invalid request."}, 403


@app.route("/api/chats", methods=["GET", "POST"])
@limiter.limit("20 per minute", methods=["POST"])
def chats():
    args = {"owner": session["username"]}
    with db.begin() as c:
        if request.method == "POST":
            args.update(id=uuid.uuid4().hex, now=time.time_ns())
            c.execute(text("""INSERT INTO nexus_chats(id,owner_name,title,history,updated)
                             VALUES (:id,:owner,'New chat','[]',:now)"""), args)
            return {"id": args["id"]}, 201
        rows = c.execute(text("""SELECT id,title,history FROM nexus_chats
            WHERE owner_name=:owner ORDER BY updated DESC LIMIT 50"""), args)
        return [dict(id=r.id, title=r.title, messages=json.loads(r.history)) for r in rows]


scope = " WHERE id=:id AND owner_name=:owner"


@app.route("/api/chats/<cid>", methods=["PATCH", "DELETE"])
def edit_chat(cid):
    args = dict(id=cid, owner=session["username"])
    sql = "DELETE FROM nexus_chats"
    if request.method == "PATCH":
        data = request.get_json(silent=True)
        title = data.get("title") if isinstance(data, dict) else None
        if not isinstance(title, str) or not title.strip():
            return {"error": "Enter a title."}, 400
        args.update(title=title.strip()[:100])
        sql = "UPDATE nexus_chats SET title=:title, revision=revision+1"
    with db.begin() as c:
        if not c.execute(text(sql + scope), args).rowcount:
            return {"error": "Chat unavailable."}, 404
    return {"ok": True}


def complete(messages, key):
    client = http.client.HTTPSConnection("openrouter.ai", timeout=18)
    try:
        payload = json.dumps(dict(model="openrouter/free", messages=messages, max_tokens=800))
        client.request("POST", "/api/v1/chat/completions", payload,
                       {"Authorization": "Bearer " + key, "Content-Type": "application/json"})
        response = client.getresponse()
        if response.status != 200:
            return None, response.status
        answer = json.loads(response.read(2000000))["choices"][0]["message"]["content"]
        if isinstance(answer, str) and answer.strip():
            return answer, 200
    except (OSError, http.client.HTTPException, ValueError, LookupError, TypeError):
        pass
    finally:
        client.close()
    return None, 502


@app.post("/api/chat/<cid>")
@limiter.limit("10 per minute", key_func=lambda: session.get("username", "guest"))
def send_chat(cid):
    data = request.get_json(silent=True)
    prompt = data.get("text") if isinstance(data, dict) else None
    if not isinstance(prompt, str) or not prompt.strip():
        return {"error": "Enter a message."}, 400
    if data.get("image") or data.get("docs"):
        return {"error": "Cloud chat supports text only."}, 400
    key = request.headers.get("X-Api-Key", "").strip()
    if data.get("provider") != "openrouter" or not re.fullmatch(r"sk-or-[A-Za-z0-9_-]{10,256}", key):
        return {"error": "Enter your OpenRouter key in Settings."}, 400
    args = dict(id=cid, owner=session["username"])
    with db.connect() as c:
        row = c.execute(text("SELECT history,revision,title FROM nexus_chats" + scope), args).first()
    if not row:
        return {"error": "Chat unavailable."}, 404
    history = json.loads(row.history)
    if len(history) >= 100:
        return {"error": "Start a new chat to continue."}, 400
    history.append(dict(role="user", content=prompt.strip()))
    answer, status = complete(history[-11:], key)
    if not answer:
        msg = {401: "Check your OpenRouter key.", 429: "Free model busy. Try again later.",
               403: "Check your OpenRouter privacy settings."}
        return {"error": msg.get(status, "OpenRouter unavailable. Try again shortly.")}, 502
    history.append(dict(role="assistant", content=answer))
    args.update(history=json.dumps(history), rev=row.revision, now=time.time_ns(),
                title=prompt.strip()[:60] if row.title == "New chat" else row.title)
    with db.begin() as c:
        result = c.execute(text("""UPDATE nexus_chats SET history=:history,title=:title,
            revision=revision+1,updated=:now""" + scope + " AND revision=:rev"), args)
        if not result.rowcount:
            return {"error": "Chat changed. Refresh and retry."}, 409
    return Response("data: " + json.dumps({"token": answer, "done": True}) + "\n\n",
                    mimetype="text/event-stream")
