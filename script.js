import { auth, db } from "./firebase.js";
import { createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, onAuthStateChanged, updateProfile } from "https://www.gstatic.com/firebasejs/12.13.0/firebase-auth.js";
import { collection, addDoc, getDocs, deleteDoc, doc, query, orderBy, serverTimestamp } from "https://www.gstatic.com/firebasejs/12.13.0/firebase-firestore.js";

let attendanceChart, doughnutChart, currentUser = null, lastHistory = [];

// ===== TOAST NOTIFICATION SYSTEM =====
window.showToast = function(type, title, msg, duration = 4000) {
  const container = document.getElementById('toastContainer');
  if (!container) return;
  const icons = { success: '✅', error: '❌', warning: '⚠️', info: 'ℹ️' };
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;

  const iconEl = document.createElement('span');
  iconEl.className = 'toast-icon';
  iconEl.textContent = icons[type] || 'ℹ️';

  const bodyEl = document.createElement('div');
  bodyEl.className = 'toast-body';
  const titleEl = document.createElement('div');
  titleEl.className = 'toast-title';
  titleEl.textContent = title;
  const msgEl = document.createElement('div');
  msgEl.className = 'toast-msg';
  msgEl.textContent = msg;
  bodyEl.append(titleEl, msgEl);

  const closeBtn = document.createElement('button');
  closeBtn.className = 'toast-close';
  closeBtn.type = 'button';
  closeBtn.textContent = '✕';
  closeBtn.onclick = () => {
    toast.classList.add('removing');
    setTimeout(() => toast.remove(), 300);
  };

  const progressEl = document.createElement('div');
  progressEl.className = 'toast-progress';
  progressEl.style.animationDuration = `${duration}ms`;

  toast.append(iconEl, bodyEl, closeBtn, progressEl);
  container.appendChild(toast);
  setTimeout(() => { toast.classList.add('removing'); setTimeout(() => toast.remove(), 300); }, duration);
};

// ===== THEME TOGGLE =====
function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  const btn = document.getElementById('themeToggle');
  if (btn) btn.textContent = theme === 'dark' ? '☀️' : '🌙';
}
window.toggleTheme = function() {
  const current = document.documentElement.getAttribute('data-theme') || 'dark';
  const next = current === 'dark' ? 'light' : 'dark';
  localStorage.setItem('theme', next);
  applyTheme(next);
  if (lastHistory.length > 0 || attendanceChart) {
    updateChart(lastHistory);
    updateDoughnut(lastHistory);
  }
  showToast('info', 'Theme Changed', `Switched to ${next} mode`);
};
applyTheme(localStorage.getItem('theme') || 'dark');

// ===== AUTH =====
window.registerUser = async function() {
  const name = document.getElementById("regName")?.value;
  const email = document.getElementById("regEmail")?.value;
  const password = document.getElementById("regPassword")?.value;
  // Inline validation
  let valid = true;
  document.querySelectorAll('.field-error').forEach(e => { e.classList.remove('show'); });
  document.querySelectorAll('.error-border').forEach(e => { e.classList.remove('error-border'); });
  if (!name) { showFieldError('regName', 'Name is required'); valid = false; }
  if (!email) { showFieldError('regEmail', 'Email is required'); valid = false; }
  if (!password || password.length < 6) { showFieldError('regPassword', 'Min 6 characters'); valid = false; }
  if (!valid) return;
  try {
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(cred.user, { displayName: name });
    await signOut(auth);
    showToast('success', 'Registered!', 'Account created. Redirecting to login...');
    setTimeout(() => window.location.href = "login.html", 1500);
  } catch (e) { showToast('error', 'Registration Failed', e.message); }
};

window.loginUser = async function() {
  const email = document.getElementById("loginEmail")?.value;
  const password = document.getElementById("loginPassword")?.value;
  let valid = true;
  document.querySelectorAll('.field-error').forEach(e => e.classList.remove('show'));
  document.querySelectorAll('.error-border').forEach(e => e.classList.remove('error-border'));
  if (!email) { showFieldError('loginEmail', 'Email is required'); valid = false; }
  if (!password) { showFieldError('loginPassword', 'Password is required'); valid = false; }
  if (!valid) return;
  try {
    await signInWithEmailAndPassword(auth, email, password);
    window.location.href = "index.html";
  } catch (e) { showToast('error', 'Login Failed', 'Invalid email or password'); }
};

function showFieldError(inputId, msg) {
  const input = document.getElementById(inputId);
  if (!input) return;
  input.classList.add('error-border');
  let err = input.parentElement.querySelector('.field-error');
  if (!err) { err = document.createElement('div'); err.className = 'field-error'; input.parentElement.appendChild(err); }
  err.textContent = msg;
  err.classList.add('show');
}

window.checkLogin = function() {
  onAuthStateChanged(auth, function(user) {
    if (!user) { window.location.href = "login.html"; return; }
    currentUser = user;
    const name = user.displayName || user.email;
    const el = document.getElementById("welcomeText");
    if (el) el.innerText = `Welcome ${name}! Track your attendance & stay above 75%`;
    showSkeleton(true);
    loadHistory();
  });
};

window.logoutUser = async function() {
  await signOut(auth);
  window.location.href = "login.html";
};

// ===== CUSTOM SUBJECT =====
window.handleSubjectChange = function() {
  const sel = document.getElementById('subject');
  const custom = document.getElementById('customSubject');
  if (sel && custom) {
    custom.style.display = sel.value === '__custom__' ? 'block' : 'none';
    if (sel.value === '__custom__') custom.focus();
  }
};

// ===== CALCULATE ATTENDANCE =====
window.calculateAttendance = async function() {
  if (!currentUser) { showToast('error', 'Not Logged In', 'Please login first'); return; }
  let subject = document.getElementById("subject").value;
  if (subject === '__custom__') subject = document.getElementById("customSubject")?.value?.trim() || '';
  const totalRaw = document.getElementById("total").value.trim();
  const attendedRaw = document.getElementById("attended").value.trim();
  const total = Number(totalRaw);
  const attended = Number(attendedRaw);

  if (!subject) { showToast('warning', 'Missing Subject', 'Please select or type a subject'); return; }
  if (!totalRaw || !attendedRaw || !Number.isFinite(total) || !Number.isFinite(attended) || total <= 0 || attended < 0 || attended > total) {
    showToast('warning', 'Invalid Input', 'Check total and attended values');
    return;
  }

  const pctNum = (attended / total) * 100;
  const percentage = pctNum.toFixed(2);
  let status = "";

  // Update ring
  const ring = document.getElementById('percentageRing');
  if (ring) {
    const circumference = 2 * Math.PI * 60; // r=60
    const offset = circumference - (circumference * Math.min(percentage, 100) / 100);
    ring.style.strokeDashoffset = offset;
  }

  // Animated counter for percentage
  animateCounter(document.getElementById("percentage"), 0, parseFloat(percentage), '%');

  const progressBar = document.getElementById("progressBar");
  const statusBox = document.getElementById("status");
  const messageBox = document.getElementById("message");

  progressBar.style.width = percentage + "%";
  progressBar.classList.add('animated');

  if (pctNum >= 75) {
    status = "Safe";
    statusBox.innerText = subject + " — Safe ✅";
    statusBox.style.color = "var(--success)";
    messageBox.innerText = `Your attendance in ${subject} is ${percentage}%. Keep it up! 🎉`;
    triggerConfetti();
  } else {
    status = "Low";
    statusBox.innerText = subject + " — Low ⚠️";
    statusBox.style.color = "var(--danger)";
    let needed = 0, tT = total, tA = attended;
    while ((tA / tT) * 100 < 75) { tA++; tT++; needed++; }
    messageBox.innerText = `In ${subject}, attend next ${needed} classes continuously to reach 75%.`;
  }

  try {
    await addDoc(collection(db, "users", currentUser.uid, "attendanceHistory"), {
      subject, total, attended, percentage, status, createdAt: serverTimestamp()
    });
    await loadHistory();
    document.getElementById("total").value = "";
    document.getElementById("attended").value = "";
    document.getElementById("subject").value = "";
    const custom = document.getElementById("customSubject");
    if (custom) { custom.value = ""; custom.style.display = "none"; }
    showToast('success', 'Saved!', `${subject}: ${percentage}% recorded`);
  } catch (e) { showToast('error', 'Save Error', e.message); }
};

// ===== LOAD HISTORY =====
async function loadHistory() {
  if (!currentUser) return;
  const table = document.getElementById("historyTable");
  if (!table) return;
  table.innerHTML = "";
  let history = [];
  try {
    const q = query(collection(db, "users", currentUser.uid, "attendanceHistory"), orderBy("createdAt", "desc"));
    const snap = await getDocs(q);
    snap.forEach(d => {
      const data = d.data();
      history.push(data);
      const tr = document.createElement('tr');
      const tdSubject = document.createElement('td');
      tdSubject.textContent = data.subject ?? '';
      const tdTotal = document.createElement('td');
      tdTotal.textContent = data.total ?? '';
      const tdAttended = document.createElement('td');
      tdAttended.textContent = data.attended ?? '';
      const tdPct = document.createElement('td');
      tdPct.textContent = `${data.percentage ?? 0}%`;
      const tdStatus = document.createElement('td');
      tdStatus.textContent = data.status ?? '';
      tdStatus.style.color = Number(data.percentage) >= 75 ? 'var(--success)' : 'var(--danger)';
      tdStatus.style.fontWeight = '600';
      tr.append(tdSubject, tdTotal, tdAttended, tdPct, tdStatus);
      table.appendChild(tr);
    });
    lastHistory = history;
    updateChart(history);
    updateDoughnut(history);
    updateSummary(history);
    showSkeleton(false);
  } catch (e) { console.log(e.message); showSkeleton(false); }
}
window.loadHistory = loadHistory;

function showSkeleton(show) {
  const el = document.getElementById('historySkeleton');
  if (el) el.style.display = show ? 'block' : 'none';
}

// ===== CHARTS =====
function updateChart(history) {
  const canvas = document.getElementById("attendanceChart");
  if (!canvas) return;
  const subjects = history.map(r => r.subject);
  const pcts = history.map(r => Number(r.percentage));
  const colors = pcts.map(p => p >= 75 ? 'rgba(16,185,129,0.8)' : 'rgba(239,68,68,0.8)');
  if (attendanceChart) attendanceChart.destroy();
  const textColor = getComputedStyle(document.documentElement).getPropertyValue('--text-secondary').trim() || '#a5a2c8';
  attendanceChart = new Chart(canvas, {
    type: "bar",
    data: { labels: subjects, datasets: [{ label: "Attendance %", data: pcts, backgroundColor: colors, borderRadius: 8, borderSkipped: false }] },
    options: {
      responsive: true, maintainAspectRatio: true,
      plugins: { legend: { labels: { color: textColor } } },
      scales: {
        y: { beginAtZero: true, max: 100, ticks: { color: textColor }, grid: { color: 'rgba(255,255,255,0.05)' } },
        x: { ticks: { color: textColor }, grid: { display: false } }
      }
    }
  });
}

function updateDoughnut(history) {
  const canvas = document.getElementById("doughnutChart");
  if (!canvas) return;
  const safe = history.filter(r => Number(r.percentage) >= 75).length;
  const low = history.length - safe;
  if (doughnutChart) doughnutChart.destroy();
  if (history.length === 0) return;
  const textColor = getComputedStyle(document.documentElement).getPropertyValue('--text-secondary').trim() || '#a5a2c8';
  doughnutChart = new Chart(canvas, {
    type: "doughnut",
    data: { labels: ["Safe (≥75%)", "Low (<75%)"], datasets: [{ data: [safe, low], backgroundColor: ['rgba(16,185,129,0.8)', 'rgba(239,68,68,0.8)'], borderWidth: 0, hoverOffset: 8 }] },
    options: { responsive: true, plugins: { legend: { labels: { color: textColor } }, title: { display: true, text: 'Safe vs Low Subjects', color: textColor } } }
  });
}

// ===== UPDATE SUMMARY WITH ANIMATED COUNTERS =====
function updateSummary(history) {
  const totalBox = document.getElementById("totalSubjects");
  const overallBox = document.getElementById("overallAttendance");
  const safeBox = document.getElementById("safeSubjects");
  const lowBox = document.getElementById("lowSubjects");
  const sugBox = document.getElementById("smartSuggestion");
  if (!totalBox) return;

  let totalClasses = 0, totalAttended = 0, safe = 0, low = 0, lowNames = [];
  history.forEach(r => {
    totalClasses += Number(r.total);
    totalAttended += Number(r.attended);
    if (Number(r.percentage) >= 75) safe++; else { low++; lowNames.push(r.subject); }
  });
  const overall = totalClasses > 0 ? ((totalAttended / totalClasses) * 100).toFixed(2) : 0;

  animateCounter(totalBox, 0, history.length, '');
  animateCounter(overallBox, 0, parseFloat(overall), '%');
  animateCounter(safeBox, 0, safe, '');
  animateCounter(lowBox, 0, low, '');

  if (history.length === 0) {
    sugBox.innerText = "Add subject attendance to get smart suggestion.";
    sugBox.style.color = "var(--text-secondary)";
  } else if (overall >= 75 && low === 0) {
    sugBox.innerText = "🎉 Excellent! Your attendance is safe in all subjects.";
    sugBox.style.color = "var(--success)";
  } else if (overall >= 75 && low > 0) {
    sugBox.innerText = "⚡ Overall safe, but focus on: " + lowNames.join(", ");
    sugBox.style.color = "var(--warning)";
  } else {
    sugBox.innerText = "🚨 Warning! Overall attendance is low. Prioritize: " + lowNames.join(", ");
    sugBox.style.color = "var(--danger)";
  }
}

// ===== ANIMATED COUNTER =====
function animateCounter(el, start, end, suffix) {
  if (!el) return;
  const duration = 800;
  const startTime = performance.now();
  function step(now) {
    const progress = Math.min((now - startTime) / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 3);
    const val = start + (end - start) * eased;
    el.innerText = (Number.isInteger(end) ? Math.round(val) : val.toFixed(2)) + suffix;
    if (progress < 1) requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}

// ===== CLEAR HISTORY =====
window.clearHistory = async function() {
  if (!currentUser) return;
  if (!confirm("Clear all attendance history?")) return;
  try {
    const snap = await getDocs(collection(db, "users", currentUser.uid, "attendanceHistory"));
    const promises = [];
    snap.forEach(d => promises.push(deleteDoc(doc(db, "users", currentUser.uid, "attendanceHistory", d.id))));
    await Promise.all(promises);
    await loadHistory();
    showToast('success', 'Cleared', 'All history removed');
  } catch (e) { showToast('error', 'Error', e.message); }
};

// ===== DOWNLOAD PDF =====
window.downloadPDF = async function() {
  const area = document.getElementById("reportArea");
  if (!area || typeof html2pdf === 'undefined') return;
  const theme = document.documentElement.getAttribute('data-theme') || 'dark';
  const bgColor = theme === 'light' ? '#f0edff' : '#0f0a1e';
  try {
    await html2pdf().set({
      margin: 8, filename: "Attendance_Report.pdf",
      image: { type: "jpeg", quality: 0.98 },
      html2canvas: { scale: 2, useCORS: true, backgroundColor: bgColor },
      jsPDF: { unit: "mm", format: "a4", orientation: "portrait" }
    }).from(area).save();
    showToast('success', 'PDF Downloaded', 'Report saved as Attendance_Report.pdf');
  } catch (e) {
    showToast('error', 'PDF Error', e.message || 'Could not generate PDF');
  }
};

// ===== VOICE INPUT (Web Speech API) =====
window.startVoiceInput = function(targetId) {
  if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
    showToast('warning', 'Not Supported', 'Voice input not supported in this browser');
    return;
  }
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  const recognition = new SpeechRecognition();
  recognition.lang = 'en-US';
  recognition.interimResults = false;

  const btn = document.getElementById(targetId)?.parentElement?.querySelector('.mic-btn');
  if (btn) btn.classList.add('listening');

  recognition.onresult = function(event) {
    const transcript = event.results[0][0].transcript;
    const num = transcript.replace(/[^0-9]/g, '');
    if (num) {
      document.getElementById(targetId).value = num;
      showToast('success', 'Voice Input', `Heard: "${transcript}" → ${num}`);
    } else {
      showToast('warning', 'Voice Input', `Heard: "${transcript}" — no number found`);
    }
    if (btn) btn.classList.remove('listening');
  };
  recognition.onerror = function() {
    showToast('error', 'Voice Error', 'Could not recognize speech');
    if (btn) btn.classList.remove('listening');
  };
  recognition.onend = function() { if (btn) btn.classList.remove('listening'); };
  recognition.start();
  showToast('info', 'Listening...', 'Speak a number now');
};

// ===== CSV IMPORT =====
const dropZone = document.getElementById('csvDropZone');
if (dropZone) {
  dropZone.addEventListener('click', () => document.getElementById('csvFileInput')?.click());
  dropZone.addEventListener('dragover', e => { e.preventDefault(); dropZone.classList.add('drag-over'); });
  dropZone.addEventListener('dragleave', () => dropZone.classList.remove('drag-over'));
  dropZone.addEventListener('drop', e => { e.preventDefault(); dropZone.classList.remove('drag-over'); if (e.dataTransfer.files.length) handleCSVFile(e.dataTransfer.files[0]); });
}

window.handleCSVFile = async function(file) {
  if (!file || !currentUser) return;
  if (!file.name.toLowerCase().endsWith('.csv')) { showToast('warning', 'Invalid File', 'Please upload a .csv file'); return; }
  const text = await file.text();
  const lines = text.trim().split(/\r?\n/).filter(l => l.trim());
  let count = 0;
  for (const line of lines) {
    const parts = line.split(',').map(s => s.trim());
    if (parts.length < 3) continue;
    const [subject, totalStr, attendedStr] = parts;
    if (!subject || !totalStr || !attendedStr) continue;
    const total = Number(totalStr), attended = Number(attendedStr);
    if (!Number.isFinite(total) || !Number.isFinite(attended) || total <= 0 || attended < 0 || attended > total) continue;
    const pctNum = (attended / total) * 100;
    const percentage = pctNum.toFixed(2);
    const status = pctNum >= 75 ? 'Safe' : 'Low';
    try {
      await addDoc(collection(db, "users", currentUser.uid, "attendanceHistory"), {
        subject, total, attended, percentage, status, createdAt: serverTimestamp()
      });
      count++;
    } catch (e) { /* skip */ }
  }
  const fileInput = document.getElementById('csvFileInput');
  if (fileInput) fileInput.value = '';
  await loadHistory();
  showToast('success', 'CSV Imported', `${count} records added from ${file.name}`);
};

// ===== CONFETTI =====
function triggerConfetti() {
  const canvas = document.getElementById('confettiCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  const colors = ['#7c3aed', '#06b6d4', '#10b981', '#f59e0b', '#ef4444', '#ec4899', '#8b5cf6'];
  const particles = [];
  for (let i = 0; i < 120; i++) {
    particles.push({
      x: canvas.width / 2 + (Math.random() - 0.5) * 200,
      y: canvas.height / 2,
      vx: (Math.random() - 0.5) * 12,
      vy: -Math.random() * 14 - 4,
      w: Math.random() * 8 + 4,
      h: Math.random() * 6 + 3,
      color: colors[Math.floor(Math.random() * colors.length)],
      rot: Math.random() * 360,
      rotSpeed: (Math.random() - 0.5) * 10,
      life: 1
    });
  }
  let frame;
  function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    let alive = false;
    particles.forEach(p => {
      if (p.life <= 0) return;
      alive = true;
      p.x += p.vx;
      p.vy += 0.25;
      p.y += p.vy;
      p.rot += p.rotSpeed;
      p.life -= 0.008;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot * Math.PI / 180);
      ctx.globalAlpha = p.life;
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.restore();
    });
    if (alive) frame = requestAnimationFrame(draw);
    else ctx.clearRect(0, 0, canvas.width, canvas.height);
  }
  draw();
}

// ===== PARTICLE BACKGROUND =====
(function initParticles() {
  const canvas = document.getElementById('particleCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  let w, h, particles = [], mouse = { x: null, y: null };
  function resize() { w = canvas.width = window.innerWidth; h = canvas.height = window.innerHeight; }
  resize();
  window.addEventListener('resize', resize);
  document.addEventListener('mousemove', e => { mouse.x = e.clientX; mouse.y = e.clientY; });

  for (let i = 0; i < 60; i++) {
    particles.push({ x: Math.random() * w, y: Math.random() * h, vx: (Math.random() - 0.5) * 0.5, vy: (Math.random() - 0.5) * 0.5, r: Math.random() * 2 + 1 });
  }

  function draw() {
    ctx.clearRect(0, 0, w, h);
    particles.forEach((p, i) => {
      p.x += p.vx; p.y += p.vy;
      if (p.x < 0 || p.x > w) p.vx *= -1;
      if (p.y < 0 || p.y > h) p.vy *= -1;

      // Mouse parallax
      if (mouse.x !== null) {
        const dx = mouse.x - p.x, dy = mouse.y - p.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 150) { p.x -= dx * 0.005; p.y -= dy * 0.005; }
      }

      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(124, 58, 237, 0.3)';
      ctx.fill();

      // Connect nearby particles
      for (let j = i + 1; j < particles.length; j++) {
        const p2 = particles[j];
        const dx = p.x - p2.x, dy = p.y - p2.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 120) {
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p2.x, p2.y);
          ctx.strokeStyle = `rgba(124,58,237,${0.12 * (1 - dist / 120)})`;
          ctx.lineWidth = 0.5;
          ctx.stroke();
        }
      }
    });
    requestAnimationFrame(draw);
  }
  draw();
})();

// ===== KEYBOARD SHORTCUTS =====
document.addEventListener('keydown', function(e) {
  const mod = e.ctrlKey || e.metaKey;
  const key = e.key.toLowerCase();
  if (mod && key === 'enter') { e.preventDefault(); if (window.calculateAttendance) calculateAttendance(); }
  if (mod && key === 'd') { e.preventDefault(); if (window.toggleTheme) toggleTheme(); }
  if (mod && key === 'p') { e.preventDefault(); if (window.downloadPDF) downloadPDF(); }
  if (e.key === 'Escape' && document.getElementById('historyTable')) {
    if (window.clearHistory) clearHistory();
  }
});

// ===== PASSWORD TOGGLE (for auth pages) =====
window.togglePasswordVisibility = function(inputId) {
  const input = document.getElementById(inputId);
  if (!input) return;
  input.type = input.type === 'password' ? 'text' : 'password';
  const btn = input.parentElement.querySelector('.password-toggle');
  if (btn) btn.textContent = input.type === 'password' ? '👁️' : '🙈';
};