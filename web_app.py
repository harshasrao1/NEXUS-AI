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


@app.get("/api/chats")
@app.get("/api/docs")
@app.get("/api/voice")
@app.get("/api/models")
def initial_lists():

    if not session.get("username"):
        return {"error": "Sign in first."}, 401

    return {"models": []} if request.path == "/api/models" else []