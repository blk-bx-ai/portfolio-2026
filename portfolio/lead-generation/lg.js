/* Lead generation pages: small interactions. All copy is in the HTML; this only adds behaviour. */
(function () {
  'use strict';
  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function whenVisible(el, fn, once) {
    if (!('IntersectionObserver' in window)) { fn(); return; }
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { fn(); if (once !== false) io.unobserve(el); } });
    }, { threshold: 0.25 });
    io.observe(el);
  }

  /* reveal on scroll */
  $$('.reveal').forEach(function (el) {
    if (reduced || !('IntersectionObserver' in window)) { el.classList.add('is-in'); return; }
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } });
    }, { threshold: 0.12 });
    io.observe(el);
  });

  /* count-up numbers */
  $$('[data-count]').forEach(function (el) {
    var end = parseFloat(el.getAttribute('data-count')), suffix = el.getAttribute('data-suffix') || '';
    if (reduced) { el.textContent = end + suffix; return; }
    whenVisible(el, function () {
      var t0 = null;
      function step(t) {
        if (t0 === null) t0 = t;
        var p = Math.min((t - t0) / 900, 1), v = Math.round(end * (1 - Math.pow(1 - p, 3)));
        el.textContent = v + suffix;
        if (p < 1) requestAnimationFrame(step);
      }
      el.textContent = '0' + suffix;
      requestAnimationFrame(step);
    });
  });

  /* path simulators */
  $$('.sim').forEach(function (sim) {
    var nodes = {}, token = 0, out = $('.result', sim);
    $$('.node[data-step]', sim).forEach(function (n) { nodes[n.getAttribute('data-step')] = n; });
    var choices = $$('.choice', sim);
    function clear() {
      sim.classList.remove('is-running');
      Object.keys(nodes).forEach(function (k) {
        nodes[k].className = nodes[k].className.replace(/\bis-(on|end-\w+)\b/g, '').trim();
        var s = $('.node-sub', nodes[k]); if (s) s.textContent = '';
      });
    }
    function run(btn, auto) {
      var my = ++token, path = btn.getAttribute('data-path').split(','), tone = btn.getAttribute('data-end') || 'ok';
      var subs = {}; try { subs = JSON.parse(btn.getAttribute('data-subs') || '{}'); } catch (e) {}
      choices.forEach(function (c) { c.setAttribute('aria-pressed', c === btn ? 'true' : 'false'); });
      clear(); sim.classList.add('is-running');
      out.className = 'result'; out.innerHTML = '<span class="fictional">Following the example through…</span>';
      var i = 0;
      (function next() {
        if (my !== token) return;
        var id = path[i], n = nodes[id];
        if (n) { n.classList.add('is-on'); var s = $('.node-sub', n); if (s && subs[id]) s.textContent = subs[id]; }
        i++;
        if (i < path.length) { reduced ? next() : setTimeout(next, 420); return; }
        if (n) n.classList.add('is-end-' + tone);
        out.className = 'result ' + tone;
        out.innerHTML = '<strong>' + btn.getAttribute('data-title') + '</strong>' + btn.getAttribute('data-text');
      })();
    }
    choices.forEach(function (c) { c.addEventListener('click', function () { run(c); }); });
    if (choices[0] && sim.hasAttribute('data-autoplay') && !reduced) whenVisible(sim, function () {
      if (!choices.some(function (c) { return c.getAttribute('aria-pressed') === 'true'; })) run(choices[0], true);
    });
  });

  /* query builder */
  $$('[data-qb]').forEach(function (root) {
    var locs = $$('[data-qb-loc]', root), tpls = $$('[data-qb-tpl]', root), pool = $('[data-qb-pool]', root),
        log = $('[data-qb-log]', root), runBtn = $('[data-qb-run]', root), state = {}, tick = 0, justKey = null;
    function build() {
      var items = [];
      locs.forEach(function (l) { if (!l.checked) return; tpls.forEach(function (t) {
        if (!t.checked) return;
        items.push({ key: l.value + '|' + t.value, text: t.value.replace('[LOCATION]', l.value) });
      }); });
      return items;
    }
    function render() {
      var items = build(); pool.innerHTML = '';
      if (!items.length) { pool.innerHTML = '<li><span>No active queries</span></li>'; runBtn.disabled = true; return items; }
      runBtn.disabled = false;
      items.forEach(function (it) {
        var li = document.createElement('li'), last = state[it.key] || 0;
        if (it.key === justKey) li.className = 'just';
        li.innerHTML = '<span></span><span class="chip' + (last ? ' on' : '') + '">' + (last ? 'run ' + last : 'never run') + '</span>';
        li.firstChild.textContent = it.text; pool.appendChild(li);
      });
      return items;
    }
    locs.concat(tpls).forEach(function (c) { c.addEventListener('change', function () { justKey = null; render(); log.textContent = ''; }); });
    runBtn.addEventListener('click', function () {
      var items = build(); if (!items.length) return;
      var pick = items[0];
      items.forEach(function (it) { if ((state[it.key] || 0) < (state[pick.key] || 0)) pick = it; });
      state[pick.key] = ++tick; justKey = pick.key; render();
      log.textContent = 'Run ' + tick + ': “' + pick.text + '”';
    });
    render();
  });

  /* paced queue */
  $$('[data-queue]').forEach(function (root) {
    var n = parseInt(root.getAttribute('data-n') || '5', 10), box = $('.queue', root), clock = $('.q-clock', root),
        play = $('[data-queue-play]', root), fail = $('[data-queue-fail]', root), reset = $('[data-queue-reset]', root),
        msg = $('[data-queue-msg]', root), timer = null, idx, mins, failNext;
    function init() {
      clearInterval(timer); timer = null; idx = 0; mins = 0; failNext = false; box.innerHTML = '';
      for (var i = 1; i <= n; i++) { var d = document.createElement('div'); d.className = 'q-item'; d.innerHTML = 'Lead ' + i + '<small>waiting</small>'; box.appendChild(d); }
      clock.textContent = '+0 min'; play.textContent = 'Start the queue'; play.disabled = false; fail.disabled = false;
      fail.textContent = 'Make the next upload fail'; msg.textContent = '';
    }
    function tick() {
      if (idx >= n) { clearInterval(timer); timer = null; play.textContent = 'Finished'; play.disabled = true; fail.disabled = true; return; }
      mins += 15; clock.textContent = '+' + mins + ' min';
      var el = box.children[idx], s = $('small', el);
      if (failNext) { el.className = 'q-item fail'; s.textContent = 'error · skipped'; failNext = false; fail.textContent = 'Make the next upload fail'; fail.disabled = false; msg.textContent = 'One record failed and was skipped. The queue carried on with the next lead.'; }
      else { el.className = 'q-item done'; s.textContent = 'uploaded · +' + mins + ' min'; }
      idx++;
      if (idx >= n) { clearInterval(timer); timer = null; play.textContent = 'Finished'; play.disabled = true; fail.disabled = true; }
    }
    play.addEventListener('click', function () {
      if (timer) { clearInterval(timer); timer = null; play.textContent = 'Resume'; return; }
      play.textContent = 'Pause'; tick(); if (idx < n) timer = setInterval(tick, reduced ? 250 : 1100);
    });
    fail.addEventListener('click', function () { failNext = true; fail.textContent = 'Next upload will fail'; fail.disabled = true; });
    reset.addEventListener('click', init);
    init();
  });

  /* break one stage */
  $$('[data-cmp]').forEach(function (root) {
    var note = {}, lanes = $$('.lane', root);
    function resetAll() {
      $$('.stage', root).forEach(function (s) { s.className = 'stage'; $('em', s).textContent = 'running'; });
      lanes.forEach(function (l) { $('.lane-note', l).textContent = l.getAttribute('data-idle'); });
    }
    lanes.forEach(function (lane) {
      var shared = lane.getAttribute('data-mode') === 'shared', stages = $$('.stage', lane);
      stages.forEach(function (st) {
        st.addEventListener('click', function () {
          resetAll();
          stages.forEach(function (o) {
            if (o === st) { o.className = 'stage is-broken'; $('em', o).textContent = 'failed'; }
            else if (shared) { o.className = 'stage is-halted'; $('em', o).textContent = 'halted'; }
          });
          $('.lane-note', lane).textContent = shared ? lane.getAttribute('data-fail') : lane.getAttribute('data-fail');
        });
      });
    });
    var r = $('[data-cmp-reset]', root); if (r) r.addEventListener('click', resetAll);
    resetAll();
  });

  /* field explorer */
  $$('[data-fields]').forEach(function (root) {
    var btns = $$('button[data-col]', root), info = $('.field-info', root), cells = $$('[data-col]', root).filter(function (e) { return e.tagName !== 'BUTTON'; });
    btns.forEach(function (b) {
      b.addEventListener('click', function () {
        var col = b.getAttribute('data-col');
        btns.forEach(function (o) { o.setAttribute('aria-pressed', o === b ? 'true' : 'false'); });
        cells.forEach(function (c) { c.classList.toggle('is-hl', c.getAttribute('data-col') === col); });
        info.innerHTML = '<strong>' + b.textContent + '.</strong> ' + b.getAttribute('data-info');
      });
    });
    if (btns[0]) btns[0].click();
  });

  /* add an inbox */
  $$('[data-inboxes]').forEach(function (root) {
    var box = $('.inboxes', root), btn = $('[data-add-inbox]', root), count = $('[data-inbox-count]', root), n = box.children.length;
    btn.addEventListener('click', function () {
      n++; var d = document.createElement('div'); d.className = 'inbox warming'; d.innerHTML = 'Inbox ' + n + '<small>warming up…</small>'; box.appendChild(d);
      count.textContent = n; btn.disabled = true;
      setTimeout(function () { d.className = 'inbox'; $('small', d).textContent = 'warmed up · daily limit'; btn.disabled = false; }, reduced ? 200 : 1500);
    });
  });
})();
