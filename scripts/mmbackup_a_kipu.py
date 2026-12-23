"""Convierte un respaldo de Money Manager (.mmbackup) en un respaldo de Kipu (.json).

Uso:
    python -I scripts/mmbackup_a_kipu.py ARCHIVO.mmbackup [SALIDA.json]

Luego en el teléfono: Kipu -> Ajustes -> Respaldo -> Importar respaldo.

Solo usa la biblioteca estándar de Python 3.11+ (sqlite3.deserialize). Todo se lee en memoria:
el archivo de origen es de terceros, así que no se extrae nada a disco ni se ejecuta nada de él.
IMPORTANTE: el resultado contiene tus finanzas en texto claro; bórralo cuando termines de importarlo.
"""
import json
import re
import sqlite3
import sys
import zipfile
from datetime import datetime, timezone
from pathlib import Path

SCHEMA_KIPU = 2  # debe coincidir con SCHEMA_VERSION de src/db.ts
MAX_DB_BYTES = 200 * 1024 * 1024  # protección contra ZIP maliciosos ("zip bomb")
DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")

# Íconos de Money Manager -> Ionicons (los de la lista que ofrece el selector de Kipu).
# Lo que no esté aquí queda con el ícono por defecto; se puede cambiar luego desde la app.
CATEGORY_ICON = {
    "present": "gift", "medicine1": "medkit", "purse": "bag", "travels": "airplane", "education": "school",
    "family": "heart", "couple": "heart", "payment": "receipt", "cards": "receipt", "products": "cart",
    "clothes": "shirt", "mobile1": "phone-portrait", "home": "home", "motorcycle": "bicycle",
    "prepaid": "cash", "money": "cash", "bank": "trending-up", "lottery": "musical-notes",
    "other": "ellipsis-horizontal",
}
ACCOUNT_ICON = {"deposit": "business-outline", "cash": "cash-outline"}
DEFAULT_CATEGORY_ICON = "ellipsis-horizontal"
DEFAULT_ACCOUNT_ICON = "wallet-outline"
KIND = {"Expense": "expense", "Income": "income"}


def fail(msg: str):
    sys.exit(f"ERROR: {msg}")


def hex_color(argb: int | None) -> str:
    return "#{:06X}".format((argb or 0) & 0xFFFFFF)


def pesos(cents: int) -> int:
    """Centavos -> pesos enteros (redondeo al más cercano; Kipu no maneja decimales)."""
    return (cents + 50) // 100


def open_source(path: Path) -> sqlite3.Connection:
    try:
        with zipfile.ZipFile(path) as z:
            info = z.getinfo("MyFinance.db")
            if info.file_size > MAX_DB_BYTES:
                fail("la base de datos del respaldo es sospechosamente grande.")
            data = z.read(info)
    except (zipfile.BadZipFile, KeyError):
        fail("no parece un respaldo de Money Manager (.mmbackup): falta MyFinance.db.")
    db = sqlite3.connect(":memory:")
    db.deserialize(data)
    db.row_factory = sqlite3.Row
    return db


def convert(db: sqlite3.Connection):
    warnings: list[str] = []

    # --- Cuentas ---
    accounts, acc_id = [], {}
    for r in db.execute("SELECT * FROM account WHERE isRemoved = 0 ORDER BY position, title"):
        acc_id[r["uid"]] = len(accounts) + 1
        accounts.append({
            "id": acc_id[r["uid"]], "name": r["title"], "color": hex_color(r["color"]),
            "icon": ACCOUNT_ICON.get(r["icon"], DEFAULT_ACCOUNT_ICON),
            "initial_balance": 0, "archived": 1 if r["isArchived"] else 0,
        })
    if not accounts:
        fail("el respaldo no tiene cuentas.")

    # --- Categorías (las eliminadas en Money Manager no se traen) ---
    categories, cat_id, cat_kind = [], {}, {}
    for r in db.execute("SELECT * FROM category WHERE isRemoved = 0 ORDER BY type, position, title"):
        if r["type"] not in KIND:
            continue
        cat_id[r["uid"]] = len(categories) + 1
        cat_kind[r["uid"]] = KIND[r["type"]]
        categories.append({
            "id": cat_id[r["uid"]], "name": r["title"], "kind": KIND[r["type"]],
            "color": hex_color(r["color"]), "icon": CATEGORY_ICON.get(r["icon"], DEFAULT_CATEGORY_ICON),
        })

    # --- Enlaces activos (en Money Manager la cuenta y la categoría viven en sync_link) ---
    def links(entity: str, other: str) -> dict[str, list[str]]:
        out: dict[str, list[str]] = {}
        for r in db.execute(
            "SELECT entityUid, otherUid FROM sync_link WHERE entityType=? AND otherType=? AND isRemoved=0 ORDER BY otherUid",
            (entity, other),
        ):
            out.setdefault(r["entityUid"], []).append(r["otherUid"])
        return out

    tx_acc, tx_cat = links("Transaction", "Account"), links("Transaction", "Category")
    tr_from, tr_to = links("Transfer", "FromAccount"), links("Transfer", "ToAccount")

    # --- Movimientos ---
    transactions, skipped, no_cat, kind_mismatch = [], 0, 0, 0
    for r in db.execute('SELECT * FROM "transaction" WHERE isRemoved = 0 ORDER BY date, created, uid'):
        a = tx_acc.get(r["uid"], [])
        if r["type"] not in KIND or len(a) != 1 or a[0] not in acc_id or not DATE_RE.match(r["date"] or ""):
            skipped += 1
            continue
        amount = pesos(r["amountInAccountCurrency"])
        if amount <= 0:
            skipped += 1
            continue
        kind = KIND[r["type"]]
        cat = None
        for c in tx_cat.get(r["uid"], []):
            if c in cat_id:
                cat = c
                break
        if cat is None:
            no_cat += 1
        elif cat_kind[cat] != kind:
            kind_mismatch += 1
            cat = None
        transactions.append({
            "id": len(transactions) + 1, "kind": kind, "amount": amount, "account_id": acc_id[a[0]],
            "to_account_id": None, "category_id": cat_id.get(cat), "date": r["date"],
            "note": (r["comment"] or "").strip(),
        })

    # --- Transferencias ---
    for r in db.execute("SELECT * FROM transfer WHERE isRemoved = 0 ORDER BY date, created, uid"):
        f, t = tr_from.get(r["uid"], []), tr_to.get(r["uid"], [])
        if len(f) != 1 or len(t) != 1 or f[0] not in acc_id or t[0] not in acc_id or f[0] == t[0] or not DATE_RE.match(r["date"] or ""):
            skipped += 1
            continue
        amount = pesos(r["fromAmount"])
        if amount <= 0:
            skipped += 1
            continue
        if r["toAmount"] is not None and r["toAmount"] != r["fromAmount"]:
            warnings.append("una transferencia tenía monto distinto de entrada y salida; se usó el de salida.")
        transactions.append({
            "id": len(transactions) + 1, "kind": "transfer", "amount": amount, "account_id": acc_id[f[0]],
            "to_account_id": acc_id[t[0]], "category_id": None, "date": r["date"],
            "note": (r["comment"] or "").strip(),
        })

    # --- Saldo inicial: el que hace que el saldo de Kipu coincida con el actual de Money Manager ---
    net = {a["id"]: 0 for a in accounts}
    for t in transactions:
        if t["kind"] == "income":
            net[t["account_id"]] += t["amount"]
        elif t["kind"] == "expense":
            net[t["account_id"]] -= t["amount"]
        else:
            net[t["account_id"]] -= t["amount"]
            net[t["to_account_id"]] += t["amount"]
    target = {}
    for a in accounts:
        uid = next(u for u, i in acc_id.items() if i == a["id"])
        row = db.execute("SELECT value FROM account_balance WHERE uid=?", (uid,)).fetchone()
        if row is None:
            warnings.append(f"la cuenta «{a['name']}» no tiene saldo en el respaldo; su saldo inicial queda en 0.")
            target[a["id"]] = net[a["id"]]
        else:
            target[a["id"]] = pesos(row["value"])
        a["initial_balance"] = target[a["id"]] - net[a["id"]]

    backup = {
        "app": "kipu", "schema": SCHEMA_KIPU,
        "exportedAt": datetime.now(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z"),
        "tables": {"accounts": accounts, "categories": categories, "tags": [], "transactions": transactions,
                   "transaction_tags": [], "schedules": []},
    }
    stats = {
        "cuentas": len(accounts), "categorías": len(categories), "movimientos": len(transactions),
        "descartados (datos inválidos)": skipped, "sin categoría": no_cat,
        "categoría de otro tipo (quedan sin categoría)": kind_mismatch,
    }
    return backup, stats, warnings, {a["name"]: a["initial_balance"] for a in accounts}


def main():
    if len(sys.argv) not in (2, 3):
        fail("uso: python -I scripts/mmbackup_a_kipu.py ARCHIVO.mmbackup [SALIDA.json]")
    src = Path(sys.argv[1])
    if not src.is_file():
        fail(f"no existe el archivo {src}")
    out = Path(sys.argv[2]) if len(sys.argv) == 3 else src.with_name(f"kipu-respaldo-desde-moneymanager-{datetime.now():%Y-%m-%d}.json")
    if out.exists():
        fail(f"{out} ya existe; bórralo o elige otro nombre de salida (no se sobrescribe nada).")

    backup, stats, warnings, initial = convert(open_source(src))
    out.write_text(json.dumps(backup, ensure_ascii=False), encoding="utf-8")

    print(f"Listo: {out}")
    for k, v in stats.items():
        print(f"  {k}: {v}")
    print("  saldo inicial calculado por cuenta (0 = los movimientos explican todo el saldo):")
    for name, v in initial.items():
        print(f"    {name}: {v}")
    for w in warnings:
        print(f"  AVISO: {w}")
    print("\nSiguiente paso: pasa el archivo al teléfono e impórtalo en Kipu -> Ajustes -> Respaldo.")
    print("Cuando termines, bórralo: contiene tus finanzas en texto claro.")


if __name__ == "__main__":
    main()
