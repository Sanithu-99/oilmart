"""Extract retail-only source rows by PDF column coordinates. Never writes the database."""
import hashlib
import json
import re
from pathlib import Path

import fitz

ROOT = Path(__file__).resolve().parents[2]
SOURCE_DIR = Path.home() / "Downloads"
sources = [
    ("vic-2024-04-25", "VIC", "VIC PRICE LIST 25 APRIL 2024.pdf"),
    ("sakura-2024-04-25", "Sakura", "SAKURA PRICE LIST 25 APRIL 2024.pdf"),
]
result = []
for key, brand, filename in sources:
    path = SOURCE_DIR / filename
    document = fitz.open(path)
    rows = []
    for page_number, page in enumerate(document, 1):
        words = page.get_text("words")
        for price in words:
            if price[0] < 510 or not re.fullmatch(r"\d[\d,]*(?:\.\d{1,2})?", price[4]):
                continue
            same_line = sorted((word for word in words if abs(word[1] - price[1]) < 1.8), key=lambda word: word[0])
            first_limit = 103 if brand == "Sakura" else 98
            supplier = " ".join(word[4] for word in same_line if 25 <= word[0] < first_limit).strip()
            manufacturer = " ".join(word[4] for word in same_line if 104 <= word[0] < 172).strip() if brand == "Sakura" else supplier
            if not re.fullmatch(r"[A-Z]{1,5}[- ]?[0-9][A-Z0-9\- /().]*", supplier):
                continue
            amount = price[4].replace(",", "")
            minor = int(round(float(amount) * 100))
            if minor <= 0:
                continue
            aliases = [supplier]
            if brand == "Sakura":
                if manufacturer and re.fullmatch(r"[A-Z]{1,5}[- ]?[0-9][A-Z0-9\- /().]*", manufacturer):
                    aliases.append(manufacturer)
                # The shop's legacy names omit supplier's leading S (SC-110 -> C-110).
                # Retain an explicit alias, never a fuzzy prefix match.
                if re.match(r"^S(?:C|FC|A|O|F|EO)-?\d", supplier):
                    aliases.append(supplier[1:])
            rows.append({"sourceKey": key, "brand": brand, "supplierPartNumber": supplier, "manufacturerPartNumber": manufacturer, "aliases": list(dict.fromkeys(aliases)), "retailPriceMinor": str(minor), "currency": "LKR", "sourceDate": "2024-04-25", "page": page_number})
    result.append({"key": key, "brand": brand, "filename": filename, "effectiveDate": "2024-04-25", "pageCount": len(document), "sha256": hashlib.sha256(path.read_bytes()).hexdigest(), "priceColumn": "Price", "taxTreatment": "Not stated in supplied source; owner must confirm current retail treatment.", "rows": rows})
    print(f"{brand}: {len(rows)} retail rows, {len(document)} pages")

output = ROOT / "src/lib/catalog/supplier-price-data.json"
output.write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")
