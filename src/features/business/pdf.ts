import "server-only";
import "regenerator-runtime/runtime.js";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { PDFDocument, rgb, type PDFFont } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import type { BusinessSettings } from "./rules";
export type DocumentLine = { name: string; quantity: string; unitPrice: string; total: string };
export async function commercePdf(input: { kind: string; reference: string; business: BusinessSettings; customer: string; phone: string; email?: string | null; vehicle?: string | null; issued: string; expires?: string; items: DocumentLine[]; totals: string[]; terms: string; bank: string[] }) {
  const doc = await PDFDocument.create(); doc.registerFontkit(fontkit);
  doc.setTitle(`${input.kind} ${input.reference}`); doc.setAuthor(input.business.name);
  const fonts = await Promise.all(["NotoSans", "NotoSansSinhala", "NotoSansTamil"].map(async name => doc.embedFont(await readFile(path.join(process.cwd(), "src/assets/fonts", `${name}-Regular.ttf`)), { subset: true })));
  const characterSets = fonts.map(font => new Set(font.getCharacterSet()));
  const runs = (text: string) => {
    const result: { text: string; font: PDFFont }[] = [];
    for (const character of text) {
      const code = character.codePointAt(0)!;
      const preferred = /[\u0d80-\u0dff]/.test(character) ? 1 : /[\u0b80-\u0bff]/.test(character) ? 2 : 0;
      const index = characterSets[preferred]!.has(code) ? preferred : characterSets.findIndex(set => set.has(code));
      const font = fonts[index < 0 ? 0 : index]!;
      const value = index < 0 ? `[U+${code.toString(16).toUpperCase()}]` : character;
      const previous = result.at(-1);
      if (previous?.font === font) previous.text += value; else result.push({ text: value, font });
    }
    return result;
  };
  let page = doc.addPage([595.28,841.89]), y = 790;
  const newPage = () => { page = doc.addPage([595.28,841.89]); y = 790; };
  const text = (value: string, size = 10, width = 495) => {
    const measure = (line: string) => runs(line).reduce((sum,run) => sum+run.font.widthOfTextAtSize(run.text,size),0);
    const draw = (line: string) => { if(y<65)newPage();let x=50;for(const run of runs(line)){page.drawText(run.text,{x,y,size,font:run.font,color:rgb(.12,.14,.17)});x+=run.font.widthOfTextAtSize(run.text,size);}y-=size*1.6; };
    for (const paragraph of value.replace(/[\r\t]/g," ").split("\n")) {
      let line = "";
      for (const word of paragraph.split(/\s+/)) {
        // Split overlong references without clipping the right page edge.
        for (const token of word.length > 65 ? word.match(/.{1,55}/gu) ?? [word] : [word]) {
          const candidate = line ? `${line} ${token}` : token;
          if (measure(candidate)>width && line) { draw(line);line=token; } else line=candidate;
        }
      }
      if(line)draw(line); else y-=size*1.7;
    }
  };
  page.drawRectangle({x:0,y:822,width:595.28,height:20,color:rgb(.65,.09,.10)});
  text(input.business.name,22); text(input.business.address); text(`${input.business.phone} | ${input.business.email}`); text(input.business.website); y-=15;
  text(input.kind.toUpperCase(),18);text(`Reference: ${input.reference}`); text(`Issued: ${input.issued}${input.expires ? ` | Expires: ${input.expires}` : ""}`); y-=12;
  text(`Customer: ${input.customer}`);text(`Phone: ${input.phone}${input.email ? ` | Email: ${input.email}` : ""}`);if(input.vehicle)text(input.vehicle);y-=12;
  text("ITEMIZED PRODUCTS",12);
  for(const item of input.items){ if(y<125)newPage();text(item.name,11);text(`Quantity: ${item.quantity} | Unit price: ${item.unitPrice} | Line total: ${item.total}`); y-=7; }
  y-=10; for(const total of input.totals)text(total,12);y-=12;
  text("PAYMENT INFORMATION",12);input.bank.forEach(line=>text(line));y-=10;if(y<180)newPage();text("TERMS & COLLECTION",12);text(input.terms);text("Store pickup only. Customer-arranged courier collection requires verified full payment and order-ready confirmation.");
  doc.getPages().forEach((p,i)=>p.drawText(`${input.reference} | ${i+1} / ${doc.getPageCount()}`,{x:50,y:32,size:8,font:fonts[0],color:rgb(.4,.4,.4)}));
  return doc.save();
}
