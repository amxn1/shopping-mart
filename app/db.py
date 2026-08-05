import urllib.parse
import psycopg2
from psycopg2.extras import RealDictCursor
from psycopg2.pool import ThreadedConnectionPool
from app.config import DATABASE_URL

# Create connection pool
try:
    pool = ThreadedConnectionPool(minconn=1, maxconn=20, dsn=DATABASE_URL)
except Exception as e:
    print(f"Warning: Failed to create ThreadedConnectionPool with dsn directly: {e}")
    # Try parsing URL manually if needed
    parsed = urllib.parse.urlparse(DATABASE_URL)
    username = parsed.username
    password = urllib.parse.unquote(parsed.password or '')
    hostname = parsed.hostname
    port = parsed.port or 5432
    database = parsed.path.lstrip('/')
    pool = ThreadedConnectionPool(
        minconn=1,
        maxconn=20,
        user=username,
        password=password,
        host=hostname,
        port=port,
        database=database
    )

def query(sql: str, params=None, fetchone=False, fetchall=False, commit=False):
    """Execute a query using a connection from the pool."""
    conn = pool.getconn()
    try:
        with conn.cursor(cursor_factory=RealDictCursor) as cur:
            cur.execute(sql, params or ())
            if commit:
                conn.commit()
            if fetchone:
                res = cur.fetchone()
                return dict(res) if res else None
            if fetchall:
                res = cur.fetchall()
                return [dict(r) for r in res]
            return cur.rowcount
    finally:
        pool.putconn(conn)

def get_pending_vendors():
    sql = """
        SELECT user_id, email, name, vendor_name, vendor_description, commission_rate, created_at
        FROM users
        WHERE role = 'retailer' AND vendor_status = 'pending'
        ORDER BY created_at ASC
    """
    return query(sql, fetchall=True)

def approve_vendor(user_id: int):
    sql = """
        UPDATE users
        SET vendor_status = 'approved'
        WHERE user_id = %s AND role = 'retailer'
        RETURNING user_id, email, vendor_status
    """
    return query(sql, (user_id,), fetchone=True, commit=True)

def reject_vendor(user_id: int):
    sql = """
        UPDATE users
        SET vendor_status = 'rejected'
        WHERE user_id = %s AND role = 'retailer'
        RETURNING user_id, email, vendor_status
    """
    return query(sql, (user_id,), fetchone=True, commit=True)

def get_vendor_by_id(user_id: int):
    sql = """
        SELECT user_id, email, name, vendor_name, vendor_description, commission_rate, vendor_status, created_at
        FROM users
        WHERE user_id = %s AND role = 'retailer'
    """
    return query(sql, (user_id,), fetchone=True)

def get_vendor_products(vendor_id: int):
    sql = """
        SELECT product_id, name, price, stock_quantity, image_url, tags
        FROM products
        WHERE retailer_id = %s
        ORDER BY product_id ASC
    """
    return query(sql, (vendor_id,), fetchall=True)

def get_product_tags(product_id: int):
    sql = "SELECT tags FROM products WHERE product_id = %s"
    res = query(sql, (product_id,), fetchone=True)
    if not res or not res.get("tags"):
        return []
    tags = res["tags"]
    if isinstance(tags, list):
        return tags
    return [t.strip() for t in str(tags).replace("{", "").replace("}", "").split(",") if t.strip()]

def store_product_recommendations(product_id: int, recommendations: list, rec_type: str = 'unified'):
    del_sql = "DELETE FROM product_recommendations WHERE product_id = %s AND type = %s"
    query(del_sql, (product_id, rec_type), commit=True)
    
    ins_sql = """
        INSERT INTO product_recommendations (product_id, recommended_product_id, type, similarity, name, price, image_url)
        VALUES (%s, %s, %s, %s, %s, %s, %s)
    """
    for rec in recommendations:
        query(
            ins_sql,
            (
                product_id,
                rec["productId"],
                rec_type,
                rec["similarity"],
                rec["name"],
                rec["price"],
                rec.get("imageUrl")
            ),
            commit=True
        )

def get_cached_recommendations(product_id: int, rec_type: str = 'unified', limit: int = 6):
    sql = """
        SELECT recommended_product_id as "productId", name, price, image_url as "imageUrl", similarity
        FROM product_recommendations
        WHERE product_id = %s AND type = %s
        ORDER BY similarity DESC
        LIMIT %s
    """
    rows = query(sql, (product_id, rec_type, limit), fetchall=True) or []
    for r in rows:
        r["price"] = float(r["price"])
        r["similarity"] = float(r["similarity"])
    return rows
