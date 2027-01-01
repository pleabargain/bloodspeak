// Speak & Shine web UI. The criteria and the report text come from contest.wasm (Blood).
(function () {
  'use strict';

  var STORE_KEY = 'speak-and-shine-draft-v1';
  var FONT_KEY = 'speak-and-shine-font';
  var ex = null;
  var criteria = [];

  var $ = function (id) { return document.getElementById(id); };

  // ---- Font size control ----
  var fontScale = 1;
  function applyFont(scale) {
    fontScale = Math.min(1.8, Math.max(0.8, Math.round(scale * 10) / 10));
    document.documentElement.style.fontSize = (16 * fontScale) + 'px';
    $('font-val').textContent = Math.round(fontScale * 100) + '%';
    try { localStorage.setItem(FONT_KEY, String(fontScale)); } catch (e) {}
  }
  try {
    var savedFont = parseFloat(localStorage.getItem(FONT_KEY));
    if (savedFont) fontScale = savedFont;
  } catch (e) {}
  applyFont(fontScale);
  $('font-down').addEventListener('click', function () { applyFont(fontScale - 0.1); });
  $('font-up').addEventListener('click', function () { applyFont(fontScale + 0.1); });

  // ---- WebAssembly ----
  function callWasm(text) {
    var bytes = new TextEncoder().encode(text);
    var inLen = Math.max(1, bytes.length);
    var inPtr = ex.blood_alloc(inLen, 1);
    new Uint8Array(ex.memory.buffer, inPtr, bytes.length).set(bytes);
    var cap = 65536;
    var outPtr = ex.blood_alloc(cap, 1);
    var n = ex.b_request(inPtr, bytes.length, outPtr, cap);
    if (n < 0) {
      cap = -n + 16;
      outPtr = ex.blood_alloc(cap, 1);
      n = ex.b_request(inPtr, bytes.length, outPtr, cap);
    }
    var out = new TextDecoder().decode(new Uint8Array(ex.memory.buffer, outPtr, n));
    ex.blood_free(inPtr, inLen);
    ex.blood_free(outPtr, cap);
    return out;
  }

  function band(score, max, vg, good) {
    if (score >= max) return 'Excellent';
    if (score >= vg) return 'Very Good';
    if (score >= good) return 'Good';
    return 'Fair';
  }

  function clean(value) {
    return String(value || '').replace(/[\r\n]+/g, ' ').replace(/~\|~/g, '~ | ~').trim();
  }

  // ---- State ----
  var state = {
    contest: 0,
    contestant: '',
    evaluator: '',
    title: '',
    date: '',
    test: '',
    scores: [],
    notes: [],
    comments: ''
  };

  function today() {
    var d = new Date();
    var m = ('0' + (d.getMonth() + 1)).slice(-2);
    var day = ('0' + d.getDate()).slice(-2);
    return d.getFullYear() + '-' + m + '-' + day;
  }

  function saveDraft() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) {}
    $('saved').textContent = 'Draft saved on this device.';
  }

  function loadDraft() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      if (!raw) return;
      var d = JSON.parse(raw);
      if (d && typeof d === 'object') {
        state.contest = Number(d.contest) || 0;
        state.contestant = String(d.contestant || '');
        state.evaluator = String(d.evaluator || '');
        state.title = String(d.title || '');
        state.date = String(d.date || '');
        state.test = String(d.test || '');
        state.comments = String(d.comments || '');
        if (Array.isArray(d.scores)) state.scores = d.scores.map(Number);
        if (Array.isArray(d.notes)) state.notes = d.notes.map(String);
      }
    } catch (e) {}
  }

  // ---- Render form for the selected contest ----
  function renderItems() {
    var c = criteria[state.contest];
    if (!c) return;
    $('timing').textContent = 'Timing: ' + c.timing;
    $('test-wrap').hidden = !c.testSpeech;

    var scores = [];
    var notes = [];
    for (var i = 0; i < c.items.length; i++) {
      scores.push(typeof state.scores[i] === 'number' && !isNaN(state.scores[i]) ? state.scores[i] : 0);
      notes.push(state.notes[i] || '');
    }
    state.scores = scores;
    state.notes = notes;

    var wrap = $('items');
    wrap.textContent = '';
    var lastGroup = '';
    c.items.forEach(function (it, idx) {
      if (it.group !== lastGroup) {
        lastGroup = it.group;
        var g = document.createElement('div');
        g.className = 'group';
        g.textContent = it.group + ' (' + it.groupTotal + ' points)';
        wrap.appendChild(g);
      }
      var box = document.createElement('div');
      box.className = 'item';

      var head = document.createElement('div');
      head.className = 'item-head';
      var name = document.createElement('span');
      name.className = 'item-name';
      name.textContent = it.name;
      var hint = document.createElement('span');
      hint.className = 'item-hint';
      hint.textContent = it.hint;
      head.appendChild(name);
      head.appendChild(hint);
      box.appendChild(head);

      var desc = document.createElement('p');
      desc.className = 'desc';
      desc.textContent = it.desc;
      box.appendChild(desc);

      var row = document.createElement('div');
      row.className = 'score-row';
      var range = document.createElement('input');
      range.type = 'range';
      range.min = '0';
      range.max = String(it.max);
      range.step = '1';
      range.value = String(state.scores[idx]);
      range.id = 'score-' + idx;
      range.setAttribute('aria-label', it.name + ' points, 0 to ' + it.max);
      var val = document.createElement('span');
      val.className = 'score-val';
      function showVal() {
        var s = Number(range.value);
        val.textContent = s + ' / ' + it.max + ' · ' + band(s, it.max, it.veryGood, it.good);
      }
      showVal();
      range.addEventListener('input', function () {
        state.scores[idx] = Number(range.value);
        showVal();
        update();
      });
      row.appendChild(range);
      row.appendChild(val);
      box.appendChild(row);

      var note = document.createElement('input');
      note.type = 'text';
      note.placeholder = 'Optional note: what you saw and heard';
      note.value = state.notes[idx];
      note.setAttribute('aria-label', 'Note for ' + it.name);
      note.addEventListener('input', function () {
        state.notes[idx] = clean(note.value);
        update();
      });
      box.appendChild(note);

      wrap.appendChild(box);
    });
  }

  function buildRequest() {
    var c = criteria[state.contest];
    var lines = [
      'contest=' + state.contest,
      'contestant=' + clean(state.contestant),
      'evaluator=' + clean(state.evaluator),
      'title=' + clean(state.title),
      'date=' + clean(state.date),
      'test=' + clean(state.test),
      'scores=' + state.scores.join(','),
      'notes=' + state.notes.map(function (n) { return clean(n).replace(/\|/g, '/'); }).join('~|~')
    ];
    var comments = String(state.comments || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    lines.push('comments=' + comments);
    return { text: lines.join('\n'), contest: c };
  }

  function update() {
    saveDraft();
    if (!ex || !criteria[state.contest]) return;
    var req = buildRequest();
    var text = callWasm(req.text);
    $('output').value = text;
    var total = 0;
    for (var i = 0; i < state.scores.length; i++) total += state.scores[i];
    $('total').textContent = String(total);
  }

  function bindField(id, key) {
    $(id).value = state[key] || '';
    $(id).addEventListener('input', function () {
      state[key] = $(id).value;
      update();
    });
  }

  function setStatus(msg) {
    $('status').textContent = msg;
  }

  function shareWhatsApp() {
    var text = $('output').value;
    if (!text) return;
    window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank', 'noopener');
  }

  function shareEmail() {
    var text = $('output').value;
    if (!text) return;
    var c = criteria[state.contest];
    var subject = 'Speech evaluation: ' + (state.contestant || c.name);
    window.location.href = 'mailto:?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(text);
  }

  function copyText() {
    var out = $('output');
    out.focus();
    out.select();
    var done = function () { setStatus('Copied to clipboard.'); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(out.value).then(done, function () {
        try { document.execCommand('copy'); done(); } catch (e) {}
      });
    } else {
      try { document.execCommand('copy'); done(); } catch (e) {}
    }
  }

  function resetDraft() {
    try { localStorage.removeItem(STORE_KEY); } catch (e) {}
    state = {
      contest: 0, contestant: '', evaluator: '', title: '', date: today(),
      test: '', scores: [], notes: [], comments: ''
    };
    $('contest').value = '0';
    $('contestant').value = '';
    $('evaluator').value = '';
    $('title').value = '';
    $('date').value = state.date;
    $('test').value = '';
    $('comments').value = '';
    renderItems();
    update();
    setStatus('Draft cleared.');
  }

  function start() {
    loadDraft();
    if (!state.date) state.date = today();

    var wasmReady = fetch('contest.wasm')
      .then(function (res) {
        if (!res.ok) throw new Error('Cannot load contest.wasm: ' + res.status);
        return res.arrayBuffer();
      })
      .then(function (buf) { return WebAssembly.instantiate(buf, {}); })
      .then(function (result) {
        ex = result.instance.exports;
        criteria = JSON.parse(callWasm('criteria')).contests;
      });

    wasmReady.then(function () {
      var sel = $('contest');
      criteria.forEach(function (c, i) {
        var opt = document.createElement('option');
        opt.value = String(i);
        opt.textContent = c.name;
        sel.appendChild(opt);
      });
      if (state.contest < 0 || state.contest >= criteria.length) state.contest = 0;
      sel.value = String(state.contest);
      sel.addEventListener('change', function () {
        state.contest = Number(sel.value);
        state.scores = [];
        state.notes = [];
        renderItems();
        update();
      });
      bindField('contestant', 'contestant');
      bindField('evaluator', 'evaluator');
      bindField('title', 'title');
      bindField('date', 'date');
      bindField('test', 'test');
      bindField('comments', 'comments');
      $('date').addEventListener('change', function () { state.date = $('date').value; update(); });

      $('share-wa').addEventListener('click', shareWhatsApp);
      $('share-mail').addEventListener('click', shareEmail);
      $('copy').addEventListener('click', copyText);
      $('reset').addEventListener('click', resetDraft);

      renderItems();
      update();
    }).catch(function (err) {
      setStatus('Could not load the WebAssembly module. Serve this folder over HTTP or HTTPS. (' + err.message + ')');
    });
  }

  // ---- PWA: install button and offline cache ----
  var installBtn = $('install');
  var deferredPrompt = null;
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferredPrompt = e;
    installBtn.hidden = false;
  });
  installBtn.addEventListener('click', function () {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    deferredPrompt.userChoice.then(function () {
      deferredPrompt = null;
      installBtn.hidden = true;
    });
  });
  window.addEventListener('appinstalled', function () {
    deferredPrompt = null;
    installBtn.hidden = true;
  });
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    });
  }

  start();
})();
