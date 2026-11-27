import hashlib
import json
import os
import secrets
from dotenv import load_dotenv

load_dotenv(override=True)

try:
    import psycopg2
    from psycopg2.extras import RealDictCursor
    import psycopg2.pool
    HAS_PSYCOPG2 = True
except ImportError:
    HAS_PSYCOPG2 = False
import smtplib
import sqlite3
from datetime import datetime, timedelta, timezone
from email.message import EmailMessage
from pathlib import Path
from typing import Optional

DB_PATH = Path(__file__).with_name("margdarshak.db")

DATABASE_URL = (
    os.getenv("DATABASE_URL")
    or os.getenv("DATABASE_INTERNAL_URL")
    or os.getenv("POSTGRES_URL")
    or os.getenv("POSTGRESQL_URL")
    or ""
).strip()

pool = None
DB_MODE = "sqlite"

if HAS_PSYCOPG2:
    try:
        if DATABASE_URL:
            dsn = DATABASE_URL
            if dsn.startswith("postgres://"):
                dsn = "postgresql://" + dsn[len("postgres://"):]
            pool = psycopg2.pool.SimpleConnectionPool(
                minconn=1,
                maxconn=10,
                dsn=dsn,
                sslmode=os.getenv("PGSSLMODE", "require"),
                connect_timeout=5,
            )
            DB_MODE = "postgres"
            print(f"[auth] Connected to PostgreSQL via DATABASE_URL (pool initialized).")
        else:
            pg_host = os.getenv("DB_HOST") or os.getenv("PGHOST")
            pg_port = os.getenv("DB_PORT") or os.getenv("PGPORT")
            pg_user = os.getenv("DB_USER") or os.getenv("PGUSER")
            pg_pass = os.getenv("DB_PASSWORD") or os.getenv("PGPASSWORD")
            pg_db   = os.getenv("DB_NAME") or os.getenv("PGDATABASE")

            is_render = bool(os.getenv("RENDER"))
            if not is_render or pg_host:
                target_host = pg_host or "127.0.0.1"
                target_port = int(pg_port or 5433)
                target_user = pg_user or "margdarshak"
                target_pass = pg_pass or "margdarshak_password"
                target_db   = pg_db or "margdarshak_db"

                pool = psycopg2.pool.SimpleConnectionPool(
                    minconn=1,
                    maxconn=20,
                    host=target_host,
                    port=target_port,
                    user=target_user,
                    password=target_pass,
                    dbname=target_db,
                    connect_timeout=3,
                )
                DB_MODE = "postgres"
                print(f"[auth] Connected to PostgreSQL at {target_host}:{target_port}/{target_db} (pool initialized).")
            else:
                print("[auth] Running on Render without DATABASE_URL. Using SQLite.")
    except Exception as exc:
        print(f"[auth] PostgreSQL connection failed: {exc}")
        print(f"[auth] Falling back to SQLite database at {DB_PATH}.")
        pool = None
        DB_MODE = "sqlite"


class PostgresConnWrapper:
    def __init__(self, conn, pool):
        self.conn = conn
        self.pool = pool

    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc_val, exc_tb):
        if self.pool and self.conn:
            if exc_type is not None and not self.conn.closed:
                try:
                    self.conn.rollback()
                except Exception:
                    pass
            self.pool.putconn(self.conn, close=bool(self.conn.closed))

    def execute(self, query, vars=None):
        adapted_query = query.replace("?", "%s")
        cur = self.conn.cursor(cursor_factory=RealDictCursor)
        if vars is not None:
            cur.execute(adapted_query, vars)
        else:
            cur.execute(adapted_query)
        return cur

    def commit(self):
        self.conn.commit()


class SQLiteConnWrapper:
    def __init__(self, conn):
        self.conn = conn

    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc_val, exc_tb):
        if self.conn:
            self.conn.close()

    def execute(self, query, vars=None):
        adapted_query = query.replace("%s", "?")
        cur = self.conn.cursor()
        if vars is not None:
            cur.execute(adapted_query, vars)
        else:
            cur.execute(adapted_query)
        return cur

    def commit(self):
        self.conn.commit()


def get_connection():
    if DB_MODE == "postgres" and pool is not None:
        conn = pool.getconn()
        try:
            if conn.closed:
                raise psycopg2.InterfaceError("closed connection")
            with conn.cursor() as cur:
                cur.execute("SELECT 1")
        except Exception:
            try:
                pool.putconn(conn, close=True)
            except Exception:
                pass
            conn = pool.getconn()
        return PostgresConnWrapper(conn, pool)
    else:
        conn = sqlite3.connect(DB_PATH, check_same_thread=False, timeout=30.0)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA foreign_keys = ON")
        return SQLiteConnWrapper(conn)


def _column_exists(conn, table: str, column: str) -> bool:
    if DB_MODE == "postgres":
        rows = conn.execute("SELECT column_name FROM information_schema.columns WHERE table_name=%s", (table,)).fetchall()
        return any(row['column_name'] == column for row in rows)
    else:
        rows = conn.execute(f"PRAGMA table_info({table})").fetchall()
        return any(row['name'] == column or row[1] == column for row in rows)



def init_db() -> None:
    with get_connection() as conn:
        if DB_MODE == "postgres":
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS users (
                    id SERIAL PRIMARY KEY,
                    username TEXT UNIQUE NOT NULL,
                    email TEXT,
                    role TEXT NOT NULL CHECK(role IN ('admin', 'officer')),
                    password_hash TEXT NOT NULL,
                    is_active INTEGER NOT NULL DEFAULT 1,
                    created_at TEXT NOT NULL
                );
                """
            )
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS sessions (
                    id SERIAL PRIMARY KEY,
                    token TEXT UNIQUE NOT NULL,
                    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                    expires_at TEXT NOT NULL,
                    created_at TEXT NOT NULL
                );
                """
            )
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS incidents (
                    id TEXT PRIMARY KEY,
                    seg_id TEXT NOT NULL,
                    location TEXT NOT NULL,
                    incident_type TEXT NOT NULL,
                    severity INTEGER NOT NULL,
                    status TEXT NOT NULL,
                    payload_json TEXT NOT NULL,
                    created_at TEXT NOT NULL
                );
                """
            )
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS incident_logs (
                    id SERIAL PRIMARY KEY,
                    incident_id TEXT NOT NULL,
                    timestamp TEXT NOT NULL,
                    message TEXT NOT NULL
                );
                """
            )
        else:
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS users (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    username TEXT UNIQUE NOT NULL,
                    email TEXT,
                    role TEXT NOT NULL CHECK(role IN ('admin', 'officer')),
                    password_hash TEXT NOT NULL,
                    is_active INTEGER NOT NULL DEFAULT 1,
                    created_at TEXT NOT NULL
                );
                """
            )
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS sessions (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    token TEXT UNIQUE NOT NULL,
                    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                    expires_at TEXT NOT NULL,
                    created_at TEXT NOT NULL
                );
                """
            )
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS incidents (
                    id TEXT PRIMARY KEY,
                    seg_id TEXT NOT NULL,
                    location TEXT NOT NULL,
                    incident_type TEXT NOT NULL,
                    severity INTEGER NOT NULL,
                    status TEXT NOT NULL,
                    payload_json TEXT NOT NULL,
                    created_at TEXT NOT NULL
                );
                """
            )
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS incident_logs (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    incident_id TEXT NOT NULL,
                    timestamp TEXT NOT NULL,
                    message TEXT NOT NULL
                );
                """
            )
        conn.commit()

        if not _column_exists(conn, "users", "email"):
            conn.execute("ALTER TABLE users ADD COLUMN email TEXT")
            conn.commit()

        conn.execute(
            """
            UPDATE users
            SET email = CASE
                WHEN email IS NOT NULL AND email != '' THEN email
                WHEN username = 'admin' THEN 'admin@margdarshak.city'
                WHEN username = 'officer' THEN 'officer@margdarshak.city'
                ELSE username || '@margdarshak.city'
            END
            """
        )
        conn.commit()

        if conn.execute("SELECT 1 FROM users LIMIT 1").fetchone() is None:
            create_user("admin", "admin123", "admin", email="admin@margdarshak.city", is_active=True, send_email=False)
            create_user("officer", "officer123", "officer", email="officer@margdarshak.city", is_active=True, send_email=False)


def hash_password(password: str) -> str:
    salt = secrets.token_hex(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 100_000)
    return f"{salt}:${digest.hex()}"


def generate_temp_password(length: int = 6) -> str:
    alphabet = "abcdefghijkmnopqrstuvwxyz23456789"
    return "".join(secrets.choice(alphabet) for _ in range(length))


def verify_password(password: str, password_hash: str) -> bool:
    if not password_hash or ":" not in password_hash:
        return False
    salt, digest_hex = password_hash.split(":", 1)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 100_000)
    return digest.hex() == digest_hex.replace("$", "")


def create_user(
    username: str,
    password: Optional[str],
    role: str,
    email: Optional[str] = None,
    is_active: bool = True,
    send_email: bool = False,
) -> dict:
    if not username:
        raise ValueError("username is required")

    if not password:
        password = generate_temp_password()
    if not email:
        email = f"{username.lower()}@margdarshak.city"

    password_hash = hash_password(password)
    now = datetime.now(timezone.utc).isoformat()

    with get_connection() as conn:
        cursor = conn.execute(
            """
            INSERT INTO users (username, email, role, password_hash, is_active, created_at)
            VALUES (%s, %s, %s, %s, %s, %s)
            RETURNING id
            """,
            (username.lower(), email.lower(), role.lower(), password_hash, 1 if is_active else 0, now),
        )
        row = cursor.fetchone()
        user_id = row["id"] if row else getattr(cursor, "lastrowid", None)
        conn.commit()

    if send_email:
        send_credentials_email(email, username, password)

    return {
        "id": user_id,
        "username": username.lower(),
        "email": email.lower(),
        "role": role.lower(),
        "is_active": 1 if is_active else 0,
        "temporary_password": password,
    }


def get_user_by_username(username: str) -> Optional[dict]:
    with get_connection() as conn:
        row = conn.execute(
            "SELECT id, username, email, role, password_hash, is_active, created_at FROM users WHERE username = %s",
            (username.lower(),),
        ).fetchone()
    if not row:
        return None
    return dict(row)


def authenticate_user(username: str, password: str) -> Optional[dict]:
    user = get_user_by_username(username)
    if not user or not user["is_active"]:
        return None
    if verify_password(password, user["password_hash"]):
        email = user.get("email") or f'{user["username"]}@margdarshak.city'
        return {
            "id": user["id"],
            "username": user["username"],
            "email": email,
            "role": user["role"],
            "is_active": user["is_active"],
            "display_name": user["username"],
        }
    return None


def create_session(user_id: int) -> str:
    token = secrets.token_urlsafe(32)
    now = datetime.now(timezone.utc)
    expires_at = (now + timedelta(hours=8)).isoformat()
    created_at = now.isoformat()

    with get_connection() as conn:
        conn.execute(
            "INSERT INTO sessions (token, user_id, expires_at, created_at) VALUES (%s, %s, %s, %s)",
            (token, user_id, expires_at, created_at),
        )
        conn.commit()
    return token


def get_user_from_session(token: Optional[str]) -> Optional[dict]:
    if not token:
        return None

    # Auto-expiry safeguard: purge sessions older than 24h or whose expires_at is passed
    now = datetime.now(timezone.utc)
    cutoff = (now - timedelta(hours=24)).isoformat()
    now_iso = now.isoformat()
    with get_connection() as conn:
        conn.execute("DELETE FROM sessions WHERE expires_at <= %s OR created_at <= %s", (now_iso, cutoff))
        conn.commit()

        row = conn.execute(
            "SELECT s.token, s.expires_at, u.id AS user_id, u.username, u.email, u.role, u.is_active FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = %s",
            (token,),
        ).fetchone()

    if not row:
        return None

    email = row["email"] or f"{row['username']}@margdarshak.city"
    return {
        "id": row["user_id"],
        "username": row["username"],
        "email": email,
        "role": row["role"],
        "is_active": row["is_active"],
        "display_name": row["username"],
    }


def delete_session(token: Optional[str]) -> None:
    if not token:
        return
    with get_connection() as conn:
        conn.execute("DELETE FROM sessions WHERE token = %s", (token,))
        conn.commit()


def list_users() -> list[dict]:
    with get_connection() as conn:
        rows = conn.execute(
            "SELECT id, username, email, role, is_active, created_at FROM users ORDER BY id"
        ).fetchall()
    users = []
    for row in rows:
      user = dict(row)
      user["email"] = user.get("email") or f"{user['username']}@margdarshak.city"
      users.append(user)
    return users


def delete_user(user_id: int) -> None:
    with get_connection() as conn:
        conn.execute("DELETE FROM users WHERE id = %s", (user_id,))
        conn.commit()


def save_incident(incident: dict) -> None:
    with get_connection() as conn:
        conn.execute(
            """
            INSERT INTO incidents (id, seg_id, location, incident_type, severity, status, payload_json, created_at)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
            ON CONFLICT(id) DO UPDATE SET
                seg_id=excluded.seg_id,
                location=excluded.location,
                incident_type=excluded.incident_type,
                severity=excluded.severity,
                status=excluded.status,
                payload_json=excluded.payload_json,
                created_at=excluded.created_at
            """,
            (
                incident["id"],
                incident.get("seg_id", ""),
                incident.get("location", ""),
                incident.get("type", "ACCIDENT"),
                int(incident.get("severity", 0)),
                incident.get("status", "ACTIVE"),
                json.dumps(incident),
                incident.get("created_at") or datetime.now(timezone.utc).isoformat(),
            ),
        )
        conn.commit()


def load_incidents() -> list[dict]:
    with get_connection() as conn:
        rows = conn.execute(
            "SELECT id, seg_id, location, incident_type, severity, status, payload_json FROM incidents ORDER BY created_at"
        ).fetchall()

    incidents = []
    for row in rows:
        payload = json.loads(row["payload_json"])
        incidents.append(payload)
    return incidents


def send_credentials_email(email: str, username: str, password: str) -> None:
    smtp_host = os.getenv("SMTP_HOST")
    if not smtp_host:
        print(f"[auth] email not configured. Temporary password for {username}<{email}>: {password}")
        return

    msg = EmailMessage()
    msg["Subject"] = "Your MargDarshak Account Credentials"
    msg["From"] = os.getenv("SMTP_FROM", "margdarshak@example.com")
    msg["To"] = email
    msg.set_content(
        "Welcome to MargDarshak.\n\n"
        f"Username:\n{username}\n\n"
        f"Temporary Password:\n{password}\n\n"
        "Please change your password after first login."
    )

    smtp_port = int(os.getenv("SMTP_PORT", "587"))
    smtp_user = os.getenv("SMTP_USER") or os.getenv("SMTP_USERNAME")
    smtp_pass = os.getenv("SMTP_PASSWORD")

    try:
        with smtplib.SMTP(smtp_host, smtp_port) as smtp:
            if smtp_user:
                smtp.starttls()
                smtp.login(smtp_user, smtp_pass or "")
            smtp.send_message(msg)
    except Exception as e:
        print(f"[auth] Failed to send email credentials: {e}")


def add_incident_log(incident_id: str, message: str) -> None:
    with get_connection() as conn:
        conn.execute(
            "INSERT INTO incident_logs (incident_id, timestamp, message) VALUES (%s, %s, %s)",
            (incident_id, datetime.now().strftime("%H:%M"), message),
        )
        conn.commit()


def get_incident_logs() -> list[dict]:
    with get_connection() as conn:
        rows = conn.execute(
            "SELECT incident_id, timestamp, message FROM incident_logs ORDER BY id"
        ).fetchall()
    return [
        {
            "incident_id": r["incident_id"],
            "timestamp": r["timestamp"],
            "message": r["message"],
        }
        for r in rows
    ]


def get_next_incident_id() -> str:
    with get_connection() as conn:
        rows = conn.execute("SELECT id FROM incidents").fetchall()
    if not rows:
        return "INC_001"
    
    max_num = 0
    for r in rows:
        iid = r["id"]
        if iid.startswith("INC_"):
            try:
                num = int(iid.split("_")[1])
                if num > max_num:
                    max_num = num
            except Exception:
                pass
    return f"INC_{max_num + 1:03d}"


def kick_user_sessions(user_id: int) -> None:
    with get_connection() as conn:
        conn.execute("DELETE FROM sessions WHERE user_id = %s", (user_id,))
        conn.commit()


init_db()
