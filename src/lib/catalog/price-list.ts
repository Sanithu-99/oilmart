import { normalizePartNumber, productPartNumbers } from "./part-number-identifiers";

/** Reads any brand's price list. Only a product name or part number is required; every other column is optional. */
export class PriceListError extends Error {}

export type PriceListRow = {
  key: string; line: number; name: string; brand: string; code: string; pack: string; section: string;
  priceMinor: string | null; pricesIncludeVat: boolean; details: Record<string, string>;
};
export type ParsedPriceList = { rows: PriceListRow[]; ignoredColumns: string[]; sections: string[] };

type Field = "name" | "code" | "pack" | "price" | "section" | "brand";
const fieldNames: Record<Field, RegExp> = {
  name: /^(?:products?|items?|descriptions?|names?|(?:product|item|material)s? (?:names?|descriptions?|details?))$/,
  code: /^(?:(?:material|product|item|part|stock|oem)? ?(?:codes?|no|nos|numbers?)|sku)$/,
  pack: /^(?:pack(?:ing|age)?(?: sizes?)?|sizes?|volumes?)$/,
  price: /^(?:(?:gross |net |unit |max(?:imum)? )?(?:retail|selling|sales?|list|unit)? ?(?:prices?|rates?)|mrp|srp|rrp|retail)$/,
  section: /^(?:category|categories|section|group|range|product (?:type|group|category|range))$/,
  brand: /^(?:brands?|makes?|manufacturers?)$/,
};
/** Money the shop pays, and stock counts, must never reach the public site. */
const privateColumn = /whole ?sale|cost|dealer|trade|margin|profit|purchase|buying|discount|commission|landed|distributor|\b(?:stock|qty|quantity|on hand)\b/i;
const detailLabels: Record<string, string> = { "api": "API grade", "api grade": "API grade", "sae": "SAE grade", "sae grade": "SAE grade", "viscosity": "SAE grade", "type of engine": "Engine type", "engine type": "Engine type", "engine": "Engine type", "specification": "Product specification", "specifications": "Product specification", "product specification": "Product specification", "product specifications": "Product specification" };

const clean = (value: string) => value.replace(/[\u00a0\s]+/g, " ").trim();
const words = (value: string) => clean(value.toLowerCase().replace(/[^a-z0-9]+/g, " "));
/** "RETAIL PRICE WITH VAT" and "Gross Retail Price Rs./Pack" are both just "retail price". */
const priceWords = (value: string) => clean(words(value).replace(/\b(?:with|without|incl|including|inclusive|excl|excluding|exclusive|of|vat|tax|taxes|rs|lkr|per|pack|unit|in|new|current)\b/g, " "));

function fieldFor(heading: string): Field | null {
  const text = words(heading);
  for (const field of ["name", "code", "pack", "section", "brand"] as const) if (fieldNames[field].test(text)) return field;
  return /price|rate|mrp|srp|rrp|retail/.test(text) && fieldNames.price.test(priceWords(heading)) ? "price" : null;
}

/** Commas or tabs, with quoted cells. Cells copied from Excel or Google Sheets are tab separated. */
export function readTable(input: string): string[][] {
  if (input.length > 600_000) throw new PriceListError("That list is too big. Split it into smaller files.");
  const text = input.replace(/^\uFEFF/, "");
  const separator = (text.match(/\t/g)?.length ?? 0) > (text.match(/,/g)?.length ?? 0) / 2 ? "\t" : ",";
  const table: string[][] = [];
  let row: string[] = [], cell = "", quoted = false;
  for (let index = 0; index <= text.length; index++) {
    const char = text[index];
    if (quoted) {
      if (char === undefined) throw new PriceListError("The list ends in the middle of a quoted cell. Export it again and retry.");
      if (char !== '"') cell += char; else if (text[index + 1] === '"') { cell += '"'; index++; } else quoted = false;
    } else if (char === '"' && !cell.trim()) { cell = ""; quoted = true; }
    else if (char === separator || char === "\n" || char === "\r" || char === undefined) {
      row.push(clean(cell)); cell = "";
      if (char !== separator) { table.push(row); row = []; if (char === "\r" && text[index + 1] === "\n") index++; }
    } else cell += char;
  }
  return table;
}

function priceMinor(value: string): bigint | null | undefined {
  const text = value.replace(/^(?:rs\.?|lkr)\s*/i, "").replace(/\/[=-]*$/, "").trim();
  if (!text || /^[-–—.]+$/.test(text) || /^(?:n\/?a|tba|tbc)$/i.test(text)) return null;
  if (!/^(?:\d+|\d{1,3}(?:,\d{2,3})*,\d{3})(?:\.\d+)?$/.test(text)) return undefined;
  const [whole = "0", part = ""] = text.replaceAll(",", "").split(".");
  if (whole.length > 10) return undefined;
  // Excel stores some prices as 1234.4999999; keep whole cents.
  const cents = BigInt(whole) * 100n + BigInt(Math.round(Number(`0.${part || "0"}`) * 100));
  return cents > 0n ? cents : null;
}

export function normalizePack(value: string) {
  return clean(value.replace(/(\d)\s*(?:litres?|liters?|ltrs?|lts?|l)\b\.?/gi, "$1 L").replace(/(\d)\s*(?:kgs?|kilos?)\b\.?/gi, "$1 kg")
    .replace(/(\d)\s*(?:grams?|gms?|grs?|g)\b\.?/gi, "$1 g").replace(/(\d)\s*mls?\b\.?/gi, "$1 ml"));
}
/** One number for one size, so 0.5 L and 500 ml compare as equal. */
export function packSize(value: string): string | null {
  const match = normalizePack(value).match(/(\d+(?:\.\d+)?) (L|ml|kg|g)\b(?!.*\d+(?:\.\d+)? (?:L|ml|kg|g)\b)/);
  if (!match) return null;
  const amount = Number(match[1]) * (match[2] === "L" || match[2] === "kg" ? 1000 : 1);
  return `${Math.round(amount * 100) / 100}${/L|ml/.test(match[2]!) ? "ml" : "g"}`;
}
export function viscosity(value: string): string | null {
  const match = value.match(/\b(\d{1,2})\s*w\s*-?\s*(\d{2,3})\b/i);
  return match ? `${Number(match[1])}W-${match[2]}` : null;
}
const small = new Set(["in", "one", "all", "and", "of", "for", "with", "gear", "oil", "red"]);
/** MOBIL SUPER MOTO becomes Mobil Super Moto; ATF, CVTF and XHP222 stay as printed. */
function readableName(name: string) {
  return name.replace(/(?<![A-Za-z0-9])[A-Z]+(?![A-Za-z0-9])/g, (word) => small.has(word.toLowerCase()) || word.length > 3 && /[AEIOUY]/.test(word) ? word[0] + word.slice(1).toLowerCase() : word)
    .replace(/(\d)\s*W\s+-\s*(\d)/gi, "$1W-$2");
}
export function displayName(row: { name: string; pack: string; brand: string; details: Record<string, string> }) {
  const sae = row.details["SAE grade"] ?? "", grade = viscosity(sae);
  let name = clean(readableName(row.name));
  if (row.brand && !words(name).startsWith(words(row.brand))) name = `${row.brand} ${name}`;
  if (grade && viscosity(name) !== grade) name += ` ${sae}`;
  return row.pack && packSize(name) !== (packSize(row.pack) ?? row.pack) ? `${name} (${row.pack})` : name;
}
export const listKey = (value: string) => words(value).replaceAll(" ", "-").slice(0, 160);

export function parsePriceList(input: string, options: { brand: string; pricesIncludeVat: boolean }): ParsedPriceList {
  const table = readTable(input);
  const headerAt = table.slice(0, 40).findIndex((cells) => cells.filter(Boolean).length > 0 && cells.some((cell) => ["name", "code"].includes(fieldFor(cell) ?? "")) && (cells.filter(Boolean).length === 1 || cells.filter((cell) => fieldFor(cell)).length > 1));
  if (headerAt < 0) throw new PriceListError("We couldn't find the column headings. One column must be called Product, Name, Description or Part No.");
  const headings = table[headerAt]!;
  const columns: Partial<Record<Field, number>> = {}, details: Array<{ at: number; label: string }> = [], ignoredColumns: string[] = [];
  headings.forEach((heading, at) => {
    if (!heading) return;
    if (privateColumn.test(heading)) { ignoredColumns.push(heading); return; }
    const field = fieldFor(heading);
    // "Material Description" beside "Product" stays as a detail instead of replacing it.
    if (field && columns[field] === undefined) { columns[field] = at; return; }
    if (field === "price") { ignoredColumns.push(heading); return; }
    details.push({ at, label: detailLabels[words(heading)] ?? clean(heading).slice(0, 60) });
  });
  const vatHeading = columns.price === undefined ? "" : headings[columns.price]!;
  const pricesIncludeVat = /vat/i.test(vatHeading) ? !/\b(?:without|excl\w*|before|\+)/i.test(vatHeading) : options.pricesIncludeVat;
  const packUnit = columns.pack !== undefined && headings[columns.pack + 1] === "" ? columns.pack + 1 : -1;
  const at = (cells: string[], field: Field) => columns[field] === undefined ? "" : cells[columns[field]!] ?? "";
  const rows: PriceListRow[] = [], sections: string[] = [];
  let section = "", parent = "", nested = false, lastWasTitle = false;
  table.slice(headerAt + 1).forEach((cells, offset) => {
    const line = headerAt + offset + 2, code = at(cells, "code").slice(0, 100), price = priceMinor(at(cells, "price"));
    const filled = cells.filter((cell) => cell && !/^[-–—]+$/.test(cell));
    if (!filled.length || cells.every((cell, index) => cell === (headings[index] ?? ""))) return;
    // "F-244" is a part number; "Caltex API GL4 type Gear Oils" in the code column is a title.
    const partCode = /\d/.test(code) && !/[a-z]{5}/i.test(code);
    // A title on its own, such as "FULLY SYNTHETIC" or "1 | Caltex - Engine Oils", names the group below it.
    const text = filled.filter((cell) => /[a-z]{2}/i.test(cell));
    if ((columns.price !== undefined || columns.pack !== undefined) && price === null && !at(cells, "pack") && text.length === 1 && filled.length <= 2 && !partCode) {
      const title = text[0]!.slice(0, 200);
      // "OIL FILTERS" straight above "TOYOTA" is a main group; NISSAN after it belongs to the same main group.
      if (lastWasTitle && !nested) { parent = section; nested = true; } else if (nested && /filter|oil|grease|fluid|coolant/i.test(title)) parent = "";
      section = nested && parent ? `${parent} · ${title}` : title;
      if (nested && !parent) parent = title;
      if (!sections.includes(title)) sections.push(title);
      lastWasTitle = true; return;
    }
    lastWasTitle = false;
    const kind = columns.name === undefined ? (at(cells, "section") || section).match(/\b(?:oil|fuel|air|air ?con|cabin|blow-?by gas) filter/i)?.[0] ?? "" : "";
    const name = columns.name === undefined ? clean(`${code} ${kind.replace(/\b[a-z]+/gi, (word) => word[0]!.toUpperCase() + word.slice(1).toLowerCase())}`) : at(cells, "name");
    if (!name) throw new PriceListError(`Row ${line} has no product name.`);
    if (name.length > 200) throw new PriceListError(`Row ${line}: the product name is too long.`);
    if (price === undefined) throw new PriceListError(`Row ${line} (${name}): "${at(cells, "price")}" isn't a price we can read.`);
    const extra = Object.fromEntries(details.flatMap(({ at: column, label }) => cells[column] ? [[label, cells[column]!.slice(0, 2000)]] : []));
    const pack = normalizePack(`${at(cells, "pack")} ${packUnit < 0 ? "" : cells[packUnit] ?? ""}`).slice(0, 100);
    const row = { line, name, brand: at(cells, "brand") || options.brand, code, pack, section: at(cells, "section") || section, priceMinor: price?.toString() ?? null, pricesIncludeVat, details: extra };
    if (!row.brand) throw new PriceListError(`Row ${line} has no brand. Choose the brand above, or add a Brand column.`);
    rows.push({ ...row, key: listKey(row.code || displayName(row)) });
  });
  if (!rows.length) throw new PriceListError("We found the headings but no products under them.");
  if (rows.length > 1500) throw new PriceListError("Import up to 1,500 products at a time.");
  const seen = new Map<string, PriceListRow>(), unique: PriceListRow[] = [];
  for (const row of rows) {
    const id = `${listKey(row.brand)}|${row.key}`;
    const first = seen.get(id);
    if (!first) { seen.set(id, row); unique.push(row); continue; }
    if (!row.code || first.priceMinor !== row.priceMinor || first.pack !== row.pack) throw new PriceListError(`Rows ${first.line} and ${row.line} are the same product (${displayName(row)}). Remove one, or give each its own code or pack size.`);
    // Part lists repeat a filter under each vehicle make. Same code and price is one product with both notes.
    for (const [label, value] of Object.entries(row.details)) first.details[label] = !first.details[label] ? value : first.details[label].includes(value) ? first.details[label] : `${first.details[label]}; ${value}`.slice(0, 2000);
  }
  return { rows: unique, ignoredColumns, sections };
}

/** Best guess at one of the shop's own categories. Staff can change it before saving. */
export function guessCategory(row: Pick<PriceListRow, "name" | "section" | "details">): string | null {
  const name = `${row.name} ${row.details["API grade"] ?? ""}`, all = `${row.section} ${name} ${row.details["Engine type"] ?? ""}`;
  const rules: Array<[RegExp, string, string]> = [
    [/brake|\bdot ?[345]\b/i, name, "brake-fluids"], [/coolant|antifreeze|anti-freeze/i, all, "coolants"],
    [/filter/i, all, "filters"], [/shock absorber/i, all, "suspension-fluids"],
    [/hydraulic|\bnuto\b|\biso vg\b|compressor|grease|\bnlgi\b|mobilux|turbine|industrial/i, name, "greases-lubricants"],
    [/\batf\b|\bcvtf?\b|\bdctf?\b|dexron|automatic trans/i, all, "transmission-fluids"], [/\bgl-?[45]\b|gear/i, all, "gear-oils"],
    [/motor ?cycle|\bmoto\b|scooter|\b[24]t\b|two stroke|four stroke|outboard|jaso/i, all, "motorcycle-oils"],
    [/hydraulic|compressor|grease|turbine|industrial|metal working/i, all, "greases-lubricants"],
    [/transmission/i, all, "transmission-fluids"], [/cleaner|additive|treatment|flush/i, all, "additives-cleaners"],
    [/wax|polish|shampoo|car care|freshener/i, all, "car-care"],
    [/delvac|delo|heavy duty/i, name, "diesel-engine-oils"], [/petrol|passenger/i, all, "engine-oils"],
    [/diesel/i, all, "diesel-engine-oils"], [/engine oil|motor oil|synthetic|\b\d{1,2}w-?\d{2}\b/i, `${all} ${row.details["SAE grade"] ?? ""}`, "engine-oils"],
  ];
  return rules.find(([pattern, text]) => pattern.test(text))?.[2] ?? null;
}

export type ExistingProduct = { id: string; sku: string; name: string; brand: string | null; priceMinor: string; listKeys: string[] };
export type Match = { productId: string; certain: boolean };

/** Suggests products already on the website. Anything that isn't an exact code or name is only a suggestion. */
export function matchProducts(rows: readonly PriceListRow[], products: readonly ExistingProduct[]): Map<string, Match> {
  const result = new Map<string, Match>(), used = new Set<string>(), id = (row: PriceListRow) => `${listKey(row.brand)}|${row.key}`;
  const belongs = (row: PriceListRow, product: ExistingProduct) => product.brand ? listKey(product.brand) === listKey(row.brand) : words(product.name).startsWith(words(row.brand));
  for (const row of rows) {
    const code = row.code.toUpperCase();
    const product = products.find((item) => !used.has(item.id) && belongs(row, item) && (item.listKeys.includes(row.key) || (code !== "" && [code, `${listKey(row.brand).toUpperCase()}-${code}`].includes(item.sku.toUpperCase())) || listKey(item.name) === listKey(displayName(row)) || (code !== "" && /^[A-Z]/.test(code) && productPartNumbers(item.name).includes(normalizePartNumber(code)))));
    if (product) { result.set(id(row), { productId: product.id, certain: true }); used.add(product.id); }
  }
  const candidates = rows.filter((row) => !result.has(id(row))).flatMap((row) => products.filter((item) => !used.has(item.id) && belongs(row, item)).flatMap((product) => {
    const full = displayName(row), size = packSize(row.pack || row.name), otherSize = packSize(product.name);
    const grade = viscosity(`${full} ${row.details["SAE grade"] ?? ""}`), otherGrade = viscosity(product.name);
    const near = size && otherSize && size.slice(-1) === otherSize.slice(-1) && /g$/.test(size) && /[^m]g$/.test(otherSize) ? Math.abs(parseFloat(size) - parseFloat(otherSize)) <= parseFloat(size) * 0.05 : size === otherSize;
    if (!near || (grade && otherGrade && grade !== otherGrade) || /loose/i.test(product.name) !== /loose/i.test(full)) return [];
    const parts = (value: string) => new Set(words(value.replace(/\b4t\b/gi, "moto").replace(/\b\d{1,2}\s*w\s*-?\s*\d{2,3}\b/gi, " ").replace(/\d+(?:\.\d+)?\s*(?:l|lt|ltr|ml|kg|g)\b/gi, " ")).split(" ").filter((word) => word && word !== words(row.brand)));
    const mine = parts(full), theirs = parts(product.name), shared = [...mine].filter((word) => theirs.has(word)).length;
    const overlap = shared / Math.max(1, Math.min(mine.size, theirs.size));
    const samePrice = row.priceMinor !== null && row.priceMinor === product.priceMinor;
    const score = overlap * 0.6 + (samePrice ? 0.45 : 0) + (grade && grade === otherGrade ? 0.1 : 0) + shared * 0.01;
    return score >= 0.55 ? [{ key: id(row), productId: product.id, score }] : [];
  })).sort((a, b) => b.score - a.score);
  for (const item of candidates) if (!result.has(item.key) && !used.has(item.productId)) { result.set(item.key, { productId: item.productId, certain: false }); used.add(item.productId); }
  return result;
}

export function listSku(row: Pick<PriceListRow, "brand" | "code" | "key">) {
  const brand = listKey(row.brand);
  return (row.code ? `${brand}-${row.code}` : row.key.startsWith(brand) ? row.key : `${brand}-${row.key}`).toUpperCase().slice(0, 100);
}
