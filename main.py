import os
from pathlib import Path
from fastapi import FastAPI, Request, Response, Depends, HTTPException, status, UploadFile, File
from fastapi.responses import HTMLResponse, JSONResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from pydantic import BaseModel
from typing import List, Optional

from app.config import BASE_DIR
from app.db import (
    query, get_pending_vendors, approve_vendor, reject_vendor,
    get_vendor_products, get_cached_recommendations, store_product_recommendations
)
from app.auth import (
    hash_password, verify_password, create_session_token,
    get_current_user, authenticate_user
)
from app.recommendations import get_unified_recommendations
from app.event_tags import get_tags_for_event, get_event_names

app = FastAPI(title="Shopping Mart")

# Ensure static & uploads directories exist
static_dir = BASE_DIR / "static"
uploads_dir = BASE_DIR / "public" / "uploads"
static_dir.mkdir(exist_ok=True)
uploads_dir.mkdir(parents=True, exist_ok=True)

# Mount static files
app.mount("/static", StaticFiles(directory=str(static_dir)), name="static")
app.mount("/uploads", StaticFiles(directory=str(uploads_dir)), name="uploads")

# Setup Jinja2 templates
templates = Jinja2Templates(directory=str(BASE_DIR / "templates"))

# --- Pydantic Schemas ---
class LoginRequest(BaseModel):
    email: str
    password: str

class RegisterRequest(BaseModel):
    name: str
    email: str
    password: str
    role: Optional[str] = "customer"
    vendor_name: Optional[str] = None
    vendor_description: Optional[str] = None

class ProductRequest(BaseModel):
    name: str
    price: float
    stock_quantity: int
    tags: Optional[List[str]] = []
    image_url: Optional[str] = None

class VendorActionRequest(BaseModel):
    userId: int

class CartItem(BaseModel):
    productId: int
    name: str
    price: float
    imageUrl: Optional[str] = None
    quantity: int

class CheckoutRequest(BaseModel):
    items: List[CartItem]
    shippingAddress: str
    paymentMethod: Optional[str] = "Cash on Delivery"

# --- Helper Functions ---
def fetch_all_tags():
    rows = query("SELECT tags FROM products WHERE tags IS NOT NULL", fetchall=True) or []
    tag_set = set()
    for r in rows:
        tags = r.get("tags")
        if isinstance(tags, list):
            tag_set.update(tags)
        elif tags:
            tag_set.update([t.strip() for t in str(tags).replace("{", "").replace("}", "").split(",") if t.strip()])
    return sorted(list(tag_set))

# --- HTML Views ---
@app.get("/", response_class=HTMLResponse)
async def home_page(request: Request, search: Optional[str] = None, tag: Optional[str] = None, event: Optional[str] = None):
    user = get_current_user(request)
    all_tags = fetch_all_tags()
    event_names = get_event_names()

    # Build query conditions
    conditions = []
    params = []
    if search:
        conditions.append("LOWER(name) LIKE %s")
        params.append(f"%{search.lower()}%")
    if tag:
        conditions.append("%s = ANY(tags)")
        params.append(tag)

    where_clause = "WHERE " + " AND ".join(conditions) if conditions else ""
    sql = f"SELECT * FROM products {where_clause} ORDER BY product_id ASC"

    products = query(sql, params, fetchall=True) or []

    for p in products:
        p["price"] = float(p["price"])
        if isinstance(p.get("tags"), str):
            p["tags"] = [t.strip() for t in p["tags"].replace("{", "").replace("}", "").split(",") if t.strip()]
        else:
            # Ensure it's a list
            p["tags"] = p.get("tags") or []

    # Apply event boosting if event is provided
    if event and event.strip():
        event = event.strip()
        event_tag_list = get_tags_for_event(event)
        if event_tag_list:
            event_tag_set = set(event_tag_list)
            for p in products:
                # Compute overlap between product tags and event tags
                product_tags = set(p["tags"])
                match_count = len(product_tags & event_tag_set)
                p["boostScore"] = match_count
            # Sort by boostScore descending, then product_id ascending
            products.sort(key=lambda p: (-p.get("boostScore", 0), p["product_id"]))
        # If event has no tags, no boosting

    return templates.TemplateResponse("storefront.html", {
        "request": request,
        "user": user,
        "products": products,
        "all_tags": all_tags,
        "search": search,
        "active_tag": tag,
        "selected_event": event,
        "event_names": event_names
    })

@app.get("/login", response_class=HTMLResponse)
async def login_page(request: Request):
    user = get_current_user(request)
    if user:
        if user.get("isAdmin"):
            return RedirectResponse("/admin", status_code=303)
        elif user.get("role") == "retailer":
            return RedirectResponse("/vendors", status_code=303)
        return RedirectResponse("/", status_code=303)
    return templates.TemplateResponse("login.html", {"request": request, "user": None})

@app.get("/admin", response_class=HTMLResponse)
async def admin_page(request: Request):
    user = get_current_user(request)
    if not user or not user.get("isAdmin"):
        return RedirectResponse("/login", status_code=303)

    pending_vendors = get_pending_vendors() or []
    products = query("SELECT * FROM products ORDER BY product_id ASC", fetchall=True) or []
    for p in products:
        p["price"] = float(p["price"])

    return templates.TemplateResponse("admin.html", {
        "request": request,
        "user": user,
        "pending_vendors": pending_vendors,
        "products": products
    })

@app.get("/vendors", response_class=HTMLResponse)
async def vendor_page(request: Request):
    user = get_current_user(request)
    if not user or user.get("role") != "retailer" or user.get("vendorStatus") != "approved":
        return RedirectResponse("/login", status_code=303)

    products = get_vendor_products(user["userId"]) or []
    for p in products:
        p["price"] = float(p["price"])

    return templates.TemplateResponse("vendor.html", {
        "request": request,
        "user": user,
        "products": products
    })

# --- API Endpoints ---
@app.post("/api/auth/login")
async def api_login(data: LoginRequest, response: Response):
    user = authenticate_user(data.email, data.password)
    if not user:
        raise HTTPException(status_code=401, detail="Invalid email or password")

    token = create_session_token(
        user_id=user["user_id"],
        email=user["email"],
        name=user["name"],
        is_admin=user["is_admin"],
        role=user.get("role", "customer"),
        vendor_status=user.get("vendor_status")
    )

    response.set_cookie(key="session_token", value=token, httponly=True, max_age=604800)

    redirect_url = "/"
    if user["is_admin"]:
        redirect_url = "/admin"
    elif user.get("role") == "retailer":
        redirect_url = "/vendors"

    return {"status": "ok", "user": {"name": user["name"], "isAdmin": user["is_admin"], "role": user.get("role")}, "redirect": redirect_url}

@app.post("/api/auth/register")
async def api_register(data: RegisterRequest):
    existing = query("SELECT user_id FROM users WHERE email = %s", (data.email,), fetchone=True)
    if existing:
        raise HTTPException(status_code=400, detail="Email is already registered")

    pw_hash = hash_password(data.password)
    vendor_status = "pending" if data.role == "retailer" else None

    sql = """
        INSERT INTO users (name, email, password_hash, is_admin, role, vendor_status, vendor_name, vendor_description)
        VALUES (%s, %s, %s, FALSE, %s, %s, %s, %s)
        RETURNING user_id
    """
    res = query(sql, (data.name, data.email, pw_hash, data.role, vendor_status, data.vendor_name, data.vendor_description), fetchone=True, commit=True)
    return {"status": "ok", "userId": res["user_id"]}

@app.get("/api/auth/logout")
async def api_logout():
    response = RedirectResponse("/login", status_code=303)
    response.delete_cookie("session_token")
    return response

@app.post("/api/admin/vendors/approve")
async def api_approve_vendor(data: VendorActionRequest, request: Request):
    user = get_current_user(request)
    if not user or not user.get("isAdmin"):
        raise HTTPException(status_code=403, detail="Unauthorized")
    res = approve_vendor(data.userId)
    return {"status": "ok", "vendor": res}

@app.post("/api/admin/vendors/reject")
async def api_reject_vendor(data: VendorActionRequest, request: Request):
    user = get_current_user(request)
    if not user or not user.get("isAdmin"):
        raise HTTPException(status_code=403, detail="Unauthorized")
    res = reject_vendor(data.userId)
    return {"status": "ok", "vendor": res}

@app.get("/api/products")
async def api_get_products(event: Optional[str] = None):
    # Base query
    sql = "SELECT * FROM products"
    params = []

    if event and event.strip():
        event = event.strip()
        event_tag_list = get_tags_for_event(event)
        if event_tag_list:
            # We'll filter to only products that have at least one matching tag?
            # The plan says to boost, not filter. So we still return all products but sorted.
            # We'll compute boostScore and sort.
            # We cannot compute boostScore in SQL easily without procedural SQL, so we'll fetch all and compute in Python.
            pass

    # We'll fetch all products (or those matching search/tag if we had them, but this endpoint doesn't have search/tag)
    # Actually, the /api/products endpoint currently has no filtering besides ordering.
    # We'll keep it simple: get all products, then apply boosting if event provided.
    products = query(sql, params, fetchall=True) or []

    for p in products:
        p["price"] = float(p["price"])
        if isinstance(p.get("tags"), str):
            p["tags"] = [t.strip() for t in p["tags"].replace("{", "").replace("}", "").split(",") if t.strip()]
        else:
            p["tags"] = p.get("tags") or []

    if event and event.strip():
        event = event.strip()
        event_tag_list = get_tags_for_event(event)
        if event_tag_list:
            event_tag_set = set(event_tag_list)
            for p in products:
                product_tags = set(p["tags"])
                match_count = len(product_tags & event_tag_set)
                p["boostScore"] = match_count
            # Sort by boostScore descending, then product_id ascending
            products.sort(key=lambda p: (-p.get("boostScore", 0), p["product_id"]))
        # If event has no tags, no boosting (just return as is)

    return products

@app.delete("/api/products/{product_id}")
async def api_delete_product(product_id: int, request: Request):
    user = get_current_user(request)
    if not user or not user.get("isAdmin"):
        raise HTTPException(status_code=403, detail="Unauthorized")
    query("DELETE FROM products WHERE product_id = %s", (product_id,), commit=True)
    return {"status": "ok"}

@app.post("/api/upload")
async def api_upload(file: UploadFile = File(...)):
    filename = f"{os.urandom(8).hex()}_{file.filename}"
    filepath = uploads_dir / filename
    with open(filepath, "wb") as f:
        content = await file.read()
        f.write(content)
    return {"url": f"/uploads/{filename}"}

@app.get("/api/recommendations")
async def api_recommendations(productId: int):
    prod = query("SELECT * FROM products WHERE product_id = %s", (productId,), fetchone=True)
    if not prod:
        raise HTTPException(status_code=404, detail="Product not found")
    prod["price"] = float(prod["price"])

    recs = get_unified_recommendations(productId, limit=6)
    return {"product": prod, "recommendations": recs}

@app.post("/api/checkout")
async def api_checkout(data: CheckoutRequest, request: Request):
    user = get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Must be logged in to checkout")
    if not data.items:
        raise HTTPException(status_code=400, detail="Cart is empty")

    total_amount = sum(item.price * item.quantity for item in data.items)

    # Create order
    sql_order = """
        INSERT INTO orders (user_id, total_amount, shipping_address, payment_method)
        VALUES (%s, %s, %s, %s)
        RETURNING order_id
    """
    order_res = query(sql_order, (user["userId"], total_amount, data.shippingAddress, data.paymentMethod), fetchone=True, commit=True)
    order_id = order_res["order_id"]

    # Insert items and deduct stock
    for item in data.items:
        sql_item = """
            INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase)
            VALUES (%s, %s, %s, %s)
        """
        query(sql_item, (order_id, item.productId, item.quantity, item.price), commit=True)

        sql_stock = "UPDATE products SET stock_quantity = GREATEST(0, stock_quantity - %s) WHERE product_id = %s"
        query(sql_stock, (item.quantity, item.productId), commit=True)

    return {"status": "ok", "orderId": order_id}

@app.get("/api/eventTags")
async def api_event_tags():
    return {"eventTags": get_event_names()}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="127.0.0.1", port=8000, reload=True)