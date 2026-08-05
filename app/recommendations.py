from app.db import query, get_product_tags, get_cached_recommendations, store_product_recommendations

def calculate_jaccard_similarity(tags1: list, tags2: list) -> float:
    if not tags1 or not tags2:
        return 0.0
    s1, s2 = set(tags1), set(tags2)
    intersection = s1.intersection(s2)
    union = s1.union(s2)
    if not union:
        return 0.0
    return len(intersection) / len(union)

def get_content_based_recommendations(product_id: int, limit: int = 6) -> list:
    target_tags = get_product_tags(product_id)
    if not target_tags:
        return []
    
    sql = """
        SELECT product_id, name, price, image_url, tags
        FROM products
        WHERE product_id != %s AND tags IS NOT NULL
    """
    products = query(sql, (product_id,), fetchall=True) or []
    recs = []
    
    for p in products:
        p_tags = p.get("tags") or []
        if isinstance(p_tags, str):
            p_tags = [t.strip() for t in p_tags.replace("{", "").replace("}", "").split(",") if t.strip()]
        
        sim = calculate_jaccard_similarity(target_tags, p_tags)
        if sim > 0:
            recs.append({
                "productId": p["product_id"],
                "name": p["name"],
                "price": float(p["price"]),
                "imageUrl": p["image_url"],
                "similarity": sim
            })
            
    recs.sort(key=lambda x: x["similarity"], reverse=True)
    return recs[:limit]

def get_collaborative_recommendations(product_id: int, limit: int = 6) -> list:
    sql = """
        SELECT p.product_id, p.name, p.price, p.image_url, COUNT(oi2.order_id) as co_occurrences
        FROM order_items oi1
        JOIN order_items oi2 ON oi1.order_id = oi2.order_id AND oi1.product_id != oi2.product_id
        JOIN products p ON oi2.product_id = p.product_id
        WHERE oi1.product_id = %s
        GROUP BY p.product_id, p.name, p.price, p.image_url
        ORDER BY co_occurrences DESC
        LIMIT %s
    """
    rows = query(sql, (product_id, limit), fetchall=True) or []
    recs = []
    for r in rows:
        recs.append({
            "productId": r["product_id"],
            "name": r["name"],
            "price": float(r["price"]),
            "imageUrl": r["image_url"],
            "similarity": round(min(float(r["co_occurrences"]) / 10.0, 1.0), 4)
        })
    return recs

def get_unified_recommendations(product_id: int, limit: int = 6) -> list:
    cached = get_cached_recommendations(product_id, 'unified', limit)
    if cached:
        return cached
    
    collab = get_collaborative_recommendations(product_id, limit)
    if len(collab) >= 3:
        store_product_recommendations(product_id, collab, 'unified')
        return collab
        
    content = get_content_based_recommendations(product_id, limit)
    combined = collab + content
    seen = set()
    deduped = []
    for item in combined:
        if item["productId"] not in seen:
            seen.add(item["productId"])
            deduped.append(item)
            
    res = deduped[:limit]
    if res:
        store_product_recommendations(product_id, res, 'unified')
    return res
