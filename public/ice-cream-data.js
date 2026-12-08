'use strict';
// The original workbook uses item codes, not retail EAN barcodes.
window.IceCreamLists = (() => {
  const clean = value => String(value ?? '').trim();
  const digits = value => clean(value).replace(/[٠-٩]/g, d => String(d.charCodeAt(0) - 0x660)).replace(/[۰-۹]/g, d => String(d.charCodeAt(0) - 0x6f0));
  const normalize = value => digits(value).normalize('NFKC').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/[\sـ\u200e\u200f]+/g, '').toLowerCase();
  const layouts = {
    stacked:{label:'٣ أعمدة — الاسم فوق',description:'الاسم أعلى السعر والباركود',columns:3,rows:1,slotWidth:70,slotHeight:297,barcodeWidth:34,nameSize:3.8,nameMin:3.3,priceSize:6.2,priceMin:4.2},
    inline:{label:'٣ أعمدة — حقول متجاورة',description:'الاسم ثم السعر ثم الباركود في الصف نفسه',columns:3,rows:1,slotWidth:70,slotHeight:297,barcodeWidth:21,nameSize:3.5,nameMin:2.9,priceSize:4.2,priceMin:3.3},
    'two-columns':{label:'عمودان — عرض مريح',description:'عمودان طوليان بمساحة أوسع للأسماء',columns:2,rows:1,slotWidth:105,slotHeight:297,barcodeWidth:40,nameSize:4.3,nameMin:3.6,priceSize:7,priceMin:4.5},
    'single-column':{label:'عمود واحد — قائمة كبيرة',description:'قائمة كبيرة كاملة بعرض ورقة A4',columns:1,rows:1,slotWidth:210,slotHeight:297,barcodeWidth:45,nameSize:5.2,nameMin:4.2,priceSize:9,priceMin:6},
    'wide-three':{label:'٣ أقسام عرضية',description:'مثل الفورمة الأولى: الاسم والسعر والباركود متجاورة',columns:1,rows:3,slotWidth:210,slotHeight:99,barcodeWidth:34,nameSize:4,nameMin:3.4,priceSize:4.5,priceMin:4.1},
    'wide-two':{label:'قسمان عرضيان',description:'قسمان بعرض الورقة وكتابة أكبر',columns:1,rows:2,slotWidth:210,slotHeight:148.5,barcodeWidth:40,nameSize:4.8,nameMin:3.8,priceSize:6.2,priceMin:4.5}
  };
  function money(value) {
    const raw = digits(value).replace(/[٫,]/g, '.');
    if (!/^\d{1,7}(?:\.\d{1,2})?$/.test(raw)) throw new Error('اكتب سعرًا صحيحًا بمنزلتين عشريتين كحد أقصى.');
    const [whole, fraction = ''] = raw.split('.');
    return String(BigInt(whole)) + '.' + fraction.padEnd(2, '0');
  }
  function validate(items) {
    if (!Array.isArray(items) || !items.length) throw new Error('القائمة لا تحتوي أصنافًا.');
    if (items.length > 5000) throw new Error('الحد الأقصى ٥٠٠٠ صنف في القائمة.');
    const codes = new Set();
    return items.map((item, index) => {
      const code = digits(item.code), name = clean(item.name), supplier = clean(item.supplier), unit = clean(item.unit);
      if (!code || !name || !supplier) throw new Error(`بيانات ناقصة في الصنف ${index + 1}.`);
      if (codes.has(code)) throw new Error(`رقم الصنف مكرر: ${code}`);
      if (name.length > 180 || supplier.length > 80 || unit.length > 40) throw new Error(`النص أطول من الحد المسموح: ${code}`);
      codes.add(code);
      const result = {code, name, unit, price:money(item.price), supplier};
      const barcode = digits(item.barcode);
      if (barcode) {
        if (!/^[\x20-\x7E]{1,40}$/.test(barcode)) throw new Error(`أدخل باركودًا من أرقام أو حروف إنجليزية، حتى ٤٠ رمزًا: ${code}`);
        result.barcode = barcode;
      }
      return result;
    });
  }
  function filter(items, {supplier = '', query = ''} = {}) {
    const needle = normalize(query);
    return items.filter(item => (!supplier || item.supplier === supplier) && (!needle || normalize(item.name + ' ' + item.code + ' ' + item.supplier).includes(needle)));
  }
  function displayName(value) {
    return clean(value).replace(/([\u0621-\u064A])(?=[0-9٠-٩])/g, '$1 ').replace(/([0-9٠-٩])(?=[\u0621-\u064A])/g, '$1 ').replace(/\s+/g, ' ');
  }
  function append(items, draft, generatedCode) {
    return validate([...items, {...draft, code:clean(draft.code) || generatedCode}]);
  }
  function plan(items, perSection = 9, perPage = 3) {
    if (![9, 10].includes(perSection)) throw new Error('اختر ٩ أو ١٠ أصناف لكل قسم.');
    if (![1, 2, 3].includes(perPage)) throw new Error('تقسيم الصفحة غير صالح.');
    const groups = new Map();
    for (const item of items) {
      if (!groups.has(item.supplier)) groups.set(item.supplier, []);
      groups.get(item.supplier).push(item);
    }
    const sections = [];
    for (const [supplier, products] of groups) {
      for (let i = 0; i < products.length; i += perSection) sections.push({supplier, items:products.slice(i, i + perSection)});
    }
    const pages = [];
    for (let i = 0; i < sections.length; i += perPage) pages.push(sections.slice(i, i + perPage));
    return {pages, sections:sections.length, items:items.length, perSection};
  }
  async function fromWorkbook(workbook, detect) {
    const items = [];
    for (let index = 0; index < workbook.sheets.length; index++) {
      if (workbook.sheets[index].hidden) continue;
      const sheet = await workbook.sheet(index), config = detect(sheet);
      if (!config) continue;
      if (config.duplicates.length) throw new Error(`أعمدة مكررة في ورقة «${sheet.name}».`);
      const codeColumn = config.mapping.code ?? config.mapping.barcode;
      if (codeColumn === undefined || config.mapping.name === undefined) throw new Error(`يلزم رقم الصنف واسمه بالعربية وسعر البيع في ورقة «${sheet.name}».`);
      for (const row of sheet.rows) {
        if (row.number <= config.header || !row.values.some(value => clean(value))) continue;
        const name = clean(row.values[config.mapping.name]), price = row.values[config.mapping.price];
        if (normalize(name) === normalize('اسم الصنف') && normalize(price) === normalize('سعر البيع')) continue;
        try {
          items.push({code:row.values[codeColumn], name, price:money(price), unit:row.values[config.mapping.unit] ?? '', supplier:sheet.name,
            ...(config.mapping.barcode !== undefined && config.mapping.barcode !== codeColumn ? {barcode:row.values[config.mapping.barcode]} : {})});
        } catch (error) { throw new Error(`ورقة «${sheet.name}» — الصف ${row.number}: ${error.message}`); }
      }
    }
    return validate(items);
  }
  return {layouts, money, normalize, validate, displayName, append, filter, plan, fromWorkbook};
})();
