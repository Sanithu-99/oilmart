"""Reconcile the supplied PDF/CSV, retaining retail and public product fields only."""
import csv
import json
import re
import sys
from decimal import Decimal
from pathlib import Path

import fitz

root = Path(__file__).resolve().parents[2]
pdf_path, csv_path = map(Path, sys.argv[1:3])
target = root / "prisma/data/caltex-retail-price-list-2026-10-26.json"
catalogue = json.loads(target.read_text(encoding="utf-8"))
old = {row["materialCode"]: row for row in catalogue["items"]}
csv_rows = {row[1]: row for row in csv.reader(csv_path.open(encoding="utf-8-sig")) if len(row) == 8 and re.match(r"^5\d{5}", row[1])}
document = fitz.open(pdf_path)
items = []
group = ""
group_number = 0
for page_number, page in enumerate(document, 1):
    table = page.find_tables().tables[0]
    for index, row in enumerate(table.extract()):
        for column, value in enumerate(row):
            if value and re.match(r"^5\d{5}", value):
                break
        else:
            for column, value in enumerate(row[:-1]):
                if value and value.isdigit() and row[column + 1] and re.search(r"Caltex|Lanka|Others", row[column + 1]):
                    group_number, group = int(value), row[column + 1]
            continue
        code = re.sub(r"\s+", " ", value).strip()
        previous_code = {"500676XGE/20": "500676XGE/200", "510880RRF": "510854RRF / 510880RRF"}.get(code, code)
        previous = old[previous_code]
        retail = int(Decimal(row[-1].replace(",", "")) * 100)
        assert retail == previous["retailPriceMinor"], code
        source_csv = csv_rows.get(code)
        if source_csv:
            assert retail == int(Decimal(source_csv[-1].replace(",", "")) * 100), code
        spec = row[column + 2]
        if spec is None:
            # Resolve the actual vertically merged cell, never carry a previous
            # product's specification into an unrelated blank cell.
            box = table.rows[index].cells[column]
            y = (box[1] + box[3]) / 2
            spec_box = next((cell for cell in table.cells if cell[0] > box[2] and cell[1] <= y <= cell[3] and cell[2] < table.rows[index].cells[column + 3][0] + 1), None)
            spec = page.get_textbox(spec_box) if spec_box else ""
        spec = re.sub(r"\s+", " ", (spec or "").replace("\ufffd", "•")).strip()
        description = source_csv[2].strip() if source_csv else row[column + 1].strip()
        item = {**previous, "materialCode": code, "description": description, "productSpecification": spec or None, "applicationGroup": group, "applicationGroupNumber": group_number, "sourcePage": page_number, "sourceRow": index + 1}
        items.append(item)
assert len(items) == 205 and len({row["materialCode"] for row in items}) == 205
assert set(csv_rows) <= {row["materialCode"] for row in items}
catalogue["items"] = items
target.write_text(json.dumps(catalogue, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
output = root / "public/templates/caltex-catalogue-2026-10-26.csv"
output.parent.mkdir(parents=True, exist_ok=True)
with output.open("w", encoding="utf-8", newline="") as stream:
    writer = csv.writer(stream)
    writer.writerow(["material_code", "material_description", "product_specification", "pack_size", "category", "retail_price_lkr", "source_date", "prices_include_vat"])
    for item in items:
        writer.writerow([item["materialCode"], item["description"], item["productSpecification"] or "", item["packSize"], item["applicationGroup"], f'{Decimal(item["retailPriceMinor"]) / 100:.2f}', "2026-10-26", "true"])
print(f"Prepared {len(items)} PDF products; {len(csv_rows)} CSV products checked; {len(items) - len(csv_rows)} PDF-only rows retained. No wholesale amounts written.")
