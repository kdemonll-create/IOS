"""AEGIS Field Companion — backend API.

FastAPI + MongoDB. JWT auth (username/password + invite-code redemption) and the
opaque-record collections the field companion syncs: gd_people, gd_incidents, gd_eaps.
All timestamps are epoch MILLISECONDS (Int) for byte-parity with the client core.
"""
import os
import time
import uuid
import logging
from pathlib import Path
from datetime import datetime, timedelta, timezone
from typing import List, Optional, Any, Dict

import jwt
from fastapi import FastAPI, APIRouter, Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from passlib.context import CryptContext
from pydantic import BaseModel

ROOT_DIR = Path(__file__).parent
from dotenv import load_dotenv
load_dotenv(ROOT_DIR / ".env")

mongo_url = os.environ["MONGO_URL"]
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ["DB_NAME"]]

SECRET_KEY = os.environ["JWT_SECRET"]
ALGORITHM = os.environ["JWT_ALGORITHM"]
EXPIRE_MINUTES = int(os.environ["ACCESS_TOKEN_EXPIRE_MINUTES"])

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
bearer = HTTPBearer(auto_error=False)

logging.basicConfig(level=logging.INFO,
                    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s")
logger = logging.getLogger("aegis")

app = FastAPI(title="AEGIS Field Companion API")
api_router = APIRouter(prefix="/api")


# ---------------------------------------------------------------- helpers
def now_ms() -> int:
    return int(time.time() * 1000)


def hash_pw(p: str) -> str:
    return pwd_context.hash(p)


def verify_pw(plain: str, hashed: str) -> bool:
    try:
        return pwd_context.verify(plain, hashed)
    except Exception:
        return False


def make_token(username: str, role: str) -> str:
    payload = {
        "sub": username,
        "role": role,
        "exp": datetime.now(timezone.utc) + timedelta(minutes=EXPIRE_MINUTES),
    }
    return jwt.encode(payload, SECRET_KEY, algorithm=ALGORITHM)


async def get_current_user(cred: Optional[HTTPAuthorizationCredentials] = Depends(bearer)) -> Dict[str, Any]:
    exc = HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Could not validate credentials")
    if cred is None:
        raise exc
    try:
        payload = jwt.decode(cred.credentials, SECRET_KEY, algorithms=[ALGORITHM])
        username = payload.get("sub")
        if not username:
            raise exc
    except jwt.PyJWTError:
        raise exc
    user = await db.users.find_one({"username": username})
    if user is None:
        raise exc
    return user


def clean(doc: Dict[str, Any]) -> Dict[str, Any]:
    """Strip Mongo's _id so records are JSON-safe and stay opaque."""
    doc.pop("_id", None)
    return doc


# ---------------------------------------------------------------- models
class RegisterRequest(BaseModel):
    username: str
    password: str
    invite_code: str


class LoginRequest(BaseModel):
    username: str
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: str
    role: str


class Record(BaseModel):
    """An opaque field-companion record keyed by its own string id."""
    id: str
    class Config:
        extra = "allow"


ALLOWED = {"gd_people", "gd_incidents", "gd_eaps"}


def collection(name: str):
    if name not in ALLOWED:
        raise HTTPException(status_code=404, detail="Unknown collection")
    return db[name]


# ---------------------------------------------------------------- auth routes
@api_router.get("/")
async def root():
    return {"service": "aegis-field-companion", "ok": True}


@api_router.get("/status")
async def server_status(cred: Optional[HTTPAuthorizationCredentials] = Depends(bearer)):
    """Mode probe used by the client bootstrap. secure => authenticated."""
    if cred is None:
        return {"mode": "open", "user": None, "role": None}
    try:
        payload = jwt.decode(cred.credentials, SECRET_KEY, algorithms=[ALGORITHM])
        username = payload.get("sub")
        user = await db.users.find_one({"username": username}) if username else None
        if user:
            return {"mode": "secure", "user": user["username"], "role": user.get("role", "field")}
    except jwt.PyJWTError:
        pass
    return {"mode": "open", "user": None, "role": None}


@api_router.post("/auth/register", response_model=TokenResponse)
async def register(req: RegisterRequest):
    invite = await db.invites.find_one({"code": req.invite_code, "used": False})
    if not invite:
        raise HTTPException(status_code=400, detail="Invalid or already-used invite code")
    if await db.users.find_one({"username": req.username}):
        raise HTTPException(status_code=400, detail="Username already registered")
    role = invite.get("role", "field")
    await db.users.insert_one({
        "username": req.username,
        "password": hash_pw(req.password),
        "role": role,
        "created": now_ms(),
    })
    await db.invites.update_one({"_id": invite["_id"]}, {"$set": {"used": True, "used_by": req.username}})
    return TokenResponse(access_token=make_token(req.username, role), user=req.username, role=role)


@api_router.post("/auth/login", response_model=TokenResponse)
async def login(req: LoginRequest):
    user = await db.users.find_one({"username": req.username})
    if not user or not verify_pw(req.password, user["password"]):
        raise HTTPException(status_code=400, detail="Incorrect username or password")
    role = user.get("role", "field")
    return TokenResponse(access_token=make_token(user["username"], role), user=user["username"], role=role)


@api_router.get("/auth/me")
async def whoami(current=Depends(get_current_user)):
    return {"user": current["username"], "role": current.get("role", "field")}


# ---------------------------------------------------------------- record CRUD
@api_router.get("/records/{name}")
async def list_records(name: str, current=Depends(get_current_user)):
    col = collection(name)
    docs = await col.find().to_list(2000)
    return [clean(d) for d in docs]


@api_router.get("/records/{name}/{rid}")
async def get_record(name: str, rid: str, current=Depends(get_current_user)):
    col = collection(name)
    doc = await col.find_one({"id": rid})
    if not doc:
        raise HTTPException(status_code=404, detail="Not found")
    return clean(doc)


@api_router.put("/records/{name}/{rid}")
async def put_record(name: str, rid: str, record: Record, current=Depends(get_current_user)):
    col = collection(name)
    data = record.dict()
    data["id"] = rid
    data["_updated"] = now_ms()
    data["_updatedBy"] = current["username"]
    await col.update_one({"id": rid}, {"$set": data}, upsert=True)
    saved = await col.find_one({"id": rid})
    return clean(saved)


@api_router.delete("/records/{name}/{rid}")
async def delete_record(name: str, rid: str, current=Depends(get_current_user)):
    col = collection(name)
    await col.delete_one({"id": rid})
    return {"ok": True}


# ---------------------------------------------------------------- admin: invites
class InviteCreate(BaseModel):
    role: str = "field"


@api_router.post("/invites")
async def create_invite(body: InviteCreate, current=Depends(get_current_user)):
    if current.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Admin only")
    code = "AEGIS-" + uuid.uuid4().hex[:8].upper()
    await db.invites.insert_one({"code": code, "used": False, "role": body.role, "created": now_ms()})
    return {"code": code, "role": body.role}


app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


# ---------------------------------------------------------------- seed
DEFAULT_EAPS = [
    {"id": "eap_medical", "category": "Medical", "steps": [
        {"t": "action", "x": "Ensure the scene is safe before approaching"},
        {"t": "action", "x": "Call your medical focal point / local emergency number"},
        {"t": "action", "x": "Provide first aid within your training"},
        {"t": "note", "x": "Record time of incident and vitals if able"},
    ]},
    {"id": "eap_security", "category": "Security", "steps": [
        {"t": "action", "x": "Move to the nearest safe location"},
        {"t": "action", "x": "Account for all team members"},
        {"t": "action", "x": "Notify your watch officer immediately"},
        {"t": "note", "x": "Do not confront armed actors"},
    ]},
    {"id": "eap_comms", "category": "Comms", "steps": [
        {"t": "action", "x": "Attempt primary comms channel"},
        {"t": "action", "x": "Fall back to secondary (SMS / sat)"},
        {"t": "note", "x": "Send position and status when a channel is available"},
    ]},
]


@app.on_event("startup")
async def seed():
    await db.users.create_index("username", unique=True)
    await db.invites.create_index("code", unique=True)
    for col in ALLOWED:
        await db[col].create_index("id", unique=True)

    # Admin (idempotent — never overwrite an existing password).
    if not await db.users.find_one({"username": "admin"}):
        await db.users.insert_one({
            "username": "admin", "password": hash_pw("admin123"),
            "role": "admin", "created": now_ms(),
        })
        logger.info("seeded admin user")

    # Demo field agent for testing.
    if not await db.users.find_one({"username": "agent"}):
        await db.users.insert_one({
            "username": "agent", "password": hash_pw("agent123"),
            "role": "field", "created": now_ms(),
        })

    # A reusable invite code for QA.
    if not await db.invites.find_one({"code": "AEGIS-WELCOME"}):
        await db.invites.insert_one({"code": "AEGIS-WELCOME", "used": False, "role": "field", "created": now_ms()})

    # Seed EAPs.
    for e in DEFAULT_EAPS:
        if not await db.gd_eaps.find_one({"id": e["id"]}):
            await db.gd_eaps.insert_one({**e})


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
