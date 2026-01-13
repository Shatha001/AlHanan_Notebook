
// ======== IndexedDB ========
const DB_NAME = 'birthday_gift_db';
const DB_VERSION = 2;
let dbPromise = null;
function openDB(){
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('notes')){
        const store = db.createObjectStore('notes', { keyPath: 'id', autoIncrement: true });
        store.createIndex('category', 'category');
      } else {
        const store = req.transaction.objectStore('notes');
        if (!store.indexNames.contains('category')) store.createIndex('category', 'category');
      }
      if (!db.objectStoreNames.contains('tasks')){
        db.createObjectStore('tasks', { keyPath: 'id', autoIncrement: true });
      }
      if (!db.objectStoreNames.contains('photos')){
        const store = db.createObjectStore('photos', { keyPath: 'id', autoIncrement: true });
        store.createIndex('createdAt', 'createdAt');
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}
function tx(storeName, mode='readonly'){
  return openDB().then(db => db.transaction(storeName, mode).objectStore(storeName));
}
function add(storeName, value){
  return tx(storeName, 'readwrite').then(store => new Promise((resolve, reject) => {
    const req = store.add(value);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  }));
}
function put(storeName, value){
  return tx(storeName, 'readwrite').then(store => new Promise((resolve, reject) => {
    const req = store.put(value);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  }));
}
function del(storeName, key){
  return tx(storeName, 'readwrite').then(store => new Promise((resolve, reject) => {
    const req = store.delete(key);
    req.onsuccess = () => resolve(true);
    req.onerror = () => reject(req.error);
  }));
}
function all(storeName){
  return tx(storeName).then(store => new Promise((resolve, reject) => {
    const req = store.getAll();
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  }));
}

// ======== Tabs ========
const tabsBtns = document.querySelectorAll('.tab-btn');
const tabs = document.querySelectorAll('.tab');

tabsBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    tabsBtns.forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    const target = 'tab-' + btn.dataset.tab;
    tabs.forEach(t => t.classList.remove('active'));
    document.getElementById(target).classList.add('active');
  });
});

// ======== Greeting (friendship + birthday message) ========
const greetingText = document.getElementById('greetingText');
const saveGreeting = document.getElementById('saveGreeting');
const greetingPreview = document.getElementById('greetingPreview');

function loadGreeting(){
  const text = localStorage.getItem('greetingText') || 'إلى صديقتي الحنان الوهيبي، صداقةٌ تُزهر كالورد وتكبر بالاهتمام؛ شكرًا لضحكتك ووقفتك ودعمك الدائم. وكل عام وأنتِ أقرب للقلب وأجمل من الأمس. ميلادك 19/01/2001 هو يوم نُبارك فيه وجودك ونحمد الله عليكِ 💜';
  greetingText.value = text;
  greetingPreview.textContent = text ? `🎉 ${text}` : '';
}

saveGreeting.addEventListener('click', () => {
  localStorage.setItem('greetingText', greetingText.value.trim());
  loadGreeting();
});

// ======== Theme ========
const themeToggle = document.getElementById('themeToggle');
const themeSelect = document.getElementById('themeSelect');
function loadTheme(){
  const mode = localStorage.getItem('theme') || 'light';
  const theme = localStorage.getItem('palette') || 'violet-1';
  document.documentElement.classList.toggle('dark', mode==='dark');
  document.documentElement.classList.remove('theme-violet-1','theme-violet-2','theme-violet-3');
  document.documentElement.classList.add('theme-'+theme);
  themeToggle && (themeToggle.checked = mode==='dark');
  themeSelect && (themeSelect.value = theme);
}

themeToggle && themeToggle.addEventListener('change', () => {
  const mode = themeToggle.checked ? 'dark' : 'light';
  localStorage.setItem('theme', mode);
  loadTheme();
});

themeSelect && themeSelect.addEventListener('change', () => {
  localStorage.setItem('palette', themeSelect.value);
  loadTheme();
});

// ======== Notes with categories ========
const noteForm = document.getElementById('noteForm');
const notesList = document.getElementById('notesList');
const noteCategoryInput = document.getElementById('noteCategory');
const noteCatsDiv = document.getElementById('noteCats');
let currentNoteCat = 'all';

noteForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const title = document.getElementById('noteTitle').value.trim();
  const content = document.getElementById('noteContent').value.trim();
  const category = (noteCategoryInput.value || '').trim();
  if(!title || !content) return;
  await add('notes', { title, content, category, createdAt: Date.now() });
  noteForm.reset();
  renderNotes();
});

async function renderNotes(){
  const notes = await all('notes');
  notes.sort((a,b)=>b.createdAt - a.createdAt);
  const cats = Array.from(new Set(notes.map(n=>n.category).filter(Boolean)));
  renderNoteCategories(cats);
  const filtered = currentNoteCat==='all' ? notes : notes.filter(n=>n.category===currentNoteCat);
  notesList.innerHTML = filtered.map(n => `
    <div class="item">
      <div class="title">${escapeHtml(n.title)}</div>
      <div class="meta">${formatDate(n.createdAt)} ${n.category? '— 🏷️ '+escapeHtml(n.category):''}</div>
      <div>${escapeHtml(n.content)}</div>
      <div class="actions">
        <button class="secondary" onclick="deleteNote(${n.id})">حذف</button>
      </div>
    </div>
  `).join('');
}

function renderNoteCategories(cats){
  noteCatsDiv.innerHTML = cats.map(c=>`<button class="chip" data-cat="${escapeHtml(c)}">${escapeHtml(c)}</button>`).join('');
  document.querySelectorAll('#noteCats .chip').forEach(btn=>{
    btn.addEventListener('click', ()=>{
      document.querySelectorAll('.filters .chip').forEach(x=>x.classList.remove('active'));
      btn.classList.add('active');
      currentNoteCat = btn.dataset.cat;
      renderNotes();
    });
  });
  const allBtn = document.querySelector('[data-cat="all"]');
  if(allBtn){
    allBtn.onclick = ()=>{
      document.querySelectorAll('.filters .chip').forEach(x=>x.classList.remove('active'));
      allBtn.classList.add('active');
      currentNoteCat = 'all';
      renderNotes();
    };
  }
}

window.deleteNote = async function(id){ await del('notes', id); renderNotes(); }

// ======== Tasks ========
const taskForm = document.getElementById('taskForm');
const tasksList = document.getElementById('tasksList');
const filterBtns = document.querySelectorAll('#tab-tasks .filters .chip');
let currentFilter = 'all';

filterBtns.forEach(b=>{
  b.addEventListener('click', ()=>{
    filterBtns.forEach(x=>x.classList.remove('active'));
    b.classList.add('active');
    currentFilter = b.dataset.filter;
    renderTasks();
  });
});

taskForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const title = document.getElementById('taskTitle').value.trim();
  const due = document.getElementById('taskDue').value || null;
  if(!title) return;
  await add('tasks', { title, due, done:false, createdAt: Date.now() });
  taskForm.reset();
  renderTasks();
  renderCalendar();
});

async function renderTasks(){
  const tasks = await all('tasks');
  tasks.sort((a,b)=>{
    if(a.done!==b.done) return a.done?1:-1;
    const ad = a.due? new Date(a.due).getTime(): Infinity;
    const bd = b.due? new Date(b.due).getTime(): Infinity;
    return ad-bd;
  });
  const filtered = tasks.filter(t=>{
    if(currentFilter==='open') return !t.done;
    if(currentFilter==='done') return !!t.done;
    return true;
  });
  tasksList.innerHTML = filtered.map(t=>`
    <div class="item">
      <div class="title">${escapeHtml(t.title)}</div>
      <div class="meta">${t.due? 'الاستحقاق: '+escapeHtml(t.due): 'بدون تاريخ'} — ${t.done? '✅ مكتملة':'🕒 غير مكتملة'}</div>
      <div class="actions">
        <button class="secondary" onclick="toggleTask(${t.id})">${t.done? 'إرجاع كغير مكتملة':'تعيين كمكتملة'}</button>
        <button class="secondary" onclick="deleteTask(${t.id})">حذف</button>
      </div>
    </div>
  `).join('');
}

window.toggleTask = async function(id){ const tasks = await all('tasks'); const t = tasks.find(x=>x.id===id); if(!t) return; t.done=!t.done; await put('tasks', t); renderTasks(); renderCalendar(); }
window.deleteTask = async function(id){ await del('tasks', id); renderTasks(); renderCalendar(); }

// ======== Photos ========
const photoForm = document.getElementById('photoForm');
const photoFiles = document.getElementById('photoFiles');
const photoTitle = document.getElementById('photoTitle');
const photosGrid = document.getElementById('photosGrid');

photoForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const files = Array.from(photoFiles.files || []);
  if(files.length===0) return;
  for(const f of files){ const blob = await fileToBlob(f); await add('photos', { title: photoTitle.value.trim() || '', blob, type: f.type, createdAt: Date.now() }); }
  photoForm.reset();
  renderPhotos();
});

async function renderPhotos(){ const photos = await all('photos'); photos.sort((a,b)=>b.createdAt - a.createdAt); photosGrid.innerHTML = ''; for(const p of photos){ const url = URL.createObjectURL(p.blob); const card = document.createElement('div'); card.className = 'photo-card'; card.innerHTML = `\n      <div class=\"actions\">\n        <button class=\"btn\" onclick=\"deletePhoto(${p.id})\">حذف</button>\n        <a class=\"btn\" href=\"${url}\" download=\"photo.jpg\">تحميل</a>\n      </div>\n      <img src=\"${url}\" alt=\"صورة\" />\n      <div class=\"caption\">${escapeHtml(p.title || '')}</div>\n    `; photosGrid.appendChild(card); } }

window.deletePhoto = async function(id){ await del('photos', id); renderPhotos(); }

function fileToBlob(file){ return new Promise((resolve)=>{ const reader = new FileReader(); reader.onload = () => resolve(new Blob([reader.result], { type: file.type })); reader.readAsArrayBuffer(file); }); }

// ======== Countdown to birthday ========
const birthdayDateInput = document.getElementById('birthdayDate');
const saveBirthdayBtn = document.getElementById('saveBirthday');
const enableBirthdayNotifyBtn = document.getElementById('enableBirthdayNotify');
const cdDays = document.getElementById('cd-days');
const cdHours = document.getElementById('cd-hours');
const cdMins = document.getElementById('cd-mins');
const cdSecs = document.getElementById('cd-secs');
let countdownTimer = null;

function nextBirthday(now){
  let stored = localStorage.getItem('birthday');
  if(!stored){ stored = '2001-01-19'; localStorage.setItem('birthday', stored); }
  const d = new Date(stored);
  const year = now.getFullYear();
  const next = new Date(year, d.getMonth(), d.getDate(), 0, 0, 0);
  if(next < now) next.setFullYear(year+1);
  return next;
}

function updateCountdown(){
  const now = new Date();
  const next = nextBirthday(now);
  const diff = next - now;
  const days = Math.floor(diff/86400000);
  const hours = Math.floor((diff%86400000)/3600000);
  const mins = Math.floor((diff%3600000)/60000);
  const secs = Math.floor((diff%60000)/1000);
  cdDays.textContent = days; cdHours.textContent = hours; cdMins.textContent = mins; cdSecs.textContent = secs;
  const alarmedYear = localStorage.getItem('alarmedYear');
  if(days===0 && hours===0 && mins===0 && secs===0 && alarmedYear!=now.getFullYear().toString()){
    showBirthdayNotification();
    localStorage.setItem('alarmedYear', now.getFullYear().toString());
  }
}

saveBirthdayBtn.addEventListener('click', ()=>{ const v = birthdayDateInput.value; if(!v){ alert('يرجى تحديد تاريخ عيد الميلاد'); return; } localStorage.setItem('birthday', v); startCountdown(); });

enableBirthdayNotifyBtn.addEventListener('click', async ()=>{ const perm = await Notification.requestPermission(); if(perm==='granted'){ alert('تم تفعيل التنبيه. سيتم عرض إشعار عند فتح الموقع في يوم الميلاد.'); } else { alert('لم يتم منح الإذن بالتنبيهات.'); } });

function showBirthdayNotification(){ if('serviceWorker' in navigator && Notification.permission==='granted'){ navigator.serviceWorker.getRegistration().then(reg=>{ if(reg) reg.showNotification('🎂 عيد ميلاد سعيد!',{ body: 'أجمل الأمنيات للحنان الوهيبي 💜', icon: 'assets/icons/icon-192.png' }); else new Notification('🎂 عيد ميلاد سعيد!', { body: 'أجمل الأمنيات للحنان الوهيبي 💜', icon: 'assets/icons/icon-192.png' }); }); } }

function startCountdown(){ if(countdownTimer) clearInterval(countdownTimer); updateCountdown(); countdownTimer = setInterval(updateCountdown, 1000); }

// ======== Calendar ========
const calendarGrid = document.getElementById('calendarGrid');
const calTitle = document.getElementById('calTitle');
const prevMonthBtn = document.getElementById('prevMonth');
const nextMonthBtn = document.getElementById('nextMonth');
const dayDetails = document.getElementById('dayDetails');
let calYear, calMonth;

function initCalendar(){ const today = new Date(); calYear = today.getFullYear(); calMonth = today.getMonth(); renderCalendar(); }
prevMonthBtn.addEventListener('click', ()=>{ calMonth--; if(calMonth<0){ calMonth=11; calYear--; } renderCalendar(); });
nextMonthBtn.addEventListener('click', ()=>{ calMonth++; if(calMonth>11){ calMonth=0; calYear++; } renderCalendar(); });

async function renderCalendar(){
  const tasks = await all('tasks');
  const first = new Date(calYear, calMonth, 1);
  const last = new Date(calYear, calMonth+1, 0);
  const startDay = (first.getDay()+6)%7;
  const days = last.getDate();
  calTitle.textContent = first.toLocaleDateString('ar', { month: 'long', year: 'numeric' });
  calendarGrid.innerHTML = '';
  const weekdayNames = ['السبت','الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة'];
  for(const wd of weekdayNames){ const h = document.createElement('div'); h.className='day'; h.innerHTML = `<div class=\"date\">${wd}</div>`; h.style.background='transparent'; h.style.border='none'; calendarGrid.appendChild(h); }
  for(let i=0;i<startDay;i++){ const empty = document.createElement('div'); empty.className='day'; empty.innerHTML=''; calendarGrid.appendChild(empty); }
  for(let d=1; d<=days; d++){
    const dateStr = new Date(calYear, calMonth, d).toISOString().slice(0,10);
    const dayTasks = tasks.filter(t=>t.due===dateStr);
    const el = document.createElement('div'); el.className='day';
    el.innerHTML = `<div class=\"date\">${d}</div>` + (dayTasks.length? `<div class=\"badge\">${dayTasks.length} مهمة</div>`:'');
    el.addEventListener('click', ()=>{
      dayDetails.innerHTML = `<h4>تفاصيل ${dateStr}</h4>` + (dayTasks.length? dayTasks.map(t=>`<div class='item'><div class='title'>${escapeHtml(t.title)}</div><div class='meta'>${t.done?'✅':'🕒'} ${t.due}</div></div>`).join('') : '<p class=\"muted\">لا توجد مهام في هذا اليوم</p>');
    });
    calendarGrid.appendChild(el);
  }
}

// ======== Lock (PIN) ========
const lockScreen = document.getElementById('lockScreen');
const pinInput = document.getElementById('pinInput');
const unlockBtn = document.getElementById('unlockBtn');
const clearPinBtn = document.getElementById('clearPinBtn');
const savePinBtn = document.getElementById('savePin');
const setPinInput = document.getElementById('setPin');
const lockMsg = document.getElementById('lockMsg');

async function sha256(str){ const enc = new TextEncoder(); const buf = await crypto.subtle.digest('SHA-256', enc.encode(str)); return Array.from(new Uint8Array(buf)).map(b=>b.toString(16).padStart(2,'0')).join(''); }

async function checkLockOnStart(){ const pinHash = localStorage.getItem('pinHash'); if(pinHash){ lockScreen.classList.remove('hidden'); } }

unlockBtn.addEventListener('click', async ()=>{ const pin = pinInput.value.trim(); if(!pin) return; const hash = await sha256(pin); if(hash === localStorage.getItem('pinHash')){ lockScreen.classList.add('hidden'); lockMsg.textContent=''; pinInput.value=''; } else { lockMsg.textContent = 'PIN غير صحيح'; } });
clearPinBtn.addEventListener('click', ()=>{ localStorage.removeItem('pinHash'); lockScreen.classList.add('hidden'); });

savePinBtn && savePinBtn.addEventListener('click', async ()=>{ const pin = setPinInput.value.trim(); if(!pin || pin.length<4 || pin.length>8){ alert('يرجى إدخال PIN من 4 إلى 8 أرقام'); return; } const hash = await sha256(pin); localStorage.setItem('pinHash', hash); alert('تم حفظ الـPIN'); setPinInput.value=''; });

// ======== Firebase Sync ========
const fbApiKey = document.getElementById('fbApiKey');
const fbAuthDomain = document.getElementById('fbAuthDomain');
const fbProjectId = document.getElementById('fbProjectId');
const fbStorageBucket = document.getElementById('fbStorageBucket');
const fbAppId = document.getElementById('fbAppId');
const initFirebaseBtn = document.getElementById('initFirebase');
const syncNowBtn = document.getElementById('syncNow');
const syncMsg = document.getElementById('syncMsg');
let fbApp = null, fbStore = null, fbStorage = null;

function loadFbConfig(){ const cfg = JSON.parse(localStorage.getItem('fbConfig')||'null'); if(cfg){ fbApiKey.value = cfg.apiKey||''; fbAuthDomain.value = cfg.authDomain||''; fbProjectId.value = cfg.projectId||''; fbStorageBucket.value = cfg.storageBucket||''; fbAppId.value = cfg.appId||''; } }

initFirebaseBtn && initFirebaseBtn.addEventListener('click', ()=>{ const cfg = { apiKey: fbApiKey.value.trim(), authDomain: fbAuthDomain.value.trim(), projectId: fbProjectId.value.trim(), storageBucket: fbStorageBucket.value.trim(), appId: fbAppId.value.trim() }; localStorage.setItem('fbConfig', JSON.stringify(cfg)); try{ fbApp = firebase.initializeApp(cfg); fbStore = firebase.firestore(); fbStorage = firebase.storage(); syncMsg.textContent = 'تمت التهيئة بنجاح.'; }catch(e){ syncMsg.textContent = 'فشل التهيئة: '+e.message; } });

syncNowBtn && syncNowBtn.addEventListener('click', async ()=>{ if(!fbStore){ syncMsg.textContent = 'رجاءً اتمام التهيئة أولاً.'; return; } syncMsg.textContent = 'جاري المزامنة…'; try{ const notes = await all('notes'); const tasks = await all('tasks'); const photos = await all('photos'); const uid = 'default-user'; const notesCol = fbStore.collection('users').doc(uid).collection('notes'); const tasksCol = fbStore.collection('users').doc(uid).collection('tasks'); const photosCol = fbStore.collection('users').doc(uid).collection('photos'); for(const n of notes){ await notesCol.doc(String(n.id)).set(n, { merge:true }); } for(const t of tasks){ await tasksCol.doc(String(t.id)).set(t, { merge:true }); } for(const p of photos){ const ref = fbStorage.ref().child(`users/${uid}/photos/${p.id}.jpg`); const base64 = await blobToBase64(p.blob); await ref.putString(base64, 'base64', { contentType: p.type||'image/jpeg' }); const url = await ref.getDownloadURL(); await photosCol.doc(String(p.id)).set({ id:p.id, title:p.title||'', url, createdAt:p.createdAt }, { merge:true }); } const remoteNotes = await notesCol.get(); for(const doc of remoteNotes.docs){ const n = doc.data(); await put('notes', n); } const remoteTasks = await tasksCol.get(); for(const doc of remoteTasks.docs){ const t = doc.data(); await put('tasks', t); } syncMsg.textContent = 'تمت المزامنة بنجاح ✅'; renderNotes(); renderTasks(); renderCalendar(); }catch(e){ syncMsg.textContent = 'خطأ في المزامنة: '+e.message; } });

// ======== Profile (personal data) ========
const prName = document.getElementById('prName');
const prDob = document.getElementById('prDob');
const prAge = document.getElementById('prAge');
const prHobbies = document.getElementById('prHobbies');
const prFavColor = document.getElementById('prFavColor');
const prCity = document.getElementById('prCity');
const saveProfileBtn = document.getElementById('saveProfile');
const profileMsg = document.getElementById('profileMsg');

function computeAge(isoDate){
  if(!isoDate) return '';
  const dob = new Date(isoDate);
  const now = new Date();
  let age = now.getFullYear() - dob.getFullYear();
  const m = now.getMonth() - dob.getMonth();
  if(m < 0 || (m === 0 && now.getDate() < dob.getDate())) age--;
  return age.toString();
}

function loadProfile(){
  try{
    const obj = JSON.parse(localStorage.getItem('profile')||'{}');
    prName && (prName.value = obj.name||'الحنان الوهيبي');
    prDob && (prDob.value = obj.dob||'2001-01-19');
    prAge && (prAge.value = computeAge(prDob.value));
    prHobbies && (prHobbies.value = obj.hobbies||'');
    prFavColor && (prFavColor.value = obj.color||'بنفسجي');
    prCity && (prCity.value = obj.city||'مسقط');
  }catch(e){}
}

prDob && prDob.addEventListener('change', ()=>{ prAge.value = computeAge(prDob.value); });

saveProfileBtn && saveProfileBtn.addEventListener('click', ()=>{
  const obj = {
    name: prName?prName.value.trim():'',
    dob: prDob?prDob.value:'',
    age: prAge?prAge.value.trim():'',
    hobbies: prHobbies?prHobbies.value.trim():'',
    color: prFavColor?prFavColor.value.trim():'',
    city: prCity?prCity.value.trim():''
  };
  localStorage.setItem('profile', JSON.stringify(obj));
  profileMsg.textContent = 'تم حفظ البيانات';
  setTimeout(()=> profileMsg.textContent='', 2000);
});

// ======== Helpers ========
function escapeHtml(str){ const div = document.createElement('div'); div.textContent = str; return div.innerHTML; }
function formatDate(ts){ const d = new Date(ts); return d.toLocaleString('ar', { dateStyle: 'medium', timeStyle: 'short' }); }

// Service Worker
if ('serviceWorker' in navigator){ window.addEventListener('load', ()=>{ navigator.serviceWorker.register('service-worker.js'); }); }

// ======== Start ========
loadTheme();
loadGreeting();
loadFbConfig();
startCountdown();
initCalendar();
renderNotes();
renderTasks();
renderPhotos();
checkLockOnStart();
loadProfile();
