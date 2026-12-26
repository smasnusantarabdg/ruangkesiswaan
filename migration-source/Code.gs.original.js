/**
 * RUANG KESISWAAN - SMAS NUSANTARA BANDUNG
 * Standalone Google Apps Script portal launcher — v1.5 mobile-first responsive office workspace with desktop layout preserved.
 * Existing applications are NOT modified; this portal only stores links and assets.
 * Runtime: V8 | Time zone: Asia/Jakarta
 */

const RK = Object.freeze({
  DB_PROP: 'RK_DATABASE_ID',
  ASSET_FOLDER_PROP: 'RK_ASSET_FOLDER_ID',
  SESSION_PREFIX: 'RK_ADMIN_SESSION_',
  SESSION_TTL: 21600,
  SETTINGS_SHEET: 'PENGATURAN',
  APPS_SHEET: 'APLIKASI',
  SETTINGS_ASSETS: [
    'school_logo', 'admin_photo', 'principal_photo', 'teachers_photo',
    'room_background', 'room_background_mobile', 'instagram_banner', 'website_banner'
  ],
  DEFAULT_APPS: [
    ['presensi', 'PRESENSI-KU', 'Riwayat dan analisis kehadiran siswa.', '', '', 'calendar-check', '#DCEAFE', 'PUBLIC', 1, true],
    ['ruang', 'PORTAL KESISWAAN', 'Administrasi, program kerja, dan arsip Kesiswaan.', '', '', 'briefcase-business', '#E8EEF8', 'PASSWORD', 2, true],
    ['opini', 'STUDENT OPINI', 'Aspirasi, masukan, dan suara siswa.', '', '', 'messages-square', '#EEE8FB', 'PUBLIC', 3, true],
    ['update', 'NUSANTARA UPDATE', 'Informasi prestasi dan catatan pelanggaran siswa.', '', '', 'trophy', '#F8ECDD', 'PUBLIC', 4, true]
  ]
});

function doGet() {
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('RUANG KESISWAAN | SMAS Nusantara Bandung')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, viewport-fit=cover')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.DEFAULT);
}

/**
 * FIRST-TIME INSTALLATION
 * 1) Add Script Properties before running this function:
 *    ADMIN_USERNAME, ADMIN_PASSWORD, PORTAL_ACCESS_PASSWORD
 * 2) Run initializePortal() once from the Apps Script editor.
 * Password values are salted + hashed and the temporary plain-text properties are deleted.
 */
function initializePortal() {
  const props = PropertiesService.getScriptProperties();
  const username = String(props.getProperty('ADMIN_USERNAME') || '').trim();
  const adminPassword = String(props.getProperty('ADMIN_PASSWORD') || '');
  const portalPassword = String(props.getProperty('PORTAL_ACCESS_PASSWORD') || '');
  if (!username || adminPassword.length < 12 || portalPassword.length < 8) {
    throw new Error('Lengkapi Script Properties ADMIN_USERNAME, ADMIN_PASSWORD (minimal 12 karakter), dan PORTAL_ACCESS_PASSWORD (minimal 8 karakter) sebelum menjalankan initializePortal().');
  }

  let dbId = props.getProperty(RK.DB_PROP);
  let ss;
  if (dbId) {
    try { ss = SpreadsheetApp.openById(dbId); } catch (e) { ss = null; }
  }
  if (!ss) {
    ss = SpreadsheetApp.create('RUANG KESISWAAN - DATABASE PORTAL');
    dbId = ss.getId();
    props.setProperty(RK.DB_PROP, dbId);
  }

  let folderId = props.getProperty(RK.ASSET_FOLDER_PROP);
  let folder;
  if (folderId) {
    try { folder = DriveApp.getFolderById(folderId); } catch (e) { folder = null; }
  }
  if (!folder) {
    folder = DriveApp.createFolder('RUANG KESISWAAN - ASET PORTAL');
    folderId = folder.getId();
    props.setProperty(RK.ASSET_FOLDER_PROP, folderId);
  }

  createSettingsSheet_(ss);
  createAppsSheet_(ss);

  const adminSalt = randomSalt_();
  const moduleSalt = randomSalt_();
  props.setProperties({
    ADMIN_USERNAME: username,
    ADMIN_SALT: adminSalt,
    ADMIN_HASH: hashPassword_(adminPassword, adminSalt),
    PORTAL_MODULE_SALT: moduleSalt,
    PORTAL_MODULE_HASH: hashPassword_(portalPassword, moduleSalt),
    RK_INITIALIZED: 'true'
  });
  props.deleteProperty('ADMIN_PASSWORD');
  props.deleteProperty('PORTAL_ACCESS_PASSWORD');

  return 'Instalasi selesai. Database: ' + ss.getUrl() + '. Folder aset: ' + folder.getName() + '. Password awal telah diamankan dalam bentuk hash.';
}

function createSettingsSheet_(ss) {
  let sh = ss.getSheetByName(RK.SETTINGS_SHEET);
  if (!sh) sh = ss.insertSheet(RK.SETTINGS_SHEET);
  if (sh.getLastRow() === 0) {
    sh.getRange(1, 1, 1, 2).setValues([['KEY', 'VALUE']]);
    const defaults = defaultSettings_();
    const rows = Object.keys(defaults).map(k => [k, defaults[k]]);
    sh.getRange(2, 1, rows.length, 2).setNumberFormat('@').setValues(rows);
    styleSheetHeader_(sh, 2);
  }
}

function createAppsSheet_(ss) {
  let sh = ss.getSheetByName(RK.APPS_SHEET);
  if (!sh) sh = ss.insertSheet(RK.APPS_SHEET);
  if (sh.getLastRow() === 0) {
    const header = ['ID', 'NAMA', 'DESKRIPSI', 'URL', 'LOGO_FILE_ID', 'ICON', 'CARD_TINT', 'AKSES', 'URUTAN', 'AKTIF'];
    sh.getRange(1, 1, 1, header.length).setValues([header]);
    sh.getRange(2, 1, RK.DEFAULT_APPS.length, RK.DEFAULT_APPS[0].length).setNumberFormat('@').setValues(RK.DEFAULT_APPS);
    styleSheetHeader_(sh, header.length);
  }
}

function defaultSettings_() {
  return {
    portal_title: 'RUANG KESISWAAN',
    school_name: 'SMAS NUSANTARA BANDUNG',
    eyebrow: 'STUDENT AFFAIRS WORKSPACE',
    welcome_title: 'Selamat Datang di Ruang Kesiswaan',
    welcome_body: 'Ruang kerja digital untuk mengelola, memantau, dan mengembangkan aktivitas kesiswaan secara terarah, profesional, dan berkelanjutan.',
    welcome_quote: 'Membangun karakter, menggerakkan perubahan, mengantarkan generasi menuju masa depan.',
    admin_display_name: 'Tim Kesiswaan',
    admin_display_role: 'Bidang Kesiswaan',
    school_year: '2026/2027',
    instagram_label: 'Instagram Sekolah',
    instagram_url: '',
    instagram_handle: '@smasnusantara.bdg',
    website_label: 'Website Resmi Sekolah',
    website_url: '',
    footer_tagline: 'Disiplin • Berkarakter • Berprestasi',
    copyright_text: '© 2026 SMAS Nusantara Bandung. All Rights Reserved.',
    font_family: 'Manrope',
    primary_color: '#173B68',
    accent_color: '#5B8CCB',
    highlight_color: '#C8DDF5',
    card_radius: '22',
    grid_columns: '4',
    app_zone_top: '60',
    app_zone_left: '14',
    app_zone_right: '14',
    welcome_top: '45',
    room_brightness: '44',
    // Layout and image-crop settings are stored as JSON so existing sheets need no migration.
    app_layout_json: '{}',
    room_background_mobile: '',
    photo_layout_json: JSON.stringify({
      principal: {x:16.9,y:20.7,w:6.05,h:18.4,zoom:1,focusX:50,focusY:48},
      admin: {x:25.85,y:20.7,w:6.05,h:18.4,zoom:1,focusX:50,focusY:48},
      teachers: {x:68.0,y:21.7,w:16.9,h:16.9,zoom:1,focusX:50,focusY:50}
    }),
    sound_enabled: 'true',
    sound_volume: '14',
    entrance_enabled: 'true',
    show_gallery: 'true',
    admin_photo_caption: 'Kesiswaan',
    principal_photo_caption: 'Kepala Sekolah',
    teachers_photo_caption: 'Guru-Guru SMAS Nusantara'
  };
}

function styleSheetHeader_(sh, cols) {
  sh.setFrozenRows(1);
  sh.getRange(1, 1, 1, cols).setBackground('#173B68').setFontColor('#FFFFFF').setFontWeight('bold').setHorizontalAlignment('center');
  sh.autoResizeColumns(1, cols);
}

function getPortalBootstrap(sessionToken) {
  const ss = getDatabase_();
  const settings = readSettings_(ss);
  const isAdmin = !!getAdminSession_(sessionToken);
  const apps = readApps_(ss).filter(a => a.active).map(a => {
    const out = Object.assign({}, a);
    if (out.access === 'PASSWORD' && !isAdmin) out.url = '';
    return out;
  });
  return {
    ok: true,
    settings: settings,
    apps: apps,
    isAdmin: isAdmin,
    configured: PropertiesService.getScriptProperties().getProperty('RK_INITIALIZED') === 'true'
  };
}

function readSettings_(ss) {
  const sh = ss.getSheetByName(RK.SETTINGS_SHEET);
  const out = defaultSettings_();
  if (!sh || sh.getLastRow() < 2) return out;
  const data = sh.getRange(2, 1, sh.getLastRow() - 1, 2).getDisplayValues();
  data.forEach(r => { if (r[0]) out[String(r[0]).trim()] = String(r[1] == null ? '' : r[1]); });
  return out;
}

function readApps_(ss) {
  const sh = ss.getSheetByName(RK.APPS_SHEET);
  if (!sh || sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, 10).getValues().filter(r => r[0]).map(r => ({
    id: String(r[0]), name: String(r[1] || ''), description: String(r[2] || ''), url: String(r[3] || ''),
    logoFileId: String(r[4] || ''), icon: String(r[5] || 'app-window'), tint: String(r[6] || '#E8EEF8'),
    access: String(r[7] || 'PUBLIC').toUpperCase(), order: Number(r[8] || 0), active: r[9] === true || String(r[9]).toLowerCase() === 'true'
  })).sort((a, b) => a.order - b.order);
}

function adminLogin(username, password) {
  const props = PropertiesService.getScriptProperties();
  if (props.getProperty('RK_INITIALIZED') !== 'true') return { ok: false, message: 'Portal belum diinisialisasi. Jalankan initializePortal() terlebih dahulu.' };
  const expectedUser = String(props.getProperty('ADMIN_USERNAME') || '');
  const salt = String(props.getProperty('ADMIN_SALT') || '');
  const expectedHash = String(props.getProperty('ADMIN_HASH') || '');
  if (!safeEqual_(String(username || '').trim(), expectedUser) || !safeEqual_(hashPassword_(String(password || ''), salt), expectedHash)) {
    Utilities.sleep(350);
    return { ok: false, message: 'Username atau password administrator tidak sesuai.' };
  }
  const token = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
  CacheService.getScriptCache().put(RK.SESSION_PREFIX + token, expectedUser, RK.SESSION_TTL);
  return { ok: true, token: token, expiresIn: RK.SESSION_TTL, message: 'Login administrator berhasil.' };
}

function adminLogout(token) {
  if (token) CacheService.getScriptCache().remove(RK.SESSION_PREFIX + String(token));
  return { ok: true };
}

function getAdminSession_(token) {
  if (!token || typeof token !== 'string' || token.length < 32) return '';
  return CacheService.getScriptCache().get(RK.SESSION_PREFIX + token) || '';
}

function savePortalSettings(token, payload) {
  requireAdmin_(token);
  if (!payload || typeof payload !== 'object') throw new Error('Pengaturan tidak valid.');
  const allowed = Object.keys(defaultSettings_());
  const sh = getDatabase_().getSheetByName(RK.SETTINGS_SHEET);
  const current = readSettings_(getDatabase_());
  Object.keys(payload).forEach(key => {
    if (!allowed.includes(key)) return;
    current[key] = validateSetting_(key, payload[key]);
  });
  const rows = Object.keys(current).map(k => [k, safeSheetText_(current[k])]);
  sh.clearContents();
  sh.getRange(1, 1, 1, 2).setValues([['KEY', 'VALUE']]);
  sh.getRange(2, 1, rows.length, 2).setNumberFormat('@').setValues(rows);
  styleSheetHeader_(sh, 2);
  return { ok: true, settings: current, savedAt: Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd/MM/yyyy HH:mm:ss'), message: 'Pengaturan portal berhasil disimpan.' };
}

function validateSetting_(key, value) {
  const s = String(value == null ? '' : value).trim();
  if (key.endsWith('_url') && s && !/^https:\/\//i.test(s)) throw new Error('Alamat tautan harus diawali https://');
  if (key === 'primary_color' || key === 'accent_color' || key === 'highlight_color') {
    if (!/^#[0-9a-fA-F]{6}$/.test(s)) throw new Error('Format warna harus hexadecimal, contoh #173B68.');
  }
  if (key === 'card_radius') return String(Math.max(10, Math.min(36, Number(s) || 22)));
  if (key === 'grid_columns') return ['2', '3', '4'].includes(s) ? s : '4';
  if (key === 'app_zone_top') return String(Math.max(48, Math.min(72, Number(s) || 60)));
  if (key === 'app_zone_left' || key === 'app_zone_right') return String(Math.max(5, Math.min(25, Number(s) || 14)));
  if (key === 'welcome_top') return String(Math.max(34, Math.min(55, Number(s) || 45)));
  if (key === 'room_brightness') return String(Math.max(25, Math.min(80, Number(s) || 44)));
  if (key === 'sound_volume') return String(Math.max(0, Math.min(35, Number(s) || 0)));
  if (key === 'app_layout_json' || key === 'photo_layout_json') {
    let parsed;
    try { parsed = JSON.parse(s || '{}'); } catch (e) { throw new Error('Data tata letak/foto tidak valid.'); }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Data tata letak/foto harus berupa objek JSON.');
    const serialized = JSON.stringify(parsed);
    if (serialized.length > 5000) throw new Error('Data tata letak/foto terlalu besar.');
    return serialized;
  }
  if (['sound_enabled', 'entrance_enabled', 'show_gallery'].includes(key)) return s === 'true' ? 'true' : 'false';
  return s.substring(0, 2000);
}

function saveApplication(token, app) {
  requireAdmin_(token);
  if (!app || !/^[a-zA-Z0-9_-]{2,40}$/.test(String(app.id || ''))) throw new Error('ID aplikasi tidak valid.');
  const name = String(app.name || '').trim().substring(0, 80);
  const url = String(app.url || '').trim();
  if (!name) throw new Error('Nama aplikasi wajib diisi.');
  if (url && !/^https:\/\//i.test(url)) throw new Error('URL aplikasi harus menggunakan https://');
  const sh = getDatabase_().getSheetByName(RK.APPS_SHEET);
  const all = readApps_(getDatabase_());
  const existing = all.find(a => a.id === app.id);
  const row = [
    String(app.id), safeSheetText_(name), safeSheetText_(String(app.description || '').trim().substring(0, 250)),
    safeSheetText_(url), existing ? existing.logoFileId : '',
    String(app.icon || 'app-window').substring(0, 40),
    /^#[0-9a-fA-F]{6}$/.test(String(app.tint || '')) ? app.tint : '#E8EEF8',
    String(app.access || 'PUBLIC').toUpperCase() === 'PASSWORD' ? 'PASSWORD' : 'PUBLIC',
    Number(app.order || 0), app.active !== false
  ];
  const data = sh.getDataRange().getValues();
  let targetRow = -1;
  for (let i = 1; i < data.length; i++) if (String(data[i][0]) === String(app.id)) targetRow = i + 1;
  if (targetRow > 0) sh.getRange(targetRow, 1, 1, 10).setNumberFormat('@').setValues([row]);
  else sh.getRange(sh.getLastRow() + 1, 1, 1, 10).setNumberFormat('@').setValues([row]);
  return { ok: true, apps: readApps_(getDatabase_()), savedAt: Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd/MM/yyyy HH:mm:ss'), message: 'Kartu aplikasi berhasil disimpan.' };
}

function addApplication(token) {
  requireAdmin_(token);
  const id = 'app_' + Utilities.getUuid().replace(/-/g, '').substring(0, 10);
  const sh = getDatabase_().getSheetByName(RK.APPS_SHEET);
  sh.appendRow([id, 'Aplikasi Baru', 'Deskripsi aplikasi', '', '', 'app-window', '#E8EEF8', 'PUBLIC', sh.getLastRow(), true]);
  return { ok: true, id: id, apps: readApps_(getDatabase_()) };
}

function deleteApplication(token, appId) {
  requireAdmin_(token);
  const sh = getDatabase_().getSheetByName(RK.APPS_SHEET);
  const data = sh.getDataRange().getValues();
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][0]) === String(appId)) {
      const logoId = String(data[i][4] || '');
      sh.deleteRow(i + 1);
      if (logoId) { try { DriveApp.getFileById(logoId).setTrashed(true); } catch (e) {} }
      return { ok: true, apps: readApps_(getDatabase_()), message: 'Kartu aplikasi dihapus dari portal. Aplikasi dan databasenya tidak dihapus.' };
    }
  }
  return { ok: false, message: 'Kartu aplikasi tidak ditemukan.' };
}

function getProtectedApplicationUrl(password) {
  const props = PropertiesService.getScriptProperties();
  const salt = String(props.getProperty('PORTAL_MODULE_SALT') || '');
  const expected = String(props.getProperty('PORTAL_MODULE_HASH') || '');
  if (!salt || !expected || !safeEqual_(hashPassword_(String(password || ''), salt), expected)) {
    Utilities.sleep(250);
    return { ok: false, message: 'Password Ruang Kesiswaan tidak sesuai.' };
  }
  const app = readApps_(getDatabase_()).find(a => a.id === 'ruang' && a.active);
  if (!app || !app.url || !/^https:\/\//i.test(app.url)) return { ok: false, message: 'Link aplikasi PORTAL KESISWAAN belum diatur dengan URL HTTPS yang valid oleh administrator.' };
  return { ok: true, url: app.url };
}

function updatePortalModulePassword(token, newPassword) {
  requireAdmin_(token);
  const p = String(newPassword || '');
  if (p.length < 8) throw new Error('Password minimal 8 karakter.');
  const salt = randomSalt_();
  const props = PropertiesService.getScriptProperties();
  props.setProperty('PORTAL_MODULE_SALT', salt);
  props.setProperty('PORTAL_MODULE_HASH', hashPassword_(p, salt));
  return { ok: true, message: 'Password akses Ruang Kesiswaan berhasil diperbarui.' };
}

function changeAdminPassword(token, currentPassword, newPassword) {
  const username = requireAdmin_(token);
  const props = PropertiesService.getScriptProperties();
  const saltOld = String(props.getProperty('ADMIN_SALT') || '');
  const hashOld = String(props.getProperty('ADMIN_HASH') || '');
  if (!safeEqual_(hashPassword_(String(currentPassword || ''), saltOld), hashOld)) throw new Error('Password lama tidak sesuai.');
  const next = String(newPassword || '');
  if (next.length < 12) throw new Error('Password administrator baru minimal 12 karakter.');
  const salt = randomSalt_();
  props.setProperties({ ADMIN_SALT: salt, ADMIN_HASH: hashPassword_(next, salt) });
  return { ok: true, message: 'Password administrator diperbarui. Silakan login kembali.' };
}

function savePortalAsset(token, assetKey, base64Data, mimeType, originalName) {
  requireAdmin_(token);
  const key = String(assetKey || '');
  const allowedSetting = RK.SETTINGS_ASSETS.includes(key);
  const appMatch = key.match(/^app:([a-zA-Z0-9_-]{2,40})$/);
  if (!allowedSetting && !appMatch) throw new Error('Jenis aset tidak diizinkan.');
  const mime = String(mimeType || '').toLowerCase();
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(mime)) throw new Error('Format gambar harus PNG, JPG, atau WEBP.');
  const raw = Utilities.base64Decode(String(base64Data || ''));
  if (!raw.length || raw.length > 4 * 1024 * 1024) throw new Error('Ukuran gambar maksimal 4 MB.');
  const folderId = PropertiesService.getScriptProperties().getProperty(RK.ASSET_FOLDER_PROP);
  if (!folderId) throw new Error('Folder aset belum tersedia. Jalankan initializePortal().');
  const folder = DriveApp.getFolderById(folderId);
  let previousFileId = '';
  const ss = getDatabase_();
  if (allowedSetting) previousFileId = String(readSettings_(ss)[key] || '');
  else { const prevApp = readApps_(ss).find(a => a.id === appMatch[1]); previousFileId = prevApp ? prevApp.logoFileId : ''; }
  const safeName = String(originalName || key.replace(':', '_') + '.img').replace(/[^a-zA-Z0-9._-]/g, '_').substring(0, 90);
  const file = folder.createFile(Utilities.newBlob(raw, mime, Date.now() + '_' + safeName));
  if (allowedSetting) {
    const sh = ss.getSheetByName(RK.SETTINGS_SHEET);
    setSettingValue_(sh, key, file.getId());
  } else {
    const appId = appMatch[1];
    const sh = ss.getSheetByName(RK.APPS_SHEET);
    const data = sh.getDataRange().getValues();
    let found = false;
    for (let i = 1; i < data.length; i++) {
      if (String(data[i][0]) === appId) {
        sh.getRange(i + 1, 5).setNumberFormat('@').setValue(file.getId());
        found = true;
        break;
      }
    }
    if (!found) { file.setTrashed(true); throw new Error('Aplikasi tidak ditemukan untuk penyimpanan logo.'); }
  }
  if (previousFileId && previousFileId !== file.getId()) { try { DriveApp.getFileById(previousFileId).setTrashed(true); } catch (e) {} }
  return { ok: true, message: 'Aset berhasil diunggah dan disimpan.', fileId: file.getId(), savedAt: Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd/MM/yyyy HH:mm:ss') };
}

function deletePortalAsset(token, assetKey) {
  requireAdmin_(token);
  const key = String(assetKey || '');
  const allowedSetting = RK.SETTINGS_ASSETS.includes(key);
  const appMatch = key.match(/^app:([a-zA-Z0-9_-]{2,40})$/);
  if (!allowedSetting && !appMatch) throw new Error('Jenis aset tidak diizinkan.');
  const ss = getDatabase_();
  let fileId = '';
  if (allowedSetting) {
    const sh = ss.getSheetByName(RK.SETTINGS_SHEET);
    fileId = String(readSettings_(ss)[key] || '');
    setSettingValue_(sh, key, '');
  } else {
    const sh = ss.getSheetByName(RK.APPS_SHEET);
    const data = sh.getDataRange().getValues();
    for (let i = 1; i < data.length; i++) {
      if (String(data[i][0]) === appMatch[1]) { fileId = String(data[i][4] || ''); sh.getRange(i + 1, 5).clearContent(); break; }
    }
  }
  if (fileId) { try { DriveApp.getFileById(fileId).setTrashed(true); } catch (e) {} }
  return { ok: true, message: 'Aset dihapus dari portal.' };
}

function getPortalAsset(assetKey) {
  const key = String(assetKey || '');
  let fileId = '';
  const ss = getDatabase_();
  if (RK.SETTINGS_ASSETS.includes(key)) {
    fileId = String(readSettings_(ss)[key] || '');
  } else {
    const m = key.match(/^app:([a-zA-Z0-9_-]{2,40})$/);
    if (!m) return { ok: false };
    const app = readApps_(ss).find(a => a.id === m[1]);
    fileId = app ? app.logoFileId : '';
  }
  if (!fileId) return { ok: false };
  try {
    const file = DriveApp.getFileById(fileId);
    const blob = file.getBlob();
    const mime = blob.getContentType();
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(mime)) return { ok: false };
    const bytes = blob.getBytes();
    if (bytes.length > 4 * 1024 * 1024) return { ok: false };
    return { ok: true, dataUrl: 'data:' + mime + ';base64,' + Utilities.base64Encode(bytes) };
  } catch (e) {
    return { ok: false };
  }
}

function requireAdmin_(token) {
  const user = getAdminSession_(token);
  if (!user) throw new Error('Sesi administrator tidak berlaku atau telah berakhir. Silakan login kembali.');
  return user;
}

function getDatabase_() {
  const id = PropertiesService.getScriptProperties().getProperty(RK.DB_PROP);
  if (!id) throw new Error('Database belum dibuat. Jalankan initializePortal() dari Apps Script editor.');
  const ss = SpreadsheetApp.openById(id);
  createSettingsSheet_(ss);
  createAppsSheet_(ss);
  return ss;
}

function setSettingValue_(sh, key, value) {
  const data = sh.getDataRange().getValues();
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][0]) === key) {
      sh.getRange(i + 1, 2).setNumberFormat('@').setValue(safeSheetText_(value));
      return;
    }
  }
  sh.appendRow([key, safeSheetText_(value)]);
}

function safeSheetText_(value) {
  const s = String(value == null ? '' : value);
  return /^[=+@\-]/.test(s) ? "'" + s : s;
}

function randomSalt_() {
  return Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
}

function hashPassword_(password, salt) {
  const bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(salt) + '|' + String(password), Utilities.Charset.UTF_8);
  return bytes.map(b => ('0' + ((b + 256) % 256).toString(16)).slice(-2)).join('');
}

function safeEqual_(a, b) {
  a = String(a || ''); b = String(b || '');
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** Admin utility: inspect the database URL in Apps Script execution log. */
function logPortalDatabaseUrl() {
  const id = PropertiesService.getScriptProperties().getProperty(RK.DB_PROP);
  if (!id) throw new Error('Database belum diinisialisasi.');
  Logger.log(SpreadsheetApp.openById(id).getUrl());
}
