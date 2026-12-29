/* IRON CLAN: reads Excel files (.xlsx, .xls and web tables saved as .xls) into plain rows of text.
   Everything happens on the device. Only values are read: formulas, macros and links are never run or followed.
   ICExcel.read(Uint8Array) -> Promise<[{ name, rows: [[text]] }]>. Dates come out as 2026-12-30, numbers as 1234.5 */
window.ICExcel = (function () {
  'use strict';
  const MAX_OUT = 60e6, MAX_ROWS = 20000, MAX_COLS = 200;
  const fail = m => { const e = Error(m); e.plain = true; throw e; };
  const LOCKED = 'This file is locked with a password. Open it in Excel, save a copy without the password, then import that.';

  /* ---------- values ---------- */
  const DATE_IDS = new Set([14, 15, 16, 17, 22, 27, 28, 29, 30, 31, 34, 35, 36, 50, 51, 52, 53, 54, 55, 56, 57, 58]), TIME_IDS = new Set([18, 19, 20, 21, 32, 33, 45, 46, 47]);
  const isDate = (id, code) => {
    if (DATE_IDS.has(id) || TIME_IDS.has(id)) return true;
    if (!code) return false;
    const c = code.replace(/"[^"]*"|\\.|_.|\*.|\[(?!h|m|s)[^\]]*\]/gi, '').split(';')[0];
    return !/general/i.test(c) && /[ymdh]/i.test(c) && !/[#0?]/.test(c.replace(/\.0+/g, ''));
  };
  const two = n => String(n).padStart(2, '0');
  function show(n, date, d1904) {
    if (!Number.isFinite(n)) return '';
    if (!date) return String(Math.abs(n) < 1e21 ? +n.toPrecision(15) : n);
    if (n < 0 || n > 2958465) return String(n);
    if (n < 1) { const m = Math.round(n * 1440); return two(Math.floor(m / 60) % 24) + ':' + two(m % 60); }
    const d = new Date(Date.UTC(1899, 11, 30) + (Math.floor(n + 1e-6) + (d1904 ? 1462 : 0)) * 864e5);
    return `${d.getUTCFullYear()}-${two(d.getUTCMonth() + 1)}-${two(d.getUTCDate())}`;
  }
  /* sparse cells -> tidy rows */
  function grid() {
    const R = [];
    return { put(r, c, v) { if (r < MAX_ROWS && c < MAX_COLS && v !== '') (R[r] || (R[r] = []))[c] = v; }, rows: () => Array.from(R, r => r ? Array.from(r, x => x === undefined ? '' : x) : []).filter(r => r.length) };
  }

  /* ---------- .xlsx: a zip of XML files ---------- */
  async function unzip(b) {
    const v = new DataView(b.buffer, b.byteOffset, b.byteLength); let e = b.length - 22;
    while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) fail('This Excel file is incomplete. Try downloading it again.');
    const files = new Map(); let p = v.getUint32(e + 16, true), left = MAX_OUT;
    for (let n = v.getUint16(e + 10, true); n-- > 0 && p + 46 <= b.length && v.getUint32(p, true) === 0x02014b50;) {
      const nl = v.getUint16(p + 28, true), name = new TextDecoder().decode(b.subarray(p + 46, p + 46 + nl));
      files.set(name.replace(/^\//, '').toLowerCase(), { how: v.getUint16(p + 10, true), size: v.getUint32(p + 20, true), at: v.getUint32(p + 42, true) });
      p += 46 + nl + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
    }
    return { has: n => files.has(n.toLowerCase()), async text(n) {
      const f = files.get(n.toLowerCase()); if (!f) return '';
      const s = f.at + 30 + v.getUint16(f.at + 26, true) + v.getUint16(f.at + 28, true), raw = b.subarray(s, s + f.size);
      if (f.how === 0) return new TextDecoder().decode(raw);
      if (f.how !== 8) fail('This Excel file uses a format that cannot be read here. Save it as CSV and import that.');
      if (typeof DecompressionStream === 'undefined') fail('This browser is too old to open Excel files. Update it, or save the file as CSV.');
      const rd = new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), dec = new TextDecoder(); let out = '';
      for (;;) { const { done, value } = await rd.read(); if (done) break; left -= value.length; if (left < 0) { rd.cancel(); fail('That Excel file is too large. Export a shorter period and try again.'); } out += dec.decode(value, { stream: true }); }
      return out + dec.decode();
    } };
  }
  const xml = t => new DOMParser().parseFromString(t, 'text/xml'), all = (n, t) => Array.from(n.getElementsByTagNameNS('*', t));
  async function xlsx(b) {
    const z = await unzip(b);
    if (!z.has('xl/workbook.xml')) fail(z.has('xl/workbook.bin') ? 'This is an .xlsb file. Save it as .xlsx or CSV and import that.' : 'That is not an Excel file. Choose an .xlsx, .xls or CSV file.');
    const wb = xml(await z.text('xl/workbook.xml')), rel = {}, d1904 = all(wb, 'workbookPr').some(x => /^(1|true)$/.test(x.getAttribute('date1904') || ''));
    for (const r of all(xml(await z.text('xl/_rels/workbook.xml.rels')), 'Relationship')) rel[r.getAttribute('Id')] = r.getAttribute('Target');
    const say = n => all(n, 't').filter(t => t.parentNode.localName !== 'rPh').map(t => t.textContent).join('');
    const ss = z.has('xl/sharedstrings.xml') ? all(xml(await z.text('xl/sharedStrings.xml')), 'si').map(say) : [];
    let dates = [];
    if (z.has('xl/styles.xml')) {
      const st = xml(await z.text('xl/styles.xml')), codes = {}; all(st, 'numFmt').forEach(f => codes[f.getAttribute('numFmtId')] = f.getAttribute('formatCode'));
      const cx = all(st, 'cellXfs')[0]; if (cx) dates = all(cx, 'xf').map(x => { const id = +x.getAttribute('numFmtId'); return isDate(id, codes[id]); });
    }
    const out = [];
    for (const s of all(wb, 'sheet').slice(0, 12)) {
      const id = Array.from(s.attributes).find(a => a.localName === 'id' && a.name !== 'id'), t = id && rel[id.value]; if (!t) continue;
      const path = t[0] === '/' ? t.slice(1) : 'xl/' + t.replace(/^\.\//, ''); if (!z.has(path)) continue;
      const g = grid(); let r = -1;
      for (const row of all(xml(await z.text(path)), 'row')) {
        r = row.getAttribute('r') ? +row.getAttribute('r') - 1 : r + 1; let c = -1;
        for (const x of Array.from(row.children)) {
          if (x.localName !== 'c') continue;
          const at = /^[A-Z]+/i.exec(x.getAttribute('r') || ''); c = at ? [...at[0].toUpperCase()].reduce((n, l) => n * 26 + l.charCodeAt(0) - 64, 0) - 1 : c + 1;
          const k = x.getAttribute('t') || 'n', val = all(x, 'v')[0]?.textContent ?? '';
          g.put(r, c, k === 's' ? ss[+val] ?? '' : k === 'inlineStr' ? say(x) : k === 'str' ? val : k === 'd' ? val.slice(0, 10) : k === 'e' ? '' : k === 'b' ? (val === '1' ? 'TRUE' : 'FALSE') : val === '' ? '' : show(+val, dates[+(x.getAttribute('s') || 0)], d1904));
        }
      }
      out.push({ name: s.getAttribute('name') || 'Sheet', rows: g.rows() });
    }
    return out;
  }

  /* ---------- .xls: the older binary format (Excel 97 to 2003) ---------- */
  function ole(b) {
    const v = new DataView(b.buffer, b.byteOffset, b.byteLength), sz = 1 << v.getUint16(30, true), mz = 1 << v.getUint16(32, true), END = 0xfffffffa;
    if (sz < 512 || sz > 4096 || mz > sz) fail('This Excel file is damaged. Try downloading it again.');
    const at = s => (s + 1) * sz, fat = [], ids = []; let guard = Math.ceil(b.length / sz) + 2;
    for (let i = 0; i < 109; i++) ids.push(v.getUint32(76 + i * 4, true));
    for (let d = v.getUint32(68, true), n = guard; d < END && n-- > 0 && at(d) + sz <= b.length;) { for (let i = 0; i < sz / 4 - 1; i++) ids.push(v.getUint32(at(d) + i * 4, true)); d = v.getUint32(at(d) + sz - 4, true); }
    for (const s of ids) if (s < END && at(s) + sz <= b.length) for (let i = 0; i < sz / 4; i++) fat.push(v.getUint32(at(s) + i * 4, true));
    const chain = s => { const P = []; for (let n = guard; s < END && n-- > 0 && at(s) < b.length; s = fat[s] ?? END) P.push(b.subarray(at(s), at(s) + sz)); return join(P); };
    const join = P => { const o = new Uint8Array(P.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of P) { o.set(x, i); i += x.length; } return o; };
    const dir = chain(v.getUint32(48, true)), dv = new DataView(dir.buffer), E = [];
    for (let i = 0; i + 128 <= dir.length; i += 128) { const n = dv.getUint16(i + 64, true); if (n > 1) E.push({ name: new TextDecoder('utf-16le').decode(dir.subarray(i, i + Math.min(64, n) - 2)), type: dir[i + 66], start: dv.getUint32(i + 116, true), size: dv.getUint32(i + 120, true) }); }
    if (E.some(e => /^EncryptedPackage$/i.test(e.name))) fail(LOCKED);
    const w = E.find(e => /^workbook$/i.test(e.name)) || E.find(e => /^book$/i.test(e.name)); if (!w) fail('That is not an Excel file. Choose an .xlsx, .xls or CSV file.');
    if (w.size >= v.getUint32(56, true)) return chain(w.start).subarray(0, w.size);
    const root = E.find(e => e.type === 5), mini = root ? chain(root.start) : new Uint8Array(), mf = chain(v.getUint32(60, true)), mv = new DataView(mf.buffer), P = [];
    for (let s = w.start, n = guard * 64; s < END && n-- > 0; s = s * 4 + 4 <= mf.length ? mv.getUint32(s * 4, true) : END) P.push(mini.subarray(s * mz, s * mz + mz));
    return join(P).subarray(0, w.size);
  }
  /* reads text that can run on into CONTINUE records */
  function reader(parts) {
    let k = 0, i = 0; const next = () => { while (k < parts.length && i >= parts[k].length) { k++; i = 0; } if (k >= parts.length) throw Error('end'); };
    const u8 = () => { next(); return parts[k][i++]; }, u16 = () => u8() | u8() << 8, u32 = () => (u16() | u16() << 16) >>> 0;
    const skip = n => { while (n > 0) { next(); const m = Math.min(n, parts[k].length - i); i += m; n -= m; } };
    return { u8, u16, u32, str(len) {
      let f = u8(); const runs = f & 8 ? u16() : 0, ext = f & 4 ? u32() : 0; let s = '';
      while (len > 0) { if (i >= parts[k].length) { next(); f = parts[k][i++]; } const wide = f & 1; if (wide && i + 1 >= parts[k].length) break; s += String.fromCharCode(wide ? parts[k][i] | parts[k][i + 1] << 8 : parts[k][i]); i += wide ? 2 : 1; len--; }
      skip(runs * 4 + ext); return s;
    } };
  }
  function xls(b) {
    const s = ole(b), v = new DataView(s.buffer, s.byteOffset, s.byteLength), rec = p => p + 4 <= s.length ? { id: v.getUint16(p, true), n: v.getUint16(p + 2, true), d: p + 4 } : null;
    const sheets = [], codes = {}, xf = []; let ss = [], d1904 = false, old = v.getUint16(4, true) < 0x600;
    const ansi = (p, n) => new TextDecoder('windows-1252').decode(s.subarray(p, p + n));
    for (let p = 0, r; (r = rec(p)); p = r.d + r.n) {
      const { id, d, n } = r;
      if (id === 0x0a) break;
      if (id === 0x2f) fail(LOCKED);
      if (id === 0x22) d1904 = v.getUint16(d, true) === 1;
      else if (id === 0x85) sheets.push({ at: v.getUint32(d, true), kind: s[d + 5], name: old ? ansi(d + 7, s[d + 6]) : reader([s.subarray(d + 7, d + n)]).str(s[d + 6]) });
      else if (id === 0x41e) codes[v.getUint16(d, true)] = old ? ansi(d + 3, s[d + 2]) : reader([s.subarray(d + 4, d + n)]).str(v.getUint16(d + 2, true));
      else if (id === 0xe0) xf.push(v.getUint16(d + 2, true));
      else if (id === 0xfc) { const P = [s.subarray(d, d + n)]; for (let q = d + n, c; (c = rec(q)) && c.id === 0x3c; q = c.d + c.n) P.push(s.subarray(c.d, c.d + c.n)); const R = reader(P); R.u32(); let m = R.u32(); try { while (m-- > 0) ss.push(R.str(R.u16())); } catch (e) { /* keep what was read */ } }
    }
    const dates = xf.map(f => isDate(f, codes[f])), rk = q => { const x = v.getInt32(q, true); let n; if (x & 2) n = x >> 2; else { const t = new DataView(new ArrayBuffer(8)); t.setInt32(4, x & ~3, true); n = t.getFloat64(0, true); } return x & 1 ? n / 100 : n; };
    return sheets.filter(x => x.kind === 0).slice(0, 12).map(sh => {
      const g = grid(), val = (d, n) => g.put(v.getUint16(d, true), v.getUint16(d + 2, true), show(n, dates[v.getUint16(d + 4, true)], d1904)); let depth = 0, wait = null;
      for (let p = sh.at, r; (r = rec(p)); p = r.d + r.n) {
        const { id, d, n } = r;
        if (id === 0x809) depth++; else if (id === 0x0a) { if (--depth <= 0) break; } else if (depth !== 1) continue;
        else if (id === 0xfd) g.put(v.getUint16(d, true), v.getUint16(d + 2, true), ss[v.getUint32(d + 6, true)] ?? '');
        else if (id === 0x203) val(d, v.getFloat64(d + 6, true));
        else if (id === 0x27e) val(d, rk(d + 6));
        else if (id === 0xbd) { const row = v.getUint16(d, true), c0 = v.getUint16(d + 2, true); for (let i = 0; i < (n - 6) / 6; i++) g.put(row, c0 + i, show(rk(d + 6 + i * 6), dates[v.getUint16(d + 4 + i * 6, true)], d1904)); }
        else if (id === 0x204 || id === 0xd6) g.put(v.getUint16(d, true), v.getUint16(d + 2, true), old ? ansi(d + 8, v.getUint16(d + 6, true)) : reader([s.subarray(d + 8, d + n)]).str(v.getUint16(d + 6, true)));
        else if (id === 0x06) { if (v.getUint16(d + 12, true) !== 0xffff) val(d, v.getFloat64(d + 6, true)); else if (s[d + 6] === 0) wait = [v.getUint16(d, true), v.getUint16(d + 2, true)]; }
        else if (id === 0x207 && wait) { g.put(wait[0], wait[1], old ? ansi(d + 2, v.getUint16(d, true)) : reader([s.subarray(d + 2, d + n)]).str(v.getUint16(d, true))); wait = null; }
      }
      return { name: sh.name, rows: g.rows() };
    });
  }

  /* ---------- web pages and XML saved with an .xls name ---------- */
  function markup(t) {
    if (/<(\w+:)?Workbook[\s>]/.test(t.slice(0, 4000))) return all(xml(t), 'Worksheet').slice(0, 12).map(w => ({ name: Array.from(w.attributes).find(a => a.localName === 'Name')?.value || 'Sheet', rows: all(w, 'Row').slice(0, MAX_ROWS).map(r => { const o = []; let c = -1; for (const x of all(r, 'Cell')) { const at = Array.from(x.attributes).find(a => a.localName === 'Index'); c = at ? +at.value - 1 : c + 1; if (c >= MAX_COLS) break; const d = all(x, 'Data')[0]; o[c] = d ? (Array.from(d.attributes).some(a => a.localName === 'Type' && a.value === 'DateTime') ? d.textContent.slice(0, 10) : d.textContent) : ''; } return Array.from(o, x => x ?? ''); }) }));
    const doc = new DOMParser().parseFromString(t, 'text/html');
    return Array.from(doc.querySelectorAll('table')).filter(x => !x.querySelector('table')).slice(0, 40).map((x, i) => ({ name: 'Table ' + (i + 1), rows: Array.from(x.rows).slice(0, MAX_ROWS).map(r => Array.from(r.cells).flatMap(c => [c.textContent.replace(/\s+/g, ' ').trim(), ...Array(Math.min(20, Math.max(0, c.colSpan - 1))).fill('')])) }));
  }
  const kind = b => b[0] === 0x50 && b[1] === 0x4b ? 'xlsx' : b[0] === 0xd0 && b[1] === 0xcf ? 'xls' : '';
  const isMarkup = t => /^\ufeff?\s*<(\?xml|!doctype|!--|html|head|meta|style|table|div|body)/i.test(t.slice(0, 300));
  return { kind, isMarkup, markup, read: async b => (kind(b) === 'xlsx' ? xlsx(b) : xls(b)) };
})();
