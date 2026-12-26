/* QLTB-VB (Mini) v1.0.0 - ĐỌC VÀ CẤT DỮ LIỆU
   - Đọc tệp do phần mềm chính tạo: QLTB_DuLieu_TucThoi.json, hoặc gói sao lưu .zip / .json. KHÔNG ghi ngược lại tệp.
   - Chỉ giữ phần cần để tra cứu (thiết bị, kho); bỏ sơ đồ mạng, nhật ký, dự trù, kiểm kê, cấu hình ngay khi nạp.
   - Cất trong IndexedDB "QLTBMINI_DB" của trình duyệt trên máy này. Không gửi đi đâu. Có mã PIN thì dữ liệu được mã hóa AES-GCM.
   Khóa trong kho "kv": duLieu (bản rõ hoặc bản mã hóa), vuaXem (danh sách mã thiết bị; bật PIN thì nằm trong bản mã hóa). */
(function () {
  'use strict';
  var APP_CHINH = /^Phan_Mem_Quan_Ly_Thiet_Bi/; // dấu nhận biết tệp của phần mềm chính (không ghi tên đơn vị ở đây)
  var KHO = 'Kho Lưu trữ', DA_TL = 'Đã thanh lý';
  var VONG_LAP = 600000;

  /* ---------- Kho lưu ---------- */
  var moKho = null;
  function db() {
    if (!moKho) {
      moKho = new Promise(function (ok, loi) {
        var r = indexedDB.open('QLTBMINI_DB', 1);
        r.onupgradeneeded = function () { r.result.createObjectStore('kv'); };
        r.onsuccess = function () { ok(r.result); };
        r.onerror = function () { moKho = null; loi(r.error); };
      });
    }
    return moKho;
  }
  function doc(k) {
    return db().then(function (d) {
      return new Promise(function (ok, loi) {
        var q = d.transaction('kv').objectStore('kv').get(k);
        q.onsuccess = function () { ok(q.result); }; q.onerror = function () { loi(q.error); };
      });
    });
  }
  function ghi(k, v) {
    return db().then(function (d) {
      return new Promise(function (ok, loi) {
        var t = d.transaction('kv', 'readwrite');
        if (v === undefined) t.objectStore('kv').delete(k); else t.objectStore('kv').put(v, k);
        t.oncomplete = function () { ok(); };
        t.onerror = t.onabort = function () { loi(t.error || new Error('Không ghi được vào bộ nhớ')); };
      });
    });
  }

  /* ---------- Mã hóa bằng mã PIN ---------- */
  var coMaHoa = !!(window.crypto && crypto.subtle);
  var khoa = null, muoi = null; // chỉ nằm trong bộ nhớ khi đang mở
  function taoKhoa(pin, m) {
    return crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveKey']).then(function (g) {
      return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: m, iterations: VONG_LAP }, g, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    });
  }
  function dongGoi(goi) {
    if (!khoa) return Promise.resolve({ maHoa: false, goi: goi });
    var iv = crypto.getRandomValues(new Uint8Array(12));
    return crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, khoa, new TextEncoder().encode(JSON.stringify(goi)))
      .then(function (b) { return { maHoa: true, muoi: muoi, iv: iv, b: b }; });
  }
  function luu(goi) { return dongGoi(goi).then(function (v) { return ghi('duLieu', v); }); }
  /* Trả về {trangThai:'trong'|'khoa'|'mo', goi} */
  function moLen() {
    return doc('duLieu').then(function (v) {
      if (!v) return { trangThai: 'trong' };
      if (v.maHoa) return { trangThai: 'khoa' };
      return { trangThai: 'mo', goi: v.goi };
    });
  }
  function moKhoa(pin) {
    return doc('duLieu').then(function (v) {
      return taoKhoa(pin, v.muoi).then(function (k) {
        return crypto.subtle.decrypt({ name: 'AES-GCM', iv: v.iv }, k, v.b).then(function (b) {
          khoa = k; muoi = v.muoi;
          return JSON.parse(new TextDecoder().decode(b));
        }, function () { return null; }); // sai PIN
      });
    });
  }
  function datPin(pin, goi) {
    var m = crypto.getRandomValues(new Uint8Array(16)), cuK = khoa, cuM = muoi;
    return taoKhoa(pin, m).then(function (k) { khoa = k; muoi = m; return luu(goi); })
      .catch(function (e) { khoa = cuK; muoi = cuM; throw e; });
  }
  function boPin(goi) {
    var cuK = khoa, cuM = muoi; khoa = null; muoi = null;
    return luu(goi).catch(function (e) { khoa = cuK; muoi = cuM; throw e; });
  }
  function xoaHet() { khoa = null; muoi = null; return ghi('duLieu', undefined); }

  /* ---------- Đọc tệp của phần mềm chính ---------- */
  function Loi(m) { var e = new Error(m); e.deHieu = true; return e; }
  function docTep(tep) {
    return tep.slice(0, 4).arrayBuffer().then(function (b) {
      var a = new Uint8Array(b);
      if (a[0] === 0x50 && a[1] === 0x4B) {
        return JSZip.loadAsync(tep).then(function (z) {
          var f = z.file('backup_data.json');
          if (!f) throw Loi('Gói ZIP này không phải gói sao lưu của phần mềm chính (không có dữ liệu thiết bị).');
          return f.async('string');
        }, function () { throw Loi('Gói ZIP bị hỏng hoặc chưa tải xong từ Drive. Hãy chọn lại.'); });
      }
      return tep.text();
    }).then(function (chu) {
      var o;
      try { o = JSON.parse(chu.replace(/^\uFEFF/, '')); } catch (e) { throw Loi('Không đọc được tệp. Tệp bị hỏng, chưa tải xong, hoặc không phải tệp dữ liệu của phần mềm chính.'); }
      if (!o || !APP_CHINH.test(o.app) || !Array.isArray(o.devices)) throw Loi('Tệp này không phải dữ liệu thiết bị của phần mềm chính. Hãy chọn QLTB_DuLieu_TucThoi.json hoặc gói sao lưu ZIP.');
      return rutGon(o);
    });
  }

  function s(v) { return v === null || v === undefined ? '' : String(v).trim(); }
  /* Cùng cách quy tình trạng với normalizeDeviceStatus của bản chính */
  function tinhTrang(v) {
    var t = s(v);
    if (/^hỏng/i.test(t) || /^không sử dụng được/i.test(t)) return 'Hỏng không sử dụng được';
    if (/^(đã sửa|mới)/i.test(t)) return 'Hoạt động tốt';
    return t;
  }
  /* Cùng cách suy Nhà từ Phòng với js/31 của bản chính */
  function nha(d) {
    if (typeof d.building === 'string') return d.building.trim();
    var p = s(d.room).replace(/\s+/g, ' ');
    if (!p) return '';
    var m = p.match(/^(?:phòng\s*)?([A-Za-z])\s*[-.]?\s*(\d{2,3})$/i);
    if (m) return 'Nhà ' + m[1].toUpperCase();
    if (/^nhà\s+\S/i.test(p)) return p;
    if (/(^|\s)(tv|t\.v)(\s|$)/i.test(p) || /\d\s*tv$/i.test(p) || /thư viện/i.test(p)) return 'Thư viện';
    return '';
  }
  var LINH_KIEN = ['cpu', 'mainboard', 'ram', 'storage', 'gpu', 'psuCase', 'monitor', 'monitorSerial', 'keyboard', 'mouse', 'os', 'other'];
  function cauHinh(c) {
    var o = {}, co = false;
    if (c && typeof c === 'object') LINH_KIEN.forEach(function (k) { if (s(c[k])) { o[k] = s(c[k]); co = true; } });
    return co ? o : null;
  }
  function rutGon(o) {
    var mang = function (a) { return Array.isArray(a) ? a.filter(function (x) { return x && typeof x === 'object'; }) : []; };
    var nguoi = mang(o.unitUsers), theoMa = {};
    function chucVu(ten, dv) {
      var n = s(ten).toLowerCase(); if (!n) return '';
      var trung = nguoi.filter(function (u) { return s(u.fullName).toLowerCase() === n; });
      var u = trung.filter(function (x) { return x.unit === dv; })[0] || trung[0];
      return u ? s(u.position) : '';
    }
    var tb = mang(o.devices).map(function (d) {
      var tl = d.thanhLy && typeof d.thanhLy === 'object' ? d.thanhLy : null;
      var r = {
        id: s(d.id), ten: s(d.name), loai: s(d.type), hang: s(d.brand), model: s(d.model), serial: s(d.serial),
        donVi: s(d.unit), nha: nha(d), phong: s(d.room), nguoi: s(d.user), chucVu: chucVu(d.user, d.unit),
        tinhTrang: tinhTrang(d.status), nam: s(d.year), sl: Number(d.qty) || 1, gia: Number(d.price) || 0,
        ip: s(d.ipAddress), ipKieu: s(d.ipMode), ghiChu: s(d.note), cauHinh: cauHinh(d.desktopSpecs)
      };
      if (tl && r.tinhTrang === DA_TL) r.thanhLy = { so: s(tl.soQD || tl.so), ngay: s(tl.ngay || tl.ngayQD) };
      if (!theoMa[r.id]) theoMa[r.id] = r;
      return r;
    });
    var kho = mang(o.warehouseItems).map(function (w) {
      var d = theoMa[s(w.deviceId)];
      var r = d ? Object.assign({}, d) : { id: s(w.deviceId), donVi: KHO, nha: '', phong: '', nguoi: '', chucVu: '', nam: s(w.year), sl: Number(w.qty) || 1, ip: '', ipKieu: '', ghiChu: '', cauHinh: cauHinh(w.desktopSpecs) };
      r.ten = r.ten || s(w.name); r.loai = r.loai || s(w.type); r.hang = r.hang || s(w.brand); r.model = r.model || s(w.model);
      r.serial = r.serial || s(w.serial); r.tinhTrang = r.tinhTrang || tinhTrang(w.status) || 'Hoạt động tốt'; r.gia = r.gia || Number(w.price) || 0;
      r.kho = {
        nhom: s(w.category), viTri: s(w.location), ngay: s(w.dateIn), lyDo: s(w.reason) || r.ghiChu,
        tuDonVi: s(w.prevUnit), tuPhong: s(w.prevRoom), quanLy: s(w.managingUnit), soVB: s(w.docNo)
      };
      return r;
    });
    return { banDinhDang: 1, xuatLuc: s(o.exportedAt), napLuc: new Date().toISOString(), tb: tb, kho: kho, vuaXem: [] };
  }

  window.MiniData = {
    KHO: KHO, coMaHoa: coMaHoa, docTep: docTep, moLen: moLen, moKhoa: moKhoa, luu: luu, datPin: datPin, boPin: boPin, xoaHet: xoaHet,
    dangCoPin: function () { return !!khoa; }
  };
})();
