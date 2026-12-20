// One-time repair for data/countries.json: the scraped list has several rows
// where a multi-word country name got split, leaking its second word into
// the city field (e.g. country "SAUDI", city "ARABIA Abha" instead of
// country "SAUDI ARABIA", city "Abha"). Run with: node scripts/fix-countries.js
const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, '..', 'data', 'countries.json');
const data = require(file);

// Country codes confirmed (by inspection) to have 100% of their rows broken
// this way: the leaked word is always the city field's first all-caps token.
const MERGE_PREFIXES = new Set([
  'BURKINA', 'CAPE', 'CENTRAL', 'COSTA', 'EQUATORIAL', 'HONG', 'IVORY',
  'NEW', 'PUERTO', 'SAUDI', 'SOLOMON', 'SOUTH', 'SRI', 'SIERRA'
]);

data.forEach((row) => {
  if (MERGE_PREFIXES.has(row.country)) {
    var m = /^([A-Z]{2,})(\s+(.*))?$/.exec(row.city);
    if (m) {
      row.country = row.country + ' ' + m[1];
      row.city = (m[3] || '').trim();
    }
  }
});

// Specific rows that don't fit the generic pattern above.
function fixRow(id, country, city) {
  var row = data.find(function (r) { return r.id === id; });
  if (row) { row.country = country; row.city = city; }
}
fixRow(288, "COTE D'IVOIRE", 'Yamoussoukro'); // was country "COTE", city "D'ivoire Yamoussoukro"
fixRow(2029, 'GUINEA BISSAU', 'Bissau');       // was country "GUINEA", city "BISSAU Bissau"

var southRow = data.find(function (r) { return r.country === 'South'; });
if (southRow) { southRow.country = 'South Africa'; southRow.city = 'durban'; }
var domRow = data.find(function (r) { return r.country === 'Dominican'; });
if (domRow) { domRow.country = 'Dominican Republic'; domRow.city = 'Santo Domingo'; }

// UAE rows store the city (split across an emirate code and this row's own
// city field) entirely inside the "country" field, e.g. country
// "UAE-AD-Abu", city "Dhabi" -> really Abu Dhabi, country UAE.
data.forEach(function (row) {
  var m = /^UAE-[A-Z]+-(.+)$/.exec(row.country);
  if (m) {
    row.country = 'UAE';
    row.city = (m[1] + (row.city ? ' ' + row.city : '')).trim();
  }
});

data.forEach(function (row) {
  row.label = row.country + (row.city ? ' ' + row.city : '');
});

fs.writeFileSync(file, JSON.stringify(data));
console.log('Fixed ' + data.length + ' rows -> ' + file);
