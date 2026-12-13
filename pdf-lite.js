/* Small client-side PDF writer. Helvetica, WinAnsi text, JPEG images. No network. */
(function (root) {
  var WIN = {
    '\u2018': 0x91, '\u2019': 0x92, '\u201A': 0x82, '\u201C': 0x93, '\u201D': 0x94, '\u201E': 0x84,
    '\u2013': 0x96, '\u2014': 0x97, '\u2022': 0x95, '\u00B7': 0xB7, '\u00A0': 0xA0
  };
  function pdfString(s) {
    var out = '(';
    s = String(s == null ? '' : s);
    for (var i = 0; i < s.length; i++) {
      var ch = s.charAt(i);
      var c = WIN[ch] != null ? WIN[ch] : s.charCodeAt(i);
      if (c === 0x5c || c === 0x28 || c === 0x29) out += '\\' + String.fromCharCode(c);
      else if (c >= 32 && c <= 126) out += String.fromCharCode(c);
      else if (c >= 127 && c <= 255) {
        var oct = c.toString(8);
        while (oct.length < 3) oct = '0' + oct;
        out += '\\' + oct;
      } else out += '?';
    }
    return out + ')';
  }
  function wrap(text, width) {
    var words = String(text || '').split(/\s+/);
    var lines = [], cur = '';
    words.forEach(function (w) {
      if (!w) return;
      var next = cur ? cur + ' ' + w : w;
      if (next.length > width && cur) { lines.push(cur); cur = w; }
      else cur = next;
    });
    if (cur) lines.push(cur);
    return lines.length ? lines : [''];
  }
  function latin1(s) {
    var out = new Uint8Array(s.length);
    for (var i = 0; i < s.length; i++) out[i] = s.charCodeAt(i) & 255;
    return out;
  }
  function concat(parts) {
    var n = 0;
    parts.forEach(function (p) { n += p.length; });
    var out = new Uint8Array(n), o = 0;
    parts.forEach(function (p) { out.set(p, o); o += p.length; });
    return out;
  }

  function buildPdf(items) {
    var pages = [];
    var images = [];
    var cmds = [];
    var y = 744;
    function flush() { if (cmds.length) pages.push(cmds); cmds = []; y = 744; }
    (items || []).forEach(function (it) {
      if (!it) return;
      if (it.image) {
        var drawW = it.drawW || 220;
        var drawH = drawW * ((it.h || 1) / (it.w || 1));
        if (y - drawH < 56) flush();
        var id = images.push({ bytes: it.image, w: it.w, h: it.h });
        y -= drawH;
        cmds.push('q ' + drawW.toFixed(2) + ' 0 0 ' + drawH.toFixed(2) + ' 48 ' + y.toFixed(2) + ' cm /Im' + id + ' Do Q');
        y -= 8;
        return;
      }
      var size = it.size || 10;
      var lh = (it.size || 10) + 3;
      var width = size >= 14 ? 62 : size >= 12 ? 78 : 92;
      wrap(it.text, width).forEach(function (line) {
        if (y - lh < 48) flush();
        y -= lh;
        cmds.push('BT /F' + (it.bold ? '2' : '1') + ' ' + size + ' Tf 1 0 0 1 48 ' + y.toFixed(2) + ' Tm ' + pdfString(line) + ' Tj ET');
      });
      if (it.gap) y -= it.gap;
    });
    if (cmds.length || !pages.length) pages.push(cmds.length ? cmds : ['BT /F1 10 Tf 1 0 0 1 48 740 Tm ( ) Tj ET']);

    var nImg = images.length;
    var nPages = pages.length;
    var firstPage = 5 + nImg;
    var kids = [];
    for (var i = 0; i < nPages; i++) kids.push((firstPage + i * 2) + ' 0 R');
    var xobj = '';
    for (var im = 0; im < nImg; im++) xobj += '/Im' + (im + 1) + ' ' + (5 + im) + ' 0 R ';
    var resources = '/Font << /F1 3 0 R /F2 4 0 R >>' + (nImg ? ' /XObject << ' + xobj + '>>' : '');

    var objects = [];
    objects[1] = '<< /Type /Catalog /Pages 2 0 R >>';
    objects[2] = '<< /Type /Pages /Kids [' + kids.join(' ') + '] /Count ' + nPages + ' >>';
    objects[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>';
    objects[4] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>';
    images.forEach(function (img, idx) {
      objects[5 + idx] = { image: img };
    });
    pages.forEach(function (cmds, idx) {
      var pageNum = firstPage + idx * 2;
      var contentNum = pageNum + 1;
      var stream = cmds.join('\n');
      objects[pageNum] = '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents ' + contentNum + ' 0 R /Resources << ' + resources + ' >> >>';
      objects[contentNum] = { stream: stream };
    });

    var chunks = [latin1('%PDF-1.4\n')];
    var offset = chunks[0].length;
    var xref = [0];
    var count = objects.length;
    for (var id = 1; id < count; id++) {
      if (!objects[id]) { xref[id] = 0; continue; }
      xref[id] = offset;
      var head = id + ' 0 obj\n';
      var body, tail = '\nendobj\n';
      var obj = objects[id];
      if (obj.image) {
        var jpeg = obj.image.bytes;
        var dict = '<< /Type /XObject /Subtype /Image /Width ' + obj.image.w + ' /Height ' + obj.image.h +
          ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + jpeg.length + ' >>\nstream\n';
        var piece = concat([latin1(head + dict), jpeg, latin1('\nendstream' + tail)]);
        chunks.push(piece);
        offset += piece.length;
      } else if (obj.stream != null) {
        body = '<< /Length ' + obj.stream.length + ' >>\nstream\n' + obj.stream + '\nendstream';
        var bytes = latin1(head + body + tail);
        chunks.push(bytes);
        offset += bytes.length;
      } else {
        var plain = latin1(head + obj + tail);
        chunks.push(plain);
        offset += plain.length;
      }
    }
    var startxref = offset;
    var xrefBody = 'xref\n0 ' + count + '\n0000000000 65535 f \n';
    for (var xi = 1; xi < count; xi++) {
      var pos = String(xref[xi] || 0);
      while (pos.length < 10) pos = '0' + pos;
      xrefBody += pos + ' 00000 n \n';
    }
    xrefBody += 'trailer\n<< /Size ' + count + ' /Root 1 0 R >>\nstartxref\n' + startxref + '\n%%EOF\n';
    chunks.push(latin1(xrefBody));
    return concat(chunks);
  }

  root.PdfLite = { buildPdf: buildPdf, pdfString: pdfString, wrap: wrap };
})(typeof window !== 'undefined' ? window : global);
