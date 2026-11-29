import aliasGroups from "./supplier-part-aliases.json";

export function normalizePartNumber(value: string) {
  return value.toUpperCase().replace(/\s+/g, "").replace(/^([A-Z]+)[._-](?=\d)/,"$1");
}

const partPattern = /\b[A-Z]{1,5}\s*-?\s*\d[A-Z0-9]*(?:\s*-\s*[A-Z0-9]+)*(?:\s*\/\s*(?:[A-Z]{1,5}\s*-?\s*)?\d[A-Z0-9]*(?:\s*-\s*[A-Z0-9]+)*)*(?![A-Z0-9-])/gi;
export function partNumberTokens(value: string) {
  const tokens: Array<{raw:string;normalized:string}> = [];
  for (const match of value.matchAll(partPattern)) {
    const prefix = match[0].match(/^[A-Z]+/i)![0];
    if(/^(?:SAE|DOT|API|ILSAC|JASO|ACEA|GF|DEX)$/i.test(prefix))continue;
    for (const component of match[0].split("/")) {
      const raw=component.trim();
      const full=/^\d/.test(raw)?`${prefix}-${raw}`:raw;
      tokens.push({raw:match[0],normalized:normalizePartNumber(full)});
    }
  }
  return tokens;
}

export function productPartNumbers(name:string) {
  return [...new Set(partNumberTokens(name.split(/\s+[—–]\s+/)[0]!).map(token=>token.normalized))];
}

const groups=aliasGroups.map(group=>({sku:group.sku,brand:group.brand.toLowerCase(),aliases:group.aliases.map(normalizePartNumber)}));
export function supplierSearchAliases(brand:string|undefined,name:string,sku?:string) {
  const own=productPartNumbers(name);
  return [...new Set([...own,...groups.filter(group=>(!sku||group.sku===sku)&&group.brand===brand?.toLowerCase()&&group.aliases.some(alias=>own.includes(alias))).flatMap(group=>group.aliases)])];
}
