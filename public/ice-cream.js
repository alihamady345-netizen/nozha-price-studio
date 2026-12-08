'use strict';
(() => {
  const el = id => document.getElementById(id), model = window.IceCreamLists, h = escapeHtml;
  const params = new URL(location.href).searchParams;
  const data = {active:false, category:'icecream', layout:Object.hasOwn(model.layouts, params.get('layout')) ? params.get('layout') : 'stacked', brand:params.get('brand') === 'karaz' ? 'karaz' : 'nozha', perSection:params.get('rows') === '10' ? 10 : 9, mono:params.get('output') !== 'color', page:0, supplier:'', query:'', items:[], selected:new Set(), source:''};
  let busy = false, loaded = false, loading, seed, seedVersion, logoId = 0, loadId = 0;
  const invalidPrices = new Set(), invalidBarcodes = new Set();
  const tab = document.createElement('button');
  tab.type = 'button'; tab.id = 'iceCreamMode'; tab.role = 'tab'; tab.textContent = 'آيس كريم';
  tab.setAttribute('aria-controls', 'iceCreamWorkspace'); tab.setAttribute('aria-selected', 'false');
  document.querySelector('.mode-navigation').append(tab);
  const chickenTab = tab.cloneNode(); chickenTab.id = 'chilledChickenMode'; chickenTab.textContent = 'الدجاج المبرد'; document.querySelector('.mode-navigation').append(chickenTab);
  const categoryTitle = () => data.category === 'chicken' ? 'الدجاج المبرد' : 'الآيس كريم';
  const storageKey = () => data.category === 'chicken' ? 'pricedesk-chilled-chicken-v1' : 'pricedesk-ice-cream-v1';
  const geometry = () => model.layouts[data.layout];
  const sectionCount = () => geometry().columns * geometry().rows;
  const blankTemplate = () => loaded && data.category === 'chicken' && data.items.length === 0;
  const root = document.createElement('main'); root.id = 'iceCreamWorkspace'; root.className = 'ice-workspace'; root.dir = 'rtl'; root.hidden = true;
  root.innerHTML = `<header class="ice-intro"><div><h1>فورمة الآيس كريم — كرز ونزهة</h1><p>ثلاثة أعمدة طولية في ورقة A4: اسم الصنف، وتحته السعر والباركود.</p></div><span class="ice-intro-badge" dir="ltr">A4 · 3 × 70 mm</span></header>
  <div class="ice-layout"><aside class="ice-controls">
    <section class="ice-control-block"><h2>طريقة عرض الأصناف</h2><div class="ice-layout-choice" role="group" aria-label="ست فورمات للأسعار">${Object.entries(model.layouts).map(([key, layout]) => `<button type="button" data-ice-layout="${key}" aria-pressed="${data.layout === key}">${layout.label}<br><small>${layout.description}</small></button>`).join('')}</div></section><section class="ice-control-block"><h2>العلامة التجارية</h2><div class="ice-brands" role="group" aria-label="شعار قائمة الآيس كريم"><button type="button" data-ice-brand="nozha" aria-pressed="true"><span class="brand-art nozha-art"><img src="assets/nozha.jpg" alt="شعار نزهة الأصلي"></span>نزهة</button><button type="button" data-ice-brand="karaz" aria-pressed="false"><span class="brand-art karaz-art"><img src="assets/karaz.jpg" alt="شعار كرز الأصلي"></span>كرز</button></div></section>
    <section class="ice-control-block"><h2>عدد الأصناف في كل عمود</h2><div class="ice-capacity" role="group" aria-label="سطور قسم الآيس كريم"><button type="button" data-ice-lines="9" aria-pressed="true"><strong>9</strong><span>أصناف في العمود</span></button><button type="button" data-ice-lines="10" aria-pressed="false"><strong>10</strong><span>أصناف في العمود</span></button></div><p id="iceCapacityNote"></p></section>
    <section class="ice-control-block"><h2>ألوان الطباعة</h2><div class="ice-output-colors" role="group" aria-label="ألوان قائمة الآيس كريم"><button type="button" data-ice-output="mono" aria-pressed="true">أبيض وأسود</button><button type="button" data-ice-output="color" aria-pressed="false">ألوان الشعار</button></div></section>
    <div class="ice-outputs"><button type="button" class="primary" id="iceTestPrint">طباعة ورقة واحدة فقط</button><div class="ice-single-section"><label for="iceSectionChoice">القسم المطلوب<select id="iceSectionChoice"></select></label><button type="button" class="secondary" id="iceSectionPrint">طباعة قسم واحد فقط</button><small>عمود واحد بنفس المقاس على ورقة A4.</small></div><button type="button" class="print-button" id="icePrint">طباعة جميع الصفحات المحددة</button><button type="button" class="secondary" id="iceDownload">تنزيل PDF</button><p class="ice-save-note">ورق A4 عمودي · الحجم الفعلي 100% · دون ملاءمة الصفحة.</p></div>
  </aside><section class="ice-preview"><div class="ice-preview-bar"><div><h2>معاينة قائمة الأسعار</h2><p id="icePlanSummary"></p></div><span class="preview-badge" id="iceBrandBadge"></span></div><div class="ice-stage"><div class="ice-paper-frame" id="icePaperFrame"><div class="ice-paper-preview" id="icePreview"></div></div></div><div class="ice-page-controls"><button type="button" class="secondary" id="icePrev">السابق</button><span id="icePageNumber"></span><button type="button" class="secondary" id="iceNext">التالي</button></div><p class="ice-status" id="iceStatus" role="status" aria-live="polite"></p></section></div>
  <section class="ice-source"><div class="ice-source-head"><div><h2>أصناف الآيس كريم وأسعارها</h2><p id="iceSourceSummary">جارٍ تحميل الأسعار المرفقة…</p></div><label class="ice-upload">رفع ملف أسعار آخر<input id="iceFile" type="file" accept=".xlsx,.xls,.csv,.tsv" aria-label="رفع ملف أسعار الآيس كريم"></label></div>
    <form id="iceEntryForm" class="ice-entry-form"><div class="ice-entry-heading"><h3>إضافة صنف جديد</h3><p>اكتب بيانات الصنف وسيظهر في القائمة جاهزًا للطباعة.</p></div><div class="ice-entry-fields">
      <label for="iceNewName">اسم الصنف<input id="iceNewName" required maxlength="180" placeholder="مثال: آيس كريم فانيليا 120 مل"></label>
      <label for="iceNewPrice">سعر البيع<input id="iceNewPrice" required inputmode="decimal" maxlength="12" dir="ltr" placeholder="0.00"></label>
      <label for="iceNewSupplier">الشركة / المجموعة<input id="iceNewSupplier" required maxlength="80" list="iceSupplierOptions" placeholder="اختر شركة أو اكتب مجموعة جديدة"><datalist id="iceSupplierOptions"></datalist></label>
      <label for="iceNewUnit">الوحدة<input id="iceNewUnit" maxlength="40" value="حبة"></label>
      <label for="iceNewBarcode">باركود العبوة <small>اختياري</small><input id="iceNewBarcode" maxlength="40" inputmode="numeric" dir="ltr" placeholder="أدخل الباركود يدويًا"></label>
      <label for="iceNewCode">رقم الصنف <small>اختياري</small><input id="iceNewCode" maxlength="80" dir="ltr" placeholder="يُنشأ تلقائيًا إن تُرك فارغًا"></label>
      <button type="submit" class="primary" id="iceAddItem">إضافة إلى قائمة الأسعار</button></div><p id="iceEntryStatus" class="ice-entry-status" role="status" aria-live="polite">لكل فورمة قائمة مستقلة. الأصناف وتعديلات الأسعار تُحفظ على هذا الجهاز.</p></form>
    <div class="ice-filter-bar"><label for="iceSearch">البحث بالاسم أو رقم الصنف<input id="iceSearch" type="search" maxlength="120" autocomplete="off" placeholder="اكتب اسم الصنف أو رقمه"></label><label for="iceSupplier">الشركة<select id="iceSupplier"><option value="">جميع الشركات</option></select></label></div>
    <div class="ice-filter-actions"><button type="button" class="secondary" id="iceSelectVisible">تحديد نتائج البحث</button><button type="button" class="secondary" id="iceDeselectVisible">إلغاء تحديد نتائج البحث</button><button type="button" class="text-button" id="iceReset">استعادة أسعار الملف الأصلي</button><p id="iceVisibleCount"></p></div>
    <div class="ice-table-wrap"><table class="ice-edit-table"><thead><tr><th>طباعة</th><th>الصنف / رقم الصنف</th><th>الشركة</th><th>سعر البيع بالريال</th><th>الباركود اليدوي</th></tr></thead><tbody id="iceRows"></tbody></table></div><p class="ice-save-note" id="iceSaveNote">يُستخدم رقم الصنف للباركود، ويمكن إدخال باركود العبوة بدلًا منه. الإضافات وتعديلات الأسعار والباركود محفوظة على هذا الجهاز.</p>
  </section>`;
  el('bundleWorkspace').after(root);

  function visible() { return model.filter(data.items, data); }
  function selected() { return visible().filter(item => data.selected.has(item.code)); }
  function currentPlan() { return blankTemplate() ? {pages:[Array.from({length:sectionCount()}, () => ({supplier:'',items:[],blank:true}))], sections:sectionCount(), items:0, perSection:data.perSection} : model.plan(selected(), data.perSection, sectionCount()); }
  function status(message, error = false) { el('iceStatus').textContent = message; el('iceStatus').classList.toggle('is-error', error); }
  function save() {
    if (!loaded) return;
    try { localStorage.setItem(storageKey(), JSON.stringify({seedVersion, items:data.items, selected:[...data.selected], source:data.source, brand:data.brand, perSection:data.perSection, mono:data.mono, layout:data.layout, supplier:data.supplier, query:data.query})); }
    catch { el('iceSaveNote').textContent = 'الطباعة متاحة، لكن تعذّر حفظ تعديلات هذه القائمة على هذا الجهاز.'; }
  }
  function updateUrl() {
    const url = new URL(location.href);
    url.searchParams.set('view', data.category); url.searchParams.set('layout', data.layout); url.searchParams.set('brand', data.brand);
    url.searchParams.set('rows', String(data.perSection)); url.searchParams.set('output', data.mono ? 'mono' : 'color');
    history.replaceState(null, '', url);
  }
  function logo() {
    const karaz = data.brand === 'karaz', view = karaz ? '493 390 534 303' : '74 70 1370 1180';
    const [x, y, w, height] = view.split(' '), id = 'ice-logo-' + (++logoId);
    return `<svg class="ice-logo" viewBox="${view}" role="img" aria-label="شعار ${karaz ? 'كرز' : 'نزهة'}" preserveAspectRatio="xMidYMid meet"><defs><clipPath id="${id}" clipPathUnits="userSpaceOnUse"><rect x="${x}" y="${y}" width="${w}" height="${height}"/></clipPath></defs><image href="assets/${data.brand}.jpg" width="1536" height="${karaz ? '1086' : '1331'}" clip-path="url(#${id})"/></svg>`;
  }
  function barcodeSpec(item) {
    const value = item.barcode || item.code;
    const encoded = barcodeData(value, resolveBarcodeFormat(value)), width = encoded.length + 20;
    if (width > 136) throw new Error('الباركود أطول من المساحة المتاحة. أدخل رقمًا أقصر للصنف «' + item.name + '» في خانة الباركود اليدوي.');
    return {value, encoded, width};
  }
  function barcodeMarkup(item) {
    try {
      const spec = barcodeSpec(item); let bars = '';
      for (let index = 0; index < spec.encoded.length;) {
        const start = index, bit = spec.encoded[index];
        while (spec.encoded[index] === bit) index++;
        if (bit === '1') bars += `<rect x="${start + 10}" y="0" width="${index - start}" height="40" fill="#000"/>`;
      }
      return `<div class="ice-barcode-cell" role="cell"><svg viewBox="0 0 ${spec.width} 40" preserveAspectRatio="none" role="img" aria-label="باركود ${h(spec.value)}"><rect width="${spec.width}" height="40" fill="#fff"/>${bars}</svg><span class="ice-barcode-number">${h(spec.value)}</span></div>`;
    } catch (error) { return `<div class="ice-barcode-cell ice-barcode-empty" role="cell" data-ice-barcode-error="${h(error.message)}">راجع الباركود اليدوي</div>`; }
  }
  function sectionMarkup(section) {
    if (!section) return '<div class="ice-panel-slot" aria-hidden="true"></div>';
    const units = [...new Set(section.items.map(item => item.unit))], commonUnit = units.length === 1 ? units[0] : '';
    const priceTitle = commonUnit === 'حبة' ? 'سعر الحبة' : commonUnit ? 'السعر / ' + commonUnit : 'السعر';
    return `<div class="ice-panel-slot"><article class="ice-panel" data-brand="${data.brand}" style="--ice-lines:${data.perSection}" aria-label="أسعار ${categoryTitle()} — ${h(section.supplier)}"><header class="ice-panel-head"><div class="ice-logo-lockup">${logo()}</div><div class="ice-title"><div class="ice-title-lockup">${data.category === 'chicken' ? `<svg class="ice-cone-art" viewBox="0 0 40 40" aria-hidden="true"><g fill="none" stroke="#555" stroke-width="1.3" stroke-linejoin="round"><path d="M23 7c10-4 17 8 10 15-4 4-9 3-12 0l-9 9c-1 5-8 5-8 1-5-1-3-7 1-7l10-10c-1-4 2-7 8-8z"/><path d="M18 12c4-4 10-3 12 2"/></g></svg>` : `<svg class="ice-cone-art" viewBox="0 0 32 42" aria-hidden="true"><g fill="none" stroke="#555" stroke-width="1.3" stroke-linejoin="round"><path d="M8 23h16L16 40zM8 23c-5-1-5-8 0-10-1-6 4-11 8-11s9 5 8 11c5 2 5 9 0 10M7 17h18M11 29l9 4M13 24l9 5M20 24l-9 5"/></g></svg>`}<div><h2>أسعار ${categoryTitle()}</h2></div></div><p><span>${h(section.supplier || 'اسم الشركة')}</span><small class="ice-price-heading ice-unit-note">${h(priceTitle)}<img src="assets/saudi-riyal.svg" alt="ريال سعودي"></small></p></div><div class="ice-numeric-heading"><span class="ice-barcode-heading">الباركود</span></div></header><div class="ice-price-list" role="table" aria-label="الصنف والسعر">${Array.from({length:data.perSection}, (_, index) => {
      const item = section.items[index];
      return item ? `<div class="ice-line" role="row" data-ice-code="${h(item.code)}"><div class="ice-name" role="cell"><span class="ice-name-text">${h(model.displayName(item.name))}${!commonUnit && item.unit ? `<span class="ice-row-unit">${h(item.unit)}</span>` : ''}</span><i class="ice-leader" aria-hidden="true"></i></div><div class="ice-price-value" role="cell" dir="ltr">${h(item.price)}</div>${barcodeMarkup(item)}</div>` : section.blank ? '<div class="ice-line is-blank"><div class="ice-name">اسم الصنف</div><div class="ice-price-value"></div><div class="ice-barcode-placeholder">الباركود</div></div>' : '<div class="ice-line is-empty" aria-hidden="true"></div>';
    }).join('')}</div><footer class="ice-panel-foot"><i aria-hidden="true"></i><strong>الجودة <b>◇</b> السعر <b>◇</b> الخدمة</strong><i aria-hidden="true"></i></footer></article></div>`;
  }
  function sheet(sections) {
    const page = document.createElement('div'); page.className = 'ice-sheet ice-sheet-with-barcodes ice-layout-' + data.layout + (data.mono ? ' ice-sheet-mono' : '');
    const g = geometry(); page.style.width = '210mm'; page.style.height = '297mm';
    for (const [key, value] of Object.entries({'--ice-columns':g.columns,'--ice-rows':g.rows,'--ice-slot-w':g.slotWidth+'mm','--ice-slot-h':g.slotHeight+'mm','--ice-frame-w':(g.slotWidth-10)+'mm','--ice-frame-h':(g.slotHeight-10)+'mm','--ice-barcode-w':g.barcodeWidth+'mm'})) page.style.setProperty(key,String(value));
    const marks = g.columns > 1 ? Array.from({length:g.columns-1},(_,i)=>(i+1)*g.slotWidth).flatMap(x=>['top','bottom'].map(side=>`<i class="ice-cut-mark is-${side}" style="left:${x}mm" aria-hidden="true"></i>`)) : Array.from({length:g.rows-1},(_,i)=>(i+1)*g.slotHeight).flatMap(y=>['left','right'].map(side=>`<i class="ice-cut-mark is-horizontal is-${side}" style="top:${y}mm" aria-hidden="true"></i>`));
    page.innerHTML = Array.from({length:sectionCount()}, (_, i) => sectionMarkup(sections[i])).join('') + marks.join('');
    return page;
  }
  function fitSheet(page) {
    const invalid = page.querySelector('[data-ice-barcode-error]');
    if (invalid) throw new Error(invalid.dataset.iceBarcodeError);
    for (const field of page.querySelectorAll('.ice-line:not(.is-blank) .ice-name, .ice-price-value:not(:empty)')) {
      const name = field.classList.contains('ice-name'), content = name ? field.querySelector('.ice-name-text') : field;
      if (!content) continue;
      const g = geometry(); let size = name ? g.nameSize : g.priceSize; const minimum = name ? g.nameMin : g.priceMin;
      const overflow = () => content.scrollWidth > field.clientWidth + 1 || (name ? content.scrollHeight > field.clientHeight : field.scrollHeight > field.clientHeight + 1);
      field.style.fontSize = size + 'mm';
      while (overflow() && size > minimum) { size = Math.max(minimum, size - .1); field.style.fontSize = size + 'mm'; }
      if (overflow()) throw new Error('النص أو السعر أطول من المساحة المتاحة. اختصر وصف الصنف رقم ' + field.closest('.ice-line').dataset.iceCode + '.');
    }
  }

  function syncButtons() {
    const disabled = busy || !loaded || (!selected().length && !blankTemplate()) || invalidPrices.size > 0 || invalidBarcodes.size > 0;
    for (const id of ['icePrint', 'iceDownload', 'iceTestPrint', 'iceSectionPrint']) el(id).disabled = disabled;
    for (const id of ['iceFile', 'iceReset', 'iceSelectVisible', 'iceDeselectVisible', 'iceSearch', 'iceSupplier', 'iceSectionChoice']) el(id).disabled = busy || !loaded;
    for (const field of el('iceEntryForm').querySelectorAll('input, button')) field.disabled = busy || !loaded;
    if (data.active) for (const id of ['printTop', 'downloadTop']) el(id).disabled = disabled;
  }
  function resize() {
    if (!data.active) return;
    const stage = root.querySelector('.ice-stage'), scale = Math.min(.9, Math.max(120, stage.clientWidth - (innerWidth < 760 ? 24 : 44)) / (210 * 96 / 25.4));
    el('icePreview').style.transform = `scale(${scale})`;
    el('icePaperFrame').style.width = 210 * 96 / 25.4 * scale + 'px'; el('icePaperFrame').style.height = 297 * 96 / 25.4 * scale + 'px';
  }
  function renderPreview() {
    const plan = currentPlan(); data.page = Math.max(0, Math.min(data.page, plan.pages.length - 1));
    const page = sheet(plan.pages[data.page] || []); el('icePreview').replaceChildren(page);
    try { if (data.active && loaded) fitSheet(page); } catch (error) { status(error.message, true); }
    el('icePlanSummary').textContent = `${plan.items} صنف محدد · ${plan.sections} قسم · ${plan.pages.length} ورقة A4`;
    el('icePageNumber').textContent = plan.pages.length ? `ورقة ${data.page + 1} من ${plan.pages.length}` : 'لا توجد أصناف محددة';
    el('icePrev').disabled = busy || data.page === 0; el('iceNext').disabled = busy || data.page >= plan.pages.length - 1;
    el('iceCapacityNote').textContent = `${sectionCount()} أقسام · حتى ${data.perSection * sectionCount()} صنفًا في الورقة. كل شركة داخل قسم مستقل.`;
    root.querySelector('.ice-intro p').textContent = geometry().description + ' — ورقة A4، مع حفظ نفس الأصناف والأسعار عند تبديل الفورمة.';
    root.querySelector('.ice-intro-badge').textContent = `A4 · ${sectionCount()} × ${geometry().slotWidth} mm`;
    el('iceBrandBadge').textContent = data.brand === 'karaz' ? 'كرز' : 'نزهة'; root.dataset.brand = data.brand;
    for (const b of root.querySelectorAll('[data-ice-brand]')) b.setAttribute('aria-pressed', String(b.dataset.iceBrand === data.brand));
    for (const b of root.querySelectorAll('[data-ice-lines]')) b.setAttribute('aria-pressed', String(Number(b.dataset.iceLines) === data.perSection));
    for (const b of root.querySelectorAll('[data-ice-output]')) b.setAttribute('aria-pressed', String((b.dataset.iceOutput === 'mono') === data.mono));
    const currentSections = plan.pages[data.page] || [];
    const choice = el('iceSectionChoice'), previousChoice = choice.value;
    choice.innerHTML = currentSections.map((section, index) => `<option value="${index}">القسم ${index + 1} — ${h(section.supplier)} (${section.items.length} أصناف)</option>`).join('');
    if ([...choice.options].some(option => option.value === previousChoice)) choice.value = previousChoice;
    for (const b of root.querySelectorAll('[data-ice-layout]')) b.setAttribute('aria-pressed', String(b.dataset.iceLayout === data.layout));
    resize(); syncButtons();
  }
  function renderRows() {
    const rows = visible();
    el('iceRows').innerHTML = rows.length ? rows.map(item => `<tr><td><input type="checkbox" data-ice-select="${h(item.code)}" aria-label="طباعة ${h(item.name)}" ${data.selected.has(item.code) ? 'checked' : ''}></td><td><strong>${h(item.name)}</strong><code>${h(item.code)}</code><small>${h(item.unit)}</small></td><td>${h(item.supplier)}</td><td><input class="ice-edit-price" data-ice-price="${h(item.code)}" aria-label="سعر ${h(item.name)}" value="${h(item.price)}" inputmode="decimal" dir="ltr" maxlength="12" ${invalidPrices.has(item.code) ? 'aria-invalid="true"' : ''}></td><td><input class="ice-barcode-field" data-ice-barcode="${h(item.code)}" aria-label="باركود ${h(item.name)}" value="${h(item.barcode || '')}" placeholder="${h(item.code)}" maxlength="40" dir="ltr" ${invalidBarcodes.has(item.code) ? 'aria-invalid="true"' : ''}><small>الباركود المستخدم: <bdi>${h(item.barcode || item.code)}</bdi></small></td></tr>`).join('') : '<tr><td colspan="5">لا توجد نتائج مطابقة.</td></tr>';
    el('iceVisibleCount').textContent = `${rows.length} صنف في نتائج البحث · ${selected().length} محدد للطباعة`;
  }
  function refreshSuppliers() {
    const suppliers = [...new Set(data.items.map(item => item.supplier))];
    if (!suppliers.includes(data.supplier)) data.supplier = '';
    el('iceSupplier').innerHTML = '<option value="">جميع الشركات</option>' + suppliers.map(s => `<option value="${h(s)}">${h(s)}</option>`).join('');
    el('iceSupplierOptions').innerHTML = suppliers.map(s => `<option value="${h(s)}"></option>`).join('');
    el('iceSupplier').value = data.supplier; el('iceSearch').value = data.query;
    el('iceSourceSummary').textContent = `${data.items.length} صنف · ${suppliers.length} شركات · ${data.source}`;
  }
  function refresh() { refreshSuppliers(); renderRows(); renderPreview(); }
  async function ensureData() {
    if (loaded) { refresh(); return; } if (loading) return loading;
    const request = ++loadId, category = data.category;
    status('جارٍ تحميل قائمة الأسعار…');
    loading = (async () => {
      let source = {items:[], version:'chilled-chicken-v1', source:'إدخال يدوي — الدجاج المبرد'};
      if (category === 'icecream') {
        const response = await fetch('assets/ice-cream-prices.json?v=20261208');
        if (!response.ok) throw new Error('تعذّر تحميل الأسعار. حدّث الصفحة وأعد المحاولة.');
        source = await response.json();
      }
      if (request !== loadId) return;
      seed = source.items.length ? model.validate(source.items) : []; seedVersion = source.version;
      data.items = seed.map(item => ({...item})); data.source = source.source; data.selected = new Set(data.items.map(item => item.code));
      try {
        const saved = JSON.parse(localStorage.getItem(storageKey()) || 'null');
        if (saved?.seedVersion === seedVersion) {
          data.items = saved.items.length ? model.validate(saved.items) : []; data.source = String(saved.source || source.source);
          const codes = new Set(data.items.map(item => item.code));
          if (Array.isArray(saved.selected)) data.selected = new Set(saved.selected.filter(code => codes.has(code)));
          if (!params.has('brand') && ['nozha', 'karaz'].includes(saved.brand)) data.brand = saved.brand;
          if (!params.has('rows') && [9, 10].includes(saved.perSection)) data.perSection = saved.perSection;
          if (!params.has('output') && typeof saved.mono === 'boolean') data.mono = saved.mono;
          if (!params.has('layout') && Object.hasOwn(model.layouts,saved.layout)) data.layout = saved.layout;
          data.supplier = String(saved.supplier || ''); data.query = String(saved.query || '');
        }
      } catch { /* A damaged local copy never replaces the validated source. */ data.items = seed.map(item => ({...item})); data.source = source.source; data.selected = new Set(seed.map(item => item.code)); }
      loaded = true; refresh(); status(data.items.length ? 'تم تحميل قائمة الأصناف وأسعار البيع.' : 'فورمة الدجاج المبرد جاهزة. أضف الأصناف يدويًا أو ارفع ملف أسعار الدجاج.');
    })().catch(error => { if (request === loadId) { status(error.message, true); syncButtons(); } }).finally(() => { if (request === loadId) loading = null; });
    return loading;
  }
  function leave() {
    if (!data.active) return;
    data.active = false; root.hidden = true; tab.setAttribute('aria-selected', 'false'); chickenTab.setAttribute('aria-selected', 'false'); document.body.classList.remove('ice-active');
    el('printRoot').replaceChildren(); printPrepared = false;
  }
  async function enter(category = 'icecream') {
    if (busy) return;
    if (category !== data.category) {
      save(); loadId++; loading = null; loaded = false; seed = null;
      data.category = category; data.items = []; data.selected = new Set(); data.source = ''; data.page = 0; data.supplier = ''; data.query = '';
      invalidPrices.clear(); invalidBarcodes.clear();
      for (const input of el('iceEntryForm').querySelectorAll('input')) input.value = input.id === 'iceNewUnit' ? 'حبة' : '';
      el('iceEntryStatus').textContent = 'لكل فورمة قائمة مستقلة. الأصناف وتعديلات الأسعار تُحفظ على هذا الجهاز.';
    }
    root.querySelector('.ice-intro h1').textContent = 'فورمة ' + categoryTitle() + ' — كرز ونزهة';
    root.querySelector('.ice-source-head h2').textContent = 'أصناف ' + categoryTitle() + ' وأسعارها';
    el('iceFile').setAttribute('aria-label', 'رفع ملف أسعار ' + categoryTitle());
    el('iceNewName').placeholder = category === 'chicken' ? 'مثال: دجاج مبرد 1200 جم' : 'مثال: آيس كريم فانيليا 120 مل';
    el('iceReset').textContent = category === 'chicken' ? 'إفراغ قائمة الدجاج المبرد' : 'استعادة أسعار الملف الأصلي';
    window.bundleStudio?.leave(); window.designStudio?.leave(); window.offerStudio.setMode(false);
    data.active = true; root.hidden = false; document.body.classList.add('ice-active');
    for (const id of ['pricesWorkspace', 'offersWorkspace', 'designsWorkspace', 'bundleWorkspace']) el(id).hidden = true;
    for (const id of ['pricesMode', 'offersMode', 'designsMode', 'bundleMode']) el(id).setAttribute('aria-selected', 'false');
    tab.setAttribute('aria-selected', String(category === 'icecream')); chickenTab.setAttribute('aria-selected', String(category === 'chicken')); updateUrl(); renderPreview(); await ensureData();
  }
  function prepare({test = false, section = null} = {}) {
    if (!loaded || invalidPrices.size || invalidBarcodes.size || (!selected().length && !blankTemplate())) { status(invalidPrices.size || invalidBarcodes.size ? 'صحّح الأسعار أو الباركود غير الصالح قبل الطباعة.' : 'حدد صنفًا واحدًا على الأقل.', true); return false; }
    const plan = currentPlan();
    if (section !== null && !plan.pages[data.page]?.[section]) { status('اختر قسمًا متاحًا للطباعة.', true); return false; }
    const pages = section !== null ? [[plan.pages[data.page][section]]] : test ? [plan.pages[data.page]] : plan.pages;
    const host = el('printRoot'); host.replaceChildren(...pages.map(sheet));
    const style = host.getAttribute('style');
    try {
      Object.assign(host.style, {display:'block', position:'fixed', left:'0', top:'0', zIndex:'-1', pointerEvents:'none'});
      for (const page of host.children) fitSheet(page);
    } catch (error) { host.replaceChildren(); status(error.message, true); printPrepared = false; return false; }
    finally { if (style === null) host.removeAttribute('style'); else host.setAttribute('style', style); }
    el('printSize').textContent = '@page { size: 210mm 297mm; margin: 0; }'; printPrepared = true; return true;
  }
  async function output({forPrint = false, test = false, section = null} = {}) {
    if (busy) return; busy = true; syncButtons();
    const host = el('printRoot'), oldStyle = host.getAttribute('style'), nav = [...document.querySelectorAll('.mode-navigation button, [data-language]')].map(b => [b, b.disabled]);
    const oldInert = root.inert; let prepared = false;
    try {
      await document.fonts.ready; if (!prepare({test, section})) return; prepared = true;
      root.inert = true; for (const [b] of nav) b.disabled = true;
      status('جارٍ تجهيز ملف الطباعة…'); await window.StudioAssets.pdf();
      Object.assign(host.style, {display:'block', position:'fixed', left:'0', top:'0', zIndex:'-1', pointerEvents:'none'});
      const pages = [...host.children], g = geometry();
      await Promise.all([...host.querySelectorAll('svg image, .ice-price-heading img')].map(async img => {
        const attribute = img.tagName.toLowerCase() === 'img' ? 'src' : 'href', url = img.getAttribute(attribute);
        if (url && !url.startsWith('data:')) img.setAttribute(attribute, await pdfAssetDataUrl(url));
      }));
      const pdf = new window.jspdf.jsPDF({unit:'mm', format:[210,297], orientation:'portrait', compress:true});
      // Keep repeated exports independent of stylesheet requests in canvas iframes.
      const exportCss = [...document.styleSheets].flatMap(style => {
        try { return [...style.cssRules].map(rule => rule.cssText); }
        catch { return []; }
      }).join('\n');
      pdf.viewerPreferences?.({PrintScaling:'None', PickTrayByPDFSize:true});
      pdf.setProperties({title:`أسعار ${categoryTitle()} — ${data.brand === 'karaz' ? 'كرز' : 'نزهة'}`, creator:'PriceDesk Studio'});
      for (let i = 0; i < pages.length; i++) {
        const page = pages[i]; host.replaceChildren(page);
        if (i) pdf.addPage([210,297], 'portrait');
        status(`تجهيز الورقة ${i + 1} من ${pages.length}…`);
        const slots = [...page.querySelectorAll('.ice-panel-slot')];
        for (let j = 0; j < slots.length; j++) {
          const slot = slots[j]; if (!slot.querySelector('.ice-panel')) continue;
          const style = slot.getAttribute('style');
          try {
            Object.assign(slot.style, {position:'absolute', left:'0', top:'0', width:g.slotWidth+'mm', height:g.slotHeight+'mm'});
            const canvas = await window.html2canvas(slot, {scale:300/96, backgroundColor:'#fff', useCORS:true, logging:false, scrollX:0, scrollY:0,
              ignoreElements:e => e.parentElement === document.body && e.id !== 'printRoot', windowWidth:Math.max(document.documentElement.clientWidth,794), windowHeight:Math.max(document.documentElement.clientHeight,1123),
              async onclone(clone) {
                const styles = clone.createElement('style'); styles.textContent = exportCss; clone.head.append(styles);
                const exportRoot = clone.getElementById('printRoot'); exportRoot.style.zIndex = '0';
                exportRoot.querySelectorAll('.ice-sheet-mono').forEach(s => s.style.filter = 'none');
                await clone.fonts.ready;
              }
            });
            if (!canvas.width || !canvas.height) throw new Error('تعذّر تجهيز صورة قسم الأسعار.');
            if (data.mono) grayscaleCanvas(canvas);
            pdf.addImage(canvas.toDataURL('image/jpeg', .98), 'JPEG', (g.columns - 1 - (j % g.columns)) * g.slotWidth, Math.floor(j / g.columns) * g.slotHeight, g.slotWidth, g.slotHeight, undefined, 'FAST'); canvas.width = canvas.height = 1;
          } finally { if (style === null) slot.removeAttribute('style'); else slot.setAttribute('style', style); }
        }
        pdf.setDrawColor(110); pdf.setLineWidth(.15);
        for (let c = 1; c < g.columns; c++) { const x = c * g.slotWidth; pdf.line(x,1,x,4); pdf.line(x,293,x,296); }
        for (let r = 1; r < g.rows; r++) { const y = r * g.slotHeight; pdf.line(1,y,4,y); pdf.line(206,y,209,y); }
      }
      const filename = `${data.category === 'chicken' ? 'Chilled_Chicken' : 'Ice_Cream'}_${data.layout}_${data.brand}_A4_${sectionCount()}x${data.perSection}${section !== null ? '_Single_Section' : test ? '_Single_Page' : ''}_${data.mono ? 'BW' : 'Color'}.pdf`;
      if (forPrint) { showPricePrintPreview(pdf.output('blob'), filename, pages); status('نسخة الطباعة جاهزة. اختر A4 والحجم الفعلي 100%.'); }
      else { await pdf.save(filename, {returnPromise:true}); status(`تم تنزيل ${pages.length} ورقة A4 جاهزة للطباعة.`); }
    } catch (error) { status(error.message || 'تعذّر تجهيز ملف الطباعة. أعد المحاولة.', true); }
    finally {
      host.replaceChildren(); printPrepared = false; if (oldStyle === null) host.removeAttribute('style'); else host.setAttribute('style', oldStyle);
      root.inert = oldInert; for (const [b, disabled] of nav) b.disabled = disabled;
      busy = false; syncButtons(); if (prepared) { el('icePrev').disabled = data.page === 0; el('iceNext').disabled = data.page >= currentPlan().pages.length - 1; }
    }
  }
  tab.addEventListener('click', () => enter('icecream'));
  chickenTab.addEventListener('click', () => enter('chicken'));
  for (const id of ['pricesMode','offersMode','designsMode','bundleMode']) el(id).addEventListener('click', leave, true);
  document.addEventListener('pricing:mode', () => { if (data.active) leave(); });
  for (const b of root.querySelectorAll('[data-ice-brand]')) b.addEventListener('click', () => { data.brand = b.dataset.iceBrand; status(''); updateUrl(); save(); renderPreview(); });
  for (const b of root.querySelectorAll('[data-ice-lines]')) b.addEventListener('click', () => { data.perSection = Number(b.dataset.iceLines); data.page = 0; status(''); updateUrl(); save(); renderPreview(); });
  for (const b of root.querySelectorAll('[data-ice-output]')) b.addEventListener('click', () => { data.mono = b.dataset.iceOutput === 'mono'; status(''); updateUrl(); save(); renderPreview(); });
  for (const b of root.querySelectorAll('[data-ice-layout]')) b.addEventListener('click', () => { data.layout = b.dataset.iceLayout; data.page = 0; status(''); updateUrl(); save(); renderPreview(); });
  el('iceSearch').addEventListener('input', () => { data.query = el('iceSearch').value; data.page = 0; renderRows(); renderPreview(); save(); });
  el('iceEntryForm').addEventListener('submit', event => {
    event.preventDefault(); if (busy || !loaded) return;
    try {
      const items = model.append(data.items, {name:el('iceNewName').value, price:el('iceNewPrice').value, supplier:el('iceNewSupplier').value, unit:el('iceNewUnit').value, code:el('iceNewCode').value, barcode:el('iceNewBarcode').value}, String(Date.now()).slice(-10) + String(Math.floor(Math.random() * 100)).padStart(2, '0'));
      const item = items[items.length - 1]; barcodeSpec(item); data.items = items; data.selected.add(item.code);
      data.supplier = item.supplier; data.query = '';
      data.page = currentPlan().pages.findIndex(page => page.some(section => section.items.some(row => row.code === item.code)));
      for (const id of ['iceNewName', 'iceNewPrice', 'iceNewCode', 'iceNewBarcode']) el(id).value = '';
      el('iceEntryStatus').textContent = `تمت إضافة «${item.name}» بسعر ${item.price}. الصنف محدد للطباعة ومحفوظ على هذا الجهاز.`;
      el('iceEntryStatus').classList.remove('is-error'); refresh(); save(); status('تمت إضافة الصنف إلى القائمة ومعاينة الطباعة.'); el('iceNewName').focus();
    } catch (error) { el('iceEntryStatus').textContent = error.message; el('iceEntryStatus').classList.add('is-error'); }
  });
  el('iceSupplier').addEventListener('change', () => { data.supplier = el('iceSupplier').value; data.page = 0; renderRows(); renderPreview(); save(); });
  el('icePrev').onclick = () => { data.page--; renderPreview(); }; el('iceNext').onclick = () => { data.page++; renderPreview(); };
  for (const [id, select] of [['iceSelectVisible',true],['iceDeselectVisible',false]]) el(id).onclick = () => { for (const item of visible()) { if (select) data.selected.add(item.code); else data.selected.delete(item.code); } data.page = 0; renderRows(); renderPreview(); save(); };
  el('iceRows').addEventListener('change', event => {
    const field = event.target;
    if (field.dataset.iceBarcode) {
      const index = data.items.findIndex(item => item.code === field.dataset.iceBarcode); if (index < 0) return;
      try {
        const item = model.validate([{...data.items[index], barcode:field.value}])[0]; barcodeSpec(item);
        data.items[index] = item; field.value = item.barcode || ''; field.removeAttribute('aria-invalid'); invalidBarcodes.delete(item.code);
        const caption = field.closest('td').querySelector('bdi'); if (caption) caption.textContent = item.barcode || item.code;
        renderPreview(); save(); status('تم حفظ الباركود لهذه القائمة على هذا الجهاز.');
      } catch (error) { field.setAttribute('aria-invalid', 'true'); invalidBarcodes.add(field.dataset.iceBarcode); status(error.message, true); syncButtons(); }
    }
    else if (field.dataset.iceSelect) { if (field.checked) data.selected.add(field.dataset.iceSelect); else data.selected.delete(field.dataset.iceSelect); data.page = 0; renderRows(); renderPreview(); save(); }
    else if (field.dataset.icePrice) {
      const item = data.items.find(item => item.code === field.dataset.icePrice); if (!item) return;
      try { item.price = model.money(field.value); field.value = item.price; field.removeAttribute('aria-invalid'); invalidPrices.delete(item.code); status('تم حفظ السعر لهذه القائمة على هذا الجهاز.'); renderPreview(); save(); }
      catch (error) { field.setAttribute('aria-invalid','true'); invalidPrices.add(item.code); status(error.message, true); syncButtons(); }
    }
  });
  el('iceRows').addEventListener('input', event => {
    if (event.target.dataset.iceBarcode) event.target.dispatchEvent(new Event('change', {bubbles:true}));
  });
  el('iceFile').addEventListener('change', async () => {
    const file = el('iceFile').files[0]; if (!file || busy) return;
    busy = true; syncButtons(); status('جارٍ قراءة جميع أوراق ملف الأسعار…');
    try {
      if (file.size > 20 * 1024 * 1024) throw new Error('حجم الملف أكبر من ٢٠ ميجابايت.');
      const workbook = await window.OfferWorkbook.read(await file.arrayBuffer(), file.name);
      const items = await model.fromWorkbook(workbook, window.PriceImportData.detect);
      // Replace the list only after every recognized worksheet has validated.
      data.items = items; data.selected = new Set(items.map(item => item.code)); data.source = file.name; data.supplier = ''; data.query = ''; data.page = 0; invalidPrices.clear(); invalidBarcodes.clear(); loaded = true;
      refresh(); save(); status(`تم تحميل ${items.length} صنفًا من جميع أوراق الملف.`);
    } catch (error) { status(error.message || 'تعذّر قراءة ملف الأسعار.', true); }
    finally { el('iceFile').value = ''; busy = false; syncButtons(); }
  });
  el('iceReset').onclick = () => {
    if (!seed || !confirm(data.category === 'chicken' ? 'هل تريد حذف أصناف الدجاج المبرد المحفوظة على هذا الجهاز؟' : 'هل تريد إلغاء تعديلات هذه القائمة والعودة إلى أسعار الملف الأصلي؟')) return;
    data.items = seed.map(item => ({...item})); data.selected = new Set(seed.map(item => item.code)); data.source = data.category === 'chicken' ? 'إدخال يدوي — الدجاج المبرد' : 'الامل.xlsx'; data.supplier = ''; data.query = ''; data.page = 0; invalidPrices.clear(); invalidBarcodes.clear(); refresh(); save(); status(data.category === 'chicken' ? 'قائمة الدجاج المبرد فارغة وجاهزة للإدخال.' : 'تمت استعادة أسعار الملف الأصلي.');
  };
  el('iceSectionPrint').onclick = () => output({forPrint:true, section:Number(el('iceSectionChoice').value)});
  el('iceTestPrint').onclick = () => output({forPrint:true, test:true}); el('icePrint').onclick = () => output({forPrint:true}); el('iceDownload').onclick = () => output();
  for (const [id, forPrint] of [['printTop',true],['downloadTop',false]]) el(id).addEventListener('click', event => { if (data.active) { event.preventDefault(); event.stopImmediatePropagation(); output({forPrint, test:forPrint}); } }, true);
  window.addEventListener('resize', resize); document.fonts.ready.then(() => { if (data.active && loaded) renderPreview(); });
  for (const button of document.querySelectorAll('[data-language]')) button.addEventListener('click', () => { if (data.active) { root.dir = 'rtl'; renderPreview(); } });
  window.iceCreamStudio = {get active() { return data.active; }, syncButtons, leave, preparePrint:() => prepare({test:true})};
  renderPreview(); if (['icecream','chicken'].includes(params.get('view'))) enter(params.get('view'));
})();
