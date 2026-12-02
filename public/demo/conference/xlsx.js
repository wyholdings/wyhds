(() => {
  'use strict';
  // Store-only ZIP for five tiny, generated XML parts. Runs without a server or third-party scripts.
  const encoder = new TextEncoder();
  const namespace = 'http://schemas.openxmlformats.org';
  const xml = body => '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' + body;
  const escape = value => String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'})[char]);
  const crc32 = data => {
    let crc = 0xffffffff;
    for (const byte of data) {
      crc ^= byte;
      for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
    }
    return (crc ^ 0xffffffff) >>> 0;
  };
  function zip(files) {
    const local = [], central = [];
    let offset = 0, centralSize = 0;
    const pack = (size, fields) => {
      const bytes = new Uint8Array(size), view = new DataView(bytes.buffer);
      fields.forEach(([position, value, width]) => width === 4 ? view.setUint32(position, value, true) : view.setUint16(position, value, true));
      return bytes;
    };
    for (const [path, contents] of Object.entries(files)) {
      const name = encoder.encode(path), data = encoder.encode(contents), crc = crc32(data);
      const lh = pack(30, [[0,0x04034b50,4],[4,20],[12,33],[14,crc,4],[18,data.length,4],[22,data.length,4],[26,name.length]]);
      const ch = pack(46, [[0,0x02014b50,4],[4,20],[6,20],[14,33],[16,crc,4],[20,data.length,4],[24,data.length,4],[28,name.length],[42,offset,4]]);
      local.push(lh, name, data); central.push(ch, name);
      offset += lh.length + name.length + data.length;
      centralSize += ch.length + name.length;
    }
    const count = Object.keys(files).length;
    const end = pack(22, [[0,0x06054b50,4],[8,count],[10,count],[12,centralSize,4],[16,offset,4]]);
    const bytes = new Uint8Array(offset + centralSize + end.length);
    let at = 0;
    for (const part of [...local, ...central, end]) { bytes.set(part, at); at += part.length; }
    return bytes;
  }
  function create(rows) {
    const table = rows.map((row, i) => {
      const r = i + 1;
      const cells = row.map((value, j) => {
        const ref = String.fromCharCode(65 + j) + r;
        return typeof value === 'number'
          ? '<c r="'+ref+'"><v>'+value+'</v></c>'
          : '<c r="'+ref+'" t="inlineStr"><is><t>'+escape(value)+'</t></is></c>';
      }).join('');
      return '<row r="'+r+'">'+cells+'</row>';
    }).join('');
    return zip({
      '[Content_Types].xml': xml('<Types xmlns="'+namespace+'/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>'),
      '_rels/.rels': xml('<Relationships xmlns="'+namespace+'/package/2006/relationships"><Relationship Id="rId1" Type="'+namespace+'/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'),
      'xl/workbook.xml': xml('<workbook xmlns="'+namespace+'/spreadsheetml/2006/main" xmlns:r="'+namespace+'/officeDocument/2006/relationships"><sheets><sheet name="납부자 명단" sheetId="1" r:id="rId1"/></sheets></workbook>'),
      'xl/_rels/workbook.xml.rels': xml('<Relationships xmlns="'+namespace+'/package/2006/relationships"><Relationship Id="rId1" Type="'+namespace+'/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>'),
      'xl/worksheets/sheet1.xml': xml('<worksheet xmlns="'+namespace+'/spreadsheetml/2006/main"><cols><col min="1" max="5" width="17" customWidth="1"/></cols><sheetData>'+table+'</sheetData></worksheet>')
    });
  }
  window.WYDemoXlsx = { create };
})();
