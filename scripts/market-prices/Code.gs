/** Oilmart price-review workbook. Only columns A:D of Market prices are exported. */
var OILMART_SHEET_ID = '1CyBhNXlaZs0zbXTj4OJozI_2zOF5IdKThAXNtf39PDs';
var OILMART_MAX_AGE_MS = 24 * 60 * 60 * 1000;

function marketSheet_() {
  var sheet = SpreadsheetApp.openById(OILMART_SHEET_ID).getSheetByName('Market prices');
  if (!sheet) throw new Error('Market prices tab is missing.');
  return sheet;
}

function marketPriceLkr_(value) {
  if (typeof value === 'number') {
    if (!Number.isFinite(value) || value <= 0 || value > 999999999.99 || Math.abs(value * 100 - Math.round(value * 100)) > 0.0001) return null;
    return value.toFixed(2);
  }
  var text = String(value).trim();
  return /^\d{1,9}(?:\.\d{1,2})?$/.test(text) && Number(text) > 0 ? text : null;
}

function marketSourceHost_(value) {
  // Apps Script does not provide the browser URL class. Accept ordinary HTTPS retailer URLs.
  var match = /^https:\/\/([a-z0-9](?:[a-z0-9.-]*[a-z0-9])?)(?::443)?(?:[/?#]|$)/i.exec(String(value).trim());
  return match && match[1].indexOf('.') > 0 ? match[1].toLowerCase().replace(/^www\./, '') : null;
}

function marketFeedFromRows_(rows, now) {
  if (!rows.length || rows[0].slice(0, 4).join('|') !== 'sku|priceLkr|checkedAt|sourceUrl') throw new Error('Expected headers: sku, priceLkr, checkedAt, sourceUrl.');
  var groups = new Map();
  rows.slice(1).forEach(function(row) {
    var sku = String(row[0] || '').trim();
    // Blank SKU-only starter slots contain no observation and are not published.
    if (!sku || row.slice(1, 4).every(function(cell) { return cell === '' || cell == null; })) return;
    if (!groups.has(sku)) groups.set(sku, { sku: sku, currency: 'LKR', observations: [], hosts: new Set(), invalid: false });
    var group = groups.get(sku);
    var price = marketPriceLkr_(row[1]);
    var sourceUrl = String(row[3] || '').trim();
    var host = marketSourceHost_(sourceUrl);
    var value = row[2];
    var timestamp = value instanceof Date ? value.getTime() : (/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/.test(String(value)) ? Date.parse(String(value)) : NaN);
    if (!price || !host || !Number.isFinite(timestamp) || timestamp > now || now - timestamp >= OILMART_MAX_AGE_MS || group.hosts.has(host)) {
      group.invalid = true;
      return;
    }
    group.hosts.add(host);
    group.observations.push({ priceLkr: price, checkedAt: new Date(timestamp).toISOString(), sourceUrl: sourceUrl });
  });
  return Array.from(groups.values()).filter(function(group) {
    return !group.invalid && group.observations.length >= 3 && group.observations.length <= 30;
  }).map(function(group) { return { sku: group.sku, currency: group.currency, observations: group.observations }; });
}

function readMarketFeed_() {
  var sheet = marketSheet_();
  var lastRow = sheet.getLastRow();
  if (lastRow > 5001) throw new Error('Market prices exceeds the 5000-observation limit.');
  return marketFeedFromRows_(sheet.getRange(1, 1, Math.max(1, lastRow), 4).getValues(), Date.now());
}

function doGet() {
  var feed = [];
  try { feed = readMarketFeed_(); }
  catch (error) { console.error('Market export unavailable: ' + error.message); }
  return ContentService.createTextOutput(JSON.stringify(feed)).setMimeType(ContentService.MimeType.JSON);
}

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Oilmart')
    .addItem('Mark selected rows checked now', 'markSelectedRowsChecked')
    .addItem('Check publishable products', 'checkPublishableProducts')
    .addToUi();
}

function markSelectedRowsChecked() {
  var sheet = SpreadsheetApp.getActiveSheet();
  if (SpreadsheetApp.getActiveSpreadsheet().getId() !== OILMART_SHEET_ID || sheet.getName() !== 'Market prices') throw new Error('Select observation rows on Market prices.');
  var selection = sheet.getActiveRange();
  var start = Math.max(2, selection.getRow());
  var end = Math.min(selection.getLastRow(), sheet.getLastRow());
  if (end < start || end - start >= 5000) throw new Error('Select up to 5000 observation rows.');
  var rows = sheet.getRange(start, 1, end - start + 1, 4).getValues();
  // Validate the whole selection before writing any timestamps.
  if (rows.some(function(row) { return !String(row[0] || '').trim() || !marketPriceLkr_(row[1]) || !marketSourceHost_(row[3]); })) throw new Error('Each selected row needs an exact SKU, positive LKR price and HTTPS retailer URL.');
  var checkedAt = new Date();
  sheet.getRange(start, 3, rows.length, 1).setValues(rows.map(function() { return [checkedAt]; })).setNumberFormat('yyyy-mm-dd hh:mm');
  SpreadsheetApp.getActiveSpreadsheet().toast(rows.length + ' observation rows marked checked.', 'Oilmart');
}

function checkPublishableProducts() {
  var feed = readMarketFeed_();
  SpreadsheetApp.getUi().alert(feed.length + ' products have at least three distinct retailer observations checked within 24 hours. The website also checks that its own price is lower.');
}
