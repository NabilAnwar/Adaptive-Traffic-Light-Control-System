(() => {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  const $ = (s) => document.querySelector(s);
  const el = (t, a, p) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  const txt = (p, c, y, s, x = 0) => { const t = el('text', { class: c, x, y }, p); t.textContent = s; return t; };

  /* ---------- konfigurasi (tersimpan di browser) ---------- */
  const DEF = { broker: 'wss://broker.hivemq.com:8884/mqtt', topik: 'lalulintas/ganti-dengan-nama-unik', ambang: 100, suara: true };
  let cfg = { ...DEF }, tersimpan = false;
  try { const s = localStorage.getItem('lalulintas-cfg'); if (s) { Object.assign(cfg, JSON.parse(s)); tersimpan = true; } } catch (e) { /* abaikan */ }

  /* ---------- waktu ---------- */
  const periodeDari = (dt) => { const h = Math.floor(dt / 3600) % 24; return h >= 5 && h < 11 ? 'pagi' : h >= 11 && h < 15 ? 'siang' : h >= 15 && h < 18 ? 'sore' : 'malam'; };
  const dua = (v) => String(Math.floor(v)).padStart(2, '0');
  const hms = (dt) => { dt = Math.floor(dt) % 86400; return `${dua(dt / 3600)}:${dua((dt / 60) % 60)}:${dua(dt % 60)}`; };
  const hhmmNow = () => { const n = new Date(); return `${dua(n.getHours())}:${dua(n.getMinutes())}`; };
  const hhmmDetik = (v) => { const [h, m] = v.split(':'); return (+h) * 3600 + (+m) * 60; };

  /* ---------- geometri isometrik ---------- */
  // Jalur 1 = kiri-atas, 2 = kanan-atas, 3 = kanan-bawah, 4 = kiri-bawah
  const ARMS = [[-1, 0], [0, -1], [1, 0], [0, 1]];
  const perp = (d) => [-d[1], d[0]];
  const proj = (x, y) => [500 + x - y, 350 + (x + y) / 2];
  const at = (d, a, o) => { const p = perp(d); return [d[0] * a + p[0] * o, d[1] * a + p[1] * o]; };
  const shade = (h, f) => { const n = parseInt(h.slice(1), 16); return '#' + [16, 8, 0].map((s) => Math.round(((n >> s) & 255) * f).toString(16).padStart(2, '0')).join(''); };
  const P3 = (x, y, z) => `${(x - y).toFixed(1)},${((x + y) / 2 - z).toFixed(1)}`;
  function box(g, x0, x1, y0, y1, z0, z1, c) {
    const poly = (pts, f) => el('polygon', { points: pts.join(' '), fill: f }, g);
    poly([P3(x1, y0, z0), P3(x1, y1, z0), P3(x1, y1, z1), P3(x1, y0, z1)], shade(c, .75));
    poly([P3(x0, y1, z0), P3(x1, y1, z0), P3(x1, y1, z1), P3(x0, y1, z1)], shade(c, .58));
    poly([P3(x0, y0, z1), P3(x1, y0, z1), P3(x1, y1, z1), P3(x0, y1, z1)], c);
  }

  /* ---------- lapisan objek (diurutkan menurut kedalaman) ---------- */
  const layer = $('#obj'), flat = $('#flat'), tint = $('#tint'), items = [];
  const setPos = (it, x, y) => { it.y = y; it.g.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`); };
  const mkI = (x, y) => { const it = { g: el('g', {}), y }; setPos(it, x, y); items.push(it); return it; };
  const mk = (x, y) => mkI(x, y).g;
  function urut() {
    items.sort((a, b) => a.y - b.y);
    items.forEach((it, i) => { if (layer.children[i] !== it.g) layer.insertBefore(it.g, layer.children[i] || null); });
  }

  /* ---------- jalan: zebra cross & garis henti ---------- */
  const zebra = ARMS.map((d) => {
    const g = el('g', { class: 'zebra' }, flat);
    for (let i = 0; i < 8; i++) {
      const o = -78 + i * 22.3;
      el('polygon', { points: [[-15, -5.5], [15, -5.5], [15, 5.5], [-15, 5.5]].map(([a, b]) => at(d, 110 + a, o + b).join(',')).join(' ') }, g);
    }
    el('polygon', { class: 'stopline', points: [[130, 6], [136, 6], [136, 88], [130, 88]].map(([a, o]) => at(d, a, o).join(',')).join(' ') }, flat);
    return g;
  });

  /* ---------- dekorasi: pohon & gedung ---------- */
  [[-330, -170], [-170, -340], [330, 170], [170, 330], [-160, 180], [-250, 150], [-150, 300], [160, -180], [250, -150], [150, -300]].forEach(([x, y]) => {
    const [px, py] = proj(x, y), g = mk(px, py);
    el('ellipse', { rx: 20, ry: 9, class: 'shadow' }, g);
    el('rect', { x: -3, y: -22, width: 6, height: 22, fill: '#6b4a2b' }, g);
    el('circle', { cy: -34, r: 18, fill: '#2f8a3a' }, g);
    el('circle', { cx: -6, cy: -40, r: 11, fill: '#3fa34b' }, g);
  });
  [[-300, -300, '#d9c7a1', 64], [300, 300, '#b9c6d6', 52]].forEach(([x, y, c, h]) => {
    const [px, py] = proj(x, y), g = mk(px, py);
    box(g, -34, 34, -34, 34, 0, h, c);
  });

  /* ---------- lampu lalu lintas ---------- */
  const lamps = ARMS.map((d, k) => {
    const [px, py] = proj(...at(d, 150, 105)), g = mk(px, py);
    el('ellipse', { rx: 10, ry: 5, class: 'shadow' }, g);
    el('rect', { x: -2, y: -78, width: 4, height: 78, class: 'pole' }, g);
    el('rect', { x: -9, y: -124, width: 18, height: 48, rx: 4, class: 'box' }, g);
    const l = {};
    ['r', 'y', 'g'].forEach((c, i) => { l[c] = el('circle', { cx: 0, cy: -112 + i * 15, r: 5.8, class: `lamp ${c}` }, g); });
    l.cd = txt(g, 'cd', -131, '');
    txt(g, 'tag', 17, `J${k + 1}`);
    return l;
  });

  /* ---------- tombol pejalan kaki ---------- */
  const btnPos = ARMS.map((d) => proj(...at(d, 128, -104)));
  const caps = ARMS.map((d, k) => {
    const [px, py] = btnPos[k], g = mk(px, py);
    g.setAttribute('class', 'clickable'); g.setAttribute('role', 'button'); g.setAttribute('tabindex', '0');
    g.setAttribute('aria-label', `Tombol pejalan kaki jalur ${k + 1}`);
    el('ellipse', { rx: 8, ry: 4, class: 'shadow' }, g);
    el('rect', { x: -1.8, y: -36, width: 3.6, height: 36, class: 'pole' }, g);
    el('circle', { cy: -45, r: 11, class: 'cap' }, g);
    txt(g, 'tag', 17, `T${k + 1}`);
    el('circle', { cy: -40, r: 24, fill: 'transparent' }, g);
    g.addEventListener('click', () => panggil(k));
    g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); panggil(k); } });
    return g;
  });

  /* ---------- sensor ultrasonik & buzzer ---------- */
  const sensors = [[440, 172, 'Sensor 1 · J1 & J2'], [440, 542, 'Sensor 2 · J3 & J4']].map(([x, y, label]) => {
    const g = mk(x, y);
    el('ellipse', { rx: 12, ry: 5, class: 'shadow' }, g);
    el('rect', { x: -2, y: -42, width: 4, height: 42, class: 'pole' }, g);
    el('rect', { x: -19, y: -64, width: 38, height: 22, rx: 5, class: 'dev' }, g);
    el('circle', { cx: -9, cy: -53, r: 6, class: 'eye' }, g);
    el('circle', { cx: 9, cy: -53, r: 6, class: 'eye' }, g);
    [['w1', 12], ['w2', 20], ['w3', 28]].forEach(([c, r]) => el('path', { class: `wave ${c}`, d: `M${-r} -70 A${r} ${r} 0 0 1 ${r} -70` }, g));
    const read = txt(g, 'reading', -96, '– cm');
    txt(g, 'sub', 15, label);
    return read;
  });
  const buzzers = [[560, 172, 'Buzzer 1'], [560, 542, 'Buzzer 2']].map(([x, y, label]) => {
    const g = mk(x, y);
    el('ellipse', { rx: 12, ry: 5, class: 'shadow' }, g);
    el('rect', { x: -2, y: -26, width: 4, height: 26, class: 'pole' }, g);
    el('circle', { cy: -40, r: 14, class: 'bz' }, g);
    el('circle', { cy: -40, r: 4, fill: '#fff' }, g);
    el('path', { class: 'bwave', d: 'M18 -50 A24 24 0 0 1 18 -30' }, g);
    el('path', { class: 'bwave w2', d: 'M25 -56 A34 34 0 0 1 25 -24' }, g);
    txt(g, 'sub', 15, label);
    return g;
  });

  /* ---------- keadaan terbaru dari ESP32 / demo ---------- */
  let lampCol = ['merah', 'merah', 'merah', 'merah'];
  let pejalan = [false, false, false, false];
  let cmArr = [-1, -1];
  let modeNow = 'otomatis';
  const terdeteksi = (i) => cmArr[i] > 0 && cmArr[i] <= cfg.ambang;
  const boleh = (k) => lampCol[k] === 'hijau' || (modeNow === 'malam' && lampCol[k] === 'kuning');

  /* ---------- suara ---------- */
  let ac = null;
  const initAudio = () => { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); } catch (e) { ac = null; } };
  document.addEventListener('pointerdown', initAudio); document.addEventListener('keydown', initAudio);
  function beep(f, ms, v) {
    if (!cfg.suara || !ac) return;
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = 'square'; o.frequency.value = f; g.gain.value = v;
    o.connect(g); g.connect(ac.destination); o.start(); o.stop(ac.currentTime + ms / 1000);
  }
  const buzzTimer = [null, null];
  function suaraBuzzer(b, on) {
    if (on && !buzzTimer[b]) { beep(2000, 140, .04); buzzTimer[b] = setInterval(() => beep(2000, 140, .04), 300); }
    else if (!on && buzzTimer[b]) { clearInterval(buzzTimer[b]); buzzTimer[b] = null; }
  }

  /* ---------- panel samping ---------- */
  const rows = $('#rows'), sensorBox = $('#sensors'), logEl = $('#log');
  ARMS.forEach((_, k) => rows.insertAdjacentHTML('beforeend',
    `<div class="row"><i class="dot" id="dot${k}"></i><b id="jn${k}">Jalur ${k + 1}</b><button class="pbtn" data-j="${k}">Panggil pejalan</button><small id="ph${k}"></small></div>`));
  rows.addEventListener('click', (e) => { const b = e.target.closest('.pbtn'); if (b) panggil(+b.dataset.j); });
  [0, 1].forEach((s) => sensorBox.insertAdjacentHTML('beforeend',
    `<div class="sens"><div class="sens-top"><span>Sensor ${s + 1} · Jalur ${s * 2 + 1} &amp; ${s * 2 + 2}</span><b id="cm${s}">–</b></div>` +
    `<div class="meter"><i id="bar${s}"></i><u class="thr"></u></div>` +
    `<input class="demo-only" type="range" min="5" max="200" value="160" data-s="${s}" aria-label="Jarak objek sensor ${s + 1} (demo)"></div>`));
  function log(m) {
    const li = document.createElement('li'), t = document.createElement('time');
    t.textContent = new Date().toLocaleTimeString('id-ID'); li.append(t, m); logEl.prepend(li);
    while (logEl.children.length > 40) logEl.lastChild.remove();
  }
  const setPill = (n, c, t) => { n.className = `pill ${c}`; n.textContent = t; };

  /* ---------- render status ---------- */
  const NAMA_W = { hijau: 'Hijau', kuning: 'Kuning', merah: 'Merah' };
  const LEVEL = ['Jalur sepi', 'Ada antrean', 'Antrean padat', 'Macet'];
  const PERIODE = { pagi: 'Pagi', siang: 'Siang', sore: 'Sore', malam: 'Malam' };
  const MODE_NAMA = { otomatis: 'Otomatis', pejalan: 'Penyeberangan pejalan kaki', manual: 'Manual', malam: 'Malam', darurat: 'Darurat', kemacetan: 'Kemacetan' };
  const MODE_INFO = {
    otomatis: 'Lampu bergilir otomatis. Hijau 3 detik bila sepi, 7 detik bila ada antrean.',
    pejalan: 'Jalur yang dilewati pejalan dan jalur di depannya merah, buzzer berbunyi.',
    manual: 'Kamu yang menentukan jalur hijau. Peralihan tetap lewat kuning.',
    malam: 'Lalu lintas sepi: semua lampu kuning berkedip, pengendara berhati-hati.',
    darurat: 'Jalur kendaraan darurat hijau, jalur lain merah.',
    kemacetan: 'Antrean padat: hijau diperpanjang menjadi 12 detik, macet 17 detik.'
  };
  const KOSONG = { aktif: 0, fase: '', mode: 'otomatis', sisa: 0, total: 0, jam: '--:--:--', periode: '', cm: [-1, -1], lvl: [0, 0, 0, 0],
    lampu: ['merah', 'merah', 'merah', 'merah'], pejalan: [false, false, false, false], tunda: [false, false, false, false],
    buzzer: [false, false], manual: false, darurat: 0, ket: '' };
  let lastKet = '';
  function render(raw) {
    const s = { ...KOSONG, ...raw }, mal = s.mode === 'malam';
    lampCol = s.lampu; pejalan = s.pejalan; cmArr = s.cm; modeNow = s.mode;
    s.lampu.forEach((c, k) => {
      lamps[k].r.classList.toggle('on', c === 'merah');
      lamps[k].y.classList.toggle('on', c === 'kuning');
      lamps[k].g.classList.toggle('on', c === 'hijau');
      lamps[k].cd.textContent = (s.aktif - 1 === k && c !== 'merah' && s.sisa >= 0 && !mal) ? s.sisa : '';
      $(`#dot${k}`).className = `dot ${c}`;
      $(`#jn${k}`).textContent = `Jalur ${k + 1} · ${mal && c === 'kuning' ? 'Kuning kedip' : NAMA_W[c]}`;
      zebra[k].classList.toggle('on', s.pejalan[k]);
      const ph = $(`#ph${k}`);
      ph.textContent = `${LEVEL[s.lvl[k]]} · Seberang: ${s.pejalan[k] ? 'aktif' : s.tunda[k] ? 'menunggu' : 'tidak aktif'}`;
      ph.className = s.pejalan[k] ? 'go' : '';
    });

    const ada = s.aktif > 0;
    $('#sJalur').textContent = !ada ? '–' : mal ? '☾' : s.fase === 'merah' ? '–' : `J${s.aktif}`;
    $('#sJalur').className = `hud-big ${!ada ? '' : mal ? 'kuning' : s.fase}`;
    let judul, sub;
    if (!ada) { judul = 'Menunggu data'; sub = 'Belum ada koneksi'; }
    else if (mal) { judul = 'Mode malam · kuning berkedip'; sub = 'Pengendara berhati-hati'; }
    else if (s.fase === 'merah') { judul = 'Semua jalur merah'; sub = s.darurat ? 'Menyiapkan jalur darurat' : s.mode === 'manual' ? 'Menunggu perintah manual' : 'Menunggu pejalan kaki selesai'; }
    else { judul = `Jalur ${s.aktif} · ${NAMA_W[s.fase]}`; sub = s.sisa < 0 ? 'Tanpa batas waktu' : `Sisa ${s.sisa} detik${s.total ? ` dari ${s.total}` : ''}`; }
    $('#sFase').textContent = judul; $('#sSisa').textContent = sub;

    $('#sJam').textContent = s.jam.slice(0, 5); $('#cJam').textContent = s.jam;
    $('#sPeriode').textContent = PERIODE[s.periode] || 'Belum ada data'; $('#cPeriode').textContent = PERIODE[s.periode] || '–';
    tint.setAttribute('fill', s.periode === 'sore' ? '#ff8a2a' : '#0a1a4a');
    tint.setAttribute('opacity', s.periode === 'malam' ? .4 : s.periode === 'sore' ? .14 : 0);

    $('#mNama').textContent = MODE_NAMA[s.mode] || s.mode; $('#mNama').className = `mode-badge ${s.mode}`;
    $('#mInfo').textContent = MODE_INFO[s.mode] || ''; $('#mKet').textContent = s.ket || '–';
    const bm = $('#btnManual'); bm.setAttribute('aria-pressed', String(s.manual)); bm.textContent = `Mode manual: ${s.manual ? 'menyala' : 'mati'}`;
    $('#dInfo').textContent = s.darurat ? `Pemadam menuju jalur ${s.darurat}. Jalur ${s.darurat} hijau, jalur lain merah.` : 'Jalur yang dilalui mobil pemadam otomatis hijau, jalur lain merah.';

    s.cm.forEach((cm, i) => {
      const det = terdeteksi(i), label = cm > 0 ? `${Math.round(cm)} cm` : 'tak ada pantulan';
      sensors[i].textContent = label; sensors[i].classList.toggle('hit', det);
      $(`#cm${i}`).textContent = label + (det ? ' · ada objek' : '');
      $(`#bar${i}`).style.width = cm > 0 ? `${Math.min(cm, 200) / 2}%` : '0%';
      $(`#bar${i}`).classList.toggle('hit', det);
    });
    document.querySelectorAll('.thr').forEach((u) => { u.style.left = `${cfg.ambang / 2}%`; });
    s.buzzer.forEach((on, b) => { buzzers[b].classList.toggle('bz-on', on); $(`#bz${b}`).classList.toggle('on', on); suaraBuzzer(b, on); });

    if (s.darurat > 0) { if (truk && truk.selesai) hapusTruk(); if (!truk && !trukSelesai) buatTruk(s.darurat - 1); }
    else { trukSelesai = false; if (truk && !truk.selesai) hapusTruk(); }

    if (s.ket && s.ket !== lastKet) { lastKet = s.ket; log(s.ket); }
  }

  /* ---------- mobil ---------- */
  const STOP = 161, GAP = 58, KEC = 150, WARNA = ['#d94a3a', '#2f7de1', '#f2b01e', '#2faa6b', '#8a5bd1', '#e8e8e8'];
  const cars = [[], [], [], []];
  function buatMobil(k) {
    const it = mkI(0, 0), x = ARMS[k][0] !== 0, c = WARNA[Math.floor(Math.random() * WARNA.length)];
    const b = x ? [-23, 23, -12, 12] : [-12, 12, -23, 23], k2 = x ? [-9, 12, -10, 10] : [-10, 10, -9, 12];
    el('ellipse', { rx: 28, ry: 12, class: 'shadow', cy: 2 }, it.g);
    box(it.g, b[0], b[1], b[2], b[3], 2, 13, c);
    box(it.g, k2[0], k2[1], k2[2], k2[3], 13, 22, '#cfe9f5');
    return { it, d: 560, op: 1 };
  }
  function geserMobil(dt) {
    ARMS.forEach((d, k) => {
      const list = cars[k], det = terdeteksi(k >> 1), hijau = boleh(k);
      if (det && list.length < 2 && (!list.length || list[list.length - 1].d < 430)) list.push(buatMobil(k));
      list.forEach((c, i) => {
        const depan = list[i - 1];
        const batasDepan = depan ? depan.d + GAP : -Infinity;
        const batasLampu = (!hijau && c.d >= STOP - 1) ? STOP : -Infinity;
        c.d = Math.max(Math.max(batasDepan, batasLampu), c.d - KEC * dt);
        if (!det && !hijau && c.d > STOP - 1) c.op -= dt * 2;
        c.it.g.setAttribute('opacity', Math.max(0, c.op).toFixed(2));
        const [px, py] = proj(...at(d, c.d, 45)); setPos(c.it, px, py);
      });
      cars[k] = list.filter((c) => {
        const hapus = c.d < -560 || c.op <= 0;
        if (hapus) { c.it.g.remove(); items.splice(items.indexOf(c.it), 1); }
        return !hapus;
      });
    });
  }

  /* ---------- mobil pemadam kebakaran ---------- */
  let truk = null, trukSelesai = false;
  function buatTruk(k) {
    const it = mkI(0, 0), g = it.g, ax = ARMS[k][0] !== 0, sg = -(ax ? ARMS[k][0] : ARMS[k][1]);
    const dim = (a, w) => ax ? [a[0], a[1], -w, w] : [-w, w, a[0], a[1]];
    const body = sg > 0 ? [-30, 8] : [-8, 30], cab = sg > 0 ? [8, 30] : [-30, -8];
    el('ellipse', { rx: 36, ry: 15, class: 'shadow', cy: 2 }, g);
    const bagian = [[body, 17, '#c9281c'], [cab, 22, '#e8392a']];
    (sg > 0 ? bagian : bagian.reverse()).forEach(([a, h, c]) => box(g, ...dim(a, 13), 2, h, c));
    box(g, ...dim([body[0] + 4, body[1] - 4], 4), 17, 20, '#f4f4f4');
    const ac = (cab[0] + cab[1]) / 2, pr = (x, y) => [x - y, (x + y) / 2 - 27];
    [-7, 7].forEach((o, i) => { const [cx, cy] = ax ? pr(ac, o) : pr(o, ac); el('circle', { cx, cy, r: 3.2, class: `siren ${i ? 'b' : 'a'}` }, g); });
    txt(g, 'tag', 24, 'DAMKAR');
    truk = { it, k, d: 560, selesai: false, sir: 0, hi: false };
    log(`Mobil pemadam masuk dari jalur ${k + 1}`);
  }
  function hapusTruk() {
    if (!truk) return;
    truk.it.g.remove(); items.splice(items.indexOf(truk.it), 1); truk = null;
  }
  function geserTruk(dt) {
    if (!truk) return;
    const T = truk, hijau = boleh(T.k);
    const batas = (!hijau && T.d >= STOP - 1) ? STOP : -Infinity;
    T.d = Math.max(batas, T.d - 240 * dt);
    const [px, py] = proj(...at(ARMS[T.k], T.d, 72)); setPos(T.it, px, py);
    T.sir -= dt;
    if (T.sir <= 0) { T.sir = .35; T.hi = !T.hi; beep(T.hi ? 960 : 720, 300, .03); }
    if (!T.selesai && T.d < -120) {
      T.selesai = true; trukSelesai = true;
      log('Mobil pemadam sudah melewati persimpangan');
      kirimPerintah('darurat:off');
    }
    if (T.d < -580) hapusTruk();
  }

  /* ---------- orang-orangan penekan tombol ---------- */
  const BAJU = ['#e4572e', '#17a398', '#7b4fd1', '#e0a800'];
  const SPD = 75;
  const orang = ARMS.map((d, k) => {
    const pt = { IDLE: at(d, 175, -108), STAND: at(d, 146, -106), WAIT: at(d, 118, -106), START: at(d, 110, -104), END: at(d, 110, 104) };
    const it = mkI(0, 0), g = it.g;
    el('ellipse', { rx: 8, ry: 3.5, class: 'shadow' }, g);
    const legL = el('line', { class: 'leg', x1: -2, y1: -9, x2: -2, y2: 0 }, g);
    const legR = el('line', { class: 'leg', x1: 2, y1: -9, x2: 2, y2: 0 }, g);
    el('line', { class: 'torso', x1: 0, y1: -8, x2: 0, y2: -18, stroke: BAJU[k] }, g);
    const arm = el('line', { class: 'arm', x1: 0, y1: -17, x2: 0, y2: -9, stroke: BAJU[k] }, g);
    el('circle', { class: 'head', cy: -23, r: 4.6 }, g);
    return { k, it, pt, pos: [...pt.IDLE], st: 'idle', path: [], done: null, timer: 0, sent: false, legL, legR, arm };
  });
  const jalan = (P, pts, done) => { P.path = pts.map((p) => [...p]); P.done = done || null; };
  function panggil(k) {
    const P = orang[k];
    if (P.st === 'idle') { P.st = 'toBtn'; jalan(P, [P.pt.STAND], () => { P.st = 'press'; P.timer = 0; P.sent = false; }); }
    else kirim(k);
  }
  function tekanTombol(k) {
    caps[k].classList.add('down'); setTimeout(() => caps[k].classList.remove('down'), 250);
    beep(1200, 90, .06);
  }
  function geserOrang(P, dt, t) {
    const k = P.k;
    let jalanKaki = false;
    if (P.path.length) {
      jalanKaki = true;
      const tg = P.path[0], dx = tg[0] - P.pos[0], dy = tg[1] - P.pos[1], jarak = Math.hypot(dx, dy), langkah = SPD * dt;
      if (jarak <= langkah) { P.pos = [...tg]; P.path.shift(); if (!P.path.length && P.done) { const f = P.done; P.done = null; f(); } }
      else { P.pos[0] += dx / jarak * langkah; P.pos[1] += dy / jarak * langkah; }
    }
    if (P.st === 'press') {
      P.timer += dt;
      if (!P.sent && P.timer > .35) { P.sent = true; tekanTombol(k); kirim(k); }
      if (P.timer > .9) { P.st = 'toWait'; jalan(P, [P.pt.WAIT], () => { P.st = 'wait'; P.timer = 0; }); }
    } else if (P.st === 'wait') {
      P.timer += dt;
      if (pejalan[k]) menyeberang(P);
      else if (P.timer > 15) { P.st = 'back'; jalan(P, [P.pt.IDLE], () => { P.st = 'idle'; }); }
    } else if (P.st === 'idle' && pejalan[k]) menyeberang(P);
    else if (P.st === 'gone') {
      P.timer += dt;
      P.it.g.setAttribute('opacity', Math.max(0, 1 - Math.max(0, P.timer - .3) / .6).toFixed(2));
      if (P.timer > 1.6) { P.pos = [...P.pt.IDLE]; P.st = 'idle'; P.it.g.setAttribute('opacity', 1); }
    }
    const ayun = jalanKaki ? Math.sin(t * 11) * 5 : 0;
    P.legL.setAttribute('x2', -2 - ayun); P.legR.setAttribute('x2', 2 + ayun);
    const [px, py] = proj(...P.pos); setPos(P.it, px, py);
    if (P.st === 'press' && P.timer > .1) {
      const vx = btnPos[k][0] - px, vy = btnPos[k][1] - 45 - py + 17, len = Math.hypot(vx, vy) || 1, s = Math.min(1, 16 / len);
      P.arm.setAttribute('x2', vx * s); P.arm.setAttribute('y2', -17 + vy * s);
    } else { P.arm.setAttribute('x2', -ayun * .6); P.arm.setAttribute('y2', -9); }
  }
  function menyeberang(P) { P.st = 'cross'; jalan(P, [P.pt.START, P.pt.END], () => { P.st = 'gone'; P.timer = 0; }); }

  /* ---------- MQTT ---------- */
  let client = null, espOnline = false, lastMsg = 0, jamReal = true;
  const bBroker = $('#bBroker'), bEsp = $('#bEsp');
  function sambung() {
    if (typeof mqtt === 'undefined') { log('Pustaka MQTT gagal dimuat. Periksa koneksi internet.'); return; }
    if (client) { client.end(true); client = null; }
    espOnline = false; setPill(bEsp, 'off', 'ESP32 offline');
    const base = cfg.topik;
    setPill(bBroker, 'wait', 'Broker menyambung…');
    client = mqtt.connect(cfg.broker, { clientId: 'web-lalulintas-' + Math.random().toString(16).slice(2, 10), reconnectPeriod: 3000, connectTimeout: 8000 });
    client.on('connect', () => {
      setPill(bBroker, 'on', 'Broker terhubung');
      client.subscribe([`${base}/status`, `${base}/online`]);
      client.publish(`${base}/perintah`, `ambang:${cfg.ambang}`);
      if (jamReal) kirimJam(hhmmNow());
      log(`Terhubung, mendengarkan ${base}/…`);
    });
    client.on('close', () => setPill(bBroker, 'off', 'Broker terputus'));
    client.on('error', (e) => log('Kesalahan MQTT: ' + e.message));
    client.on('message', (topic, payload) => {
      const m = payload.toString();
      if (topic === `${base}/online`) { espOnline = m === 'online'; setPill(bEsp, espOnline ? 'on' : 'off', espOnline ? 'ESP32 online' : 'ESP32 offline'); log(`ESP32 ${m}`); }
      else if (topic === `${base}/status` && !demo.on) {
        try { lastMsg = Date.now(); if (!espOnline) { espOnline = true; setPill(bEsp, 'on', 'ESP32 online'); } render(JSON.parse(m)); }
        catch (e) { log('Data status tidak valid.'); }
      }
    });
  }
  setInterval(() => { if (espOnline && lastMsg && Date.now() - lastMsg > 4000 && !demo.on) setPill(bEsp, 'wait', 'ESP32 tidak mengirim data'); }, 1000);

  function kirimPerintah(p) {
    if (demo.on) { demoPerintah(p); return true; }
    if (!client || !client.connected) { log(`Perintah "${p}" gagal: belum terhubung ke broker.`); return false; }
    client.publish(`${cfg.topik}/perintah`, p);
    return true;
  }
  function kirim(k) {
    if (kirimPerintah(`pejalan${k + 1}`)) log(`${demo.on ? '[demo] ' : ''}Tombol pejalan kaki jalur ${k + 1} ditekan`);
  }
  function kirimJam(v) {
    if (demo.on) { demoPerintah(`jam:${v}`); return; }
    if (client && client.connected) client.publish(`${cfg.topik}/jam`, v, { retain: true });
  }

  /* ---------- mode demo (tanpa ESP32, logika sama dengan kode Wokwi) ---------- */
  const demo = { on: false, aktif: 0, fase: 'hijau', mulai: 0, cm: [160, 160], tunda: [0, 0, 0, 0], pj: [0, 0, 0, 0], pjm: [0, 0, 0, 0], tekan: [0, 0, 0, 0],
    manual: false, mt: -1, darurat: -1, malam: false, mode: 'otomatis', ket: '', d0: 0, t0: 0, tenang: false, tm: 0, pp: '', timer: null };
  const dDetik = () => (demo.d0 + (Date.now() - demo.t0) / 1000) % 86400;
  const dLvl = (cm) => (cm <= 0 || cm > cfg.ambang) ? 0 : cm <= cfg.ambang * .3 ? 3 : cm <= cfg.ambang * .6 ? 2 : 1;
  const dLvlJ = (j) => dLvl(demo.cm[j >> 1]);
  const dDur = (j) => [3000, 7000, 12000, 17000][dLvlJ(j)];
  const dBlok = (j) => !!(demo.pj[j] || demo.pj[(j + 2) % 4]);
  const setF = (f) => { demo.fase = f; demo.mulai = Date.now(); };
  const ket = (m) => { demo.ket = m; };
  const mulaiP = (j) => { demo.pj[j] = 1; demo.pjm[j] = Date.now(); ket(`Pejalan jalur ${j + 1} menyeberang: jalur ${j + 1} dan ${(j + 2) % 4 + 1} merah, buzzer ${(j >> 1) + 1} bunyi`); };
  function dBoleh(j, now) {
    const l = (j + 2) % 4;
    if (demo.darurat >= 0 && (demo.darurat === j || demo.darurat === l)) return false;
    if (demo.mode === 'malam') return now - demo.tekan[j] >= 2000;
    if (demo.fase === 'merah') return true;
    return demo.aktif !== j && demo.aktif !== l;
  }
  const dTunda = (now) => { for (let j = 0; j < 4; j++) if (demo.tunda[j] && dBoleh(j, now)) { demo.tunda[j] = 0; mulaiP(j); } };
  function dTarget() {
    if (demo.darurat >= 0) return demo.darurat;
    if (demo.manual) return demo.mt;
    for (let i = 1; i <= 4; i++) { const j = (demo.aktif + i) % 4; if (!dBlok(j)) return j; }
    return (demo.aktif + 1) % 4;
  }
  function dCoba() {
    const t = dTarget();
    if (t < 0 || dBlok(t)) return;
    demo.aktif = t; setF('hijau');
    if (demo.darurat >= 0) ket(`Jalur ${t + 1} hijau: prioritas kendaraan darurat, jalur lain merah`);
    else if (demo.manual) ket(`Manual: jalur ${t + 1} hijau, jalur lain merah`);
    else ket(`Jalur ${t + 1} hijau ${dDur(t) / 1000} dtk: antrean ${LEVEL[dLvlJ(t)].toLowerCase()}`);
  }
  const dKuning = (alasan) => { setF('kuning'); ket(`Jalur ${demo.aktif + 1} kuning: ${alasan}`); };
  function demoTekan(j) {
    const d = demo, l = (j + 2) % 4;
    if (d.pj[j] || d.tunda[j]) return;
    d.tunda[j] = 1; d.tekan[j] = Date.now();
    const konflik = d.fase !== 'merah' && (d.aktif === j || d.aktif === l);
    if (d.darurat >= 0 && (d.darurat === j || d.darurat === l)) ket(`Tombol ${j + 1} ditunda: ada kendaraan darurat di jalur ${d.darurat + 1}`);
    else if (d.mode === 'malam') ket(`Tombol ${j + 1}: jalur ${j + 1} dan ${l + 1} segera merah`);
    else if (konflik && d.fase === 'hijau') { setF('kuning'); ket(`Tombol ${j + 1}: jalur ${d.aktif + 1} kuning lalu merah, jalur ${l + 1} juga merah`); }
    else if (konflik) ket(`Tombol ${j + 1}: menunggu jalur ${d.aktif + 1} merah`);
    else ket(`Tombol ${j + 1}: jalur ${j + 1} dan ${l + 1} sudah merah`);
  }
  function demoPerintah(p) {
    const d = demo; let m;
    const manualOn = () => { if (!d.manual) { d.manual = true; d.mt = d.fase === 'hijau' && d.mode !== 'malam' ? d.aktif : -1; } };
    if ((m = /^pejalan([1-4])$/.exec(p))) demoTekan(+m[1] - 1);
    else if (p === 'manual:on') { manualOn(); ket('Mode manual dinyalakan'); }
    else if (p === 'manual:off') { d.manual = false; d.mt = -1; ket('Mode manual dimatikan, kembali otomatis'); }
    else if ((m = /^hijau:([1-4])$/.exec(p))) { manualOn(); d.mt = +m[1] - 1; ket(`Manual: jalur ${m[1]} diminta hijau`); }
    else if (p === 'merah') { manualOn(); d.mt = -1; ket('Manual: semua jalur merah'); }
    else if (p === 'lanjut') { manualOn(); d.mt = (d.aktif + 1) % 4; ket(`Manual: lanjut ke jalur ${d.mt + 1}`); }
    else if (p === 'darurat:off') { d.darurat = -1; ket('Kendaraan darurat sudah lewat, kembali ke mode normal'); }
    else if ((m = /^darurat:([1-4])$/.exec(p))) { d.darurat = +m[1] - 1; ket(`Darurat: kendaraan darurat dari jalur ${m[1]}, jalur lain merah`); }
    else if ((m = /^jam:(\d+):(\d+)$/.exec(p))) { d.d0 = +m[1] * 3600 + +m[2] * 60; d.t0 = Date.now(); }
  }
  function demoStep() {
    const d = demo, now = Date.now();
    const lv = [0, 1, 2, 3].map(dLvlJ), mx = Math.max(...lv);
    for (let j = 0; j < 4; j++) if (d.pj[j] && now - d.pjm[j] >= 4000) { d.pj[j] = 0; ket(`Penyeberangan jalur ${j + 1} selesai`); }

    const pm = periodeDari(dDetik()), mw = pm === 'malam', tenang = mx < (mw ? 2 : 1);
    if (pm !== d.pp) { d.pp = pm; d.malam = false; d.tenang = tenang; d.tm = now; ket(`Waktu masuk periode ${pm}`); }
    if (tenang !== d.tenang) { d.tenang = tenang; d.tm = now; }
    const lama = now - d.tm;
    if (!d.malam && tenang && lama >= (mw ? 3000 : 20000)) d.malam = true;
    if (d.malam && !tenang && lama >= 3000) d.malam = false;

    const baru = d.darurat >= 0 ? 'darurat' : d.manual ? 'manual' : d.malam ? 'malam'
      : (d.pj.some(Boolean) || d.tunda.some(Boolean)) ? 'pejalan' : mx >= 2 ? 'kemacetan' : 'otomatis';
    if (baru !== d.mode) {
      if (d.mode === 'malam') setF('merah');
      d.mode = baru;
      if (baru === 'malam') ket(mw ? 'Mode malam: malam hari dan lalu lintas sepi, kuning berkedip' : 'Mode malam: lalu lintas sangat sepi, kuning berkedip');
      else if (baru === 'otomatis') ket('Kembali ke mode otomatis');
      else if (baru === 'kemacetan') ket('Mode kemacetan: antrean padat, hijau diperpanjang');
    }

    dTunda(now);
    if (d.mode !== 'malam') {
      if (d.fase === 'hijau') {
        if (dBlok(d.aktif)) dKuning('pejalan menyeberang');
        else if (d.darurat >= 0) { if (d.aktif !== d.darurat) dKuning('memberi jalan kendaraan darurat'); }
        else if (d.manual) { if (d.mt !== d.aktif) dKuning('perintah manual'); }
        else if (now - d.mulai >= dDur(d.aktif)) dKuning('waktu hijau habis');
      } else if (d.fase === 'kuning') {
        if (now - d.mulai >= 2000) { setF('merah'); dTunda(now); dCoba(); }
      } else dCoba();
    }

    const tanpa = d.manual || d.darurat >= 0, mal = d.mode === 'malam';
    const total = mal || d.fase === 'merah' ? 0 : d.fase === 'kuning' ? 2 : tanpa ? 0 : dDur(d.aktif) / 1000;
    const sisa = mal || d.fase === 'merah' ? 0 : d.fase === 'hijau' && tanpa ? -1
      : Math.max(0, Math.ceil(((d.fase === 'hijau' ? dDur(d.aktif) : 2000) - (now - d.mulai)) / 1000));
    const warna = (j) => dBlok(j) ? 'merah' : mal ? 'kuning' : (j === d.aktif && d.fase === 'hijau') ? 'hijau' : (j === d.aktif && d.fase === 'kuning') ? 'kuning' : 'merah';
    render({ aktif: d.aktif + 1, fase: d.fase, mode: d.mode, sisa, total, jam: hms(dDetik()), periode: pm, cm: d.cm, lvl: lv,
      lampu: [0, 1, 2, 3].map(warna), pejalan: d.pj.map(Boolean), tunda: d.tunda.map(Boolean),
      buzzer: [0, 1].map((b) => !!(d.pj[b * 2] || d.pj[b * 2 + 1])), manual: d.manual, darurat: d.darurat + 1, ket: d.ket });
  }
  $('#btnDemo').addEventListener('click', (e) => {
    demo.on = !demo.on;
    e.currentTarget.setAttribute('aria-pressed', String(demo.on)); document.body.classList.toggle('demo', demo.on);
    clearInterval(demo.timer);
    if (demo.on) {
      Object.assign(demo, { aktif: 0, manual: false, mt: -1, darurat: -1, malam: false, mode: 'otomatis', pp: '', tunda: [0, 0, 0, 0], pj: [0, 0, 0, 0], ket: 'Mode demo dimulai, mode otomatis' });
      demo.d0 = hhmmDetik(jamReal ? hhmmNow() : inJam.value); demo.t0 = Date.now(); setF('hijau');
      demo.timer = setInterval(demoStep, 100); log('Mode demo menyala: geser slider sensor untuk menghadirkan mobil.');
    } else { render(KOSONG); log('Mode demo mati.'); }
  });
  document.querySelectorAll('.demo-only').forEach((r) => r.addEventListener('input', () => { demo.cm[+r.dataset.s] = +r.value; }));

  /* ---------- kontrol: waktu, manual, darurat ---------- */
  const inReal = $('#inReal'), inJam = $('#inJam');
  inJam.value = hhmmNow();
  function aturJam(v) {
    if (!v) return;
    jamReal = false; inReal.checked = false; inJam.value = v; kirimJam(v);
    log(`Jam simulasi diatur ke ${v}`);
  }
  inReal.addEventListener('change', () => { jamReal = inReal.checked; if (jamReal) { inJam.value = hhmmNow(); kirimJam(inJam.value); log('Jam mengikuti perangkat'); } });
  $('#btnJam').addEventListener('click', () => aturJam(inJam.value));
  document.querySelectorAll('[data-jam]').forEach((b) => b.addEventListener('click', () => aturJam(b.dataset.jam)));
  setInterval(() => { if (jamReal) { inJam.value = hhmmNow(); kirimJam(inJam.value); } }, 30000);

  $('#btnManual').addEventListener('click', (e) => kirimPerintah(e.currentTarget.getAttribute('aria-pressed') === 'true' ? 'manual:off' : 'manual:on'));
  document.querySelectorAll('[data-hj]').forEach((b) => b.addEventListener('click', () => kirimPerintah(`hijau:${b.dataset.hj}`)));
  $('#btnMerah').addEventListener('click', () => kirimPerintah('merah'));
  $('#btnLanjut').addEventListener('click', () => kirimPerintah('lanjut'));
  $('#btnDarurat').addEventListener('click', () => { if (!truk) kirimPerintah(`darurat:${$('#selDarurat').value}`); });
  $('#btnBatalDarurat').addEventListener('click', () => { if (kirimPerintah('darurat:off')) { if (truk) hapusTruk(); log('Mode darurat dibatalkan'); } });

  /* ---------- dialog pengaturan ---------- */
  const dlg = $('#dlg'), inB = $('#inBroker'), inT = $('#inTopik'), inA = $('#inAmbang'), inK = $('#inKode'), inS = $('#inSuara');
  const kode = () => { inK.value = `#define TOPIK_DASAR "${inT.value.trim().replace(/\/+$/, '')}"`; };
  function bukaPengaturan() { inB.value = cfg.broker; inT.value = cfg.topik; inA.value = cfg.ambang; inS.checked = cfg.suara; kode(); dlg.showModal(); }
  $('#btnSet').addEventListener('click', bukaPengaturan);
  $('#btnBatal').addEventListener('click', () => dlg.close());
  inT.addEventListener('input', kode);
  $('#btnAcak').addEventListener('click', () => { inT.value = 'lalulintas/' + Math.random().toString(36).slice(2, 8) + '-' + Math.random().toString(36).slice(2, 6); kode(); });
  $('#btnSalin').addEventListener('click', () => {
    (navigator.clipboard ? navigator.clipboard.writeText(inK.value) : Promise.reject()).then(() => { $('#btnSalin').textContent = 'Tersalin'; setTimeout(() => { $('#btnSalin').textContent = 'Salin'; }, 1500); }).catch(() => inK.select());
  });
  $('#frm').addEventListener('submit', () => {
    cfg = { broker: inB.value.trim(), topik: inT.value.trim().replace(/\/+$/, ''), ambang: Math.max(10, Math.min(200, +inA.value || 100)), suara: inS.checked };
    try { localStorage.setItem('lalulintas-cfg', JSON.stringify(cfg)); } catch (e) { /* abaikan */ }
    sambung();
  });

  /* ---------- jalankan ---------- */
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    if (modeNow === 'malam') { const on = Math.floor(now / 500) % 2 === 0; lamps.forEach((l, k) => { if (lampCol[k] === 'kuning') l.y.classList.toggle('on', on); }); }
    geserMobil(dt); geserTruk(dt); orang.forEach((P) => geserOrang(P, dt, now / 1000)); urut();
    requestAnimationFrame(frame);
  }
  render(KOSONG);
  requestAnimationFrame(frame);
  if (tersimpan) sambung(); else { log('Atur topik di Pengaturan, lalu simpan.'); bukaPengaturan(); }
})();
