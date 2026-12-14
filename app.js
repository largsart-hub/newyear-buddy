const SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbz_SdIlDqDf2Rk8WyWjiELg-ui6l8cVof8q_l3w8BqYaCYlITCV9ZG8o4QC7HUNzJYl/exec';

let appConfig = {};
let usersList = [];
let currentUser = null;
let verifiedPin = '';
let isDrawing = false;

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
    } else {
      alert(data.message || 'เกิดข้อผิดพลาดในการโหลดข้อมูล');
    }
  } catch (err) {
    console.error(err);
    alert(err.name === 'AbortError'
      ? 'การเชื่อมต่อ Google Sheets ใช้เวลานานเกินไป กด "รีเฟรชสถานะ" เพื่อลองใหม่'
      : 'ไม่สามารถเชื่อมต่อ Google Sheets ได้ กรุณาตรวจสอบการ Deploy Web App เป็น Anyone');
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

  errorEl.classList.add('hidden');
  currentUser = found;
  showDrawView();
}

function showDrawView() {
  document.getElementById('loginView').classList.add('hidden');
  document.getElementById('drawView').classList.remove('hidden');
  document.getElementById('currentUserName').textContent = currentUser.name;

  if (currentUser.drawn) {
    drawMyBuddy(true);
  } else {
    document.getElementById('beforeDrawBox').classList.remove('hidden');
    document.getElementById('afterDrawBox').classList.add('hidden');
  }
}

async function drawMyBuddy(isAutoLoad = false) {
  if (isDrawing || !currentUser) return;
  isDrawing = true;

  const btn = document.getElementById('drawBtn');
  if (btn) {
    btn.disabled = true;
    btn.textContent = '⏳ กำลังเปิดกล่องของขวัญ...';
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);

  try {
    const res = await fetch(SCRIPT_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        action: 'draw',
        name: currentUser.name
      }),
      signal: controller.signal
    });
    const data = await res.json();

    if (data.status === 'ok') {
      currentUser.drawn = true;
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

      if (!isAutoLoad && !data.alreadyDrawn && typeof confetti === 'function') {
        confetti({ particleCount: 80, spread: 70, origin: { y: 0.6 } });
      }
    } else {
      alert(data.message || 'ไม่สามารถสุ่มบัดดี้ได้');
    }
  } catch (err) {
    console.error(err);
    alert(err.name === 'AbortError'
      ? 'การเชื่อมต่อใช้เวลานานเกินไป กรุณาลองกดสุ่มใหม่อีกครั้ง'
      : 'เกิดข้อผิดพลาดในการเชื่อมต่อ กรุณาลองใหม่อีกครั้ง');
  } finally {
    clearTimeout(timer);
    isDrawing = false;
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
  navigator.clipboard.writeText(url).then(() => {
    const btn = document.getElementById('copyPageBtn');
    btn.textContent = '✅ คัดลอกแล้ว';
    setTimeout(() => { btn.textContent = '📋 คัดลอกลิงก์หน้านี้'; }, 2000);
  });
}

// ================= ป๊อปอัพแจ้งเตือน =================

function openSuccessPopup(title = 'อัพเดทรายชื่อเรียบร้อย', desc = 'บันทึกรายชื่อลง Google Sheets สำเร็จแล้ว') {
  document.getElementById('popupTitle').textContent = title;
  document.getElementById('popupDesc').textContent = desc;
  document.getElementById('successPopupModal').classList.remove('hidden');
}

function closeSuccessPopup() {
  document.getElementById('successPopupModal').classList.add('hidden');
}

// ================= โหมดผู้จัดงาน (ADMIN) =================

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
      alert(data.message || 'รหัส PIN ไม่ถูกต้อง');
    }
  } catch (err) {
    console.error(err);
    alert(err.name === 'AbortError' ? 'ตรวจสอบ PIN ใช้เวลานานเกินไป' : 'ตรวจสอบ PIN ไม่สำเร็จ');
  } finally {
    clearTimeout(timer);
  }
}

function switchAdminTab(tab) {
  const isSetup = tab === 'setup';
  document.getElementById('adminSetupTab').classList.toggle('hidden', !isSetup);
  document.getElementById('adminMonitorTab').classList.toggle('hidden', isSetup);

  document.getElementById('tabSetupBtn').className = isSetup
    ? 'flex-1 py-1.5 text-xs font-bold rounded-lg bg-red-600 text-white'
    : 'flex-1 py-1.5 text-xs font-bold rounded-lg bg-slate-100 text-slate-600';

  document.getElementById('tabMonitorBtn').className = !isSetup
    ? 'flex-1 py-1.5 text-xs font-bold rounded-lg bg-red-600 text-white'
    : 'flex-1 py-1.5 text-xs font-bold rounded-lg bg-slate-100 text-slate-600';
}

async function saveAdminSetup() {
  const eventName = document.getElementById('adminEventName').value.trim();
  const budget = document.getElementById('adminBudget').value.trim();
  const theme = document.getElementById('adminTheme').value.trim();
  const rawNames = document.getElementById('adminNamesTextarea').value;
  const names = [...new Set(rawNames.split('\n').map(n => n.trim()).filter(Boolean))];

  if (names.length < 2) {
    alert('กรุณาใส่รายชื่ออย่างน้อย 2 คนครับ');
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
      // อัปเดต usersList ในหน่วยความจำทันที ป้องกันชื่อเล่นเด้งหาย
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
      openSuccessPopup('อัพเดทรายชื่อเรียบร้อย', `บันทึกรายชื่อทั้งหมด ${names.length} คนเรียบร้อยแล้ว`);
      setTimeout(() => loadInitialData(), 800);
    } else {
      alert(data.message || 'บันทึกไม่สำเร็จ');
    }
  } catch (err) {
    console.error(err);
    alert(err.name === 'AbortError'
      ? 'การเชื่อมต่อใช้เวลานานเกินไป ลองตรวจสอบข้อมูลใน Google Sheets แล้วกดรีเฟรชครับ'
      : 'บันทึกไม่สำเร็จ กรุณาตรวจสอบการเชื่อมต่อและสิทธิ์ Web App');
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