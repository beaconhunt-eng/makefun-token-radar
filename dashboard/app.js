// Token Radar dashboard: renders window.RADAR (written by main.ts from the sealed snapshot).
// No network, no fetch: every number on this page comes from data.js beside it.
// The model, stated again so the page stands alone:
//   implied = TVL x peer multiple x (1 + clamp(change_7d,-60,120)/100 x growthWeight)
//             x (maturityFloor + min(age,1095)/1095 x (1 - maturityFloor))
// The sandbox below re-ranks from the same peer multiples with the sliders' values.
(function () {
  'use strict';
  var D = window.RADAR;
  if (!D) { document.getElementById('strip-line').textContent = 'No data: data.js did not load.'; return; }
  var $ = function (id) { return document.getElementById(id); };

  function fmt(n) {
    if (n === null || n === undefined) return '—';
    if (n >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (n >= 1e6) return '$' + (n / 1e6).toFixed(2) + 'M';
    if (n >= 1e3) return '$' + (n / 1e3).toFixed(1) + 'K';
    return '$' + Math.round(n).toLocaleString('en-US');
  }
  function fmtInt(n) { return '$' + Math.round(n).toLocaleString('en-US'); }
  function pct(n) {
    if (n === null || n === undefined) return 'n/a';
    return (n > 0 ? '+' : '') + n.toFixed(1) + '%';
  }
  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function ageText(r) { return r.age_days === null || r.age_days === undefined ? 'n/a' : r.age_days + 'd'; }

  // ---- header + integrity strip -------------------------------------------
  $('asof').textContent = 'Snapshot ' + D.as_of + ' · DefiLlama';
  $('counts').textContent = D.board_size + ' ranked · ' + D.live_size + ' live-token · model ' + D.model_version;
  $('m-asof').textContent = D.as_of;
  $('m-ranked').textContent = D.integrity.ranked;
  var I = D.integrity;
  $('strip-line').textContent = I.total + ' accounted for: ' + I.ranked + ' ranked + ' + I.live_mcap +
    ' live with a market cap + ' + I.token_recorded_no_mcap + ' token recorded, no market cap + ' +
    I.excluded + ' excluded = ' + I.total + '.';
  var reasons = [['CEX', I.excluded_by_reason.cex], ['Bridge', I.excluded_by_reason.bridge],
    ['Liquid Staking / Restaking', I.excluded_by_reason.liquid_staking], ['Wrapped / staked name', I.excluded_by_reason.wrapped],
    ['Versioned name', I.excluded_by_reason.versioned], ['Exchange-named', I.excluded_by_reason.exchange_named]];
  $('strip-reasons').innerHTML = reasons.map(function (r) {
    return '<li><b>' + r[1] + '</b> excluded: ' + r[0] + '</li>';
  }).join('');
  var L = D.validation.leave_one_out, W = D.validation.walk_forward;
  $('validation').innerHTML =
    '<strong>Leave-one-out</strong> (each of the ' + L.n_test + ' live protocols predicted from its category peers, itself excluded): ' +
    'median absolute error <strong>' + L.median_abs_pct_error + '%</strong>, against ' + L.peer_only_median_abs_pct_error + '% for the peer multiple alone. ' +
    '<strong>Walk-forward</strong> (multiples fit on the ' + W.n_fit + ' older live protocols, listed on or before ' + W.split_date + ', tested on the ' + W.n_test + ' newer): ' +
    'median absolute error <strong>' + W.median_abs_pct_error + '%</strong>, against ' + W.peer_only_median_abs_pct_error + '% peer-only.';

  // ---- filter controls -----------------------------------------------------
  var cats = [], chains = [];
  D.rows.forEach(function (r) {
    if (r.category && cats.indexOf(r.category) < 0) cats.push(r.category);
    r.chains.forEach(function (c) { if (chains.indexOf(c) < 0) chains.push(c); });
  });
  cats.sort(); chains.sort();
  $('cat').innerHTML = '<option value="">All categories</option>' + cats.map(function (c) { return '<option>' + esc(c) + '</option>'; }).join('');
  $('chain').innerHTML = '<option value="">All chains</option>' + chains.map(function (c) { return '<option>' + esc(c) + '</option>'; }).join('');

  var sandbox = { gw: D.model.growth_weight, mf: D.model.maturity_floor };
  function sandboxImplied(r) {
    var age = r.age_days === null || r.age_days === undefined ? D.model.unknown_age_days : r.age_days;
    var gm = 1 + (r.growth_pct / 100) * sandbox.gw;
    var mm = sandbox.mf + (Math.min(Math.max(age, 0), D.model.maturity_days) / D.model.maturity_days) * (1 - sandbox.mf);
    return Math.max(1, Math.round(r.tvl_usd * r.peer_multiple * gm * mm));
  }
  function sandboxActive() {
    return sandbox.gw !== D.model.growth_weight || sandbox.mf !== D.model.maturity_floor;
  }

  function filteredRows() {
    var q = $('q').value.trim().toLowerCase();
    var cat = $('cat').value, ch = $('chain').value, min = Number($('mintvl').value);
    var wl = $('watchonly').checked;
    var rows = D.rows.filter(function (r) {
      if (q && r.name.toLowerCase().indexOf(q) < 0 && r.slug.toLowerCase().indexOf(q) < 0) return false;
      if (cat && r.category !== cat) return false;
      if (ch && r.chains.indexOf(ch) < 0) return false;
      if (min && r.tvl_usd < min) return false;
      if (wl && !r.watchlist) return false;
      return true;
    });
    var sort = $('sort').value;
    var val = function (r) { return sandboxActive() ? sandboxImplied(r) : r.implied_value_usd; };
    rows.sort(function (a, b) {
      if (sort === 'tvl') return b.tvl_usd - a.tvl_usd || (a.slug < b.slug ? -1 : 1);
      if (sort === 'growth') return (b.change_7d === null ? -1e9 : b.change_7d) - (a.change_7d === null ? -1e9 : a.change_7d);
      if (sort === 'age') return (b.age_days === null ? -1 : b.age_days) - (a.age_days === null ? -1 : a.age_days);
      return val(b) - val(a) || (a.slug < b.slug ? -1 : 1);
    });
    return rows;
  }

  function renderBoard() {
    var rows = filteredRows();
    var sb = sandboxActive();
    $('resultline').textContent = rows.length + ' of ' + D.rows.length + ' ranked protocols' +
      (sb ? ' — sandbox order (growth weight ' + sandbox.gw.toFixed(2) + ', maturity floor ' + sandbox.mf.toFixed(2) + ')' : ' — ranked by implied value');
    $('rows').innerHTML = rows.map(function (r, i) {
      var imp = sb ? sandboxImplied(r) : r.implied_value_usd;
      var g = r.change_7d === null ? 'n/a' : pct(r.change_7d);
      var gcls = r.change_7d === null ? '' : (r.change_7d >= 0 ? 'pos' : 'neg');
      return '<tr data-slug="' + esc(r.slug) + '"><td class="num">' + (sb ? i + 1 : r.rank) + '</td>' +
        '<td><span class="nm">' + esc(r.name) + '</span> <span class="sl">' + esc(r.slug) + '</span>' +
        (r.watchlist ? ' <span class="badge wl">WATCHLIST</span>' : '') + '</td>' +
        '<td>' + esc(r.category || '—') + '</td><td>' + esc(r.chains.slice(0, 1).join(', ') || '—') + '</td>' +
        '<td class="num">' + fmt(r.tvl_usd) + '</td><td class="num ' + gcls + '">' + g + '</td>' +
        '<td class="num">' + ageText(r) + '</td><td class="num"><b>' + fmt(imp) + '</b></td>' +
        '<td class="num">' + fmt(r.low_usd) + '–' + fmt(r.high_usd) + '</td>' +
        '<td class="num">$' + r.usd_per_hour.toLocaleString('en-US') + '/h</td></tr>';
    }).join('');
    $('sandbox-note').textContent = sb
      ? 'Sandbox is on: the board above is re-ranked with growth weight ' + sandbox.gw.toFixed(2) + ' and maturity floor ' + sandbox.mf.toFixed(2) + '. Reset to return to the published board.'
      : '';
  }

  // ---- live tab ------------------------------------------------------------
  $('liverows').innerHTML = D.live.map(function (p, i) {
    return '<tr><td class="num">' + (i + 1) + '</td><td><span class="nm">' + esc(p.name) + '</span> <span class="sl">' + esc(p.slug) + '</span></td>' +
      '<td>' + esc(p.category || '—') + '</td><td class="num">' + fmt(p.tvl_usd) + '</td>' +
      '<td class="num"><b>' + fmt(p.mcap_usd) + '</b></td><td class="num">' + p.ratio.toFixed(4) + '×</td>' +
      '<td class="num">' + (p.change_7d === null ? 'n/a' : pct(p.change_7d)) + '</td></tr>';
  }).join('');

  // ---- detail drawer -------------------------------------------------------
  function openDetail(slug) {
    var r = null;
    for (var i = 0; i < D.rows.length; i++) if (D.rows[i].slug === slug) { r = D.rows[i]; break; }
    if (!r) return;
    var age = r.age_days === null ? D.model.unknown_age_days : r.age_days;
    var peerNote = r.peer_fallback
      ? 'fewer than ' + D.model.min_peers + ' live peers in ' + (r.category || 'this category') + ', so the global median is used'
      : r.peer_count + ' live peers in ' + (r.category || 'this category');
    $('d-body').innerHTML =
      '<p class="k">Rank #' + r.rank + (r.watchlist ? ' · <span class="badge wl">WATCHLIST</span>' : '') + '</p>' +
      '<h2 id="d-name">' + esc(r.name) + '</h2><p class="note">' + esc(r.slug) + ' · ' + esc(r.category || 'no category') + ' · ' + esc(r.chains.join(', ') || 'no chain listed') + '</p>' +
      '<div class="kv">' +
      '<div><div class="k">TVL</div><div class="v">' + fmt(r.tvl_usd) + '</div></div>' +
      '<div><div class="k">Implied value</div><div class="v">' + fmtInt(r.implied_value_usd) + '</div></div>' +
      '<div><div class="k">Peer multiple</div><div class="v">' + r.peer_multiple.toFixed(4) + '× <small>' + esc(peerNote) + '</small></div></div>' +
      '<div><div class="k">7d growth</div><div class="v">' + (r.change_7d === null ? 'n/a (0%)' : pct(r.change_7d)) + ' <small>→ ×' + r.growth_multiplier.toFixed(3) + '</small></div></div>' +
      '<div><div class="k">Maturity</div><div class="v">×' + r.maturity_multiplier.toFixed(3) + ' <small>' + age + ' days' + (r.age_days === null ? ' (age unknown, 365 assumed)' : '') + '</small></div></div>' +
      '<div><div class="k">Range low–high</div><div class="v">' + fmt(r.low_usd) + ' – ' + fmt(r.high_usd) + '</div></div>' +
      '<div><div class="k">Confidence</div><div class="v">' + r.confidence + '</div></div>' +
      '<div><div class="k">Listed</div><div class="v">' + (r.listed_at || 'unknown') + '</div></div></div>' +
      '<p class="note">Formula: TVL × peer multiple × growth multiplier × maturity multiplier. ' +
      'TVL ' + fmt(r.tvl_usd) + ' × ' + r.peer_multiple.toFixed(4) + ' × ' + r.growth_multiplier.toFixed(3) + ' × ' + r.maturity_multiplier.toFixed(3) +
      ' = ' + fmtInt(r.implied_value_usd) + '. This protocol records no token.</p>' +
      '<div class="verdict"><b>$' + r.usd_per_hour.toLocaleString('en-US') + ' / hour</b> — farm verdict. ' +
      'Capital $' + r.capital_usd + ', hold ' + r.hold_days + ' days, about ' + r.total_hours + ' active hours. ' +
      'Implied value × 0.01% assumed allocation ÷ ' + r.total_hours + ' hours. An entry estimate, not a promise.</div>' +
      '<h3>How to farm it — 7 steps</h3><ol class="steps">' +
      r.farm_steps.map(function (s) {
        var m = s.match(/^(.*?) Cost: (.*?) Time: (.*?)\.?$/);
        if (!m) return '<li>' + esc(s) + '</li>';
        return '<li>' + esc(m[1]) + '<span class="ct">Cost: ' + esc(m[2]) + ' · Time: ' + esc(m[3]) + '</span></li>';
      }).join('') + '</ol>';
    $('drawer').hidden = false;
    $('scrim').hidden = false;
  }
  function closeDetail() { $('drawer').hidden = true; $('scrim').hidden = true; }
  $('d-close').addEventListener('click', closeDetail);
  $('scrim').addEventListener('click', closeDetail);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeDetail(); });
  $('rows').addEventListener('click', function (e) {
    var tr = e.target.closest('tr[data-slug]');
    if (tr) openDetail(tr.getAttribute('data-slug'));
  });

  // ---- tabs ----------------------------------------------------------------
  var tabs = document.querySelectorAll('.tabs button');
  function showTab(name) {
    tabs.forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-tab') === name); });
    $('view-board').hidden = name !== 'board';
    $('view-live').hidden = name !== 'live';
    $('view-method').hidden = name !== 'method';
  }
  tabs.forEach(function (b) {
    b.addEventListener('click', function () { showTab(b.getAttribute('data-tab')); });
  });

  // ---- controls + sandbox --------------------------------------------------
  ['q', 'cat', 'chain', 'mintvl', 'watchonly', 'sort'].forEach(function (id) {
    $(id).addEventListener('input', renderBoard);
    $(id).addEventListener('change', renderBoard);
  });
  document.querySelectorAll('#board thead th[data-sort]').forEach(function (th) {
    th.addEventListener('click', function () { $('sort').value = th.getAttribute('data-sort'); renderBoard(); });
  });
  function syncSandbox() {
    $('gwv').textContent = sandbox.gw.toFixed(2);
    $('mfv').textContent = sandbox.mf.toFixed(2);
    renderBoard();
  }
  $('gw').addEventListener('input', function () { sandbox.gw = Number($('gw').value); syncSandbox(); });
  $('mf').addEventListener('input', function () { sandbox.mf = Number($('mf').value); syncSandbox(); });
  $('reset').addEventListener('click', function () {
    sandbox.gw = D.model.growth_weight; sandbox.mf = D.model.maturity_floor;
    $('gw').value = sandbox.gw; $('mf').value = sandbox.mf; syncSandbox();
  });

  // ---- deep links for screenshots: #detail=slug, #watchlist=1, #category=X, #search=q, #tab=live|method
  var hash = {};
  location.hash.slice(1).split('&').forEach(function (pair) {
    var kv = pair.split('=');
    if (kv[0]) hash[decodeURIComponent(kv[0])] = decodeURIComponent(kv[1] || '');
  });
  if (hash.tab) showTab(hash.tab);
  if (hash.category) { $('cat').value = hash.category; }
  if (hash.search) { $('q').value = hash.search; }
  if (hash.watchlist === '1') { $('watchonly').checked = true; }
  if (hash.sort) { $('sort').value = hash.sort; }
  renderBoard();
  if (hash.detail) openDetail(hash.detail);
  window.__shotReady = true;
})();
