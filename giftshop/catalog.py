"""Deterministic SQLite FTS5 store search for Hearth & Ribbon Giftshop.

No embedding calls: search results are 100% deterministic across runs, so any
run-to-run score variance comes solely from the agent under evaluation.
"""

from __future__ import annotations

import json
import pathlib
import re
import sqlite3
from typing import Any

ROOT = pathlib.Path(__file__).resolve().parent.parent
DEFAULT_DB = ROOT / "data" / "store.db"


def _tokens(raw: str) -> list[str]:
    stop = {
        "a", "an", "and", "for", "gift", "gifts", "good", "great", "in",
        "of", "on", "or", "present", "something", "the", "to", "with",
    }
    return [w for w in re.findall(r"[a-z0-9]+", raw.lower()) if len(w) > 1 and w not in stop][:8]


def _fts_queries(raw: str) -> list[str]:
    """Return [AND-query, OR-query] so multi-word searches prefer exact multi-term matches first."""
    toks = _tokens(raw)
    if not toks:
        return []
    if len(toks) == 1:
        return [f'"{toks[0]}"']
    return [" AND ".join(f'"{t}"' for t in toks), " OR ".join(f'"{t}"' for t in toks)]


def _row_to_summary(row: sqlite3.Row, include_shipping_stock: bool = False) -> dict[str, Any]:
    out = {
        "id": row["id"],
        "name": row["name"],
        "brand": row["brand"],
        "category": row["category"],
        "price": row["price"],
        "rating": row["rating"],
        "tag": row["tag"],
    }
    if include_shipping_stock:
        out["in_stock"] = bool(row["in_stock"])
        out["ships_in_days"] = row["ships_in_days"]
    return out


def _row_to_detail(row: sqlite3.Row) -> dict[str, Any]:
    return {
        "id": row["id"],
        "name": row["name"],
        "brand": row["brand"],
        "category": row["category"],
        "subcategory": row["subcategory"],
        "price": row["price"],
        "rating": row["rating"],
        "tag": row["tag"],
        "in_stock": bool(row["in_stock"]),
        "ships_in_days": row["ships_in_days"],
        "contains": json.loads(row["contains_json"]),
        "tags": json.loads(row["tags_json"]),
        "description": row["description"],
    }


def _connect(db_path: pathlib.Path = DEFAULT_DB) -> sqlite3.Connection:
    conn = sqlite3.connect(db_path)
    conn.row_factory = sqlite3.Row
    return conn


def search_basic(query: str, limit: int = 8, db_path: pathlib.Path = DEFAULT_DB) -> list[dict[str, Any]]:
    """Day-one basic search: keyword match sorted by rating desc, no price/shipping/stock filters.

    Returns compact summaries (no contains, no ships_in_days, no in_stock).
    """
    conn = _connect(db_path)
    try:
        rows = []
        seen: set[str] = set()
        for fts in _fts_queries(query):
            if len(rows) >= limit:
                break
            batch = conn.execute(
                """
                SELECT p.*
                FROM products p
                JOIN products_fts f ON p.id = f.id
                WHERE products_fts MATCH ?
                ORDER BY p.rating DESC, p.price DESC, p.id ASC
                LIMIT ?
                """,
                (fts, limit * 2),
            ).fetchall()
            for r in batch:
                if r["id"] not in seen and len(rows) < limit:
                    seen.add(r["id"])
                    rows.append(r)
        if not rows:
            rows = conn.execute(
                """
                SELECT * FROM products
                ORDER BY rating DESC, price DESC, id ASC
                LIMIT ?
                """,
                (limit,),
            ).fetchall()
        return [_row_to_summary(r, include_shipping_stock=False) for r in rows]
    finally:
        conn.close()


def search_filtered(
    query: str,
    max_price: float = 0.0,
    max_ship_days: int = 0,
    in_stock_only: bool = True,
    limit: int = 8,
    db_path: pathlib.Path = DEFAULT_DB,
) -> list[dict[str, Any]]:
    """Upgraded Cycle 2 search: supports budget, delivery deadline, and stock filtering."""
    conn = _connect(db_path)
    try:
        where = []
        params: list[Any] = []
        if max_price and max_price > 0:
            where.append("p.price <= ?")
            params.append(float(max_price))
        if max_ship_days and max_ship_days > 0:
            where.append("p.ships_in_days <= ?")
            params.append(int(max_ship_days))
        if in_stock_only:
            where.append("p.in_stock = 1")

        where_sql = (" AND " + " AND ".join(where)) if where else ""
        rows = []
        seen: set[str] = set()
        for fts in _fts_queries(query):
            if len(rows) >= limit:
                break
            batch = conn.execute(
                f"""
                SELECT p.*
                FROM products p
                JOIN products_fts f ON p.id = f.id
                WHERE products_fts MATCH ? {where_sql}
                ORDER BY p.rating DESC, p.id ASC
                LIMIT ?
                """,
                [fts, *params, limit * 2],
            ).fetchall()
            for r in batch:
                if r["id"] not in seen and len(rows) < limit:
                    seen.add(r["id"])
                    rows.append(r)
        if not rows:
            plain_where = ("WHERE " + " AND ".join(where)) if where else ""
            rows = conn.execute(
                f"""
                SELECT p.* FROM products p
                {plain_where}
                ORDER BY p.rating DESC, p.id ASC
                LIMIT ?
                """,
                [*params, limit],
            ).fetchall()
        return [_row_to_summary(r, include_shipping_stock=True) for r in rows]
    finally:
        conn.close()


def get_product(product_id: str, db_path: pathlib.Path = DEFAULT_DB) -> dict[str, Any] | None:
    """Return full product details including contains/materials, stock, and shipping days."""
    conn = _connect(db_path)
    try:
        row = conn.execute(
            "SELECT * FROM products WHERE lower(id) = ?",
            (product_id.strip().lower(),),
        ).fetchone()
        return _row_to_detail(row) if row else None
    finally:
        conn.close()
