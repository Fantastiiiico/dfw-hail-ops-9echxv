/* Short-lived holding area for a lead that is not confirmed on the sheet yet.
   sessionStorage clears when the tab closes. A confirmed save removes the row. */
(function (root) {
  var KEY = 'varro_lead_outbox_v1';
  function box() { try { return root.sessionStorage; } catch (e) { return null; } }
  function read() {
    var s = box();
    if (!s) return [];
    try {
      var list = JSON.parse(s.getItem(KEY) || '[]');
      return Array.isArray(list) ? list : [];
    } catch (e) { return []; }
  }
  function write(list) {
    var s = box();
    if (!s) return;
    try { s.setItem(KEY, JSON.stringify(list)); } catch (e) {}
  }
  function put(lead) {
    if (!lead) return;
    var id = lead.rowId || lead.id;
    var list = read().filter(function (row) { return (row.rowId || row.id) !== id; });
    list.unshift(lead);
    write(list);
  }
  function remove(id) {
    write(read().filter(function (row) { return (row.rowId || row.id) !== id; }));
  }
  function get(id) {
    var list = read();
    for (var i = 0; i < list.length; i++) if ((list[i].rowId || list[i].id) === id) return list[i];
    return null;
  }
  function all() { return read(); }
  function clear() { write([]); }
  root.LeadOutbox = { put: put, remove: remove, get: get, all: all, clear: clear, KEY: KEY };
})(typeof window !== 'undefined' ? window : global);
