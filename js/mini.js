/* QLTB-VB (Mini) v1.0.0 - GIAO DIỆN. Chỉ xem: không có hàm nào sửa thông tin thiết bị. */
(function () {
  'use strict';
  var D = window.MiniData;
  var $ = function (id) { return document.getElementById(id); };
  var MOI_LAN = 40, SO_NGAY_CU = 7, KHOA_SAU_MS = 5 * 60000;
  var goi = null, tab = 'tb', hien = MOI_LAN, chiSo = { tb: [], kho: [] };
  var loc = { tb: { q: '', tt: '', dv: '', loai: '' }, kho: { q: '', tt: '', dv: '', loai: '' } };

  /* ---------- Tiện ích ---------- */
  function boDau(v) { return String(v || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toLowerCase().trim(); }
  function tao(the, lop, chu) { var e = document.createElement(the); if (lop) e.className = lop; if (chu !== undefined) e.textContent = chu; return e; }
  function hai(n) { return String(n).padStart(2, '0'); }
  function gio(iso) { var d = new Date(iso); return isNaN(d) ? 'không rõ' : hai(d.getHours()) + ':' + hai(d.getMinutes()) + ' ngày ' + hai(d.getDate()) + '/' + hai(d.getMonth() + 1) + '/' + d.getFullYear(); }
  function ngay(v) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(v || ''); return m ? m[3] + '/' + m[2] + '/' + m[1] : (v || ''); }
  function noi(a, g) { return a.filter(Boolean).join(g || ' · '); }
  var henBao = 0;
  function bao(chu, loi) {
    var b = $('bao'); b.textContent = chu; b.classList.toggle('do', !!loi); b.hidden = false;
    clearTimeout(henBao); henBao = setTimeout(function () { b.hidden = true; }, loi ? 9000 : 4000);
  }
  function lopTT(t) { return t === 'Hoạt động tốt' ? 'tot' : /^Hỏng/.test(t) ? 'hong' : t === 'Chờ thanh lý' ? 'cho-tl' : ''; }
  function tenTT(t) { return /^Hỏng/.test(t) ? 'Hỏng' : t || 'Chưa ghi'; }
  function hangModel(d) { return noi([d.hang, d.model], ' '); }
  function choDat(d) { return d.kho ? (d.kho.viTri || 'Trong kho') : (noi([d.nha !== d.phong ? d.nha : '', d.phong]) || 'Chưa ghi phòng'); }

  /* ---------- Hộp thoại: nút Quay lại của điện thoại sẽ đóng hộp ---------- */
  function moHop(h) {
    h.showModal(); document.body.classList.add('khoa-cuon'); h.scrollTop = 0;
    var t = h.querySelector('h2'); if (t) t.focus({ preventScroll: true });
    history.pushState({ hop: h.id }, '');
  }
  function dongHop(h) { if (h.open) { if (history.state && history.state.hop === h.id) history.back(); else h.close(); } }
  window.addEventListener('popstate', function () { document.querySelectorAll('dialog[open]').forEach(function (h) { h.close(); }); });
  document.querySelectorAll('dialog').forEach(function (h) {
    h.addEventListener('cancel', function (e) { e.preventDefault(); dongHop(h); });
    h.addEventListener('close', function () { document.body.classList.remove('khoa-cuon'); });
    h.addEventListener('click', function (e) { if (e.target === h || e.target.closest('[data-dong]')) dongHop(h); });
  });
  function hoi(tieuDe, nd, nut) {
    return new Promise(function (xong) {
      var h = $('hopHoi'), kq = false;
      $('hoiTieuDe').textContent = tieuDe; $('hoiND').textContent = nd; $('hoiCo').textContent = nut;
      $('hoiCo').onclick = function () { kq = true; dongHop(h); };
      $('hoiKhong').onclick = function () { dongHop(h); };
      h.addEventListener('close', function () { xong(kq); }, { once: true });
      moHop(h);
    });
  }

  /* ---------- Chuyển màn hình ---------- */
  function man(ten) { ['manKhoa', 'manTrong', 'manChinh'].forEach(function (m) { $(m).hidden = m !== ten; }); }
  function vaoChinh(g) {
    goi = g;
    var danh = function (d) {
      var k = d.kho || {}, c = d.cauHinh || {};
      return boDau([d.id, d.ten, d.loai, d.hang, d.model, d.serial, d.donVi, d.nha, d.phong, d.nguoi, d.tinhTrang, d.nam, d.ip, d.ghiChu,
        k.nhom, k.viTri, k.lyDo, k.tuDonVi, k.tuPhong, k.soVB].concat(Object.keys(c).map(function (x) { return c[x]; })).join(' '));
    };
    var bien = function (d) { return { d: d, chu: danh(d), tu: (' ' + boDau([d.id, d.ten, d.loai, d.model, d.phong, d.nguoi].join(' '))).replace(/[^a-z0-9]+/g, ' ') + ' ' }; };
    // Giống bản chính: Danh mục không liệt kê máy thuộc Kho Lưu trữ
    chiSo.tb = goi.tb.filter(function (d) { return d.donVi !== D.KHO; }).map(bien);
    chiSo.kho = goi.kho.map(bien);
    man('manChinh'); veDuLieu(); doiTab(tab);
  }
  function doiTab(t) {
    tab = t; if (t !== 'qr') tatQuay();
    document.querySelectorAll('.duoi button').forEach(function (b) { if (b.dataset.tab === t) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    $('tabDs').hidden = t !== 'tb' && t !== 'kho'; $('tabQR').hidden = t !== 'qr'; $('tabDL').hidden = t !== 'dl';
    $('tieuDe').textContent = { tb: 'Thiết bị', kho: 'Kho', qr: 'Quét tem QR', dl: 'Dữ liệu' }[t];
    if (t === 'tb' || t === 'kho') { $('oTim').value = loc[t].q; hien = MOI_LAN; veOLoc(); veDs(); }
    window.scrollTo(0, 0);
  }

  /* ---------- Danh sách ---------- */
  function dvCua(d) { return d.kho ? (d.kho.tuDonVi || d.kho.quanLy) : d.donVi; }
  function khop(t, boTT) {
    var L = loc[t], tu = boDau(L.q).split(/\s+/).filter(Boolean);
    return chiSo[t].filter(function (x) {
      return tu.every(function (w) { return x.chu.indexOf(w) >= 0; }) && (!L.dv || dvCua(x.d) === L.dv) && (!L.loai || x.d.loai === L.loai) && (boTT || !L.tt || x.d.tinhTrang === L.tt);
    }).map(function (x, i) { // khớp trọn từ ở tên, loại, phòng, người dùng thì xếp trước
      return { d: x.d, i: i, diem: tu.filter(function (w) { return x.tu.indexOf(' ' + w.replace(/[^a-z0-9]+/g, ' ') + ' ') >= 0; }).length };
    }).sort(function (a, b) { return b.diem - a.diem || a.i - b.i; }).map(function (x) { return x.d; });
  }
  function duyNhat(a) { return Array.from(new Set(a.filter(Boolean))).sort(function (x, y) { return x.localeCompare(y, 'vi'); }); }
  function dienChon(o, tatCa, ds, gt) {
    o.replaceChildren(new Option(tatCa, '')); ds.forEach(function (v) { o.add(new Option(v, v)); }); o.value = gt;
  }
  function veOLoc() {
    var ds = chiSo[tab].map(function (x) { return x.d; });
    dienChon($('locDV'), tab === 'kho' ? 'Mọi đơn vị gốc' : 'Mọi đơn vị', duyNhat(ds.map(dvCua)), loc[tab].dv);
    dienChon($('locLoai'), 'Mọi loại', duyNhat(ds.map(function (d) { return d.loai; })), loc[tab].loai);
  }
  function theTB(d) {
    var li = tao('li'), b = tao('button', 'tam'), h = tao('span', 'hang1');
    b.dataset.id = d.id;
    h.append(tao('strong', '', d.ten || 'Chưa có tên'), tao('span', 'nhan ' + lopTT(d.tinhTrang), tenTT(d.tinhTrang)));
    b.append(h);
    b.append(tao('span', 'cho', choDat(d)));
    b.append(tao('span', 'phu', d.kho ? (d.kho.tuDonVi ? 'Từ ' + d.kho.tuDonVi : d.kho.nhom) : noi([d.nguoi, d.donVi])));
    b.append(tao('span', 'ma', d.id));
    li.append(b); return li;
  }
  function veDs() {
    var L = loc[tab], coBan = khop(tab, true), ds = L.tt ? coBan.filter(function (d) { return d.tinhTrang === L.tt; }) : coBan;
    var dem = {}; chiSo[tab].forEach(function (x) { dem[x.d.tinhTrang] = 0; }); coBan.forEach(function (d) { dem[d.tinhTrang]++; });
    var thuTu = ['Hoạt động tốt', 'Hỏng không sử dụng được', 'Chờ thanh lý'];
    var tt = Object.keys(dem).sort(function (a, b) { return (thuTu.indexOf(a) + 9) % 9 - (thuTu.indexOf(b) + 9) % 9; });
    $('chonTT').replaceChildren.apply($('chonTT'), [['', 'Tất cả', coBan.length]].concat(tt.map(function (t) { return [t, tenTT(t), dem[t]]; })).map(function (x) {
      var b = tao('button', '', x[1] + ' '); b.append(tao('b', '', x[2])); b.dataset.tt = x[0]; b.setAttribute('aria-pressed', String(L.tt === x[0])); return b;
    }));
    var coLoc = !!(L.q.trim() || L.tt || L.dv || L.loai);
    $('dem').textContent = coLoc ? ds.length + ' / ' + chiSo[tab].length + ' thiết bị' : ds.length + ' thiết bị';
    $('nutXoaLoc').hidden = !coLoc;
    // Vừa xem: chỉ hiện khi chưa tìm, chưa lọc
    var xem = coLoc || tab !== 'tb' ? [] : (goi.vuaXem || []).map(timMa).filter(Boolean);
    $('vuaXem').hidden = !xem.length;
    $('dsVuaXem').replaceChildren.apply($('dsVuaXem'), xem.map(function (d) { var b = tao('button', '', noi([d.ten, d.phong])); b.dataset.id = d.id; return b; }));
    // Tìm chữ mà tab kia có kết quả thì chỉ đường sang
    var kia = tab === 'tb' ? 'kho' : 'tb', nKia = 0;
    if (L.q.trim()) { var giu = loc[kia]; loc[kia] = { q: L.q, tt: '', dv: '', loai: '' }; nKia = khop(kia).length; loc[kia] = giu; }
    $('goiYTab').hidden = !nKia;
    $('goiYTab').textContent = 'Có ' + nKia + ' kết quả ở ' + (kia === 'kho' ? 'Kho' : 'Thiết bị') + ', bấm để xem';
    if (!ds.length) {
      var li = tao('li', 'tam trong-ds'); li.append(tao('b', '', coLoc ? 'Không tìm thấy thiết bị phù hợp' : 'Chưa có thiết bị nào'));
      if (coLoc) li.append(tao('span', '', 'Thử gõ ít chữ hơn hoặc bấm Xóa lọc.'));
      $('ds').replaceChildren(li);
    } else $('ds').replaceChildren.apply($('ds'), ds.slice(0, hien).map(theTB));
    $('nutThem').hidden = ds.length <= hien;
    $('nutThem').textContent = 'Xem thêm (' + (ds.length - hien) + ' thiết bị)';
  }
  function locLai() { hien = MOI_LAN; veDs(); }
  $('oTim').addEventListener('input', function () { loc[tab].q = this.value; locLai(); });
  $('oTim').addEventListener('keydown', function (e) { if (e.key === 'Enter') this.blur(); });
  $('locDV').addEventListener('change', function () { loc[tab].dv = this.value; locLai(); });
  $('locLoai').addEventListener('change', function () { loc[tab].loai = this.value; locLai(); });
  $('chonTT').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) { loc[tab].tt = b.dataset.tt; locLai(); } });
  $('nutXoaLoc').addEventListener('click', function () { loc[tab] = { q: '', tt: '', dv: '', loai: '' }; $('oTim').value = ''; veOLoc(); locLai(); });
  $('nutThem').addEventListener('click', function () { hien += MOI_LAN; veDs(); });
  $('goiYTab').addEventListener('click', function () { var q = loc[tab].q, k = tab === 'tb' ? 'kho' : 'tb'; loc[k] = { q: q, tt: '', dv: '', loai: '' }; doiTab(k); });
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-id]'); if (b) { moCT(b.dataset.id); return; }
    var t = e.target.closest('[data-tab]'); if (t) { doiTab(t.dataset.tab); return; }
    if (e.target.closest('[data-lenh=nap]')) $('oTep').click();
  });

  /* ---------- Chi tiết ---------- */
  function timMa(id) {
    var n = String(id).trim().toUpperCase(), la = function (d) { return d.id.toUpperCase() === n; };
    return goi.kho.filter(la)[0] || goi.tb.filter(la)[0] || null;
  }
  function bang(ds) {
    var dl = tao('dl');
    ds.forEach(function (x) { if (!x[1]) return; var h = tao('div'); h.append(tao('dt', '', x[0]), tao('dd', '', x[1])); dl.append(h); });
    return dl;
  }
  function moCT(id) {
    var d = timMa(id); if (!d) { bao('Không có mã ' + id + ' trong dữ liệu trên máy này.', true); return; }
    var k = d.kho, c = d.cauHinh, T = $('ctThan');
    $('ctTen').textContent = d.ten || 'Chưa có tên'; $('ctPhu').textContent = boDau(d.ten).indexOf(boDau(hangModel(d))) >= 0 ? '' : hangModel(d);
    var nh = tao('div', 'hang-nhan'); nh.append(tao('span', 'nhan ' + lopTT(d.tinhTrang), d.tinhTrang || 'Chưa ghi tình trạng'), tao('span', 'ma', d.id));
    var o = tao('div', 'cho-lon');
    if (d.tinhTrang === 'Đã thanh lý') {
      o.append(tao('span', '', 'Đã ra khỏi sổ'), tao('b', '', d.thanhLy ? noi([d.thanhLy.so && 'QĐ ' + d.thanhLy.so, ngay(d.thanhLy.ngay)]) || 'Đã thanh lý' : 'Đã thanh lý'));
    } else {
      o.append(tao('span', '', k || d.donVi === D.KHO ? 'Đang ở kho' : 'Đang ở'), tao('b', '', choDat(d)));
      if (!k) o.append(tao('span', '', d.donVi));
    }
    T.replaceChildren(nh, o);
    if (k) {
      T.append(tao('h3', '', 'Lưu kho'), bang([['Phân loại', k.nhom], ['Ngày nhập', ngay(k.ngay)], ['Đơn vị gốc', k.tuDonVi], ['Phòng cũ', k.tuPhong], ['Quản lý', k.quanLy], ['Lý do', k.lyDo], ['Số văn bản', k.soVB]]));
    }
    T.append(tao('h3', '', 'Thông tin chung'), bang([
      ['Người dùng', k ? '' : d.nguoi + (d.nguoi && d.chucVu ? ' (' + d.chucVu + ')' : '')], ['Loại', d.loai], ['Serial', d.serial],
      ['Số lượng', d.sl > 1 ? String(d.sl) : ''], ['Năm', d.nam], ['Giá mua', d.gia > 0 ? d.gia.toLocaleString('vi-VN') + ' đ' : ''],
      ['Phân loại', d.gia > 0 ? (d.gia > 10000000 ? 'Tài sản cố định' : 'Công cụ dụng cụ') : ''],
      ['Địa chỉ IP', noi([d.ip, d.ipKieu])], ['Ghi chú', k && k.lyDo === d.ghiChu ? '' : d.ghiChu]]));
    if (c) {
      T.append(tao('h3', '', 'Cấu hình máy'), bang([['CPU', c.cpu], ['Mainboard', c.mainboard], ['RAM', c.ram], ['Ổ cứng', c.storage], ['Card màn hình', c.gpu], ['Nguồn, vỏ', c.psuCase],
        ['Màn hình', c.monitor], ['Serial màn hình', c.monitorSerial], ['Bàn phím', c.keyboard], ['Chuột', c.mouse], ['Hệ điều hành', c.os], ['Khác', c.other]]));
    }
    moHop($('hopCT'));
    goi.vuaXem = [d.id].concat((goi.vuaXem || []).filter(function (x) { return x !== d.id; })).slice(0, 6);
    D.luu(goi).catch(function (e) { console.warn('Không nhớ được mục vừa xem', e); });
  }
  $('hopCT').addEventListener('close', function () { if (goi && tab === 'tb') veDs(); });

  /* ---------- Dữ liệu ---------- */
  function veDuLieu() {
    var x = new Date(goi.xuatLuc), cu = isNaN(x) ? 0 : Math.floor((Date.now() - x) / 86400000);
    $('mocNgan').textContent = isNaN(x) ? 'Cập nhật' : hai(x.getDate()) + '/' + hai(x.getMonth() + 1) + ' ' + hai(x.getHours()) + ':' + hai(x.getMinutes());
    $('nutMoc').setAttribute('aria-label', 'Dữ liệu lúc ' + gio(goi.xuatLuc) + '. Bấm để cập nhật');
    $('baoCu').hidden = cu <= SO_NGAY_CU; $('baoCu').textContent = 'Dữ liệu đã cũ ' + cu + ' ngày. Nên cập nhật từ Drive.';
    $('ttDL').replaceWith(Object.assign(bang([['Số liệu lúc', gio(goi.xuatLuc)], ['Nạp vào máy', gio(goi.napLuc)], ['Đang sử dụng', chiSo.tb.length + ' thiết bị'], ['Trong kho', chiSo.kho.length + ' thiết bị']]), { id: 'ttDL' }));
    var co = D.dangCoPin();
    $('ttPin').textContent = !D.coMaHoa ? 'Trình duyệt này không hỗ trợ mã hóa khi mở theo cách hiện tại.' : co ? 'Đang bật. Dữ liệu được mã hóa, tự khóa khi rời ứng dụng quá 5 phút.' : 'Chưa bật. Ai mở được điện thoại này đều xem được dữ liệu.';
    $('nutPin').hidden = !D.coMaHoa; $('nutPin').textContent = co ? 'Đổi mã PIN' : 'Đặt mã PIN'; $('nutBoPin').hidden = !co;
  }
  $('oTep').addEventListener('change', function () {
    var tep = this.files[0], o = this; if (!tep) return;
    bao('Đang đọc tệp…');
    D.docTep(tep).then(function (moi) {
      o.value = '';
      var hoiTruoc = goi && goi.xuatLuc && moi.xuatLuc && moi.xuatLuc < goi.xuatLuc
        ? hoi('Tệp này cũ hơn', 'Tệp vừa chọn có số liệu lúc ' + gio(moi.xuatLuc) + ', còn trên máy đang là ' + gio(goi.xuatLuc) + '. Vẫn dùng tệp cũ hơn?', 'Dùng tệp này') : Promise.resolve(true);
      return hoiTruoc.then(function (co) {
        if (!co) { $('bao').hidden = true; return; }
        moi.vuaXem = goi ? goi.vuaXem || [] : [];
        return D.luu(moi).then(function () {
          if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});
          vaoChinh(moi);
          bao('Đã nạp ' + chiSo.tb.length + ' thiết bị và ' + chiSo.kho.length + ' máy trong kho, số liệu lúc ' + gio(moi.xuatLuc) + '.');
        });
      });
    }).catch(function (e) { o.value = ''; console.error(e); bao((e.deHieu ? e.message : 'Không nạp được dữ liệu, có thể máy đã hết chỗ trống.') + (goi ? ' Dữ liệu cũ vẫn giữ nguyên.' : ''), true); });
  });
  function xoaMay(loiNhac) {
    return hoi('Xóa dữ liệu khỏi máy này?', loiNhac, 'Xóa dữ liệu').then(function (co) {
      if (!co) return;
      return D.xoaHet().then(function () { goi = null; chiSo = { tb: [], kho: [] }; loc = { tb: { q: '', tt: '', dv: '', loai: '' }, kho: { q: '', tt: '', dv: '', loai: '' } }; tab = 'tb'; $('ds').replaceChildren(); $('ctThan').replaceChildren(); man('manTrong'); });
    }).catch(function (e) { console.error(e); bao('Không xóa được dữ liệu. Hãy thử lại.', true); });
  }
  $('nutXoa').addEventListener('click', function () { xoaMay('Muốn xem lại thì nạp tệp từ Drive. Phần mềm chính không bị ảnh hưởng.'); });

  /* ---------- Mã PIN ---------- */
  $('nutPin').addEventListener('click', function () { $('pin1').value = $('pin2').value = ''; $('loiPinMoi').textContent = ''; moHop($('hopPin')); });
  $('fPin').addEventListener('submit', function (e) {
    e.preventDefault(); var a = $('pin1').value, b = $('pin2').value, L = $('loiPinMoi'), n = $('nutLuuPin');
    L.textContent = !/^\d{6,12}$/.test(a) ? 'Mã PIN phải có 6 đến 12 chữ số.' : a !== b ? 'Hai lần nhập chưa giống nhau.' : '';
    if (L.textContent) return;
    n.disabled = true;
    D.datPin(a, goi).then(function () { dongHop($('hopPin')); veDuLieu(); bao('Đã đặt mã PIN.'); }, function (x) { console.error(x); L.textContent = 'Không lưu được mã PIN. Hãy thử lại.'; })
      .then(function () { n.disabled = false; });
  });
  $('nutBoPin').addEventListener('click', function () {
    hoi('Bỏ mã PIN?', 'Dữ liệu trên máy này sẽ không còn được mã hóa.', 'Bỏ mã PIN').then(function (co) { if (co) return D.boPin(goi).then(function () { veDuLieu(); bao('Đã bỏ mã PIN.'); }); })
      .catch(function (e) { console.error(e); bao('Không bỏ được mã PIN. Hãy thử lại.', true); });
  });
  var saiLan = 0;
  $('fKhoa').addEventListener('submit', function (e) {
    e.preventDefault(); var n = $('nutMo'), p = $('oPin').value; if (!p || n.disabled) return;
    n.disabled = true; n.textContent = 'Đang mở…'; $('loiPin').textContent = '';
    D.moKhoa(p).then(function (g) {
      $('oPin').value = '';
      if (g) { saiLan = 0; $('oPin').blur(); vaoChinh(g); return 0; }
      saiLan++; $('loiPin').textContent = saiLan >= 5 ? 'Sai mã PIN nhiều lần. Chờ 30 giây rồi thử lại.' : 'Mã PIN chưa đúng.'; return saiLan >= 5 ? 30000 : 0;
    }).catch(function (x) { console.error(x); $('loiPin').textContent = 'Không đọc được dữ liệu trên máy.'; return 0; })
      .then(function (cho) { setTimeout(function () { n.disabled = false; n.textContent = 'Mở'; }, cho); });
  });
  $('nutQuenPin').addEventListener('click', function () { xoaMay('Không có cách lấy lại mã PIN. Sau khi xóa, nạp lại dữ liệu từ Drive là dùng được.'); });
  var anLuc = 0;
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { anLuc = Date.now(); tatQuay(); }
    else if (anLuc && goi) { if (D.dangCoPin() && Date.now() - anLuc > KHOA_SAU_MS) location.reload(); else veDuLieu(); }
  });

  /* ---------- Quét QR ---------- */
  var dong = null, veKhung = document.createElement('canvas'), dangQuay = false, luotQuay = 0;
  function maTuQR(chu) { var m = /MA TB:\s*([^\r\n]+)/i.exec(chu); return (m ? m[1] : chu).trim(); }
  function giaiMa(nguon, w, h) {
    var tl = Math.min(1, 800 / Math.max(w, h)); veKhung.width = Math.round(w * tl); veKhung.height = Math.round(h * tl);
    var c = veKhung.getContext('2d', { willReadFrequently: true }); c.drawImage(nguon, 0, 0, veKhung.width, veKhung.height);
    var a = c.getImageData(0, 0, veKhung.width, veKhung.height), k = window.jsQR(a.data, a.width, a.height);
    return k && k.data ? k.data : '';
  }
  function xongQR(chu) {
    var ma = maTuQR(chu);
    if (timMa(ma)) { $('loiQR').textContent = ''; moCT(ma); } else $('loiQR').textContent = 'Không có mã "' + ma.slice(0, 60) + '" trong dữ liệu trên máy này. Hãy cập nhật dữ liệu rồi quét lại.';
  }
  function tatQuay() {
    luotQuay++; dangQuay = false; if (dong) { dong.getTracks().forEach(function (t) { t.stop(); }); dong = null; }
    $('video').srcObject = null; $('tabQR').querySelector('.khung-quay').classList.remove('dang-quay'); $('nutQuay').lastChild.textContent = 'Bật camera';
  }
  function vong() {
    if (!dangQuay) return; var v = $('video');
    if (v.readyState >= 2 && v.videoWidth) { var chu = giaiMa(v, v.videoWidth, v.videoHeight); if (chu) { tatQuay(); xongQR(chu); return; } }
    setTimeout(vong, 150);
  }
  $('nutQuay').addEventListener('click', function () {
    if (dangQuay) { tatQuay(); return; }
    $('loiQR').textContent = '';
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { $('loiQR').textContent = 'Trình duyệt không mở được camera. Hãy dùng nút chụp ảnh tem bên dưới.'; return; }
    var luot = ++luotQuay;
    navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } }, audio: false }).then(function (d) {
      if (luot !== luotQuay) { d.getTracks().forEach(function (t) { t.stop(); }); return; }
      dong = d; dangQuay = true; $('video').srcObject = d; $('nutQuay').lastChild.textContent = 'Tắt camera';
      $('tabQR').querySelector('.khung-quay').classList.add('dang-quay');
      return $('video').play().then(vong);
    }).catch(function (e) { console.warn(e); tatQuay(); $('loiQR').textContent = e.name === 'NotAllowedError' ? 'Chưa cho phép dùng camera. Hãy cho phép trong Cài đặt, hoặc chụp ảnh tem.' : 'Không mở được camera. Hãy chụp ảnh tem.'; });
  });
  $('nutAnhQR').addEventListener('click', function () { $('oAnh').click(); });
  $('oAnh').addEventListener('change', function () {
    var t = this.files[0]; this.value = ''; if (!t) return;
    var u = URL.createObjectURL(t), a = new Image();
    a.onload = function () { var c = giaiMa(a, a.naturalWidth, a.naturalHeight); URL.revokeObjectURL(u); if (c) xongQR(c); else $('loiQR').textContent = 'Không thấy mã QR trong ảnh. Hãy chụp gần và rõ hơn.'; };
    a.onerror = function () { URL.revokeObjectURL(u); $('loiQR').textContent = 'Không mở được ảnh này.'; };
    a.src = u;
  });

  /* ---------- Khởi động ---------- */
  if (history.state && history.state.hop) history.replaceState(null, '');
  D.moLen().then(function (r) {
    if (r.trangThai === 'mo') vaoChinh(r.goi); else if (r.trangThai === 'khoa') { man('manKhoa'); $('oPin').focus(); } else man('manTrong');
  }).catch(function (e) { console.error(e); man('manTrong'); bao('Trình duyệt không cho cất dữ liệu. Hãy tắt chế độ duyệt riêng tư rồi mở lại.', true); });
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(function (e) { console.warn('Chưa bật được chế độ mất mạng', e); });
})();
