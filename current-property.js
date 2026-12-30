/* One address for the whole phone session. Measure, leads, and agreements read this. */
(function (root) {
  var KEY = 'varro_current_property_v1';
  var listeners = [];
  function read() {
    try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; }
  }
  function blank() {
    return { address: '', lat: null, lon: null, owner: '', city: '', zip: '', state: 'TX', roofRing: null, roofSource: '' };
  }
  function get() {
    var p = read();
    if (!p || p.lat == null || p.lon == null) return null;
    return p;
  }
  function moved(a, b) {
    if (a == null || b == null) return false;
    return Math.abs(a - b) > 0.0008;
  }
  function set(patch) {
    patch = patch || {};
    var cur = read() || blank();
    var next = {
      address: patch.address != null ? String(patch.address) : (cur.address || ''),
      lat: patch.lat != null ? +patch.lat : cur.lat,
      lon: patch.lon != null ? +patch.lon : cur.lon,
      owner: patch.owner != null ? String(patch.owner) : (cur.owner || ''),
      city: patch.city != null ? String(patch.city) : (cur.city || ''),
      zip: patch.zip != null ? String(patch.zip) : (cur.zip || ''),
      state: patch.state || cur.state || 'TX',
      roofRing: patch.roofRing != null ? patch.roofRing : (cur.roofRing || null),
      roofSource: patch.roofSource != null ? patch.roofSource : (cur.roofSource || '')
    };
    if (patch.roofRing == null && (moved(next.lat, cur.lat) || moved(next.lon, cur.lon))) {
      next.roofRing = null;
      next.roofSource = '';
    }
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch (e) {}
    listeners.forEach(function (fn) { try { fn(next); } catch (err) {} });
    paint();
    return next;
  }
  function on(fn) { if (typeof fn === 'function') listeners.push(fn); }
  function paint() {
    var el = document.getElementById('propchip');
    if (!el) return;
    var p = get();
    if (!p) { el.hidden = true; el.textContent = ''; return; }
    el.hidden = false;
    el.innerHTML = '<b>This house</b> ' + String(p.address || 'Pinned place').replace(/[&<>]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]; }) +
      ' <button type="button" id="prop_change">Change address</button>';
    var b = document.getElementById('prop_change');
    if (b) b.onclick = focusSearch;
  }
  function focusSearch() {
    if (window.ServiceAgreement && ServiceAgreement.close) ServiceAgreement.close();
    if (window.ProposalEstimate && ProposalEstimate.close) ProposalEstimate.close();
    if (window.RoofMeasure && RoofMeasure.close) RoofMeasure.close();
    if (window.CVV && CVV.close) CVV.close();
    if (window.FVnav) FVnav('map');
    var q = document.getElementById('as_q');
    if (q) { q.focus(); q.select && q.select(); }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  function mount() {
    if (document.getElementById('propchip') || !document.querySelector) return;
    var chips = document.querySelector('.chips');
    if (!chips || !chips.parentNode) return;
    var el = document.createElement('div');
    el.id = 'propchip';
    el.hidden = true;
    chips.parentNode.insertBefore(el, chips.nextSibling);
    var css = document.createElement('style');
    css.textContent = '#propchip{margin:0 12px 8px;background:#fff;border:1px solid #eee;border-radius:14px;padding:8px 12px;font-size:14px}#propchip button{border:0;background:transparent;color:#0A2748;font-weight:800;margin-left:6px}';
    document.head.appendChild(css);
  }
  function boot() { mount(); paint(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
  root.CurrentProperty = { get: get, set: set, on: on, focusSearch: focusSearch };
  root.focusAddressSearch = focusSearch;
})(typeof window !== 'undefined' ? window : global);
