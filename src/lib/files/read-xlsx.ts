/** Reads the text of an .xlsx workbook in the browser. The file itself is never uploaded. */
async function unzip(buffer: ArrayBuffer, wanted: (name: string) => boolean) {
  const view = new DataView(buffer), bytes = new Uint8Array(buffer), files = new Map<string, string>();
  let end = buffer.byteLength - 22;
  while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw new Error("not a workbook");
  let at = view.getUint32(end + 16, true), total = 0;
  for (let count = view.getUint16(end + 10, true); count > 0; count--) {
    const method = view.getUint16(at + 10, true), size = view.getUint32(at + 20, true), full = view.getUint32(at + 24, true), nameLength = view.getUint16(at + 28, true), start = view.getUint32(at + 42, true);
    const name = new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + nameLength));
    if (wanted(name)) {
      total += full;
      if (total > 60_000_000) throw new Error("too big");
      const from = start + 30 + view.getUint16(start + 26, true) + view.getUint16(start + 28, true), data = bytes.slice(from, from + size);
      files.set(name, method === 0 ? new TextDecoder().decode(data) : await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).text());
    }
    at += 46 + nameLength + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
  }
  return files;
}
const tags = (node: Document | Element, name: string) => Array.from(node.getElementsByTagNameNS("*", name));
/** Joins styled runs, leaving out phonetic hints. */
const joined = (node: Element) => tags(node, "t").filter((item) => item.parentElement?.localName !== "rPh").map((item) => item.textContent ?? "").join("");

export async function readWorkbook(buffer: ArrayBuffer): Promise<Array<{ name: string; text: string }>> {
  const files = await unzip(buffer, (name) => /^xl\/(?:workbook\.xml|sharedStrings\.xml|_rels\/workbook\.xml\.rels|worksheets\/[^/]+\.xml)$/.test(name));
  const xml = (name: string) => new DOMParser().parseFromString(files.get(name) ?? "<x/>", "application/xml");
  const shared = tags(xml("xl/sharedStrings.xml"), "si").map(joined);
  const targets = new Map(tags(xml("xl/_rels/workbook.xml.rels"), "Relationship").map((item) => [item.getAttribute("Id"), item.getAttribute("Target") ?? ""]));
  return tags(xml("xl/workbook.xml"), "sheet").flatMap((sheet) => {
    const id = Array.from(sheet.attributes).find((item) => item.localName === "id")?.value ?? "", target = targets.get(id) ?? "";
    const path = target.startsWith("/") ? target.slice(1) : `xl/${target}`;
    if (!files.has(path)) return [];
    const lines: string[] = [];
    for (const row of tags(xml(path), "row")) {
      const cells: string[] = [];
      for (const cell of tags(row, "c")) {
        const letters = cell.getAttribute("r")?.match(/^[A-Z]+/)?.[0], type = cell.getAttribute("t"), raw = tags(cell, "v")[0]?.textContent ?? "";
        const column = letters ? [...letters].reduce((sum, letter) => sum * 26 + letter.charCodeAt(0) - 64, 0) - 1 : cells.length;
        if (column > 200) continue;
        while (cells.length < column) cells.push("");
        const number = type === null || type === "n" ? Number(raw) : NaN;
        // Codes such as 500574397 can be stored as 5.00574397E8.
        cells[column] = type === "s" ? shared[Number(raw)] ?? "" : type === "inlineStr" ? joined(cell) : type === "e" ? "" : raw && Number.isFinite(number) ? number.toLocaleString("en-US", { useGrouping: false, maximumFractionDigits: 6 }) : raw;
      }
      const line = Number(row.getAttribute("r")) || lines.length + 1;
      while (lines.length < Math.min(line - 1, 5000)) lines.push("");
      lines.push(cells.map((cell) => `"${cell.replaceAll('"', '""')}"`).join("\t"));
    }
    return [{ name: sheet.getAttribute("name") ?? "Sheet", text: lines.join("\n") }];
  }).filter((sheet) => /[a-z]/i.test(sheet.text));
}
