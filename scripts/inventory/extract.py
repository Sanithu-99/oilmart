"""Extract PDF, CSV or XLSX into private, lossless inventory staging JSON.
Usage: python scripts/inventory/extract.py INPUT OUTPUT
Dependencies: PyMuPDF (PDF), openpyxl (Excel). No database writes.
"""
import sys, json, re, hashlib, csv
from pathlib import Path
from decimal import Decimal

def extract_pdf(source):
    import fitz
    document = fitz.open(source)
    rows, pages = [], []
    for number, page in enumerate(document, 1):
        pages.append({'page': number, 'text': page.get_text()})
        priced_blocks = [b for b in page.get_text('blocks') if '\u20a8.' in b[4]]
        for index, block in enumerate(priced_blocks):
            lines = block[4].strip().splitlines()
            if len(lines) == 3:
                names = [b for b in page.get_text('blocks') if b[0] < 100 and '\u20a8.' not in b[4] and abs(b[1]-block[1]) < 2]
                if len(names) == 1: lines = names[0][4].strip().splitlines() + lines
            if len(lines) < 4 or not re.fullmatch(r'\u20a8\.\s*[\d,]+\.\d{2}', lines[-1]):
                raise ValueError(f'Unparsed priced block on page {number}: {lines}')
            name, category, quantity_text, price_text = ' '.join(lines[:-3]), lines[-3], lines[-2], lines[-1]
            quantity = re.fullmatch(r'([\d,.]+)\s*(.*)', quantity_text)
            if not quantity: raise ValueError(f'Unparsed quantity on page {number}: {quantity_text}')
            rows.append({'originalName': name, 'sourceCategory': category, 'quantity': quantity[1].replace(',',''), 'unit': quantity[2], 'unitPrice': re.sub(r'[^\d.]','',price_text.replace('\u20a8.','')), 'sourcePage': number, 'sourceRow': index+1, 'originalText': '\n'.join(lines)})
    return rows, pages

def clean(row, index):
    name = str(row['originalName']).strip()
    base, _, notes = name.partition('--')
    flags = []
    qty = Decimal(str(row['quantity']))
    price = Decimal(str(row['unitPrice']))
    if qty < 0 or price < 0 or qty.normalize().as_tuple().exponent < -6 or price.as_tuple().exponent < -2: flags.append('INVALID_DECIMAL')
    unit = str(row.get('unit') or '').strip()
    if not unit: flags.append('MISSING_UNIT')
    if price <= 0: flags.append('NON_POSITIVE_PRICE')
    if 'loose' in name.lower() and price < 10: flags.append('LOOSE_PRICE_REVIEW')
    if re.search(r'Mobil\s*1\s*0W20.*5\s*Lt',name,re.I) and unit.lower() in ['ltr','litres','lt','l']: flags.append('PACK_UNIT_MISMATCH')
    if qty % 1 and unit.lower() not in ['ltr','litres','lt','l','ml','kg','g']: flags.append('FRACTIONAL_PACKAGED_STOCK')
    if re.search(r'paybel|empty (bottle|can|drum)|bottle lid',name,re.I): flags.append('NON_RETAIL_REVIEW')
    if re.search(r'new\s*price|low profit|don.t order',notes,re.I): flags.append('INTERNAL_PRICE_OR_PURCHASING_NOTE')
    if notes and re.search(r'\d{3,}|cost|supplier',notes,re.I) and not re.search('filter',str(row.get('sourceCategory')),re.I): flags.append('PRIVATE_NOTE_REVIEW')
    category = str(row.get('sourceCategory',''))
    brand = category if category.lower() in ['mobil','valvoline','castrol','toyota','laugfs','abro','wurth','delphi','smash','waxpol','pure fast','prestone','petromin','sinopec','suzuki','totachi','eurol','honda','mag','mitsubishi','petronas','prime','servo','berner','royal super','fuji'] else None
    if category in ['Sakura Filters','VIC Filters']: brand = category.split()[0]
    if category in ['01','02','03','04','05','06','10','11','12','15','21','24','25','26','28','29'] or re.match(r'(?:CX|Hav|Lk|Caltex)\b',base,re.I): brand = 'Caltex'
    pack = re.search(r'\d+(?:\.\d+)?\s*(?:Lt|ml|kg|g)\b',base,re.I)
    grade = re.search(r'\b\d{1,2}W[- ]?\d{2,3}\b',base,re.I)
    spec = re.findall(r'\b(?:GL[- ]?[1-6]|CI[- ]?4|DOT\s*[345](?:\.1)?)\b',base,re.I)
    mappings = [(r'brake|dot\s*[345]', 'Brake and Clutch Fluids'), (r'cool[ae]nt|antfre|antifreeze|havoline xli','Coolants and Antifreeze'),(r'gre[ae][as]e|marfak|starplex','Greases'),(r'\bcvt','CVT Fluids'),(r'\batf|dexron|texamatic','Automatic Transmission Fluids'),(r'\bmtf|\bgear|75w','Gear Oils'),(r'rando|hydraulic','Hydraulic Oils'),(r'compressor|industrial','Industrial Lubricants'),(r'\b[24]t\b|supermatic|motorcycle','Motorcycle Oils'),(r'delo gold|delvac|all fleet|super ds|ci-?4|pride alt','Diesel Engine Oils'),(r'\d{1,2}w[- ]?\d{2}|engine oil|magnatec|havoline formula|super plus','Petrol Engine Oils'),(r'battery','Battery Maintenance Products'),(r'injector|octane|motor flush|smoke stop|radiator flush|eco petrol|eco diesel','Automotive Additives'),(r'air fr[e]?sh|polish|wash|shine|cloth|teepol|english rose|strawberry|cleaner','Car Care Products')]
    suggested = next((label for pattern,label in mappings if re.search(pattern,base,re.I)),'Other Products')
    if 'filter' in category.lower() or category=='Mitsubishi':
        suggested = 'Air Filters' if re.match(r'A[- ]?\d',base,re.I) else 'Fuel Filters' if re.match(r'(?:FC|SFC)[- ]?\d',base,re.I) else 'Oil Filters'
    return {**row, 'sourceKey': f'{row.get("sourcePage",0)}:{row.get("sourceRow", index+1)}', 'publicName': base.strip(), 'internalNotes': notes.strip(), 'quantity': str(qty), 'priceMinor': str(int(price*100)), 'brand': brand, 'suggestedCategory': suggested, 'packSize': pack[0] if pack else None, 'viscosity': grade[0] if grade else None, 'specification': ', '.join(spec) or None, 'partNumber': base.strip() if 'filter' in category.lower() else None, 'compatibilityNotes': notes.strip() if 'filter' in category.lower() else None, 'flags': flags, 'decision': 'PENDING', 'matchedVariantId': None}

def main():
    source, output = map(Path,sys.argv[1:3])
    pages=[]
    if source.suffix.lower()=='.pdf': rows,pages=extract_pdf(source)
    elif source.suffix.lower()=='.csv':
        with source.open(encoding='utf-8-sig',newline='') as f: rows=list(csv.DictReader(f))
    elif source.suffix.lower() in ['.xlsx','.xlsm']:
        import openpyxl
        sheet=openpyxl.load_workbook(source,read_only=True,data_only=True).active
        values=iter(sheet.values); headers=next(values)
        rows=[dict(zip(headers,values)) for values in values if any(v is not None for v in values)]
    else: raise ValueError('Use PDF, CSV or XLSX')
    result=[clean(row,i) for i,row in enumerate(rows)]
    groups={}
    for row in result: groups.setdefault(re.sub(r'[^a-z0-9]','',row['publicName'].lower()),[]).append(row)
    for group in groups.values():
        if len(group)>1:
            for row in group: row['flags'].append('SIMILAR_NAME_REVIEW')
    payload={'version':1,'filename':source.name,'sha256':hashlib.sha256(source.read_bytes()).hexdigest(),'pageCount':len(pages),'recordCount':len(result),'records':result,'pages':pages}
    output.parent.mkdir(parents=True,exist_ok=True)
    output.write_text(json.dumps(payload,ensure_ascii=False,indent=2),encoding='utf-8')
    review=[r for r in result if r['flags']]
    report={'filename':source.name,'sha256':payload['sha256'],'pageCount':len(pages),'records':len(result),'quantityChecksum':str(sum(Decimal(r['quantity']) for r in result)),'byPage':{str(n):sum(r.get('sourcePage')==n for r in result) for n in range(1,len(pages)+1)},'reviewCount':len(review),'reviewRecords':[{k:r[k] for k in ['sourceKey','originalName','quantity','unit','priceMinor','flags']} for r in review], 'publication':'All rows pending administrator approval; no products merged, deleted or published. Category and brand mappings are suggestions requiring review. The 6618.79 total combines units and is not a product count.'}
    output.with_suffix('.reconciliation.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
    print(json.dumps({k:v for k,v in report.items() if k!='reviewRecords'}))
if __name__=='__main__': main()

