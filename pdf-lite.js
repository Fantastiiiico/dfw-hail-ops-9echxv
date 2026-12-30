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

  function winCode(ch) {
    var c = WIN[ch] != null ? WIN[ch] : String(ch).charCodeAt(0);
    return c;
  }
  function rgb(c) {
    c = c || [0, 0, 0];
    return (c[0] / 255).toFixed(3) + ' ' + (c[1] / 255).toFixed(3) + ' ' + (c[2] / 255).toFixed(3);
  }
  function fontWidth(font, text, size) {
    var w = 0;
    text = String(text || '');
    var widths = font && font.widths;
    for (var i = 0; i < text.length; i++) {
      var code = winCode(text.charAt(i));
      var idx = code - 32;
      var unit = widths && idx >= 0 && idx < widths.length ? widths[idx] : 500;
      w += unit;
    }
    return w * (size || 10) / 1000;
  }
  function wrapWidth(text, font, size, maxW) {
    var words = String(text || '').split(/\s+/);
    var lines = [], cur = '';
    words.forEach(function (word) {
      if (!word) return;
      var next = cur ? cur + ' ' + word : word;
      if (cur && fontWidth(font, next, size) > maxW) { lines.push(cur); cur = word; }
      else cur = next;
    });
    if (cur) lines.push(cur);
    return lines.length ? lines : [''];
  }
  function jpegSize(bytes) {
    if (!bytes || bytes.length < 4) return { w: 1, h: 1 };
    var i = 2;
    while (i < bytes.length - 8) {
      if (bytes[i] !== 0xFF) { i++; continue; }
      var marker = bytes[i + 1];
      if (marker === 0xC0 || marker === 0xC1 || marker === 0xC2) {
        return { h: (bytes[i + 5] << 8) | bytes[i + 6], w: (bytes[i + 7] << 8) | bytes[i + 8] };
      }
      var len = (bytes[i + 2] << 8) | bytes[i + 3];
      i += 2 + (len || 1);
    }
    return { w: 1, h: 1 };
  }

  function buildPages(pages, fonts) {
    pages = pages && pages.length ? pages : [[]];
    fonts = fonts || {};
    var fontKeys = ['lato', 'latoBold', 'latoItalic', 'playfair'];
    var usedFonts = [];
    fontKeys.forEach(function (k) { if (fonts[k] && fonts[k].bytes) usedFonts.push(k); });
    if (!usedFonts.length) {
      usedFonts = [];
    }

    var images = [];
    function imageId(img) {
      for (var i = 0; i < images.length; i++) if (images[i] === img) return i + 1;
      images.push(img);
      return images.length;
    }

    var pageStreams = pages.map(function (ops) {
      var cmds = [];
      (ops || []).forEach(function (op) {
        if (!op) return;
        if (op.op === 'rect') {
          if (op.fill) cmds.push(rgb(op.fill) + ' rg');
          if (op.stroke) cmds.push(rgb(op.stroke) + ' RG ' + (op.lineWidth || 1).toFixed(2) + ' w');
          cmds.push(op.x.toFixed(2) + ' ' + op.y.toFixed(2) + ' ' + op.w.toFixed(2) + ' ' + op.h.toFixed(2) + ' re ' + (op.fill && op.stroke ? 'B' : op.stroke ? 'S' : 'f'));
        } else if (op.op === 'roundRect') {
          var r = Math.min(op.r || 6, op.w / 2, op.h / 2);
          var x = op.x, y = op.y, w = op.w, h = op.h;
          var k = 0.5522847498 * r;
          if (op.fill) cmds.push(rgb(op.fill) + ' rg');
          if (op.stroke) cmds.push(rgb(op.stroke) + ' RG ' + (op.lineWidth || 1).toFixed(2) + ' w');
          cmds.push((x + r).toFixed(2) + ' ' + y.toFixed(2) + ' m');
          cmds.push((x + w - r).toFixed(2) + ' ' + y.toFixed(2) + ' l');
          cmds.push((x + w - r + k).toFixed(2) + ' ' + y.toFixed(2) + ' ' + (x + w).toFixed(2) + ' ' + (y + r - k).toFixed(2) + ' ' + (x + w).toFixed(2) + ' ' + (y + r).toFixed(2) + ' c');
          cmds.push((x + w).toFixed(2) + ' ' + (y + h - r).toFixed(2) + ' l');
          cmds.push((x + w).toFixed(2) + ' ' + (y + h - r + k).toFixed(2) + ' ' + (x + w - r + k).toFixed(2) + ' ' + (y + h).toFixed(2) + ' ' + (x + w - r).toFixed(2) + ' ' + (y + h).toFixed(2) + ' c');
          cmds.push((x + r).toFixed(2) + ' ' + (y + h).toFixed(2) + ' l');
          cmds.push((x + r - k).toFixed(2) + ' ' + (y + h).toFixed(2) + ' ' + x.toFixed(2) + ' ' + (y + h - r + k).toFixed(2) + ' ' + x.toFixed(2) + ' ' + (y + h - r).toFixed(2) + ' c');
          cmds.push(x.toFixed(2) + ' ' + (y + r).toFixed(2) + ' l');
          cmds.push(x.toFixed(2) + ' ' + (y + r - k).toFixed(2) + ' ' + (x + r - k).toFixed(2) + ' ' + y.toFixed(2) + ' ' + (x + r).toFixed(2) + ' ' + y.toFixed(2) + ' c');
          cmds.push(op.fill && op.stroke ? 'B' : op.stroke ? 'S' : 'f');
        } else if (op.op === 'line') {
          cmds.push(rgb(op.color || [0, 0, 0]) + ' RG ' + (op.width || 1).toFixed(2) + ' w');
          cmds.push(op.x1.toFixed(2) + ' ' + op.y1.toFixed(2) + ' m ' + op.x2.toFixed(2) + ' ' + op.y2.toFixed(2) + ' l S');
        } else if (op.op === 'text') {
          var font = fonts[op.font] || fonts.lato;
          var size = op.size || 10;
          var text = String(op.text || '');
          var x = op.x;
          var tw = fontWidth(font, text, size);
          if (op.align === 'right') x = op.x - tw;
          else if (op.align === 'center') x = op.x - tw / 2;
          var fname = '/F' + (usedFonts.indexOf(op.font) >= 0 ? usedFonts.indexOf(op.font) + 1 : 1);
          cmds.push('BT ' + rgb(op.color || [28, 25, 23]) + ' rg ' + fname + ' ' + size + ' Tf 1 0 0 1 ' + x.toFixed(2) + ' ' + op.y.toFixed(2) + ' Tm ' + pdfString(text) + ' Tj ET');
        } else if (op.op === 'image' && op.bytes) {
          var id = imageId(op);
          var dw = op.drawW || op.w, dh = op.drawH || op.h;
          cmds.push('q ' + dw.toFixed(2) + ' 0 0 ' + dh.toFixed(2) + ' ' + op.x.toFixed(2) + ' ' + op.y.toFixed(2) + ' cm /Im' + id + ' Do Q');
        } else if (op.op === 'clipImage' && op.bytes) {
          var cid = imageId(op);
          cmds.push('q ' + op.x.toFixed(2) + ' ' + op.y.toFixed(2) + ' ' + op.w.toFixed(2) + ' ' + op.h.toFixed(2) + ' re W n');
          var iw = op.drawW || op.w, ih = op.drawH || op.h;
          var ix = op.x + (op.w - iw) / 2, iy = op.y + (op.h - ih) / 2;
          cmds.push(iw.toFixed(2) + ' 0 0 ' + ih.toFixed(2) + ' ' + ix.toFixed(2) + ' ' + iy.toFixed(2) + ' cm /Im' + cid + ' Do Q');
        }
      });
      return cmds.join('\n') || ' ';
    });

    var objects = [];
    var nextId = 1;
    function add(obj) { objects[nextId] = obj; return nextId++; }
    var catalogId = add(null);
    var pagesId = add(null);
    var fontIds = {};
    usedFonts.forEach(function (k) {
      var f = fonts[k];
      var fileId = add({ fontfile: f.bytes });
      var descId = add('<< /Type /FontDescriptor /FontName /' + f.name + ' /Flags 32 /FontBBox [' + f.bbox.join(' ') + '] /ItalicAngle ' + (f.italicAngle || 0) +
        ' /Ascent ' + f.ascent + ' /Descent ' + f.descent + ' /CapHeight ' + (f.capHeight || f.ascent) + ' /StemV 80 /FontFile2 ' + fileId + ' 0 R >>');
      var widths = (f.widths || []).join(' ');
      fontIds[k] = add('<< /Type /Font /Subtype /TrueType /BaseFont /' + f.name + ' /FirstChar 32 /LastChar 255 /Widths [' + widths + '] /Encoding /WinAnsiEncoding /FontDescriptor ' + descId + ' 0 R >>');
    });
    if (!usedFonts.length) {
      fontIds.lato = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
      usedFonts = ['lato'];
    }
    var imageIds = images.map(function (img) {
      var size = img.w && img.h ? { w: img.w, h: img.h } : jpegSize(img.bytes);
      return add({ image: { bytes: img.bytes, w: size.w, h: size.h } });
    });
    var pageIds = [];
    pageStreams.forEach(function (stream) {
      var contentId = add({ stream: stream });
      var fontRes = usedFonts.map(function (k, i) { return '/F' + (i + 1) + ' ' + fontIds[k] + ' 0 R'; }).join(' ');
      var xobj = imageIds.map(function (id, i) { return '/Im' + (i + 1) + ' ' + id + ' 0 R'; }).join(' ');
      var resources = '/Font << ' + fontRes + ' >>' + (imageIds.length ? ' /XObject << ' + xobj + ' >>' : '');
      pageIds.push(add('<< /Type /Page /Parent ' + pagesId + ' 0 R /MediaBox [0 0 612 792] /Contents ' + contentId + ' 0 R /Resources << ' + resources + ' >> >>'));
    });
    objects[catalogId] = '<< /Type /Catalog /Pages ' + pagesId + ' 0 R >>';
    objects[pagesId] = '<< /Type /Pages /Kids [' + pageIds.map(function (id) { return id + ' 0 R'; }).join(' ') + '] /Count ' + pageIds.length + ' >>';

    var chunks = [latin1('%PDF-1.4\n')];
    var offset = chunks[0].length;
    var xref = [0];
    var count = nextId;
    for (var id = 1; id < count; id++) {
      xref[id] = offset;
      var head = id + ' 0 obj\n';
      var tail = '\nendobj\n';
      var obj = objects[id];
      if (obj && obj.image) {
        var jpeg = obj.image.bytes;
        var dict = '<< /Type /XObject /Subtype /Image /Width ' + obj.image.w + ' /Height ' + obj.image.h +
          ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + jpeg.length + ' >>\nstream\n';
        var piece = concat([latin1(head + dict), jpeg, latin1('\nendstream' + tail)]);
        chunks.push(piece);
        offset += piece.length;
      } else if (obj && obj.fontfile) {
        var fb = obj.fontfile;
        var fdict = '<< /Length ' + fb.length + ' /Length1 ' + fb.length + ' >>\nstream\n';
        var fpiece = concat([latin1(head + fdict), fb, latin1('\nendstream' + tail)]);
        chunks.push(fpiece);
        offset += fpiece.length;
      } else if (obj && obj.stream != null) {
        var body = '<< /Length ' + obj.stream.length + ' >>\nstream\n' + obj.stream + '\nendstream';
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
    xrefBody += 'trailer\n<< /Size ' + count + ' /Root ' + catalogId + ' 0 R >>\nstartxref\n' + startxref + '\n%%EOF\n';
    chunks.push(latin1(xrefBody));
    return concat(chunks);
  }

  root.PdfLite = { buildPdf: buildPdf, buildPages: buildPages, pdfString: pdfString, wrap: wrap, wrapWidth: wrapWidth, fontWidth: fontWidth, jpegSize: jpegSize };
})(typeof window !== 'undefined' ? window : global);
