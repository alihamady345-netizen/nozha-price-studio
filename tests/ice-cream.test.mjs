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
assert.equal(model.filter(items, {supplier:'الامل'}).length, 41);
assert.equal(model.filter(items, {query:'٩٥١٠٠٠٠٠٠١'})[0].code, '9510000001');
assert.equal(model.money('٠٫٥'), '0.50');
assert.equal(model.money('32.95'), '32.95');
assert.throws(() => model.money('1.005'), /صحيح/);
assert.throws(() => model.money('-1'), /صحيح/);
assert.throws(() => model.validate([items[0],items[0]]), /مكرر/);
assert.throws(() => model.plan(items, 11), /اختر/);

const sheets = ['شركة أولى','شركة ثانية'].map((name, index) => ({name, rows:[{number:1,values:['رقم الصنف','اسم الصنف','الوحدة','سعر البيع']},{number:2,values:[String(index+1),'آيس كريم '+index,'حبة',index+.5]}]}));
const workbook = {sheets, sheet:async index => sheets[index]};
const detect = () => ({header:1,duplicates:[],mapping:{code:0,name:1,unit:2,price:3}});
assert.equal((await model.fromWorkbook(workbook, detect)).length, 2, 'Imports every recognized worksheet, not just the first');
sheets[1].rows[1].values[3] = 'invalid';
await assert.rejects(model.fromWorkbook(workbook, detect), /شركة ثانية/);
assert.equal(items[0].price, '1.00', 'An invalid replacement never mutates the current list');
console.log('Ice-cream source reconciliation, complete 3-section pagination, 9/10 rows, filters, validation and all-sheet import passed.');
