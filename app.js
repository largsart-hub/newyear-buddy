const SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbz_SdIlDqDf2Rk8WyWjiELg-ui6l8cVof8q_l3w8BqYaCYlITCV9ZG8o4QC7HUNzJYl/exec';
const DEVICE_DRAWN_KEY = 'buddy_device_drawn_name_v2';

let appConfig = {};
let usersList = [];
let currentUser = null;
let verifiedPin = '';
let isDrawing = false;
let onPopupCloseCallback = null;

function getDeviceDrawnName() {
  try {
    return localStorage.getItem(DEVICE_DRAWN_KEY) || '';
  } catch (e) {
    return '';
  }
}

function setDeviceDrawnName(name) {
  try {
    localStorage.setItem(DEVICE_DRAWN_KEY, name);
  } catch (e) {}
}

function clearDeviceDrawnName() {
  try {
    localStorage.removeItem(DEVICE_DRAWN_KEY);
  } catch (e) {}
}

function openFunPopup({
  icon = '🎉',
  badgeClass = 'bg-emerald-100 text-emerald-600',
  btnClass = 'bg-gradient-to-r from-emerald-500 to-teal-600 text-white',
  title = 'อัพเดทรายชื่อเรียบร้อย',
  desc = 'บันทึกรายชื่อลง Google Sheets สำเร็จแล้ว',
  btnText = 'เย้! ตกลง ✨',
  onClose = null
} = {}) {
  const iconBox = document.getElementById('popupIconBox');
  iconBox.textContent = icon;
  iconBox.className = `w-16 h-16 mx-auto ${badgeClass} rounded-full flex items-center justify-center text-3xl animate-bounce`;

  document.getElementById('popupTitle').textContent = title;
  document.getElementById('popupDesc').textContent = desc;

  const btn = document.getElementById('popupActionBtn');
  btn.textContent = btnText;
  btn.className = `w-full ${btnClass} hover:opacity-95 font-bold py-2.5 rounded-xl text-sm sm:text-base transition active:scale-95`;

  onPopupCloseCallback = typeof onClose === 'function' ? onClose : null;
  document.getElementById('funPopupModal').classList.remove('hidden');
}

function closeFunPopup() {
  document.getElementById('funPopupModal').classList.add('hidden');
  if (onPopupCloseCallback) {
    const cb = onPopupCloseCallback;
    onPopupCloseCallback = null;
    cb();
  }
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function loadInitialData() {
  showLoading(true);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);

  try {
    const res = await fetch(`${SCRIPT_URL}?action=init&t=${Date.now()}`, {
      method: 'GET',
      cache: 'no-store',
      signal: controller.signal
    });
    const data = await res.json();

    if (data.status === 'ok') {
      appConfig = data.config || {};
      usersList = Array.isArray(data.users) ? data.users : [];

      const anyDrawn = usersList.some(u => u.drawn);
      if (!anyDrawn && getDeviceDrawnName()) {
        clearDeviceDrawnName();
      }
    } else {
      openFunPopup({
        icon: '⚠️',
        badgeClass: 'bg-amber-100 text-amber-600',
        btnClass: 'bg-amber-600 text-white',
        title: 'โหลดข้อมูลไม่สำเร็จ',
        desc: data.message || 'เกิดข้อผิดพลาดในการโหลดข้อมูล',
        btnText: 'ลองใหม่'
      });
    }
  } catch (err) {
    console.error(err);
    openFunPopup({
      icon: '📡',
      badgeClass: 'bg-red-100 text-red-600',
      btnClass: 'bg-red-600 text-white',
      title: 'เชื่อมต่อชีตไม่สำเร็จ',
      desc: err.name === 'AbortError'
        ? 'การเชื่อมต่อ Google Sheets ใช้เวลานานเกินไป กดปุ่มลองใหม่ได้เลย'
        : 'ไม่สามารถเชื่อมต่อ Google Sheets ได้ กรุณาตรวจสอบว่า Deploy Web App เป็น Anyone แล้ว',
      btnText: 'ลองใหม่'
    });
  } finally {
    clearTimeout(timer);
    renderLoginView();
    showLoading(false);
  }
}

function showLoading(isLoading) {
  document.getElementById('loadingBox').classList.toggle('hidden', !isLoading);
  if (isLoading) {
    document.getElementById('loginView').classList.add('hidden');
    document.getElementById('drawView').classList.add('hidden');
  }
}

function renderLoginView() {
  document.getElementById('loginView').classList.remove('hidden');
  document.getElementById('drawView').classList.add('hidden');

  document.getElementById('headerTitle').textContent = appConfig.eventName || 'จับฉลากบัดดี้ปีใหม่';
  document.getElementById('displayBudget').textContent = `💰 งบประมาณ: ${appConfig.budget || 'ไม่จำกัดงบ'}`;
  document.getElementById('displayTheme').textContent = `🎨 ธีมของขวัญ: ${appConfig.theme || 'ตามใจผู้ให้'}`;

  const datalist = document.getElementById('participantsDatalist');
  const container = document.getElementById('roomUsersList');
  datalist.innerHTML = '';
  container.innerHTML = '';

  let drawnCount = 0;

  usersList.forEach(u => {
    if (u.drawn) drawnCount++;

    const opt = document.createElement('option');
    opt.value = u.name;
    datalist.appendChild(opt);

    const badge = document.createElement('span');
    if (u.drawn) {
      badge.className = 'bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs px-2.5 py-1 rounded-full';
      badge.textContent = `✅ ${u.name}`;
    } else {
      badge.className = 'bg-slate-100 text-slate-600 text-xs px-2.5 py-1 rounded-full';
      badge.textContent = `⏳ ${u.name}`;
    }
    container.appendChild(badge);
  });

  document.getElementById('progressBadge').textContent = `สุ่มแล้ว ${drawnCount}/${usersList.length} คน`;
}

function handleLogin() {
  const input = document.getElementById('loginNameInput').value.trim();
  const errorEl = document.getElementById('loginError');

  if (!input) {
    errorEl.textContent = 'กรุณาพิมพ์ชื่อจริงของคุณก่อนเข้าสู่ระบบ';
    errorEl.classList.remove('hidden');
    return;
  }

  const found = usersList.find(u => u.name.toLowerCase() === input.toLowerCase());
  if (!found) {
    errorEl.textContent = `ไม่พบชื่อ "${input}" ในรายชื่อผู้เข้าร่วม`;
    errorEl.classList.remove('hidden');
    return;
  }

  if (found.drawn) {
    errorEl.textContent = `"${found.name}" สุ่มบัดดี้ไปแล้ว ระบบล็อกไม่ให้เปิดดูผลซ้ำครับ`;
    errorEl.classList.remove('hidden');
    return;
  }

  const deviceOwnerName = getDeviceDrawnName();
  if (deviceOwnerName && deviceOwnerName.toLowerCase() !== found.name.toLowerCase()) {
    errorEl.textContent = `เครื่องนี้ใช้สุ่มไปแล้ว ไม่สามารถเข้าดูชื่อผู้อื่นได้`;
    errorEl.classList.remove('hidden');
    return;
  }

  errorEl.classList.add('hidden');
  currentUser = found;
  showDrawView();
}

function showDrawView() {
  document.getElementById('loginView').classList.add('hidden');
  document.getElementById('drawView').classList.remove('hidden');
  document.getElementById('currentUserName').textContent = currentUser.name;

  const giftIcon = document.getElementById('giftBoxIcon');
  const hintText = document.getElementById('drawHintText');
  if (giftIcon) {
    giftIcon.classList.remove('gift-shake');
    giftIcon.classList.add('animate-bounce');
  }
  if (hintText) {
    hintText.textContent = 'แตะที่กล่องของขวัญหรือกดปุ่มด้านล่างเพื่อสุ่ม (สุ่มได้ครั้งเดียวและล็อกทันที)';
  }

  document.getElementById('beforeDrawBox').classList.remove('hidden');
  document.getElementById('afterDrawBox').classList.add('hidden');
}

async function drawMyBuddy() {
  if (isDrawing || !currentUser || currentUser.drawn) return;
  isDrawing = true;

  const btn = document.getElementById('drawBtn');
  const giftIcon = document.getElementById('giftBoxIcon');
  const hintText = document.getElementById('drawHintText');

  if (btn) {
    btn.disabled = true;
    btn.textContent = '🎁 กำลังเขย่ากล่องลุ้นบัดดี้...';
  }
  if (giftIcon) {
    giftIcon.classList.remove('animate-bounce');
    giftIcon.classList.add('gift-shake');
  }
  if (hintText) {
    hintText.textContent = 'ตื่นเต้น ๆ กำลังเปิดกล่องของขวัญ...';
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);

  try {
    const fetchPromise = fetch(SCRIPT_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        action: 'draw',
        name: currentUser.name
      }),
      signal: controller.signal
    }).then(res => res.json());

    const [data] = await Promise.all([fetchPromise, sleep(850)]);

    if (data.status === 'ok') {
      currentUser.drawn = true;
      setDeviceDrawnName(currentUser.name);

      document.getElementById('beforeDrawBox').classList.add('hidden');
      document.getElementById('afterDrawBox').classList.remove('hidden');
      document.getElementById('buddyResultName').textContent = data.buddy;

      const nicknameEl = document.getElementById('buddyNicknameText');
      if (data.buddyNickname) {
        nicknameEl.textContent = `ชื่อเล่น: ${data.buddyNickname}`;
        nicknameEl.classList.remove('hidden');
      } else {
        nicknameEl.textContent = '';
        nicknameEl.classList.add('hidden');
      }

      document.getElementById('resultBudget').textContent = `💰 งบประมาณ: ${appConfig.budget || 'ไม่จำกัดงบ'}`;
      document.getElementById('resultTheme').textContent = `🎨 ธีมของขวัญ: ${appConfig.theme || 'ตามใจผู้ให้'}`;

      if (typeof confetti === 'function') {
        confetti({ particleCount: 95, spread: 75, origin: { y: 0.6 } });
      }
    } else if (data.status === 'locked') {
      currentUser.drawn = true;
      setDeviceDrawnName(currentUser.name);
      openFunPopup({
        icon: '🔒',
        badgeClass: 'bg-amber-100 text-amber-600',
        btnClass: 'bg-amber-600 text-white',
        title: 'ล็อกผลบัดดี้แล้ว',
        desc: data.message || 'คุณได้สุ่มบัดดี้ไปแล้ว ระบบล็อกไม่ให้เปิดดูซ้ำครับ',
        btnText: 'กลับหน้าหลัก',
        onClose: () => logoutUser()
      });
    } else {
      openFunPopup({
        icon: '😅',
        badgeClass: 'bg-amber-100 text-amber-600',
        btnClass: 'bg-amber-600 text-white',
        title: 'สุ่มไม่สำเร็จ',
        desc: data.message || 'ไม่สามารถสุ่มบัดดี้ได้',
        btnText: 'รับทราบ'
      });
    }
  } catch (err) {
    console.error(err);
    openFunPopup({
      icon: '⚡',
      badgeClass: 'bg-red-100 text-red-600',
      btnClass: 'bg-red-600 text-white',
      title: 'เกิดข้อผิดพลาดในการเชื่อมต่อ',
      desc: err.name === 'AbortError'
        ? 'การเชื่อมต่อใช้เวลานานเกินไป ลองกดสุ่มใหม่อีกครั้งนะ'
        : 'เชื่อมต่อ Google Sheets ไม่สำเร็จ กรุณาตรวจสอบสิทธิ์ Web App และลองใหม่อีกครั้ง',
      btnText: 'ลองสุ่มอีกครั้ง'
    });
  } finally {
    clearTimeout(timer);
    isDrawing = false;
    if (giftIcon) {
      giftIcon.classList.remove('gift-shake');
      giftIcon.classList.add('animate-bounce');
    }
    if (btn) {
      btn.disabled = false;
      btn.textContent = '🎲 กดสุ่มจับบัดดี้ของฉัน!';
    }
  }
}

function logoutUser() {
  currentUser = null;
  document.getElementById('loginNameInput').value = '';
  loadInitialData();
}

function copyPageLink() {
  const url = window.location.href;
  const btn = document.getElementById('copyPageBtn');

  const markCopied = () => {
    btn.textContent = '✅ คัดลอกแล้ว';
    setTimeout(() => { btn.textContent = '📋 คัดลอกลิงก์หน้านี้'; }, 2000);
  };

  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(url).then(markCopied).catch(() => fallbackCopy(url, markCopied));
  } else {
    fallbackCopy(url, markCopied);
  }
}

function fallbackCopy(text, onDone) {
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();
  textarea.setSelectionRange(0, text.length);
  try {
    document.execCommand('copy');
    onDone();
  } catch (err) {
    openFunPopup({
      icon: '🔗',
      badgeClass: 'bg-sky-100 text-sky-600',
      btnClass: 'bg-sky-600 text-white',
      title: 'ลิงก์หน้าจับฉลาก',
      desc: text,
      btnText: 'ปิด'
    });
  } finally {
    document.body.removeChild(textarea);
  }
}

function openAdminModal() {
  document.getElementById('adminModal').classList.remove('hidden');
  if (!verifiedPin) {
    document.getElementById('adminPinBox').classList.remove('hidden');
    document.getElementById('adminContentBox').classList.add('hidden');
  }
}

function closeAdminModal() {
  document.getElementById('adminModal').classList.add('hidden');
}

async function verifyAdmin() {
  const pin = document.getElementById('adminPinInput').value.trim();
  if (!pin) return;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);

  try {
    const res = await fetch(`${SCRIPT_URL}?action=admin&pin=${encodeURIComponent(pin)}&t=${Date.now()}`, {
      signal: controller.signal
    });
    const data = await res.json();

    if (data.status === 'ok') {
      verifiedPin = pin;
      document.getElementById('adminPinBox').classList.add('hidden');
      document.getElementById('adminContentBox').classList.remove('hidden');

      document.getElementById('adminEventName').value = appConfig.eventName || '';
      document.getElementById('adminBudget').value = appConfig.budget || '';
      document.getElementById('adminTheme').value = appConfig.theme || '';
      document.getElementById('adminNamesTextarea').value = usersList
        .map(u => (u.nickname ? `${u.name} | ${u.nickname}` : u.name))
        .join('\n');

      renderAdminMonitor(data.list);
    } else {
      openFunPopup({
        icon: '🔒',
        badgeClass: 'bg-red-100 text-red-600',
        btnClass: 'bg-red-600 text-white',
        title: 'รหัส PIN ไม่ถูกต้อง',
        desc: data.message || 'กรุณาตรวจสอบรหัส PIN ผู้จัดงานอีกครั้ง',
        btnText: 'ลองใหม่'
      });
    }
  } catch (err) {
    console.error(err);
    openFunPopup({
      icon: '📡',
      badgeClass: 'bg-red-100 text-red-600',
      btnClass: 'bg-red-600 text-white',
      title: 'ตรวจสอบ PIN ไม่สำเร็จ',
      desc: err.name === 'AbortError' ? 'การเชื่อมต่อใช้เวลานานเกินไป' : 'ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้',
      btnText: 'ตกลง'
    });
  } finally {
    clearTimeout(timer);
  }
}

function switchAdminTab(tab) {
  const isSetup = tab === 'setup';
  document.getElementById('adminSetupTab').classList.toggle('hidden', !isSetup);
  document.getElementById('adminMonitorTab').classList.toggle('hidden', isSetup);

  document.getElementById('tabSetupBtn').className = isSetup
    ? 'flex-1 py-2 text-xs sm:text-sm font-bold rounded-lg bg-red-600 text-white'
    : 'flex-1 py-2 text-xs sm:text-sm font-bold rounded-lg bg-slate-100 text-slate-600';

  document.getElementById('tabMonitorBtn').className = !isSetup
    ? 'flex-1 py-2 text-xs sm:text-sm font-bold rounded-lg bg-red-600 text-white'
    : 'flex-1 py-2 text-xs sm:text-sm font-bold rounded-lg bg-slate-100 text-slate-600';
}

async function saveAdminSetup() {
  const eventName = document.getElementById('adminEventName').value.trim();
  const budget = document.getElementById('adminBudget').value.trim();
  const theme = document.getElementById('adminTheme').value.trim();
  const rawNames = document.getElementById('adminNamesTextarea').value;
  const names = [...new Set(rawNames.split('\n').map(n => n.trim()).filter(Boolean))];

  if (names.length < 2) {
    openFunPopup({
      icon: '📝',
      badgeClass: 'bg-amber-100 text-amber-600',
      btnClass: 'bg-amber-600 text-white',
      title: 'รายชื่อน้อยเกินไป',
      desc: 'กรุณาใส่รายชื่อผู้เข้าร่วมอย่างน้อย 2 คนครับ',
      btnText: 'เข้าใจแล้ว'
    });
    return;
  }

  const btn = document.getElementById('saveSetupBtn');
  btn.disabled = true;
  btn.textContent = '⏳ กำลังบันทึก...';

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);

  try {
    const res = await fetch(SCRIPT_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        action: 'setup',
        pin: verifiedPin,
        eventName,
        budget,
        theme,
        names
      }),
      signal: controller.signal
    });
    const data = await res.json();

    if (data.status === 'ok') {
      clearDeviceDrawnName();
      usersList = names.map(entry => {
        if (entry.includes('|')) {
          const [n, ...nick] = entry.split('|');
          return { name: n.trim(), nickname: nick.join('|').trim(), drawn: false };
        }
        const m = entry.match(/^(.+?)\s*\(([^)]+)\)\s*$/);
        if (m) {
          return { name: m[1].trim(), nickname: m[2].trim(), drawn: false };
        }
        return { name: entry, nickname: '', drawn: false };
      });

      closeAdminModal();
      openFunPopup({
        icon: '🥳',
        badgeClass: 'bg-emerald-100 text-emerald-600',
        btnClass: 'bg-gradient-to-r from-emerald-500 to-teal-600 text-white',
        title: 'อัพเดทรายชื่อเรียบร้อย',
        desc: `บันทึกรายชื่อทั้งหมด ${names.length} คนลง Google Sheets แล้ว!`,
        btnText: 'เยี่ยมเลย ✨',
        onClose: () => setTimeout(() => loadInitialData(), 500)
      });
    } else {
      openFunPopup({
        icon: '⚠️',
        badgeClass: 'bg-red-100 text-red-600',
        btnClass: 'bg-red-600 text-white',
        title: 'บันทึกไม่สำเร็จ',
        desc: data.message || 'ไม่สามารถบันทึกรายชื่อได้',
        btnText: 'ลองใหม่'
      });
    }
  } catch (err) {
    console.error(err);
    openFunPopup({
      icon: '📡',
      badgeClass: 'bg-red-100 text-red-600',
      btnClass: 'bg-red-600 text-white',
      title: 'เชื่อมต่อไม่สำเร็จ',
      desc: err.name === 'AbortError'
        ? 'การเชื่อมต่อใช้เวลานานเกินไป ลองตรวจดูในชีตแล้วกดรีเฟรชครับ'
        : 'บันทึกไม่สำเร็จ กรุณาตรวจสอบการเชื่อมต่อและสิทธิ์ Web App',
      btnText: 'ตกลง'
    });
  } finally {
    clearTimeout(timer);
    btn.disabled = false;
    btn.textContent = '💾 บันทึกรายชื่อลง Google Sheets';
  }
}

function renderAdminMonitor(list) {
  const box = document.getElementById('adminMonitorList');
  if (!list || list.length === 0) {
    box.innerHTML = '<p class="p-4 text-center text-slate-400">ยังไม่มีข้อมูล</p>';
    return;
  }

  box.innerHTML = list.map(item => {
    const nickText = item.nickname ? ` (${escapeHtml(item.nickname)})` : '';
    return `
      <div class="p-2.5 flex justify-between items-center bg-white">
        <div>
          <span class="font-bold text-slate-800">${escapeHtml(item.name)}${nickText}</span>
          <span class="text-slate-400 mx-1">→</span>
          <span class="font-semibold text-red-600">${escapeHtml(item.buddy)}</span>
        </div>
        <div class="text-right">
          <span class="px-2 py-0.5 rounded-full text-[10px] ${item.status === 'สุ่มแล้ว' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}">
            ${escapeHtml(item.status)}
          </span>
        </div>
      </div>
    `;
  }).join('');
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, s => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[s]));
}

window.addEventListener('DOMContentLoaded', loadInitialData);