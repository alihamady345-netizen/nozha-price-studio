import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const context = vm.createContext({window:{}});
vm.runInContext(readFileSync(new URL('../public/ice-cream-data.js', import.meta.url), 'utf8'), context);
const model = context.window.IceCreamLists;
const original = JSON.parse(readFileSync(new URL('../public/assets/ice-cream-prices.json', import.meta.url), 'utf8'));
const items = model.validate(original.items);
assert.equal(items.length, 282);
assert.equal(new Set(items.map(item => item.code)).size, 282);
assert.equal(new Set(items.map(item => item.supplier)).size, 9);
assert.deepEqual(JSON.parse(JSON.stringify(items)), original.items, 'The workbook source is preserved without price or name changes');
for (const count of [9, 10]) {
  const plan = model.plan(items, count);
  assert.equal(plan.items, 282);
  assert.ok(plan.pages.every(page => page.length > 0 && page.length <= 3));
  assert.ok(plan.pages.flat().every(section => section.items.length <= count && section.items.every(item => item.supplier === section.supplier)));
  const flattened = plan.pages.flatMap(page => page.flatMap(section => section.items));
  assert.equal(flattened.length, 282);
  assert.equal(new Set(flattened.map(item => item.code)).size, 282, 'No items are duplicated or omitted across sheets');
  const sourceByCode = new Map(items.map(item => [item.code, item]));
  for (const item of flattened) assert.equal(item.price, sourceByCode.get(item.code).price);
}
assert.equal(model.plan(items.slice(0, 27), 9).pages.length, 1);
assert.equal(model.plan(items.slice(0, 28), 9).pages.length, 2);
assert.equal(model.plan([], 9).pages.length, 0);
assert.deepEqual(Object.keys(model.layouts),['inline'],'Only the user-approved three-column form remains');
for (const layout of Object.values(model.layouts)) {
  assert.equal(layout.columns * layout.slotWidth,210,'Every layout exactly fills the A4 width');
  assert.equal(layout.rows * layout.slotHeight,297,'Every layout exactly fills the A4 height');
  const capacity = layout.columns * layout.rows;
  for (const count of [9,10]) {
    const result = model.plan(items,count,capacity);
    assert.ok(result.pages.every(page=>page.length<=capacity));
    const codes=result.pages.flatMap(page=>page.flatMap(section=>section.items.map(item=>item.code)));
    assert.equal(codes.length,282);
    assert.equal(new Set(codes).size,282,'Switching layouts neither duplicates nor loses products');
  }
}
assert.throws(()=>model.plan(items,9,4),/صالح/);
assert.equal(model.filter(items, {supplier:'الامل'}).length, 41);
assert.equal(model.filter(items, {query:'٩٥١٠٠٠٠٠٠١'})[0].code, '9510000001');
assert.equal(model.money('٠٫٥'), '0.50');
assert.equal(model.money('32.95'), '32.95');
assert.equal(model.displayName('ايس كريم راوند80مل'), 'ايس كريم راوند 80 مل');
assert.equal(model.displayName('آيس كريم 0.5لتر'), 'آيس كريم 0.5 لتر');
assert.throws(() => model.money('1.005'), /صحيح/);
assert.throws(() => model.money('-1'), /صحيح/);
assert.throws(() => model.validate([items[0],items[0]]), /مكرر/);
assert.throws(() => model.plan(items, 11), /اختر/);
const added = model.append(items, {name:'آيس كريم تجريبي',price:'١٥٫٩٥',supplier:'شركة جديدة',unit:'حبة',code:''}, 'MANUAL-test');
assert.equal(added.length, items.length + 1);
assert.equal(added.at(-1).code, 'MANUAL-test');
assert.equal(added.at(-1).price, '15.95');
assert.equal(model.plan(model.filter(added, {supplier:'شركة جديدة'}), 10).pages[0][0].items[0].name, 'آيس كريم تجريبي');
const reloaded = model.validate(JSON.parse(JSON.stringify(added)));
assert.deepEqual(JSON.parse(JSON.stringify(reloaded)), JSON.parse(JSON.stringify(added)), 'New items survive the local-save round trip');
assert.throws(() => model.append(items, {name:'صنف',price:'2',supplier:'شركة',code:items[0].code}, 'unused'), /مكرر/);
assert.throws(() => model.append(items, {name:'صنف',price:'invalid',supplier:'شركة'}, 'new-code'), /صحيح/);
assert.equal(items.length, 282, 'Rejected or added drafts do not mutate the original list');
const withBarcode = model.append(items, {name:'آيس كريم بباركود يدوي',price:'2.50',supplier:'شركة',unit:'حبة',barcode:'٠٠١٢٣٤٥٦٧٨٩٠'}, 'manual-id');
assert.equal(withBarcode.at(-1).barcode, '001234567890', 'Preserve barcode leading zeros and normalize Arabic digits');
const restoredBarcodeItem = model.validate(JSON.parse(JSON.stringify(withBarcode))).at(-1);
assert.equal(restoredBarcodeItem.barcode, '001234567890');
assert.equal(restoredBarcodeItem.supplier,'شركة','The company stays associated with the name, price and manual barcode after saving');
const companySection = model.plan(model.filter(withBarcode,{supplier:'شركة'}),9).pages[0][0];
assert.equal(companySection.supplier,restoredBarcodeItem.supplier);
assert.deepEqual(JSON.parse(JSON.stringify(companySection.items[0])),JSON.parse(JSON.stringify(restoredBarcodeItem)));
assert.equal(model.validate([{...withBarcode.at(-1),barcode:''}])[0].barcode, undefined, 'Clearing the override restores the unchanged item code');
assert.throws(() => model.validate([{...items[0],barcode:'باركود'}]), /باركود/);
const barcodeContext = vm.createContext({window:{},state:{language:'ar'},tr:value=>value,h:value=>String(value)});
vm.runInContext(readFileSync(new URL('../public/assets/JsBarcode.all.min.js',import.meta.url),'utf8'), barcodeContext);
barcodeContext.JsBarcode = barcodeContext.window.JsBarcode;
const appSource = readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
vm.runInContext(appSource.slice(appSource.indexOf('function barcodeData('),appSource.indexOf('function validateProduct(')),barcodeContext);
const iceSource = readFileSync(new URL('../public/ice-cream.js',import.meta.url),'utf8');
vm.runInContext(iceSource.slice(iceSource.indexOf('function barcodeSpec('),iceSource.indexOf('function sectionMarkup(')),barcodeContext);
for (const item of items) {
  const barcode = barcodeContext.barcodeSpec(item);
  assert.equal(barcode.value,item.code);
  assert.ok(barcode.width <= 136, 'All supplied codes remain inside the barcode module budget');
}
assert.equal(barcodeContext.barcodeSpec(withBarcode.at(-1)).value,'001234567890');

const sheets = ['شركة أولى','شركة ثانية'].map((name, index) => ({name, rows:[{number:1,values:['رقم الصنف','اسم الصنف','الوحدة','سعر البيع']},{number:2,values:[String(index+1),'آيس كريم '+index,'حبة',index+.5]}]}));
const workbook = {sheets, sheet:async index => sheets[index]};
const detect = () => ({header:1,duplicates:[],mapping:{code:0,name:1,unit:2,price:3}});
assert.equal((await model.fromWorkbook(workbook, detect)).length, 2, 'Imports every recognized worksheet, not just the first');
sheets[1].rows[1].values[3] = 'invalid';
await assert.rejects(model.fromWorkbook(workbook, detect), /شركة ثانية/);
assert.equal(items[0].price, '1.00', 'An invalid replacement never mutates the current list');
console.log('Ice-cream source reconciliation, complete 3-section pagination, 9/10 rows, filters, validation and all-sheet import passed.');
