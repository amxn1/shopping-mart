import datetime
import bcrypt
import jwt
from fastapi import Request
from app.config import SESSION_SECRET, JWT_ALGORITHM
from app.db import query

def hash_password(password: str) -> str:
    salt = bcrypt.gensalt()
    return bcrypt.hashpw(password.encode('utf-8'), salt).decode('utf-8')

def verify_password(password: str, password_hash: str) -> bool:
    try:
        return bcrypt.checkpw(password.encode('utf-8'), password_hash.encode('utf-8'))
    except Exception:
        return False

def create_session_token(user_id: int, email: str, name: str, is_admin: bool, role: str = 'customer', vendor_status: str = None) -> str:
    payload = {
        "userId": user_id,
        "email": email,
        "name": name,
        "isAdmin": is_admin,
        "role": role,
        "vendorStatus": vendor_status,
        "exp": datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(days=7)
    }
    return jwt.encode(payload, SESSION_SECRET, algorithm=JWT_ALGORITHM)

def get_current_user(request: Request):
    token = request.cookies.get("session_token")
    if not token:
        return None
    try:
        payload = jwt.decode(token, SESSION_SECRET, algorithms=[JWT_ALGORITHM])
        return payload
    except Exception:
        return None

def authenticate_user(email: str, password: str):
    sql = "SELECT * FROM users WHERE email = %s"
    user = query(sql, (email,), fetchone=True)
    if not user:
        return None
    if verify_password(password, user["password_hash"]):
        return user
    return None
