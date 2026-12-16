from __future__ import annotations

import json
import os
import re
import sqlite3
from datetime import datetime
from pathlib import Path

from flask import (
    Flask,
    flash,
    jsonify,
    redirect,
    render_template,
    request,
    session,
    url_for,
)
from werkzeug.security import check_password_hash, generate_password_hash

BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "data"
STATIC_DIR = BASE_DIR / "static"

RASTER_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".gif"}
ALLOWED_IMAGE_EXTENSIONS = RASTER_EXTENSIONS | {".svg"}
USERNAMES = ("medo", "lumi", "zeyad", "salma", "mike")

app = Flask(__name__, instance_relative_config=True)
Path(app.instance_path).mkdir(parents=True, exist_ok=True)

app.config.from_mapping(
    SECRET_KEY=os.environ.get("SECRET_KEY", "dev-only-change-me"),
    SESSION_COOKIE_HTTPONLY=True,
    SESSION_COOKIE_SAMESITE="Lax",
    SESSION_COOKIE_SECURE=False,
    DATABASE=os.environ.get(
    "DATABASE_PATH",
    str(Path(app.instance_path) / "secrets.db"),
),
)
app.config.from_pyfile("config.py", silent=True)


def get_db() -> sqlite3.Connection:
    conn = sqlite3.connect(app.config["DATABASE"])
    conn.row_factory = sqlite3.Row
    return conn


def init_db() -> None:
    with get_db() as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS secrets (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                username TEXT NOT NULL,
                content TEXT NOT NULL,
                created_at TEXT NOT NULL
            )
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS celebrations (
                username TEXT NOT NULL,
                milestone INTEGER NOT NULL,
                PRIMARY KEY (username, milestone)
            )
            """
        )


def milestone_message(milestone: int) -> str:
    if milestone == 5:
        return "five secrets already? you're getting comfortable here xb"
    if milestone == 10:
        return "ten secrets... this journal is becoming a whole diary xb"
    if milestone == 15:
        return "fifteen secrets? okay, you definitely trust this little corner xb"
    return f"{milestone} secrets already? look at you keeping this place alive xb"


def natural_sort_key(path: Path):
    return [
        int(part) if part.isdigit() else part.lower()
        for part in re.split(r"(\d+)", path.name)
    ]


def load_json(path: Path):
    with path.open("r", encoding="utf-8") as file:
        return json.load(file)


def save_json(path: Path, data) -> None:
    with path.open("w", encoding="utf-8") as file:
        json.dump(data, file, indent=2, ensure_ascii=False)


def migrate_plain_passwords() -> None:
    users_path = DATA_DIR / "users.json"
    if not users_path.exists():
        return

    users = load_json(users_path)
    changed = False

    for info in users.values():
        password_hash = info.get("password_hash", "")
        if password_hash.startswith("plain:"):
            info["password_hash"] = generate_password_hash(password_hash[6:])
            changed = True

    if changed:
        save_json(users_path, users)


def _svg_placeholder(label: str, width: int = 1200, height: int = 800) -> str:
    return f"""<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="{height}" viewBox="0 0 {width} {height}" role="img" aria-label="{label}">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#F8F2E9"/>
      <stop offset="100%" stop-color="#E8C8B8"/>
    </linearGradient>
  </defs>
  <rect width="100%" height="100%" fill="url(#g)"/>
  <rect x="36" y="36" width="{width - 72}" height="{height - 72}" fill="none" stroke="#9B7D8C" stroke-width="2" opacity=".45"/>
  <text x="50%" y="47%" text-anchor="middle" dominant-baseline="middle" fill="#78666A" font-family="Georgia, serif" font-size="46">{label}</text>
  <text x="50%" y="57%" text-anchor="middle" dominant-baseline="middle" fill="#9B7D8C" font-family="Arial, sans-serif" font-size="22">Replace with your photograph</text>
</svg>"""


def list_images(directory: Path, extensions: set[str]):
    if not directory.exists():
        return []
    files = [
        path
        for path in directory.iterdir()
        if path.is_file() and path.suffix.lower() in extensions
    ]
    return sorted(files, key=natural_sort_key)


def has_raster_images(directory: Path) -> bool:
    return bool(list_images(directory, RASTER_EXTENSIONS))


def ensure_placeholders() -> None:
    banner_dir = STATIC_DIR / "images" / "banner"
    banner_dir.mkdir(parents=True, exist_ok=True)
    if not has_raster_images(banner_dir):
        banner_svg = banner_dir / "banner-placeholder.svg"
        if not banner_svg.exists():
            banner_svg.write_text(
                _svg_placeholder("Group banner placeholder", 1800, 700),
                encoding="utf-8",
            )

    for username in USERNAMES:
        user_dir = STATIC_DIR / "images" / username
        user_dir.mkdir(parents=True, exist_ok=True)
        if not has_raster_images(user_dir):
            for index in range(1, 4):
                svg_path = user_dir / f"{index}.svg"
                if not svg_path.exists():
                    svg_path.write_text(
                        _svg_placeholder(
                            f"{username.title()} photo {index} placeholder",
                            900,
                            1200,
                        ),
                        encoding="utf-8",
                    )

    group_dir = STATIC_DIR / "images" / "group"
    group_dir.mkdir(parents=True, exist_ok=True)
    if not has_raster_images(group_dir):
        for index in range(1, 6):
            svg_path = group_dir / f"{index}.svg"
            if not svg_path.exists():
                svg_path.write_text(
                    _svg_placeholder(f"Group photo {index} placeholder", 1600, 1000),
                    encoding="utf-8",
                )

    music_dir = STATIC_DIR / "music"
    music_dir.mkdir(parents=True, exist_ok=True)
    music_note = music_dir / "README.txt"
    if not music_note.exists():
        music_note.write_text(
            "Place your single song here as song.mp3.\n", encoding="utf-8"
        )


def get_banner_url() -> str:
    banner_dir = STATIC_DIR / "images" / "banner"
    real_photos = list_images(banner_dir, RASTER_EXTENSIONS)
    if real_photos:
        return url_for("static", filename=f"images/banner/{real_photos[0].name}")
    return url_for("static", filename="images/banner/banner-placeholder.svg")


def get_personal_images(username: str, fallback_paths: list[str]) -> list[str]:
    user_dir = STATIC_DIR / "images" / username
    real_photos = list_images(user_dir, RASTER_EXTENSIONS)

    if not real_photos:
        return fallback_paths

    resolved = [
        url_for("static", filename=f"images/{username}/{path.name}")
        for path in real_photos[:3]
    ]

    if len(resolved) < 3:
        for fallback in fallback_paths:
            if fallback not in resolved:
                resolved.append(fallback)
            if len(resolved) == 3:
                break

    return resolved[:3]


def get_group_photos() -> list[str]:
    group_dir = STATIC_DIR / "images" / "group"

    real_photos = list_images(group_dir, RASTER_EXTENSIONS)
    if real_photos:
        return [
            url_for("static", filename=f"images/group/{path.name}")
            for path in real_photos
        ]

    placeholders = list_images(group_dir, {".svg"})
    return [
        url_for("static", filename=f"images/group/{path.name}")
        for path in placeholders
    ]


def load_users():
    users_path = DATA_DIR / "users.json"
    return load_json(users_path) if users_path.exists() else {}


def load_fortunes() -> list[str]:
    fortunes_path = DATA_DIR / "fortunes.json"
    if not fortunes_path.exists():
        return ["A good memory is waiting for you today."]
    data = load_json(fortunes_path)
    return [str(item) for item in data if str(item).strip()]


def get_user_secrets(username: str) -> list[dict]:
    with get_db() as conn:
        rows = conn.execute(
            """
            SELECT id, content, created_at
            FROM secrets
            WHERE username = ?
            ORDER BY id DESC
            """,
            (username,),
        ).fetchall()
    return [
        {"id": row["id"], "content": row["content"], "created_at": row["created_at"]}
        for row in rows
    ]


def add_user_secret(username: str, content: str) -> tuple[dict, int, dict | None]:
    created_at = datetime.utcnow().strftime("%Y-%m-%d %H:%M")
    with get_db() as conn:
        cursor = conn.execute(
            "INSERT INTO secrets (username, content, created_at) VALUES (?, ?, ?)",
            (username, content, created_at),
        )
        secret_id = cursor.lastrowid

        count_row = conn.execute(
            "SELECT COUNT(*) AS total FROM secrets WHERE username = ?",
            (username,),
        ).fetchone()
        total = int(count_row["total"])

        celebration = None
        if total > 0 and total % 5 == 0:
            already = conn.execute(
                "SELECT 1 FROM celebrations WHERE username = ? AND milestone = ?",
                (username, total),
            ).fetchone()
            if not already:
                conn.execute(
                    "INSERT INTO celebrations (username, milestone) VALUES (?, ?)",
                    (username, total),
                )
                celebration = {
                    "milestone": total,
                    "message": milestone_message(total),
                }

    secret = {"id": secret_id, "content": content, "created_at": created_at}
    return secret, total, celebration


def delete_user_secret(username: str, secret_id: int) -> int | None:
    with get_db() as conn:
        cursor = conn.execute(
            "DELETE FROM secrets WHERE id = ? AND username = ?",
            (secret_id, username),
        )
        if cursor.rowcount == 0:
            return None
        count_row = conn.execute(
            "SELECT COUNT(*) AS total FROM secrets WHERE username = ?",
            (username,),
        ).fetchone()
        return int(count_row["total"])


def build_index_context() -> dict:
    users = load_users()
    username = session.get("username")
    user = None
    personal = None
    group_photos = []
    secrets = []

    if username:
        username = username.lower()
        if username in users and (DATA_DIR / f"{username}.json").exists():
            personal = load_json(DATA_DIR / f"{username}.json")
            personal["personal_images"] = get_personal_images(
                username, personal.get("personal_images", [])
            )
            user = {
                "username": username,
                "display_name": users[username].get(
                    "display_name", personal.get("display_name", username.title())
                ),
            }
            group_photos = get_group_photos()
            secrets = get_user_secrets(username)
        else:
            session.clear()

    return {
        "user": user,
        "personal": personal,
        "group_photos": group_photos,
        "secrets": secrets,
        "fortunes": load_fortunes(),
        "banner_url": get_banner_url(),
        "music_url": url_for("static", filename="music/song.mp3"),
        "song_title": "Sex, Drugs, etc.",
        "song_artist": "Beach Weather",
    }


migrate_plain_passwords()
ensure_placeholders()
init_db()


@app.route("/")
def index():
    return render_template("index.html", **build_index_context())


@app.route("/login", methods=["POST"])
def login():
    users = load_users()
    username = request.form.get("username", "").strip().lower()
    password = request.form.get("password", "")
    is_ajax = request.headers.get("X-Requested-With") == "fetch"

    info = users.get(username)
    stored_hash = info.get("password_hash") if info else None

    if not stored_hash or not check_password_hash(stored_hash, password):
        flash("Those details don’t match this archive.", "error")
        if is_ajax:
            html = render_template("index.html", **build_index_context())
            return jsonify({"ok": False, "html": html})
        return redirect(url_for("index"))

    session.clear()
    session["username"] = username

    if is_ajax:
        html = render_template("index.html", **build_index_context())
        return jsonify({"ok": True, "html": html})

    return redirect(url_for("index"))


@app.route("/logout", methods=["POST"])
def logout():
    session.clear()
    if request.headers.get("X-Requested-With") == "fetch":
        html = render_template("index.html", **build_index_context())
        return jsonify({"ok": True, "html": html})
    return redirect(url_for("index"))


@app.route("/secrets", methods=["POST"])
def create_secret():
    username = session.get("username")
    if not username:
        return jsonify({"ok": False, "error": "Not authenticated."}), 401

    username = username.lower()
    data = request.get_json(silent=True) or {}
    content = str(data.get("content", "")).strip()

    if not content:
        return jsonify({"ok": False, "error": "Write something first."}), 400
    if len(content) > 600:
        return jsonify({"ok": False, "error": "Keep it under 600 characters."}), 400

    secret, total, celebration = add_user_secret(username, content)
    return jsonify(
        {
            "ok": True,
            "secret": secret,
            "count": total,
            "celebration": celebration,
        }
    )


@app.route("/secrets/<int:secret_id>/delete", methods=["POST"])
def remove_secret(secret_id: int):
    username = session.get("username")
    if not username:
        return jsonify({"ok": False, "error": "Not authenticated."}), 401

    total = delete_user_secret(username.lower(), secret_id)
    if total is None:
        return jsonify({"ok": False, "error": "Not found."}), 404

    return jsonify({"ok": True, "count": total})


@app.after_request
def add_security_headers(response):
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "SAMEORIGIN"
    response.headers["Referrer-Policy"] = "same-origin"
    return response


if __name__ == "__main__":
    app.run(debug=True)