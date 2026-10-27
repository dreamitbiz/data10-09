/* 품질 업무 프로세스·신입 교육 — 화면
   계산은 js/logic.js(QWLogic), 저장은 js/store.js, AI 연결은 js/ai-endpoint.js·ai-panel.js.
   뼈대(사이드 메뉴·가져오기·열 연결·AI 패널·내보내기)는 같은 과정의 data10-11 에서 가져왔습니다. */
(function () {
  'use strict';
  var L = window.QWLogic, S = window.QWStore, AIP = window.AIPanel;
  /* 판 맞추기 — 브라우저가 옛 logic.js 와 새 app.js 를 섞어 쓰면(Pages 캐시) 버튼과 결과가 어긋날 수 있어, 섞였으면 계산하지 않고 새로고침을 안내합니다.
     판은 scripts/bump-version.mjs 로 index.html(?v=) · logic.js 와 함께 올립니다. */
  var APP_VERSION = '2026-10-27.1';
  if (!L || L.VERSION !== APP_VERSION) {
    var m0 = document.getElementById('main') || document.body;
    m0.innerHTML = '<section class="card" id="versionMismatch"><h1>새 판이 나왔습니다 — 새로고침(Ctrl+F5)해 주세요</h1><p class="alert warn">이 브라우저가 옛 파일과 새 파일을 섞어 불러왔습니다(js/logic.js ' +
      (L && L.VERSION ? L.VERSION : '옛 판') + ' · 화면 ' + APP_VERSION + '). 이대로 계산하면 버튼과 결과가 어긋날 수 있어 멈췄습니다.</p>' +
      '<p>Windows 는 <b>Ctrl+F5</b>, Mac 은 <b>Cmd+Shift+R</b> 을 한 번 눌러 주세요. 쌓아 둔 자료는 지워지지 않습니다.</p></section>';
    return;
  }
  (function () { var ft = document.querySelector('.site-footer .inner') || document.querySelector('.site-footer'); if (!ft) return; var s = document.createElement('span'); s.className = 'ver'; s.textContent = ' · 판 ' + APP_VERSION; ft.appendChild(s); })();
  var db = S.loadDb();
  var ui = { pend: { task: null, doc: null }, errors: [], cat: '', onlyCore: false, docTab: 'map', allTasks: false, kindFilter: '', flowTask: '', eduTask: '', aiFlowAnswer: '', aiFlowParsed: null, aiLessonAnswer: '', editDoc: null };
  var main = document.getElementById('main');
  function today() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }

  /* ── 작은 도구 ───────────────────────────── */
  function h(tag, attrs) {
    var e = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (v == null || v === false) return;
      if (k === 'class') e.className = v;
      else if (k.slice(0, 2) === 'on' && typeof v === 'function') e.addEventListener(k.slice(2), v);
      else if (v === true) e.setAttribute(k, '');
      else e.setAttribute(k, v);
    });
    for (var i = 2; i < arguments.length; i++) add(e, arguments[i]);
    return e;
  }
  function add(e, c) {
    if (c == null || c === false) return;
    if (Array.isArray(c)) { c.forEach(function (x) { add(e, x); }); return; }
    e.appendChild(typeof c === 'object' ? c : document.createTextNode(String(c)));
  }
  function fld(label, control, hint) {
    return h('label', { class: 'field' }, h('span', null, label), control, hint ? h('small', { class: 'hint' }, hint) : null);
  }
  var toastTimer = null;
  function toast(msg, err) {
    var t = document.getElementById('toast');
    t.textContent = msg; t.className = 'toast' + (err ? ' error' : ''); t.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.hidden = true; }, 3500);
  }
  function save() {
    var ok = S.saveDb(db);
    document.getElementById('storeNote').textContent = ok ? '이 브라우저에 저장됨 · ' + S.sizeKb() + 'KB' : '저장 안 됨(브라우저 저장소가 막혔거나 가득 참) — 설정에서 JSON 백업을 받아 두세요';
    return ok;
  }
  function download(name, blob) {
    var a = h('a', { href: URL.createObjectURL(blob), download: name });
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  function copyText(t) {
    function fallback() { var ta = h('textarea'); ta.value = t; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); toast('복사했습니다.'); } catch (e) { toast('복사하지 못했습니다. 직접 선택해 복사해 주세요.', true); } ta.remove(); }
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(t).then(function () { toast('복사했습니다.'); }, fallback); else fallback();
  }
  function pageHead(stage, title, lead, right) {
    return h('div', { class: 'page-head' }, h('div', { class: 'titles' }, h('div', { class: 'stage' }, stage), h('h1', null, title), lead ? h('p', { class: 'lead' }, lead) : null), right || null);
  }
  function tile(k, v, sub, cls) { return h('div', { class: 'tile' }, h('div', { class: 'k' }, k), h('div', { class: 'v' + (cls ? ' ' + cls : '') }, v), sub ? h('div', { class: 'note' }, sub) : null); }
  function table(head, rows, opts) {
    opts = opts || {};
    var t = h('table', { class: 'list' + (opts.cls ? ' ' + opts.cls : '') });
    var tr = h('tr');
    head.forEach(function (x, i) { tr.appendChild(h('th', { class: opts.num && opts.num[i] ? 'num' : null, scope: 'col' }, x)); });
    t.appendChild(h('thead', null, tr));
    var tb = h('tbody');
    rows.forEach(function (r) {
      var row = h('tr', { class: r.cls || null });
      (r.cells || r).forEach(function (x, i) { row.appendChild(h('td', { class: ((opts.num && opts.num[i] ? 'num' : '') + (r.tdCls && r.tdCls[i] ? ' ' + r.tdCls[i] : '')) || null }, x)); });
      tb.appendChild(row);
    });
    t.appendChild(tb);
    return h('div', { class: 'table-wrap' }, t);
  }
  function emptyNotice(what) {
    return h('section', { class: 'card empty' },
      h('p', null, what || '아직 가져온 업무 목록이 없습니다.'),
      h('p', null, '업무 목록 엑셀을 가져오거나, 가상 샘플(업무 52 · 문서 24 · 흐름도 3)로 먼저 둘러봐 주세요.'),
      h('div', { class: 'btn-row', style: 'justify-content:center' },
        h('a', { class: 'btn btn-primary', href: '#/import' }, '업무 목록 가져오기로'),
        h('button', { type: 'button', class: 'btn', onclick: loadSample }, '샘플로 시작')));
  }
  function kindTag(k) { return k ? h('span', { class: 'tag kind-' + ({ '정형': 'formal', '비정형': 'informal', '형식': 'form' })[k] }, k) : h('span', { class: 'tag' }, '종류 미정'); }
  function diffTag(d) { return h('span', { class: 'tag diff-' + (d || 2) }, L.DIFF_LABEL[d || 2]); }
  function taskById(id) { return db.tasks.filter(function (t) { return t.id === id; })[0]; }
  function docById(id) { return db.docs.filter(function (d) { return d.id === id; })[0]; }
  function coreTasks() { return db.core.map(taskById).filter(Boolean); }
  function settings() { return L.cleanSettings(db.settings); }
  /* 한 덩어리만 인쇄 — 그 카드에 print-on 을 달고 body[data-print] 로 나머지를 숨깁니다 */
  function printSection(el) {
    document.querySelectorAll('.print-on').forEach(function (x) { x.classList.remove('print-on'); });
    el.classList.add('print-on'); document.body.setAttribute('data-print', '1');
    function done() { document.body.removeAttribute('data-print'); el.classList.remove('print-on'); window.removeEventListener('afterprint', done); }
    window.addEventListener('afterprint', done);
    window.print();
    setTimeout(done, 1500);
  }

  /* ── 엑셀 읽기 · 열 연결 (업무 목록 · 문서 목록 공용) ─────── */
  var KIND = {
    task: { fields: L.TASK_FIELDS, label: '업무 목록', parse: function (aoa, ov) { return L.parseTaskSheet(aoa, { overrides: ov }); }, count: function (r) { return r.tasks.length; } },
    doc: { fields: L.DOC_FIELDS, label: '문서 목록', parse: function (aoa, ov) { return L.parseDocSheet(aoa, { overrides: ov }); }, count: function (r) { return r.docs.length; } }
  };
  function readFile(file, kind) {
    return new Promise(function (resolve, reject) {
      var fr = new FileReader();
      fr.onload = function () {
        try { resolve(prepare(file.name, XLSX.read(new Uint8Array(fr.result), { type: 'array', cellDates: true }), kind)); }
        catch (e) { reject(new Error(file.name + ': 엑셀로 읽지 못했습니다(' + e.message + ')')); }
      };
      fr.onerror = function () { reject(new Error(file.name + ': 파일을 읽지 못했습니다.')); };
      fr.readAsArrayBuffer(file);
    });
  }
  function prepare(name, wb, kind) {
    var sheets = wb.SheetNames.map(function (n) { return { name: n, aoa: XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: true, defval: null }) }; });
    var pick = L.pickSheet(sheets, KIND[kind].fields) || sheets[0];
    var item = { kind: kind, fileName: name, sheets: sheets, sheet: pick ? pick.name : '', overrides: {} };
    reparse(item);
    return item;
  }
  function reparse(item) {
    var sh = item.sheets.filter(function (s) { return s.name === item.sheet; })[0];
    item.aoa = sh ? sh.aoa : [];
    item.result = KIND[item.kind].parse(item.aoa, item.overrides);
  }
  function handleFile(list, kind) {
    var f = Array.prototype.filter.call(list || [], function (x) { return /\.(xlsx|xlsm|xls|csv)$/i.test(x.name) && !/^~\$/.test(x.name); })[0];
    if (!f) { toast('엑셀 파일(.xlsx·.xls·.csv)을 골라 주세요.', true); return; }
    readFile(f, kind).then(function (it) { ui.pend[kind] = it; render(); toast(f.name + ' 을(를) 읽었습니다. 아래에서 열 연결을 확인한 뒤 반영해 주세요.'); },
      function (e) { toast(e.message, true); });
  }
  function commitTasks(it) {
    var r = it.result, m = L.mergeTasks(db, r.tasks);
    db.tasks = m.tasks; db.core = m.core; db.links = m.links;
    if (db.docs.length) db.links = L.autoLink(db.tasks, db.docs, db.links).links;
    if (!db.core.length) db.core = L.recommendCore(L.scoreTasks(db.tasks, db.settings), settings().coreTarget);
    db.sample = false;
    db.files.push({ name: it.fileName, kind: '업무 목록', rows: r.tasks.length, at: today() });
    ui.pend.task = null; save();
    toast('업무 ' + r.tasks.length + '개 반영 — 새 업무 ' + m.stat.added + ' · 이어 쓴 업무 ' + m.stat.kept + (m.stat.removed ? ' · 목록에서 빠져 지운 업무 ' + m.stat.removed : '') + (m.stat.keptForFlow ? ' · 흐름도가 있어 남긴 업무 ' + m.stat.keptForFlow : ''));
    render();
  }
  function commitDocs(it) {
    var m = L.mergeDocs(db.docs, it.result.docs);
    db.docs = m.docs;
    var al = L.autoLink(db.tasks, db.docs, db.links); db.links = al.links;
    db.sample = false;
    db.files.push({ name: it.fileName, kind: '문서 목록', rows: it.result.docs.length, at: today() });
    ui.pend.doc = null; save();
    toast('문서 ' + it.result.docs.length + '개 반영 — 새 문서 ' + m.stat.added + ' · 고친 문서 ' + m.stat.updated + ' · 업무 목록의 관련 문서 칸으로 연결 ' + al.added + '건');
    render();
  }
  function roundTrip(aoa, name) {
    var wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(aoa), name);
    var back = XLSX.read(XLSX.write(wb, { bookType: 'xlsx', type: 'array' }), { type: 'array', cellDates: true });
    return XLSX.utils.sheet_to_json(back.Sheets[back.SheetNames[0]], { header: 1, raw: true, defval: null });
  }
  function loadSample() {
    if (db.tasks.length && !db.sample && !confirm('지금 데이터를 지우고 가상 샘플(업무 52 · 문서 24 · 흐름도 3)을 불러올까요? 먼저 설정에서 JSON 백업을 받아 두면 안전합니다.')) return;
    // 앱이 실제 파일을 읽을 때와 같은 길로 — 엑셀 통합문서로 만들었다가 다시 읽습니다
    db = window.QWSample.buildDb(L, { taskAoa: roundTrip(window.QWSample.taskAoa(), '업무 목록'), docAoa: roundTrip(window.QWSample.docAoa(), '문서 목록') });
    ui.pend = { task: null, doc: null }; ui.flowTask = ''; ui.eduTask = '';
    save(); toast('가상 샘플을 불러왔습니다.');
    if (location.hash === '#/core') render(); else location.hash = '#/core';
  }
  function pendingCard(it) {
    var r = it.result, det = r.det, K = KIND[it.kind];
    var sheetSel = h('select', { 'aria-label': '시트' });
    it.sheets.forEach(function (s) { var o = h('option', { value: s.name }, s.name); if (s.name === it.sheet) o.selected = true; sheetSel.appendChild(o); });
    sheetSel.addEventListener('change', function () { it.sheet = sheetSel.value; it.overrides = {}; reparse(it); render(); });
    var hdr = det.headerRow >= 0 ? (it.aoa[det.headerRow] || []) : (it.aoa[0] || []);
    var ex = it.aoa[(det.headerRow >= 0 ? det.headerRow : 0) + 1] || [];
    var mapGrid = h('div', { class: 'map-grid' });
    K.fields.forEach(function (f) {
      var sel = h('select', { 'aria-label': f.label + ' 열' });
      sel.appendChild(h('option', { value: '-1' }, '(이 파일에는 없음)'));
      hdr.forEach(function (t, i) {
        var o = h('option', { value: String(i) }, L.colName(i) + ' · ' + (t == null || t === '' ? '(빈 머리)' : t));
        if (det.map[f.id] === i) o.selected = true;
        sel.appendChild(o);
      });
      sel.addEventListener('change', function () { it.overrides[f.id] = Number(sel.value); reparse(it); render(); });
      var col = det.map[f.id], exv = col == null ? '' : ex[col];
      if (exv instanceof Date) exv = L.toISO(exv);
      mapGrid.appendChild(h('div', { class: 'map-row' + (f.req && col == null ? ' missing' : '') },
        h('span', { class: 'col' }, f.label, f.req ? h('span', { class: 'req' }, ' 필수') : null), sel,
        h('span', { class: 'ex' }, col == null ? '연결 안 됨' : '예: ' + (exv == null || exv === '' ? '(빈칸)' : String(exv)))));
    });
    var list = it.kind === 'task' ? r.tasks : r.docs;
    var preview = it.kind === 'task'
      ? table(['구분', '업무명', '주기', '소요 시간', '직책', '관련 문서'], list.slice(0, 6).map(function (t) { return [t.category, t.name, t.cycle, t.hours, t.role, t.docsText]; }))
      : table(['문서번호', '문서명', '종류', '버전', '개정일', '담당'], list.slice(0, 6).map(function (d) { return [d.code, d.name, d.kind || '(미정)', d.version, d.revised, d.owner]; }));
    var ready = !det.missing.length && det.headerRow >= 0 && list.length;
    return h('section', { class: 'card' }, h('h2', null, '열 연결 확인 — ' + it.fileName),
      h('div', { class: 'form-grid' },
        fld('시트', sheetSel, it.sheets.length > 1 ? K.label + ' 시트를 자동으로 골랐습니다.' : null),
        h('div', { class: 'field span2' }, h('span', null, '읽은 결과'),
          h('div', null, det.headerRow < 0 ? '머리행을 못 찾음' : '머리행 ' + (det.headerRow + 1) + '행 · ' + K.label.replace(' 목록', '') + ' ' + list.length + '개 · 건너뛴 행 ' + r.skipped))),
      det.warnings.map(function (w) { return h('p', { class: 'alert warn' }, w); }),
      h('h3', null, '열 연결'), mapGrid,
      r.warnings.length ? h('details', { class: 'warn-list', open: r.warnings.length < 6 ? true : null }, h('summary', null, '행 점검 알림 ' + r.warnings.length + '건'), h('ul', null, r.warnings.map(function (w) { return h('li', null, w); }))) : null,
      list.length ? [h('h3', null, '앞부분 미리 보기'), preview] : null,
      h('div', { class: 'btn-row', style: 'margin-top:12px' },
        h('button', { type: 'button', class: 'btn btn-primary', disabled: !ready, onclick: function () { if (it.kind === 'task') commitTasks(it); else commitDocs(it); } }, K.label + ' ' + list.length + '개 반영'),
        h('button', { type: 'button', class: 'btn', onclick: function () { ui.pend[it.kind] = null; render(); } }, '취소')));
  }
  function dropZone(kind, label, note) {
    var input = h('input', { type: 'file', accept: '.xlsx,.xlsm,.xls,.csv' });
    input.addEventListener('change', function () { handleFile(input.files, kind); input.value = ''; });
    var drop = h('div', { class: 'drop' }, h('label', { class: 'btn btn-primary' }, input, label), h('span', { class: 'note' }, note));
    drop.addEventListener('dragover', function (e) { e.preventDefault(); drop.classList.add('over'); });
    drop.addEventListener('dragleave', function () { drop.classList.remove('over'); });
    drop.addEventListener('drop', function (e) { e.preventDefault(); drop.classList.remove('over'); handleFile(e.dataTransfer.files, kind); });
    return drop;
  }

  /* ── 0 가져오기 ─────────────────────────── */
  function pageImport() {
    var out = [pageHead('준비', '업무 목록 · 문서 목록 가져오기', '팀에서 정리해 둔 품질 업무 엑셀(업무명 · 주기 · 소요 시간 · 직책)과 문서 목록을 그대로 넣어 주세요. 제목 줄 아래의 머리행을 알아서 찾습니다.'),
      h('section', { class: 'card' }, h('h2', null, '일하는 순서'),
        h('ol', { class: 'steps' },
          h('li', null, h('strong', null, '업무 목록 가져오기'), ' — 52가지 업무 엑셀(필수: 업무명 · 주기 · 소요 시간 · 직책, 있으면: 구분 · 관련 문서)'),
          h('li', null, h('a', { href: '#/core' }, '① 핵심 업무 선정'), ' — 빈도×소요 시간 · 신입 관련성 · 고객 영향으로 점수를 매겨 10~15개 고르기'),
          h('li', null, h('a', { href: '#/docs' }, '② 문서 맵'), ' — 문서 목록(정형 · 비정형 · 형식)을 등록하고 업무와 잇기, 누락 · 고아 문서 · 오래된 버전 확인'),
          h('li', null, h('a', { href: '#/flow' }, '③ 업무 흐름도'), ' — 핵심 업무마다 단계 표를 적으면 직책별 칸으로 나뉜 흐름도가 그려짐(절차서 문단을 AI 로 표로 바꾸기 가능)'),
          h('li', null, h('a', { href: '#/edu' }, '④ 신입 교육'), ' — 주차별 커리큘럼과 업무마다 「교육 한 장」(목적 · 흐름도 · 핵심 포인트 · 자주 하는 실수 · 확인 퀴즈 3문항)')),
        h('div', { class: 'btn-row' },
          h('button', { type: 'button', class: 'btn btn-primary', onclick: loadSample }, '샘플로 시작(가상 업무 52 · 문서 24 · 흐름도 3)'),
          h('a', { class: 'btn', href: 'samples/' + encodeURIComponent('품질경영팀_업무목록_가상예시.xlsx'), download: '' }, '샘플 업무 목록 엑셀'),
          h('a', { class: 'btn', href: 'samples/' + encodeURIComponent('품질문서_목록_가상예시.xlsx'), download: '' }, '샘플 문서 목록 엑셀'))),
      h('section', { class: 'card' }, h('h2', null, '1. 업무 목록 엑셀'),
        dropZone('task', '업무 목록 엑셀 고르기', '또는 파일을 여기로 끌어다 놓아 주세요.'),
        h('ul', { class: 'note' },
          h('li', null, '열 이름이 조금 달라도(「업무 항목」「빈도」「공수」「담당자」 등) 찾습니다. 못 찾은 열은 아래 「열 연결」에서 골라 주세요.'),
          h('li', null, '주기는 「매일 · 주 1회 · 월 2~3회 · 분기 · 반기 · 연 1회 · 수시」, 소요 시간은 「30분 · 2시간 · 1시간 30분 · 1일」처럼 적힌 그대로 읽습니다. 수시 업무를 1년에 몇 번으로 칠지는 설정에서 바꿉니다.'),
          h('li', null, '「구분」이 묶음 첫 줄에만 있어도(병합 셀) 아래 줄에 이어 씁니다. 같은 업무명이 두 번 있으면 첫 줄만 씁니다.'),
          h('li', null, '다시 가져와도 업무명이 같으면 핵심 업무 선택 · 점수 · 흐름도 · 교육 한 장이 그대로 이어집니다.'),
          h('li', null, '파일은 서버로 보내지 않고 이 브라우저 안에서만 읽습니다.'))),
      ui.pend.task ? pendingCard(ui.pend.task) : null,
      h('section', { class: 'card' }, h('h2', null, '2. 문서 목록 엑셀 (선택 — ② 문서 맵 화면에서 직접 넣어도 됩니다)'),
        dropZone('doc', '문서 목록 엑셀 고르기', '문서번호 · 문서명(필수) · 종류 · 버전 · 개정일 · 담당'),
        h('p', { class: 'note' }, '종류 칸이 없거나 비어 있으면 이름으로 짐작합니다(매뉴얼 · 절차서 → 정형, Flow Chart · 관리계획서 · PFMEA · 검사기준서 → 형식, PPT · 교육자료 · 지침서 → 비정형). 반영하면 업무 목록의 「관련 문서」 칸으로 업무와 자동으로 잇습니다.')),
      ui.pend.doc ? pendingCard(ui.pend.doc) : null];

    var flows = Object.keys(db.flows).filter(function (k) { return db.flows[k].steps.length; }).length;
    out.push(h('section', { class: 'card' }, h('h2', null, '쌓인 데이터'),
      db.tasks.length || db.docs.length ? h('div', null,
        h('div', { class: 'tiles' }, tile('업무', db.tasks.length + '개', '직책 ' + uniqCount(db.tasks.map(function (t) { return t.role; })) + '종'),
          tile('핵심 업무', db.core.length + '개', L.coreStatus(db.core, db.settings).ok ? '목표 범위 안' : '목표 ' + settings().coreMin + '~' + settings().coreMax + '개', L.coreStatus(db.core, db.settings).ok ? 'ok' : 'over'),
          tile('문서', db.docs.length + '개', L.KINDS.map(function (k) { return k + ' ' + db.docs.filter(function (d) { return d.kind === k; }).length; }).join(' · ')),
          tile('흐름도 · 교육 한 장', flows + ' · ' + Object.keys(db.lessons).length, '핵심 업무 기준')),
        db.tasks.length ? h('details', null, h('summary', null, '업무 목록 ' + db.tasks.length + '개 보기'),
          table(['번호', '구분', '업무명', '주기', '소요 시간', '직책', '관련 문서'], db.tasks.map(function (t) { return { cls: t.missing ? 'excluded' : null, cells: [t.no, t.category, t.name + (t.missing ? ' (최근 목록에 없음)' : ''), t.cycle, t.hours, t.role, t.docsText] }; }))) : null,
        db.files.length ? h('details', null, h('summary', null, '가져온 파일 ' + db.files.length + '개'),
          table(['파일', '종류', '행', '가져온 날'], db.files.slice().reverse().map(function (f) { return [f.name, f.kind, f.rows, f.at]; }), { num: [0, 0, 1, 0] })) : null,
        h('div', { class: 'btn-row', style: 'margin-top:12px' },
          h('button', { type: 'button', class: 'btn btn-danger', onclick: function () {
            if (!confirm('이 브라우저에 쌓인 업무 · 문서 · 흐름도 · 교육 자료 · 설정을 모두 지울까요? (되돌릴 수 없습니다. 먼저 설정 화면에서 JSON 백업을 받아 두면 안전합니다)')) return;
            db = L.emptyDb(); S.clearDb(); save(); render();
          } }, '모든 데이터 지우기')))
        : h('p', { class: 'note' }, '아직 없습니다.')));
    return out;
  }
  function uniqCount(a) { var o = {}; a.forEach(function (x) { if (x) o[x] = 1; }); return Object.keys(o).length; }

  /* ── ① 핵심 업무 선정 ───────────────────── */
  function pageCore() {
    var head = pageHead('①', '핵심 업무 선정', '업무마다 점수를 매겨 신입사원 교육과 흐름도를 먼저 만들 핵심 업무 10~15개를 고릅니다. 점수는 고르는 것을 돕는 참고값이고, 최종 선택은 직접 합니다.');
    if (!db.tasks.length) return [head, emptyNotice()];
    var s = settings();
    var scored = L.scoreTasks(db.tasks, s);
    var st = L.coreStatus(db.core, s);
    var w = { wFreq: num(s.wFreq), wNewbie: num(s.wNewbie), wCustomer: num(s.wCustomer), coreTarget: num(s.coreTarget, 1) };
    function num(v, step) { return h('input', { type: 'number', min: 0, max: 100, step: step || 5, inputmode: 'numeric', value: v }); }
    function saveW() {
      var p = Object.assign({}, db.settings); Object.keys(w).forEach(function (k) { p[k] = w[k].value === '' ? null : Number(w[k].value); });
      db.settings = L.cleanSettings(p); save(); toast('가중치를 바꿨습니다. 점수와 순위를 다시 셌습니다.'); render();
    }
    var cats = []; db.tasks.forEach(function (t) { if (t.category && cats.indexOf(t.category) < 0) cats.push(t.category); });
    var catSel = h('select', { 'aria-label': '구분' }, h('option', { value: '' }, '모든 구분'), cats.map(function (c) { var o = h('option', { value: c }, c); if (c === ui.cat) o.selected = true; return o; }));
    catSel.addEventListener('change', function () { ui.cat = catSel.value; render(); });
    var onlyCore = h('input', { type: 'checkbox' }); onlyCore.checked = ui.onlyCore;
    onlyCore.addEventListener('change', function () { ui.onlyCore = onlyCore.checked; render(); });
    function scoreSel(t, key, max) {
      var sel = h('select', { class: 'mini', 'aria-label': t.name + ' ' + ({ newbie: '신입 관련성', customer: '고객 영향', difficulty: '난이도' })[key] });
      var cur = t[key];
      sel.appendChild(h('option', { value: '' }, key === 'difficulty' ? '보통' : '3(기본)'));
      for (var i = 1; i <= max; i++) { var o = h('option', { value: String(i) }, key === 'difficulty' ? L.DIFF_LABEL[i] : String(i)); if (cur === i) o.selected = true; sel.appendChild(o); }
      sel.addEventListener('change', function () { t[key] = sel.value === '' ? null : Number(sel.value); save(); render(); });
      return sel;
    }
    var rows = scored.filter(function (r) { return (!ui.cat || r.task.category === ui.cat) && (!ui.onlyCore || db.core.indexOf(r.task.id) >= 0); });
    var maxScore = scored.length ? scored[0].score : 100;
    var body = rows.map(function (r) {
      var t = r.task, on = db.core.indexOf(t.id) >= 0;
      var cb = h('input', { type: 'checkbox', 'aria-label': t.name + ' 핵심 업무로' }); cb.checked = on;
      cb.addEventListener('change', function () {
        if (cb.checked) { if (db.core.indexOf(t.id) < 0) db.core.push(t.id); } else db.core = db.core.filter(function (x) { return x !== t.id; });
        save(); render();
      });
      return { cls: (on ? 'picked' : '') + (t.missing ? ' excluded' : ''), cells: [cb, r.rank,
        h('span', null, h('strong', null, t.name), t.category ? h('span', { class: 'sub' }, t.category) : null, t.missing ? h('span', { class: 'sub' }, '최근 목록에 없음') : null),
        t.cycle || '-', t.hours || '-', r.annual == null ? h('span', { class: 'tag warn' }, '읽지 못함') : L.fmtNum(r.annual) + 'h', t.role,
        scoreSel(t, 'newbie', 5), scoreSel(t, 'customer', 5), scoreSel(t, 'difficulty', 3),
        h('span', { class: 'score' }, h('span', { class: 'bar', style: 'width:' + Math.round(100 * r.score / (maxScore || 1)) + '%', title: '빈도×시간 ' + r.parts.freq + ' · 신입 ' + r.parts.newbie + ' · 고객 ' + r.parts.customer }), h('b', null, r.score))] };
    });
    var core = coreTasks();
    return [head,
      h('section', { class: 'card' }, h('h2', null, '점수 매기는 법'),
        h('p', { class: 'note' }, '점수(0~100) = 빈도×소요 시간 · 신입 관련성 · 고객 영향의 가중 평균입니다. 빈도×소요 시간은 「1년 횟수 × 1회 시간」(연간 시간)을 로그로 눌러 가장 많은 업무를 만점으로 둡니다(매일 하는 업무가 다른 기준을 모두 덮지 않게). 신입 관련성 · 고객 영향은 표에서 1~5 로 고르고, 비워 두면 3 으로 셉니다.'),
        h('div', { class: 'inline-form' }, fld('빈도×소요 시간 가중치', w.wFreq), fld('신입 관련성 가중치', w.wNewbie), fld('고객 영향 가중치', w.wCustomer), fld('추천 개수', w.coreTarget, settings().coreMin + '~' + settings().coreMax + '개'),
          h('button', { type: 'button', class: 'btn btn-primary', onclick: saveW }, '가중치 적용'))),
      h('section', { class: 'card' },
        h('div', { class: 'card-head' }, h('h2', null, '선택한 핵심 업무 ' + core.length + '개'),
          h('div', { class: 'btn-row' },
            h('button', { type: 'button', class: 'btn', onclick: function () {
              if (db.core.length && !confirm('지금 고른 핵심 업무를 점수 상위 ' + s.coreTarget + '개로 바꿀까요?')) return;
              db.core = L.recommendCore(scored, s.coreTarget); save(); render(); toast('점수 상위 ' + s.coreTarget + '개를 골랐습니다.');
            } }, '점수 상위 ' + s.coreTarget + '개로 고르기'),
            h('button', { type: 'button', class: 'btn', onclick: function () { XLSX.writeFile(xlsxBook([['업무 점수', L.tasksToAoa(scored)], ['핵심 업무', [['순서', '업무명', '직책', '주기', '소요 시간']].concat(core.map(function (t, i) { return [i + 1, t.name, t.role, t.cycle, t.hours]; }))]]), '핵심업무_선정_' + today() + '.xlsx'); } }, '엑셀로'))),
        h('p', { class: 'alert ' + (st.ok ? 'info' : 'warn') }, st.text),
        core.length ? h('ol', { class: 'core-list' }, core.map(function (t, i) {
          return h('li', null, h('span', { class: 'nm' }, t.name), h('span', { class: 'sub' }, t.role), diffTag(t.difficulty),
            h('span', { class: 'btn-row tight' },
              h('button', { type: 'button', class: 'btn btn-sm', disabled: i === 0, 'aria-label': t.name + ' 위로', onclick: function () { move(i, -1); } }, '위로'),
              h('button', { type: 'button', class: 'btn btn-sm', disabled: i === core.length - 1, 'aria-label': t.name + ' 아래로', onclick: function () { move(i, 1); } }, '아래로'),
              h('button', { type: 'button', class: 'btn btn-sm', 'aria-label': t.name + ' 빼기', onclick: function () { db.core.splice(i, 1); save(); render(); } }, '빼기')));
        })) : null,
        h('p', { class: 'note' }, '순서는 커리큘럼에서 같은 난이도끼리의 배치 순서가 됩니다. 핵심 업무를 고르는 기준이 따로 있으면(기획서 10장 ②) 가중치나 점수 칸에 반영해 주세요.')),
      h('section', { class: 'card' }, h('h2', null, '업무 ' + db.tasks.length + '개 — 점수 순'),
        h('div', { class: 'filters' }, fld('구분', catSel), h('label', { class: 'opt' }, onlyCore, h('span', null, h('span', { class: 't' }, '핵심 업무만 보기')))),
        table(['핵심', '순위', '업무명', '주기', '1회', '연간 시간', '직책', '신입 관련성', '고객 영향', '난이도', '점수'], body, { cls: 'core-table', num: [0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0] }))];
    function move(i, d) { var a = db.core, x = a[i]; a[i] = a[i + d]; a[i + d] = x; save(); render(); }
  }
  function xlsxBook(sheets) {
    var wb = XLSX.utils.book_new();
    sheets.forEach(function (s) { XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(s[1]), s[0].replace(/[\\\/?*\[\]:]/g, '').slice(0, 30)); });
    return wb;
  }

  /* ── ② 문서 맵 ──────────────────────────── */
  function pageDocs() {
    var head = pageHead('②', '문서 맵', '품질 문서를 정형(규정 · 절차서) · 비정형(개인 PPT · 엑셀) · 형식(Flow Chart · 관리계획서 · PFMEA · 검사기준서)으로 나눠 등록하고, 핵심 업무와 이어 누락 · 고아 문서 · 오래된 버전을 확인합니다.');
    var tabs = [['map', '문서 맵'], ['matrix', '업무 × 문서 연결표'], ['list', '문서 목록 (' + db.docs.length + ')'], ['check', '연계 · 누락 체크리스트']];
    var cl = L.checklist(db, today());
    var tabBar = h('div', { class: 'tabs', role: 'group', 'aria-label': '문서 맵 보기' }, tabs.map(function (t) {
      return h('button', { type: 'button', 'aria-pressed': ui.docTab === t[0] ? 'true' : 'false', onclick: function () { ui.docTab = t[0]; render(); } }, t[1] + (t[0] === 'check' ? ' · ' + (cl.count.bad + cl.count.warn) : ''));
    }));
    var out = [head, tabBar];
    if (ui.docTab === 'list') out.push(docListCard());
    else if (!db.docs.length) out.push(h('section', { class: 'card empty' }, h('p', null, '아직 등록한 문서가 없습니다.'), h('div', { class: 'btn-row', style: 'justify-content:center' },
      h('button', { type: 'button', class: 'btn btn-primary', onclick: function () { ui.docTab = 'list'; render(); } }, '문서 목록에 직접 넣기'), h('a', { class: 'btn', href: '#/import' }, '문서 목록 엑셀 가져오기'), h('button', { type: 'button', class: 'btn', onclick: loadSample }, '샘플로 시작'))));
    else if (ui.docTab === 'map') out.push(docMapCard());
    else if (ui.docTab === 'matrix') out.push(matrixCard());
    else out.push(checkCard(cl));
    return out;
  }
  function docMapCard() {
    var core = coreTasks();
    var flowIdsOf = function (t) { return db.flows[t.id] ? L.flowDocRefs(db.flows[t.id], db.docs).ids : []; };
    return h('section', { class: 'card' }, h('h2', null, '핵심 업무별 문서 맵'),
      h('p', { class: 'note' }, '업무마다 이어진 문서를 종류별 줄로 보여 줍니다. 「흐름도」 표시는 그 업무 흐름도의 입력 · 산출 문서로 쓰인 것입니다. 정형 줄이 비어 있으면 근거 절차서가 연결되지 않은 업무입니다.'),
      h('div', { class: 'legend' }, L.KINDS.map(function (k) { return h('span', { class: 'lg' }, kindTag(k), ' ' + L.KIND_HELP[k]); })),
      core.length ? h('div', { class: 'map-cards' }, core.map(function (t) {
        var ids = (db.links[t.id] || []).filter(docById), fids = flowIdsOf(t);
        return h('article', { class: 'map-card' }, h('h3', null, t.name), h('p', { class: 'sub' }, t.role + ' · ' + (t.cycle || '주기 미상')),
          L.KINDS.map(function (k) {
            var ds = ids.map(docById).filter(function (d) { return d.kind === k; });
            return h('div', { class: 'kind-row' }, h('span', { class: 'kind-label' }, k),
              ds.length ? ds.map(function (d) { return h('span', { class: 'chip chip-' + ({ '정형': 'formal', '비정형': 'informal', '형식': 'form' })[k] }, (d.code ? d.code + ' ' : '') + d.name, fids.indexOf(d.id) >= 0 ? h('small', null, ' 흐름도') : null); })
                : h('span', { class: 'none' }, k === '정형' ? '없음 — 근거 문서 확인 필요' : '없음'));
          }),
          ids.some(function (id) { return !docById(id).kind; }) ? h('p', { class: 'note' }, '종류 미정: ' + ids.map(docById).filter(function (d) { return !d.kind; }).map(function (d) { return d.name; }).join(', ')) : null,
          h('div', { class: 'btn-row tight' }, h('a', { class: 'btn btn-sm', href: '#/flow', onclick: function () { ui.flowTask = t.id; } }, db.flows[t.id] ? '흐름도 보기' : '흐름도 만들기')));
      })) : h('p', { class: 'note' }, '① 화면에서 핵심 업무를 먼저 골라 주세요.'));
  }
  function matrixCard() {
    var tasks = ui.allTasks ? db.tasks : coreTasks();
    var all = h('input', { type: 'checkbox' }); all.checked = ui.allTasks;
    all.addEventListener('change', function () { ui.allTasks = all.checked; render(); });
    var docs = L.KINDS.concat(['']).reduce(function (a, k) { return a.concat(db.docs.filter(function (d) { return (d.kind || '') === k; })); }, []);
    var t = h('table', { class: 'list matrix' });
    var hr = h('tr', null, h('th', { scope: 'col', class: 'stick' }, '업무 \\ 문서'));
    docs.forEach(function (d) { hr.appendChild(h('th', { scope: 'col', class: 'mx-head k-' + ({ '정형': 'formal', '비정형': 'informal', '형식': 'form' })[d.kind] , title: d.name }, h('span', null, d.code || d.name.slice(0, 6)))); });
    hr.appendChild(h('th', { scope: 'col', class: 'num' }, '연결'));
    t.appendChild(h('thead', null, hr));
    var tb = h('tbody'), colCount = docs.map(function () { return 0; });
    tasks.forEach(function (task) {
      var linked = db.links[task.id] || [], fids = db.flows[task.id] ? L.flowDocRefs(db.flows[task.id], db.docs).ids : [];
      var tr = h('tr', null, h('th', { scope: 'row', class: 'stick' }, task.name));
      docs.forEach(function (d, j) {
        var on = linked.indexOf(d.id) >= 0, inFlow = fids.indexOf(d.id) >= 0;
        if (on) colCount[j]++;
        tr.appendChild(h('td', { class: 'mx' + (on ? ' on' : '') + (inFlow && !on ? ' flow' : '') },
          h('button', { type: 'button', 'aria-pressed': on ? 'true' : 'false', 'aria-label': task.name + ' — ' + d.name + (on ? ' 연결 끊기' : ' 연결'), title: d.name + (inFlow ? ' (흐름도에 나옴)' : ''),
            onclick: function () { db.links = L.toggleLink(db.links, task.id, d.id); save(); render(); } }, on ? '●' : inFlow ? '○' : '')));
      });
      tr.appendChild(h('td', { class: 'num' }, linked.filter(docById).length));
      tb.appendChild(tr);
    });
    var foot = h('tr', { class: 'sum' }, h('th', { scope: 'row', class: 'stick' }, '이 문서를 쓰는 업무 수'));
    docs.forEach(function (d, j) { foot.appendChild(h('td', { class: 'num' + (colCount[j] ? '' : ' zero') }, colCount[j])); });
    foot.appendChild(h('td'));
    tb.appendChild(foot);
    t.appendChild(tb);
    return h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', null, '업무 × 문서 연결표 (' + tasks.length + ' × ' + docs.length + ')'),
      h('div', { class: 'btn-row' },
        h('button', { type: 'button', class: 'btn', onclick: function () { var r = L.autoLink(db.tasks, db.docs, db.links); db.links = r.links; save(); render(); toast('업무 목록의 관련 문서 칸으로 ' + r.added + '건 더 이었습니다.'); } }, '관련 문서 칸으로 다시 잇기'),
        h('button', { type: 'button', class: 'btn', onclick: function () { XLSX.writeFile(xlsxBook([['연결표', L.matrixToAoa(tasks, docs, db.links)], ['문서 목록', L.docsToAoa(docs)]]), '업무_문서_연결표_' + today() + '.xlsx'); } }, '엑셀로'))),
      h('div', { class: 'filters' }, h('label', { class: 'opt' }, all, h('span', null, h('span', { class: 't' }, '모든 업무 보기(' + db.tasks.length + '개)'), h('span', { class: 's' }, '끄면 핵심 업무만')))),
      h('p', { class: 'note' }, '칸을 누르면 연결하거나 끊습니다. ● 연결됨 · ○ 흐름도에 나오지만 연결표에는 없음. 머리의 문서번호에 마우스를 올리면 문서명이 보입니다(아래 목록).'),
      h('div', { class: 'legend' }, L.KINDS.map(function (k) { return h('span', { class: 'lg' }, h('i', { class: 'sw k-' + ({ '정형': 'formal', '비정형': 'informal', '형식': 'form' })[k] }), k); })),
      h('div', { class: 'table-wrap matrix-wrap' }, t),
      h('details', null, h('summary', null, '문서번호 · 문서명'), h('ul', { class: 'code-list' }, docs.map(function (d) { return h('li', null, h('b', null, d.code || '-'), ' ', d.name, ' ', kindTag(d.kind)); }))));
  }
  function docListCard() {
    var e = ui.editDoc ? Object.assign({}, ui.editDoc) : { id: '', code: '', name: '', kind: '', version: '', revised: '', owner: '', note: '' };
    var inp = {
      code: h('input', { value: e.code, placeholder: '예: QP-02' }), name: h('input', { value: e.name, placeholder: '예: 수입검사 절차서' }),
      kind: h('select', null, h('option', { value: '' }, '(미정)'), L.KINDS.map(function (k) { var o = h('option', { value: k }, k + ' — ' + L.KIND_HELP[k]); if (e.kind === k) o.selected = true; return o; })),
      version: h('input', { value: e.version, placeholder: '예: Rev.3' }), revised: h('input', { type: 'date', value: e.revised }), owner: h('input', { value: e.owner, placeholder: '예: 품질 엔지니어' }), note: h('input', { value: e.note })
    };
    function saveDoc() {
      var d = {}; Object.keys(inp).forEach(function (k) { d[k] = inp[k].value; });
      if (!d.name.trim()) { toast('문서명을 적어 주세요.', true); return; }
      if (!d.kind) d.kind = L.normalizeKind('', d.name);
      if (e.id) { var o = docById(e.id); Object.assign(o, L.cleanDoc(Object.assign({ id: e.id }, d))); toast('고쳤습니다.'); }
      else { var m = L.mergeDocs(db.docs, [L.cleanDoc(d)]); db.docs = m.docs; toast(m.stat.added ? '넣었습니다.' : '같은 이름 · 번호의 문서가 있어 그 문서를 고쳤습니다.'); }
      ui.editDoc = null; save(); render();
    }
    var docs = db.docs.filter(function (d) { return !ui.kindFilter || (d.kind || '') === (ui.kindFilter === '-' ? '' : ui.kindFilter); });
    var used = {};
    Object.keys(db.links).forEach(function (k) { db.links[k].forEach(function (d) { used[d] = (used[d] || 0) + 1; }); });
    var stale = settings().staleMonths, now = today();
    var kf = h('select', { 'aria-label': '종류 거르기' }, h('option', { value: '' }, '모든 종류'), L.KINDS.map(function (k) { var o = h('option', { value: k }, k); if (ui.kindFilter === k) o.selected = true; return o; }), h('option', { value: '-' }, '종류 미정'));
    kf.addEventListener('change', function () { ui.kindFilter = kf.value; render(); });
    return [h('section', { class: 'card' }, h('h2', null, e.id ? '문서 고치기 — ' + e.name : '문서 넣기'),
        h('div', { class: 'form-grid' }, fld('문서번호', inp.code), fld('문서명 (필수)', inp.name), fld('종류', inp.kind), fld('버전', inp.version), fld('개정일', inp.revised), fld('담당', inp.owner), h('div', { class: 'span-all' }, fld('비고', inp.note))),
        h('div', { class: 'btn-row', style: 'margin-top:12px' }, h('button', { type: 'button', class: 'btn btn-primary', onclick: saveDoc }, e.id ? '고친 내용 저장' : '넣기'),
          e.id ? h('button', { type: 'button', class: 'btn', onclick: function () { ui.editDoc = null; render(); } }, '그만 고치기') : null,
          h('a', { class: 'btn', href: '#/import' }, '엑셀로 한꺼번에 넣기'))),
      h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', null, '문서 목록 ' + db.docs.length + '개'),
          h('button', { type: 'button', class: 'btn', onclick: function () { XLSX.writeFile(xlsxBook([['문서 목록', L.docsToAoa(db.docs)]]), '품질문서_목록_' + today() + '.xlsx'); } }, '엑셀로')),
        h('div', { class: 'filters' }, fld('종류', kf)),
        docs.length ? table(['문서번호', '문서명', '종류', '버전', '개정일', '담당', '쓰는 업무', ''], docs.map(function (d) {
          var old = d.revised && L.monthsBetween(d.revised, now) >= stale;
          return { cls: old ? 'differs' : null, cells: [d.code, h('span', null, d.name, d.note ? h('span', { class: 'sub' }, d.note) : null), kindTag(d.kind), d.version || h('span', { class: 'tag' }, '없음'),
            d.revised ? h('span', null, d.revised, old ? h('span', { class: 'tag warn' }, '오래됨') : null) : '-', d.owner || h('span', { class: 'tag' }, '없음'),
            used[d.id] ? used[d.id] + '개' : h('span', { class: 'tag warn' }, '고아'),
            h('span', { class: 'btn-row tight' }, h('button', { type: 'button', class: 'btn btn-sm', onclick: function () { ui.editDoc = d; render(); window.scrollTo(0, 0); } }, '고치기'),
              h('button', { type: 'button', class: 'btn btn-sm btn-danger', onclick: function () {
                if (!confirm('「' + d.name + '」을(를) 목록에서 지울까요? 연결표의 연결도 함께 지워집니다.')) return;
                db.docs = db.docs.filter(function (x) { return x !== d; });
                Object.keys(db.links).forEach(function (k) { db.links[k] = db.links[k].filter(function (x) { return x !== d.id; }); });
                save(); render();
              } }, '지우기'))] };
        }), { cls: 'doc-table' }) : h('p', { class: 'note' }, '없습니다.'))];
  }
  function checkCard(cl) {
    var groups = ['핵심 업무', '문서', '업무 목록'];
    var LV = { bad: '꼭 고칠 것', warn: '확인', info: '참고' };
    var done = cl.items.filter(function (i) { return db.checked[i.text]; }).length;
    function action(i) {
      if (i.action === 'link') return h('button', { type: 'button', class: 'btn btn-sm', onclick: function () { db.links = L.toggleLink(db.links, i.taskId, i.docId); save(); render(); toast('연결했습니다.'); } }, '연결표에 넣기');
      if (i.kindOf === 'noFlow' || i.kindOf === 'flowUnknown' || i.kindOf === 'flowCheck') return h('a', { class: 'btn btn-sm', href: '#/flow', onclick: function () { ui.flowTask = i.taskId; } }, '흐름도로');
      if (i.kindOf === 'noLesson') return h('a', { class: 'btn btn-sm', href: '#/edu', onclick: function () { ui.eduTask = i.taskId; } }, '교육 한 장으로');
      if (i.kindOf === 'noDoc' || i.kindOf === 'noFormal' || i.kindOf === 'orphan') return h('button', { type: 'button', class: 'btn btn-sm', onclick: function () { ui.docTab = 'matrix'; ui.allTasks = i.kindOf === 'orphan'; render(); } }, '연결표로');
      if (i.docId) return h('button', { type: 'button', class: 'btn btn-sm', onclick: function () { ui.editDoc = docById(i.docId); ui.docTab = 'list'; render(); } }, '문서 고치기');
      return null;
    }
    return h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', null, '연계 · 누락 체크리스트'),
        h('div', { class: 'btn-row' }, h('button', { type: 'button', class: 'btn', onclick: function () { XLSX.writeFile(xlsxBook([['체크리스트', L.checklistToAoa(cl)]]), '문서_연계_체크리스트_' + today() + '.xlsx'); } }, '엑셀로'),
          h('button', { type: 'button', class: 'btn', onclick: function (ev) { printSection(ev.target.closest('.card')); } }, '인쇄'))),
      h('div', { class: 'tiles' }, tile('꼭 고칠 것', cl.count.bad + '건', null, cl.count.bad ? 'over' : 'ok'), tile('확인', cl.count.warn + '건'), tile('참고', cl.count.info + '건'), tile('확인 표시', done + ' / ' + cl.items.length)),
      h('p', { class: 'note' }, '핵심 업무를 먼저 봅니다. 문서가 바뀌거나 흐름도를 고치면 목록이 다시 계산됩니다. 확인한 항목은 왼쪽 칸에 표시해 두세요(이 브라우저에 저장). 오래된 버전 기준(지금 ' + settings().staleMonths + '개월)은 설정에서 바꿉니다.'),
      groups.map(function (g) {
        var items = cl.items.filter(function (i) { return i.group === g; });
        if (!items.length) return null;
        return [h('h3', null, g + ' (' + items.length + ')'), h('ul', { class: 'check-list' }, items.map(function (i) {
          var cb = h('input', { type: 'checkbox', 'aria-label': '확인함' }); cb.checked = !!db.checked[i.text];
          cb.addEventListener('change', function () { if (cb.checked) db.checked[i.text] = true; else delete db.checked[i.text]; save(); li.classList.toggle('done', cb.checked); });
          var li = h('li', { class: 'lv-' + i.level + (cb.checked ? ' done' : '') }, cb, h('span', { class: 'tag lv-' + i.level }, LV[i.level]), h('span', { class: 'txt' }, i.text), action(i));
          return li;
        }))];
      }),
      !cl.items.length ? h('p', { class: 'alert info' }, '걸린 항목이 없습니다.') : null);
  }

  /* ── ③ 업무 흐름도 ──────────────────────── */
  function taskPicker(cur, onPick, label) {
    var sel = h('select', { 'aria-label': label || '업무 고르기' });
    var core = coreTasks(), rest = db.tasks.filter(function (t) { return db.core.indexOf(t.id) < 0; });
    function opt(t) { var mark = (db.flows[t.id] && db.flows[t.id].steps.length ? ' · 흐름도' : '') + (db.lessons[t.id] ? ' · 교육' : ''); var o = h('option', { value: t.id }, t.name + mark); if (t.id === cur) o.selected = true; return o; }
    if (core.length) sel.appendChild(h('optgroup', { label: '핵심 업무' }, core.map(opt)));
    if (rest.length) sel.appendChild(h('optgroup', { label: '나머지 업무' }, rest.map(opt)));
    sel.addEventListener('change', function () { onPick(sel.value); });
    return sel;
  }
  function pickDefault(key) {
    if (ui[key] && taskById(ui[key])) return ui[key];
    var core = coreTasks();
    var withFlow = core.filter(function (t) { return db.flows[t.id] && db.flows[t.id].steps.length; })[0];
    return (withFlow || core[0] || db.tasks[0] || {}).id || '';
  }
  function flowOf(id) { return db.flows[id] || (db.flows[id] = { steps: [], source: '', updated: '' }); }
  function pageFlow() {
    var head = pageHead('③', '업무 흐름도', '단계 표(순서 · 단계명 · 담당 직책 · 입력/산출 문서 · 판단 분기)를 적으면 직책별 칸(swimlane)으로 나뉜 흐름도를 그립니다. 절차서 문단을 AI 로 단계 표로 바꿀 수도 있습니다.');
    if (!db.tasks.length) return [head, emptyNotice()];
    ui.flowTask = pickDefault('flowTask');
    var t = taskById(ui.flowTask), f = flowOf(t.id);
    var picker = h('section', { class: 'card filters no-print' }, fld('업무', taskPicker(t.id, function (v) { ui.flowTask = v; ui.aiFlowParsed = null; ui.aiFlowAnswer = ''; render(); })),
      h('div', { class: 'field' }, h('span', null, '업무 정보'), h('div', null, (t.cycle || '주기 미상') + ' · 1회 ' + (t.hours || '미상') + ' · ' + (t.role || '직책 미상')), h('small', { class: 'hint' }, '관련 문서: ' + ((db.links[t.id] || []).map(docById).filter(Boolean).map(function (d) { return d.name; }).join(', ') || '연결 없음'))));
    var out = [head, picker];
    if (!f.steps.length) {
      out.push(h('section', { class: 'card empty no-print' }, h('p', null, '「' + t.name + '」의 단계 표가 아직 없습니다.'),
        h('div', { class: 'btn-row', style: 'justify-content:center' },
          h('button', { type: 'button', class: 'btn btn-primary', onclick: function () { f.steps = [0, 1, 2].map(function () { return Object.assign(L.emptyStep(), { role: t.role }); }); save(); render(); } }, '빈 표로 시작(3줄)'),
          h('button', { type: 'button', class: 'btn', onclick: function () { var x = document.getElementById('aiFlow'); if (x) x.scrollIntoView(); } }, '절차서 문단으로 AI 초안 만들기'))));
    } else {
      out.push(h('section', { class: 'card flow-card', id: 'flowCard' }, h('div', { class: 'card-head' }, h('h2', null, '흐름도 — ' + t.name),
        h('div', { class: 'btn-row no-print' },
          h('button', { type: 'button', class: 'btn', onclick: function () { printSection(document.getElementById('flowCard')); } }, '인쇄 / PDF'),
          h('button', { type: 'button', class: 'btn', onclick: function () { download('업무흐름도_' + safe(t.name) + '.svg', new Blob([flowSvgText(t, f)], { type: 'image/svg+xml' })); } }, 'SVG'),
          h('button', { type: 'button', class: 'btn', onclick: function () { svgToPng(flowSvgText(t, f), '업무흐름도_' + safe(t.name) + '.png'); } }, 'PNG'),
          h('button', { type: 'button', class: 'btn', onclick: function () { XLSX.writeFile(xlsxBook([['단계 표', L.stepsToAoa(f.steps)]]), '단계표_' + safe(t.name) + '.xlsx'); } }, '단계 표 엑셀'))),
        h('div', { id: 'flowCheck' }), h('div', { class: 'flow-wrap', id: 'flowPreview' }),
        h('p', { class: 'note' }, '칸 = 담당 직책 · 부서(처음 나온 순서) · 네모 = 단계(입력 · 산출 문서는 작은 글씨) · 마름모 = 판단 · 초록 선 = 예 · 빨간 선 = 아니오 · 바로 아래가 아닌 단계로 가는 선은 오른쪽 통로로 돌아갑니다. 아래 단계 표를 고치면 바로 다시 그립니다.')));
      out.push(stepEditor(t, f));
    }
    out.push(aiFlowCard(t, f));
    setTimeout(refreshFlow, 0);
    return out;
  }
  function safe(s) { return String(s).replace(/[\\\/:*?"<>|\s]+/g, '_'); }
  function flowSvgText(t, f) { return L.flowSvg(L.layoutFlow(f.steps), { title: t.name + ' — 업무 흐름도' }); }
  function refreshFlow() {
    var pv = document.getElementById('flowPreview'), ck = document.getElementById('flowCheck');
    if (!pv) return;
    var t = taskById(ui.flowTask), f = flowOf(t.id);
    var v = L.validateFlow(f.steps), lay = L.layoutFlow(f.steps), probs = L.checkFlowLayout(lay);
    ck.innerHTML = '';
    v.errors.forEach(function (e) { ck.appendChild(h('p', { class: 'alert warn' }, e)); });
    v.warnings.forEach(function (e) { ck.appendChild(h('p', { class: 'alert info' }, e)); });
    probs.forEach(function (e) { ck.appendChild(h('p', { class: 'alert info' }, '그림 점검: ' + e)); });
    var fr = L.flowDocRefs(f, db.docs);
    if (fr.unknown.length) ck.appendChild(h('p', { class: 'alert info' }, '문서 목록에 없는 문서 이름: ' + fr.unknown.join(', ') + ' — ② 문서 목록에 넣거나 이름을 맞춰 주세요.'));
    pv.innerHTML = L.flowSvg(lay, { title: t.name + ' — 업무 흐름도' });
  }
  function svgToPng(svg, name) {
    var img = new Image();
    img.onload = function () {
      var c = document.createElement('canvas'), sc = 2;
      c.width = img.width * sc; c.height = img.height * sc;
      var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.scale(sc, sc); g.drawImage(img, 0, 0);
      try { c.toBlob(function (b) { if (b) download(name, b); else toast('PNG 를 만들지 못했습니다. SVG 로 받아 주세요.', true); }, 'image/png'); }
      catch (e) { toast('이 브라우저에서는 PNG 를 만들지 못했습니다. SVG 로 받아 주세요.', true); }
    };
    img.onerror = function () { toast('PNG 를 만들지 못했습니다. SVG 로 받아 주세요.', true); };
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }
  function stepEditor(t, f) {
    var roles = L.flowRoles(f.steps).filter(function (r) { return r !== '(담당 미정)'; });
    ['검사원', '품질 엔지니어', '품질경영팀장', '생산팀', '영업팀', '자재창고', '구매팀'].concat(db.tasks.map(function (x) { return x.role; })).forEach(function (r) { if (r && roles.indexOf(r) < 0) roles.push(r); });
    var lists = [h('datalist', { id: 'roleList' }, roles.map(function (r) { return h('option', { value: r }); })), h('datalist', { id: 'docList' }, db.docs.map(function (d) { return h('option', { value: d.name }); }))];
    function upd(i, k, v) { f.steps[i][k] = v; f.updated = today(); save(); refreshFlow(); }
    function inp(i, k, ph, list) {
      var e = h('input', { value: f.steps[i][k] || '', placeholder: ph || '', list: list || null, autocomplete: 'off' });
      e.addEventListener('change', function () { upd(i, k, e.value.trim()); if (k === 'question') render(); });
      return e;
    }
    function edit(fn) { f.steps = fn(f.steps); f.updated = today(); save(); render(); }
    var cards = f.steps.map(function (s, i) {
      var dec = !!s.question;
      return h('fieldset', { class: 'step' + (dec ? ' dec' : '') }, h('legend', null, (i + 1) + '. ' + (dec ? '판단' : '단계')),
        h('div', { class: 'step-grid' },
          fld('단계명', inp(i, 'name', '예: 샘플링 후 검사 실시')), fld('담당 직책 · 부서', inp(i, 'role', '예: 검사원', 'roleList')),
          fld('입력 문서', inp(i, 'inputs', '예: 검사기준서', 'docList')), fld('산출 문서', inp(i, 'outputs', '예: 수입검사 성적서', 'docList')),
          fld('판단 질문(있으면 마름모)', inp(i, 'question', '예: 합격 기준을 만족하는가?')),
          dec ? [fld('예 → 단계 번호', inp(i, 'yes', '비우면 다음 순서')), fld('아니오 → 단계 번호', inp(i, 'no', '번호 또는 「끝」'))]
            : fld('다음 → 단계 번호', inp(i, 'next', i === f.steps.length - 1 ? '비우면 끝' : '비우면 ' + (i + 2) + '번'))),
        h('div', { class: 'btn-row tight' },
          h('button', { type: 'button', class: 'btn btn-sm', disabled: i === 0, onclick: function () { edit(function (st) { return L.moveStep(st, i, i - 1); }); } }, '위로'),
          h('button', { type: 'button', class: 'btn btn-sm', disabled: i === f.steps.length - 1, onclick: function () { edit(function (st) { return L.moveStep(st, i, i + 1); }); } }, '아래로'),
          h('button', { type: 'button', class: 'btn btn-sm', onclick: function () { edit(function (st) { return L.insertStep(st, i + 1, { role: s.role }); }); } }, '아래에 넣기'),
          h('button', { type: 'button', class: 'btn btn-sm btn-danger', onclick: function () { if (confirm((i + 1) + '번 단계를 뺄까요? 이 단계를 가리키던 번호는 비워집니다.')) edit(function (st) { return L.deleteStep(st, i); }); } }, '빼기')));
    });
    return h('section', { class: 'card no-print' }, h('div', { class: 'card-head' }, h('h2', null, '단계 표 (' + f.steps.length + '단계)'),
        h('div', { class: 'btn-row' }, h('button', { type: 'button', class: 'btn', onclick: function () { edit(function (st) { return L.insertStep(st, st.length, { role: t.role }); }); } }, '맨 끝에 단계 더하기'),
          h('button', { type: 'button', class: 'btn btn-danger', onclick: function () { if (confirm('「' + t.name + '」 단계 표를 모두 지울까요?')) { f.steps = []; save(); render(); } } }, '표 지우기'))),
      h('p', { class: 'note' }, '번호는 표의 순서입니다. 단계를 넣거나 빼거나 옮기면 다른 단계의 예 · 아니오 · 다음 번호도 따라 바뀝니다. 담당 · 문서 칸은 목록에서 고르거나 직접 적습니다(문서는 ② 문서 목록의 이름과 같게 적으면 문서 맵에 이어집니다). 여러 문서는 쉼표로 나눕니다.'),
      lists, h('div', { class: 'steps-list' }, cards));
  }
  function aiFlowCard(t, f) {
    var src = h('textarea', { rows: 6, placeholder: '절차서 · 업무지침서에서 이 업무 부분 문단을 붙여 넣어 주세요.' }); src.value = f.source || '';
    var promptBox = h('textarea', { rows: 8, readonly: true, class: 'mono' });
    function roles() { var r = L.flowRoles(f.steps).filter(function (x) { return x !== '(담당 미정)'; }); db.tasks.forEach(function (x) { if (x.role && r.indexOf(x.role) < 0) r.push(x.role); }); return r; }
    function prompt() { return L.flowPrompt(t, src.value, roles(), db.docs.map(function (d) { return d.name; })); }
    promptBox.value = prompt();
    src.addEventListener('input', function () { promptBox.value = prompt(); });
    src.addEventListener('change', function () { f.source = src.value; save(); });
    var ans = h('textarea', { rows: 8, placeholder: 'AI 답(| 순서 | 단계명 | 담당 | … | 표)을 그대로 붙여 넣어 주세요. 엑셀에서 복사한 표(탭)도 됩니다.' }); ans.value = ui.aiFlowAnswer;
    ans.addEventListener('input', function () { ui.aiFlowAnswer = ans.value; });
    var res = ui.aiFlowParsed;
    function parse() { ui.aiFlowAnswer = ans.value; ui.aiFlowParsed = L.parseStepsAnswer(ans.value); render(); setTimeout(function () { var x = document.getElementById('aiParsed'); if (x) x.scrollIntoView(); }, 30); }
    return h('section', { class: 'card no-print', id: 'aiFlow' }, h('h2', null, 'AI 로 절차서 문단 → 단계 표 (반자동)'),
      h('ol', { class: 'steps' }, h('li', null, '절차서 문단을 붙여 넣습니다(회사 문서를 외부 AI 에 넣어도 되는지 보안 기준을 먼저 확인해 주세요).'), h('li', null, '프롬프트를 복사해 회사가 허용한 AI 에 붙여 넣습니다.'), h('li', null, 'AI 답(표)을 아래에 붙여 넣고 「표로 읽기」 → 확인 후 「이 표로 바꾸기」.')),
      fld('절차서 문단', src, '이 업무에 저장됩니다(이 브라우저).'),
      h('details', null, h('summary', null, '프롬프트 보기'), promptBox),
      h('div', { class: 'btn-row', style: 'margin:10px 0' },
        h('button', { type: 'button', class: 'btn btn-primary', onclick: function () { f.source = src.value; save(); copyText(prompt()); } }, '프롬프트 복사'),
        AIP.sendButton('설정한 AI 서버로 보내기(선택)', function () { f.source = src.value; save(); return prompt(); }, function (text) { ans.value = text; parse(); toast('AI 답을 받아 표로 읽었습니다. 확인 후 반영해 주세요.'); },
          { toast: toast, settingsHref: '#/settings', system: '너는 품질 업무 절차를 단계 표로 정리하는 보조야. 주어진 문단 밖의 내용을 만들지 마.' })),
      fld('AI 답 붙여 넣기', ans),
      h('div', { class: 'btn-row', style: 'margin-top:8px' }, h('button', { type: 'button', class: 'btn', onclick: parse }, '표로 읽기')),
      res ? h('div', { id: 'aiParsed' },
        res.warnings.map(function (w) { return h('p', { class: 'alert info' }, w); }),
        res.notes.length ? h('div', { class: 'alert warn' }, h('strong', null, 'AI 가 적은 확인 필요 사항'), h('ul', null, res.notes.map(function (n) { return h('li', null, n); }))) : null,
        res.steps.length ? [table(['순서', '단계명', '담당', '입력 문서', '산출 문서', '판단 질문', '예', '아니오', '다음'], res.steps.map(function (s, i) { return [i + 1, s.name, s.role, s.inputs, s.outputs, s.question, s.yes, s.no, s.next]; }), { num: [1] }),
          L.validateFlow(res.steps).errors.map(function (e) { return h('p', { class: 'alert warn' }, e); }),
          h('div', { class: 'btn-row', style: 'margin-top:8px' }, h('button', { type: 'button', class: 'btn btn-primary', onclick: function () {
            if (f.steps.length && !confirm('지금 단계 표(' + f.steps.length + '단계)를 읽은 표(' + res.steps.length + '단계)로 바꿀까요?')) return;
            f.steps = res.steps.map(L.cleanStep); f.source = src.value; f.updated = today(); ui.aiFlowParsed = null; ui.aiFlowAnswer = ''; save(); render(); toast('단계 표를 바꿨습니다. 흐름도를 확인해 주세요.'); window.scrollTo(0, 0);
          } }, '이 표로 바꾸기 (' + res.steps.length + '단계)'))] : null) : null);
  }

  /* ── ④ 신입 교육 ────────────────────────── */
  function pageEdu() {
    var head = pageHead('④', '신입 교육', '핵심 업무를 난이도와 순서대로 주차에 배치하고, 업무마다 한 장짜리 교육 자료(목적 · 흐름도 · 핵심 포인트 · 자주 하는 실수 · 확인 퀴즈 3문항)를 만듭니다.');
    if (!db.tasks.length) return [head, emptyNotice()];
    var cur = L.curriculum(db), s = settings();
    var weeksIn = h('input', { type: 'number', min: 1, max: 26, step: 1, value: s.weeks, inputmode: 'numeric', 'aria-label': '교육 기간(주)' });
    weeksIn.addEventListener('change', function () { db.settings = L.cleanSettings(Object.assign({}, db.settings, { weeks: Number(weeksIn.value) })); save(); render(); });
    var curCard = h('section', { class: 'card', id: 'curCard' }, h('div', { class: 'card-head' }, h('h2', null, '신입사원 교육 커리큘럼 — ' + s.weeks + '주'),
        h('div', { class: 'btn-row no-print' }, h('label', { class: 'field inline' }, h('span', null, '기간(주)'), weeksIn),
          h('button', { type: 'button', class: 'btn', onclick: function () { printSection(document.getElementById('curCard')); } }, '인쇄'),
          h('button', { type: 'button', class: 'btn', onclick: function () { XLSX.writeFile(xlsxBook([['커리큘럼', curriculumAoa(cur)]]), '신입교육_커리큘럼_' + today() + '.xlsx'); } }, '엑셀로'))),
      h('p', { class: 'note' }, '난이도 쉬움 → 보통 → 어려움 순으로, 같은 난이도는 ① 화면의 핵심 업무 순서대로 주차에 나눕니다(주당 ' + cur.perWeek + '개). 난이도는 ① 화면 표에서 바꿉니다.'),
      !db.core.length ? h('p', { class: 'alert warn' }, '핵심 업무가 없습니다. ① 화면에서 먼저 골라 주세요.') : null,
      h('div', { class: 'weeks' }, cur.weeks.map(function (w) {
        return h('div', { class: 'week' }, h('h3', null, w.week + '주차', h('span', { class: 'sub' }, w.focus)),
          h('ol', null, w.week === 1 ? h('li', { class: 'orient' }, h('strong', null, cur.orientation.title), h('span', { class: 'sub' }, cur.orientation.text)) : null,
            w.items.map(function (it) {
              return h('li', null, h('a', { href: '#/edu', onclick: function () { ui.eduTask = it.taskId; setTimeout(function () { var x = document.getElementById('lessonCard'); if (x) x.scrollIntoView(); }, 30); } }, it.name),
                h('span', { class: 'meta' }, diffTag(it.difficulty), it.hasFlow ? h('span', { class: 'tag ok' }, '흐름도') : h('span', { class: 'tag' }, '흐름도 없음'), it.hasLesson ? h('span', { class: 'tag ok' }, '교육 한 장') : h('span', { class: 'tag' }, '교육 한 장 없음')));
            })));
      })));
    ui.eduTask = pickDefaultLesson();
    var t = taskById(ui.eduTask);
    return [head, curCard, lessonEditor(t), lessonPaperCard(t), aiLessonCard(t)];
  }
  function pickDefaultLesson() {
    if (ui.eduTask && taskById(ui.eduTask)) return ui.eduTask;
    var core = coreTasks();
    return ((core.filter(function (t) { return db.lessons[t.id]; })[0]) || core[0] || db.tasks[0]).id;
  }
  function curriculumAoa(cur) {
    var a = [['주차', '순서', '업무', '담당 직책', '난이도', '흐름도', '교육 한 장']];
    cur.weeks.forEach(function (w) {
      if (w.week === 1) a.push([1, 0, cur.orientation.title, '', '', '', '']);
      w.items.forEach(function (it, i) { a.push([w.week, i + 1, it.name, it.role, L.DIFF_LABEL[it.difficulty], it.hasFlow ? '있음' : '없음', it.hasLesson ? '있음' : '없음']); });
    });
    return a;
  }
  function lessonEditor(t) {
    var l = db.lessons[t.id], f = db.flows[t.id];
    var picker = fld('업무', taskPicker(t.id, function (v) { ui.eduTask = v; ui.aiLessonAnswer = ''; render(); setTimeout(function () { var x = document.getElementById('lessonCard'); if (x) x.scrollIntoView(); }, 30); }, '교육 한 장 업무'));
    var card = h('section', { class: 'card no-print', id: 'lessonCard' }, h('h2', null, '교육 한 장 만들기'), h('div', { class: 'filters' }, picker));
    if (!l) {
      add(card, [h('p', null, '「' + t.name + '」의 교육 한 장이 아직 없습니다.'),
        !(f && f.steps.length) ? h('p', { class: 'alert info' }, '흐름도가 있으면 판단 갈림 · 산출 문서 · 담당 같은 사실로 핵심 포인트와 확인 퀴즈 초안을 만듭니다. ③ 화면에서 단계 표를 먼저 적으면 좋습니다.') : null,
        h('div', { class: 'btn-row' },
          h('button', { type: 'button', class: 'btn btn-primary', onclick: function () { var d = L.draftLesson(t, f, db.docs); d.updated = today(); db.lessons[t.id] = L.cleanLesson(d); save(); render(); toast('흐름도 사실로 초안을 만들었습니다. 「자주 하는 실수」는 현장 경험으로 채워 주세요.'); } }, f && f.steps.length ? '흐름도로 초안 만들기' : '빈 양식으로 시작'),
          f && f.steps.length ? null : h('a', { class: 'btn', href: '#/flow', onclick: function () { ui.flowTask = t.id; } }, '흐름도 먼저 만들기'))]);
      return card;
    }
    function saveL() { l.updated = today(); db.lessons[t.id] = L.cleanLesson(l); l = db.lessons[t.id]; save(); refreshPaper(); }
    var purpose = h('textarea', { rows: 2 }); purpose.value = l.purpose;
    purpose.addEventListener('change', function () { l.purpose = purpose.value; saveL(); });
    var points = h('textarea', { rows: 5 }); points.value = l.points.join('\n');
    points.addEventListener('change', function () { l.points = points.value.split('\n'); saveL(); });
    var mistakes = h('textarea', { rows: 4, placeholder: '한 줄에 하나씩. 예: 불합격품에 식별 표시를 늦게 붙여 합격품과 섞인다.' }); mistakes.value = l.mistakes.join('\n');
    mistakes.addEventListener('change', function () { l.mistakes = mistakes.value.split('\n'); saveL(); });
    var quiz = [0, 1, 2].map(function (qi) {
      var q = l.quiz[qi] || { q: '', options: ['', '', '', ''], answer: 0, explain: '' };
      while (q.options.length < 4) q.options.push('');
      function setQ() { var arr = l.quiz.slice(); arr[qi] = q; l.quiz = arr.filter(Boolean); saveL(); }
      var qIn = h('input', { value: q.q, placeholder: '질문' }); qIn.addEventListener('change', function () { q.q = qIn.value; setQ(); });
      var ansSel = h('select', { 'aria-label': (qi + 1) + '번 정답' });
      var opts = q.options.map(function (o, oi) {
        var e = h('input', { value: o, placeholder: '보기 ' + (oi + 1), 'aria-label': (qi + 1) + '번 보기 ' + (oi + 1) });
        e.addEventListener('change', function () { q.options[oi] = e.value; setQ(); });
        var opt = h('option', { value: String(oi) }, '①②③④'.charAt(oi)); if (q.answer === oi) opt.selected = true; ansSel.appendChild(opt);
        return e;
      });
      ansSel.addEventListener('change', function () { q.answer = Number(ansSel.value); setQ(); });
      var ex = h('input', { value: q.explain, placeholder: '해설(한 문장)' }); ex.addEventListener('change', function () { q.explain = ex.value; setQ(); });
      return h('fieldset', { class: 'step' }, h('legend', null, '확인 퀴즈 ' + (qi + 1)), fld('질문', qIn), h('div', { class: 'opt-grid' }, opts), h('div', { class: 'step-grid' }, fld('정답', ansSel), fld('해설', ex)));
    });
    var linked = (l.docIds || []).map(docById).filter(Boolean);
    add(card, [h('div', { class: 'form-grid one' }, fld('목적', purpose), fld('핵심 포인트 (한 줄에 하나)', points, l.auto ? '흐름도 사실로 만든 초안입니다. 쉬운 말로 고쳐 주세요.' : null), fld('자주 하는 실수 (한 줄에 하나)', mistakes, '현장 경험이 필요한 칸이라 초안에서는 비워 둡니다(AI 초안을 쓸 수도 있음).')),
      h('p', { class: 'note' }, '관련 문서: ' + (linked.map(function (d) { return d.name; }).join(', ') || '없음') + ' — 흐름도의 입력 · 산출 문서에서 가져옵니다.'),
      quiz,
      h('div', { class: 'btn-row' },
        h('button', { type: 'button', class: 'btn', onclick: function () { if (!confirm('퀴즈 3문항을 흐름도 사실로 다시 만들까요? 지금 퀴즈는 바뀝니다.')) return; l.quiz = L.buildQuiz(t, (f && f.steps) || [], db.docs); saveL(); render(); } }, '퀴즈를 흐름도로 다시 만들기'),
        h('button', { type: 'button', class: 'btn', onclick: function () { l.docIds = L.flowDocRefs(f || { steps: [] }, db.docs).ids; saveL(); render(); } }, '관련 문서 다시 읽기'),
        h('button', { type: 'button', class: 'btn btn-danger', onclick: function () { if (confirm('「' + t.name + '」 교육 한 장을 지울까요?')) { delete db.lessons[t.id]; save(); render(); } } }, '교육 한 장 지우기'))]);
    return card;
  }
  function lessonPaper(t) {
    var l = db.lessons[t.id], f = db.flows[t.id];
    if (!l) return h('p', { class: 'note' }, '교육 한 장을 만들면 여기에 인쇄용 한 장이 보입니다.');
    var linked = (l.docIds || []).map(docById).filter(Boolean);
    return h('div', { class: 'rp lesson' },
      h('div', { class: 'lesson-top' }, h('span', { class: 'stage' }, '신입사원 교육 한 장'), h('span', { class: 'note' }, '품질경영팀 · ' + (l.updated || today()))),
      h('h1', null, t.name),
      h('p', { class: 'meta' }, ['주기 ' + (t.cycle || '미상'), '1회 ' + (t.hours || '미상'), '주 담당 ' + (t.role || '미상'), '난이도 ' + L.DIFF_LABEL[t.difficulty || 2]].join(' · ')),
      h('h2', null, '1. 목적'), h('p', null, l.purpose || '(비어 있음)'),
      h('h2', null, '2. 업무 흐름'), f && f.steps.length ? h('div', { class: 'flow-wrap paper-flow' }) : h('p', { class: 'note' }, '흐름도가 아직 없습니다.'),
      h('div', { class: 'two-col' },
        h('div', null, h('h2', null, '3. 핵심 포인트'), l.points.length ? h('ul', null, l.points.map(function (p) { return h('li', null, p); })) : h('p', { class: 'note' }, '(비어 있음)')),
        h('div', null, h('h2', null, '4. 자주 하는 실수'), l.mistakes.length ? h('ul', null, l.mistakes.map(function (p) { return h('li', null, p); })) : h('p', { class: 'note' }, '(현장 경험으로 채워 주세요)'))),
      linked.length ? [h('h2', null, '5. 함께 볼 문서'), h('p', null, linked.map(function (d) { return (d.code ? d.code + ' ' : '') + d.name + (d.version ? '(' + d.version + ')' : ''); }).join(', '))] : null,
      h('h2', null, (linked.length ? '6' : '5') + '. 확인 퀴즈'),
      l.quiz.length ? h('ol', { class: 'quiz' }, l.quiz.map(function (q) {
        return h('li', null, h('p', { class: 'q' }, q.q), h('ul', { class: 'opts' }, q.options.map(function (o, k) { return h('li', null, '①②③④⑤'.charAt(k) + ' ' + o); })));
      })) : h('p', { class: 'note' }, '(퀴즈가 없습니다)'),
      l.quiz.length ? h('p', { class: 'answers' }, '정답: ' + l.quiz.map(function (q, i) { return (i + 1) + '번 ' + '①②③④⑤'.charAt(q.answer) + (q.explain ? '(' + q.explain + ')' : ''); }).join(' · ')) : null);
  }
  function lessonPaperCard(t) {
    var l = db.lessons[t.id];
    return h('section', { class: 'card paper', id: 'paperCard' }, h('div', { class: 'card-head no-print' }, h('h2', null, '인쇄용 한 장 미리 보기'),
      l ? h('div', { class: 'btn-row' },
        h('button', { type: 'button', class: 'btn btn-primary', onclick: function () { printSection(document.getElementById('paperCard')); } }, '인쇄 / PDF'),
        h('button', { type: 'button', class: 'btn', onclick: function () { exportLessonWord(t); } }, 'Word 로')) : null),
      h('div', { id: 'paperBody' }, lessonPaper(t)));
  }
  function refreshPaper() {
    var b = document.getElementById('paperBody'); if (!b) return;
    var t = taskById(ui.eduTask); b.innerHTML = ''; b.appendChild(lessonPaper(t)); fillPaperFlow(t);
  }
  function fillPaperFlow(t) {
    var pf = document.querySelector('.paper-flow'), f = db.flows[t.id];
    if (pf && f && f.steps.length) pf.innerHTML = L.flowSvg(L.layoutFlow(f.steps), {});
  }
  function exportLessonWord(t) {
    var l = db.lessons[t.id], f = db.flows[t.id];
    var e = function (s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); };
    var linked = (l.docIds || []).map(docById).filter(Boolean);
    var html = '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><title>교육 한 장 — ' + e(t.name) + '</title>' +
      '<style>body{font-family:"맑은 고딕",sans-serif;font-size:10.5pt} table{border-collapse:collapse;margin:6px 0;width:100%} th,td{border:1px solid #999;padding:3px 6px;font-size:9.5pt;vertical-align:top} th{background:#eef2f7} h1{font-size:17pt;margin:0 0 4pt} h2{font-size:12.5pt;margin-top:12pt;color:#0f2544} .meta{color:#555}</style></head><body>' +
      '<p class="meta">신입사원 교육 한 장 · 품질경영팀 · ' + e(l.updated || today()) + '</p><h1>' + e(t.name) + '</h1>' +
      '<p class="meta">주기 ' + e(t.cycle || '미상') + ' · 1회 ' + e(t.hours || '미상') + ' · 주 담당 ' + e(t.role || '미상') + ' · 난이도 ' + L.DIFF_LABEL[t.difficulty || 2] + '</p>' +
      '<h2>1. 목적</h2><p>' + e(l.purpose) + '</p><h2>2. 업무 흐름</h2>' +
      (f && f.steps.length ? '<table><tr><th>순서</th><th>단계</th><th>담당</th><th>입력 문서</th><th>산출 문서</th><th>갈림</th></tr>' + f.steps.map(function (s, i) {
        var tg = L.stepTargets(f.steps, i), br = s.question ? '예 → ' + L.stepName(f.steps, tg[0].to) + ' / 아니오 → ' + (tg[1].to == null ? '-' : L.stepName(f.steps, tg[1].to)) : (tg[0].to === 'end' ? '끝' : tg[0].to !== i + 2 ? '→ ' + L.stepName(f.steps, tg[0].to) : '');
        return '<tr><td>' + (i + 1) + '</td><td>' + e(s.question ? '[판단] ' + s.question : s.name) + '</td><td>' + e(s.role) + '</td><td>' + e(s.inputs) + '</td><td>' + e(s.outputs) + '</td><td>' + e(br) + '</td></tr>';
      }).join('') + '</table><p class="meta">흐름도 그림은 ③ 업무 흐름도 화면에서 PNG 로 받아 이 자리에 붙일 수 있습니다.</p>' : '<p>(흐름도 없음)</p>') +
      '<h2>3. 핵심 포인트</h2><ul>' + l.points.map(function (p) { return '<li>' + e(p) + '</li>'; }).join('') + '</ul>' +
      '<h2>4. 자주 하는 실수</h2><ul>' + l.mistakes.map(function (p) { return '<li>' + e(p) + '</li>'; }).join('') + '</ul>' +
      (linked.length ? '<h2>5. 함께 볼 문서</h2><p>' + linked.map(function (d) { return e((d.code ? d.code + ' ' : '') + d.name); }).join(', ') + '</p>' : '') +
      '<h2>' + (linked.length ? 6 : 5) + '. 확인 퀴즈</h2>' + l.quiz.map(function (q, i) { return '<p><b>' + (i + 1) + '. ' + e(q.q) + '</b><br>' + q.options.map(function (o, k) { return '①②③④⑤'.charAt(k) + ' ' + e(o); }).join('&nbsp;&nbsp; ') + '</p>'; }).join('') +
      '<p class="meta">정답: ' + l.quiz.map(function (q, i) { return (i + 1) + '번 ' + '①②③④⑤'.charAt(q.answer); }).join(' · ') + '</p></body></html>';
    download('교육한장_' + safe(t.name) + '.doc', new Blob(['﻿' + html], { type: 'application/msword' }));
  }
  function aiLessonCard(t) {
    var f = db.flows[t.id], l = db.lessons[t.id];
    var prompt = L.lessonPrompt(t, f, db.docs, l);
    var box = h('textarea', { rows: 8, readonly: true, class: 'mono' }); box.value = prompt;
    var ans = h('textarea', { rows: 8, placeholder: '「목적: / 핵심 포인트: / 자주 하는 실수: / 퀴즈:」 형식의 AI 답을 붙여 넣어 주세요.' }); ans.value = ui.aiLessonAnswer;
    ans.addEventListener('input', function () { ui.aiLessonAnswer = ans.value; });
    function apply(text) {
      var r = L.parseLessonAnswer(text);
      var cur = db.lessons[t.id] || { purpose: '', points: [], mistakes: [], quiz: [], docIds: f ? L.flowDocRefs(f, db.docs).ids : [] };
      var n = r.lesson, changed = [];
      if (n.purpose) { cur.purpose = n.purpose; changed.push('목적'); }
      if (n.points.length) { cur.points = n.points; changed.push('핵심 포인트'); }
      if (n.mistakes.length) { cur.mistakes = n.mistakes; changed.push('자주 하는 실수'); }
      if (n.quiz.length) { cur.quiz = n.quiz.slice(0, 3); changed.push('퀴즈 ' + Math.min(3, n.quiz.length) + '문항'); }
      if (!changed.length) { toast(r.warnings[0] || '읽을 내용이 없습니다.', true); return; }
      cur.auto = false; cur.updated = today(); db.lessons[t.id] = L.cleanLesson(cur); ui.aiLessonAnswer = ''; save(); render();
      toast('반영: ' + changed.join(' · ') + (r.warnings.length ? ' — ' + r.warnings.join(' ') : '') + ' 사실과 맞는지 꼭 검토해 주세요.', !!r.warnings.length);
    }
    return h('section', { class: 'card no-print' }, h('h2', null, 'AI 로 교육 한 장 초안 (반자동)'),
      h('p', { class: 'note' }, '단계 표와 관련 문서 이름만 담은 프롬프트입니다. AI 답의 목적 · 핵심 포인트 · 자주 하는 실수 · 퀴즈를 읽어 위 칸에 넣습니다(빈 칸은 그대로 둠). 숫자 · 기준값 · 조항 번호는 반드시 원문 문서와 대조해 주세요.'),
      !(f && f.steps.length) ? h('p', { class: 'alert info' }, '흐름도가 없으면 AI 에 줄 사실이 업무명 · 주기뿐입니다. ③ 화면에서 단계 표를 먼저 적는 것을 권합니다.') : null,
      h('details', null, h('summary', null, '프롬프트 보기'), box),
      h('div', { class: 'btn-row', style: 'margin:10px 0' },
        h('button', { type: 'button', class: 'btn btn-primary', onclick: function () { copyText(prompt); } }, '프롬프트 복사'),
        AIP.sendButton('설정한 AI 서버로 보내기(선택)', function () { return prompt; }, function (text) { ans.value = text; ui.aiLessonAnswer = text; toast('AI 답을 받았습니다. 「읽어서 반영」을 눌러 주세요.'); },
          { toast: toast, settingsHref: '#/settings', system: '너는 제조업 품질 신입사원 교육 자료를 쓰는 보조야. 주어진 단계 표 밖의 숫자·조항을 만들지 마.' })),
      fld('AI 답 붙여 넣기', ans),
      h('div', { class: 'btn-row', style: 'margin-top:8px' }, h('button', { type: 'button', class: 'btn', onclick: function () { apply(ans.value); } }, '읽어서 반영')));
  }

  /* ── 설정 ───────────────────────────────── */
  function pageSettings() {
    var s = settings();
    function num(v, step) { return h('input', { type: 'number', min: 0, step: step || 1, inputmode: 'decimal', value: v }); }
    var inp = { irregularPerYear: num(s.irregularPerYear), workDays: num(s.workDays), dayHours: num(s.dayHours, 0.5), staleMonths: num(s.staleMonths), weeks: num(s.weeks), coreMin: num(s.coreMin), coreMax: num(s.coreMax), coreTarget: num(s.coreTarget) };
    function saveS() {
      var p = Object.assign({}, db.settings); Object.keys(inp).forEach(function (k) { p[k] = inp[k].value === '' ? null : Number(inp[k].value); });
      db.settings = L.cleanSettings(p); save(); toast('설정을 저장했습니다.'); render();
    }
    var backup = h('input', { type: 'file', accept: '.json' });
    backup.addEventListener('change', function () {
      var f = backup.files[0]; if (!f) return;
      f.text().then(function (t) {
        var o = JSON.parse(t); if (!o || !Array.isArray(o.tasks)) throw new Error('이 도구의 백업 파일이 아닙니다.');
        db = L.restoreDb(o); save(); toast('백업을 불러왔습니다(업무 ' + db.tasks.length + ' · 문서 ' + db.docs.length + ').'); render();
      }).catch(function (e) { toast('불러오지 못했습니다: ' + e.message, true); });
    });
    return [pageHead('설정', '기준 · AI 연결 · 백업'),
      h('section', { class: 'card' }, h('h2', null, '계산 기준'),
        h('div', { class: 'form-grid' },
          fld('「수시 · 발생 시」 업무를 1년에 몇 번으로', inp.irregularPerYear, '점수의 빈도에 씁니다(기본 12 = 한 달에 한 번 꼴)'),
          fld('「매일」 = 1년 근무일', inp.workDays), fld('「1일」 = 몇 시간', inp.dayHours),
          fld('핵심 업무 최소', inp.coreMin), fld('핵심 업무 최대', inp.coreMax), fld('추천 개수', inp.coreTarget),
          fld('오래된 버전 기준(개월)', inp.staleMonths, '개정한 지 이만큼 지난 문서를 체크리스트에 올립니다'),
          fld('신입 교육 기간(주)', inp.weeks)),
        h('div', { class: 'btn-row', style: 'margin-top:12px' },
          h('button', { type: 'button', class: 'btn btn-primary', onclick: saveS }, '저장'),
          h('button', { type: 'button', class: 'btn', onclick: function () { db.settings = L.cleanSettings({}); save(); render(); } }, '기본값으로'))),
      AIP.settingsCard({ toast: toast, onChange: render }),
      h('section', { class: 'card' }, h('h2', null, '백업'),
        h('p', { class: 'note' }, '업무 · 문서 · 흐름도 · 교육 자료는 이 브라우저에만 있습니다. 다른 PC 로 옮기거나 브라우저 정리 전에 JSON 으로 받아 두세요. 팀원에게 넘길 때도 이 파일을 주고받으면 됩니다.'),
        h('div', { class: 'btn-row' },
          h('button', { type: 'button', class: 'btn', onclick: function () { download('품질업무맵_백업_' + today() + '.json', new Blob([JSON.stringify(db)], { type: 'application/json' })); } }, 'JSON 백업 내려받기'),
          h('label', { class: 'btn' }, backup, 'JSON 백업 불러오기')))];
  }

  /* ── 라우터 ─────────────────────────────── */
  var PAGES = [
    { id: 'import', no: '0', t: '가져오기', s: '업무 목록 · 문서 목록 엑셀', fn: pageImport },
    { id: 'core', no: '①', t: '핵심 업무 선정', s: '점수 · 10~15개', fn: pageCore },
    { id: 'docs', no: '②', t: '문서 맵', s: '연결표 · 누락 체크리스트', fn: pageDocs },
    { id: 'flow', no: '③', t: '업무 흐름도', s: '단계 표 → 직책별 흐름도', fn: pageFlow },
    { id: 'edu', no: '④', t: '신입 교육', s: '커리큘럼 · 교육 한 장', fn: pageEdu },
    { id: 'settings', no: '설', t: '설정', s: '기준 · AI · 백업', fn: pageSettings }
  ];
  function route() { var id = (location.hash || '').replace(/^#\//, '').split('?')[0]; return PAGES.filter(function (p) { return p.id === id; })[0] || (db.tasks.length ? PAGES[1] : PAGES[0]); }
  function render() {
    var p = route();
    var nav = document.getElementById('nav'); nav.innerHTML = '';
    PAGES.forEach(function (x) {
      nav.appendChild(h('a', { href: '#/' + x.id, 'aria-current': x === p ? 'page' : null }, h('span', { class: 'no' }, x.no), h('span', { class: 't' }, x.t), h('span', { class: 's' }, x.s)));
    });
    var flows = Object.keys(db.flows).filter(function (k) { return db.flows[k].steps.length; }).length;
    document.getElementById('dataChip').textContent = db.tasks.length ? '업무 ' + db.tasks.length + ' · 핵심 ' + db.core.length + ' · 문서 ' + db.docs.length + ' · 흐름도 ' + flows + ' · 교육 한 장 ' + Object.keys(db.lessons).length : '데이터 없음';
    var b = document.getElementById('sampleBanner');
    b.hidden = !db.sample;
    b.textContent = '지금 보시는 것은 가상 샘플입니다 — 일반적인 제조업 품질 업무로 지어낸 업무 52개 · 문서 24개(문서번호 · 개정일 · 담당 포함)와 흐름도 3개(수입검사 · 부적합품 처리 · 고객 클레임 대응)입니다. 문서 맵 체크리스트에 걸리도록 없는 문서 · 고아 문서 · 오래된 버전을 일부러 심어 두었습니다. 실제 파일을 넣기 전에 「모든 데이터 지우기」를 해 주세요.';
    main.innerHTML = '';
    add(main, p.fn());
    if (p.id === 'edu') fillPaperFlow(taskById(ui.eduTask));
    document.title = p.t + ' — 품질 업무 맵';
    save();
  }
  window.addEventListener('hashchange', function () { render(); main.focus(); window.scrollTo(0, 0); });
  render();
})();
