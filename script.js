import { auth, db } from "./firebase.js";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  updateProfile
} from "https://www.gstatic.com/firebasejs/12.13.0/firebase-auth.js";
import {
  collection,
  addDoc,
  getDocs,
  deleteDoc,
  doc,
  setDoc,
  getDoc,
  query,
  orderBy,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.13.0/firebase-firestore.js";
import {
  COURSES,
  BRANCHES,
  SEMESTERS,
  GRADE_POINTS,
  calculateAttendanceMetrics,
  computeSGPA,
  getBacklogs,
  loadLocalErpState,
  saveLocalErpState,
  loadPublicNotices
} from "./erp-data.js";
import { askCampusAi, buildContextSummary, generateLocalAiReply } from "./ai-assistant.js";

let attendanceChart = null;
let doughnutChart = null;
let examChart = null;
let currentUser = null;
let isDemoMode = false;
let historyRecords = [];
let erpState = loadLocalErpState("demo");
let activeAssignmentFilter = "All";
let activeNoticeFilter = "All";
let activeTimetableDay = "All";

const SECTION_TITLES = {
  overview: "Dashboard Overview",
  attendance: "Smart Attendance & Calculator",
  ai: "AttendPulse AI Assistant",
  timetable: "Weekly Class Timetable",
  assignments: "Assignments & Submissions",
  exams: "Exams, CGPA & Backlogs",
  services: "Medical Leave, Teacher Approval & Fees",
  profile: "College Notices, ID Card & Settings"
};

// ===== TOAST NOTIFICATION SYSTEM =====
window.showToast = function(type, title, msg, duration = 4000) {
  const container = document.getElementById("toastContainer");
  if (!container) return;
  const icons = { success: "✅", error: "❌", warning: "⚠️", info: "ℹ️" };
  const toast = document.createElement("div");
  toast.className = `toast ${type}`;

  const iconEl = document.createElement("span");
  iconEl.className = "toast-icon";
  iconEl.textContent = icons[type] || "ℹ️";

  const bodyEl = document.createElement("div");
  bodyEl.className = "toast-body";
  const titleEl = document.createElement("div");
  titleEl.className = "toast-title";
  titleEl.textContent = title;
  const msgEl = document.createElement("div");
  msgEl.className = "toast-msg";
  msgEl.textContent = msg;
  bodyEl.append(titleEl, msgEl);

  const closeBtn = document.createElement("button");
  closeBtn.className = "toast-close";
  closeBtn.type = "button";
  closeBtn.textContent = "✕";
  closeBtn.onclick = () => {
    toast.classList.add("removing");
    setTimeout(() => toast.remove(), 300);
  };

  const progressEl = document.createElement("div");
  progressEl.className = "toast-progress";
  progressEl.style.animationDuration = `${duration}ms`;

  toast.append(iconEl, bodyEl, closeBtn, progressEl);
  container.appendChild(toast);
  setTimeout(() => {
    toast.classList.add("removing");
    setTimeout(() => toast.remove(), 300);
  }, duration);
};

// ===== THEME TOGGLE =====
function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  const icon = theme === "dark" ? "☀️" : "🌙";
  const btn = document.getElementById("themeToggle");
  if (btn) btn.textContent = icon;
  const sIcon = document.getElementById("sidebarThemeIcon");
  if (sIcon) sIcon.textContent = icon;
}

window.toggleTheme = function() {
  const current = document.documentElement.getAttribute("data-theme") || "dark";
  const next = current === "dark" ? "light" : "dark";
  localStorage.setItem("theme", next);
  applyTheme(next);
  if (attendanceChart || historyRecords.length) {
    const filtered = getFilteredHistory();
    updateChart(filtered);
    updateDoughnut(filtered);
  }
  if (examChart) updateExamChart();
  showToast("info", "Theme Changed", `Switched to ${next} mode`);
};
applyTheme(localStorage.getItem("theme") || "dark");

// ===== PERSISTENCE HELPERS =====
function getUid() {
  return isDemoMode ? "demo" : (currentUser?.uid || "demo");
}

async function persistErpState() {
  const uid = getUid();
  saveLocalErpState(uid, erpState);
  if (!isDemoMode && currentUser) {
    try {
      await setDoc(doc(db, "users", currentUser.uid, "erp", "state"), erpState);
    } catch {
      // Fallback gracefully to localStorage
    }
  }
}

async function hydrateErpState(user) {
  const uid = isDemoMode ? "demo" : user.uid;
  erpState = loadLocalErpState(uid, user);
  if (!isDemoMode && user) {
    try {
      const snap = await getDoc(doc(db, "users", user.uid, "erp", "state"));
      if (snap.exists()) {
        const remote = snap.data();
        erpState = {
          ...erpState,
          ...remote,
          profile: { ...erpState.profile, ...(remote.profile || {}) }
        };
        saveLocalErpState(uid, erpState);
      }
    } catch {
      // Fallback gracefully
    }
  }
}

// ===== AUTH & PUBLIC FRONT PAGE NOTICES =====
function showFieldError(inputId, msg) {
  const input = document.getElementById(inputId);
  if (!input) return;
  input.classList.add("error-border");
  let err = input.parentElement.querySelector(".field-error");
  if (!err) {
    err = document.createElement("div");
    err.className = "field-error";
    input.parentElement.appendChild(err);
  }
  err.textContent = msg;
  err.classList.add("show");
}

window.registerUser = async function() {
  const name = document.getElementById("regName")?.value.trim();
  const email = document.getElementById("regEmail")?.value.trim();
  const password = document.getElementById("regPassword")?.value;
  let valid = true;
  document.querySelectorAll(".field-error").forEach(e => e.classList.remove("show"));
  document.querySelectorAll(".error-border").forEach(e => e.classList.remove("error-border"));
  if (!name) { showFieldError("regName", "Name is required"); valid = false; }
  if (!email) { showFieldError("regEmail", "Email is required"); valid = false; }
  if (!password || password.length < 6) { showFieldError("regPassword", "Min 6 characters"); valid = false; }
  if (!valid) return;
  try {
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(cred.user, { displayName: name });
    await signOut(auth);
    showToast("success", "Registered!", "Account created. Redirecting to login...");
    setTimeout(() => { window.location.href = "login.html"; }, 1400);
  } catch (e) {
    showToast("error", "Registration Failed", e.message);
  }
};

window.loginUser = async function() {
  const email = document.getElementById("loginEmail")?.value.trim();
  const password = document.getElementById("loginPassword")?.value;
  let valid = true;
  document.querySelectorAll(".field-error").forEach(e => e.classList.remove("show"));
  document.querySelectorAll(".error-border").forEach(e => e.classList.remove("error-border"));
  if (!email) { showFieldError("loginEmail", "Email is required"); valid = false; }
  if (!password) { showFieldError("loginPassword", "Password is required"); valid = false; }
  if (!valid) return;
  try {
    localStorage.removeItem("attendpulse_demo_mode");
    await signInWithEmailAndPassword(auth, email, password);
    window.location.href = "index.html";
  } catch {
    showToast("error", "Login Failed", "Invalid email or password");
  }
};

window.loginDemoMode = function() {
  localStorage.setItem("attendpulse_demo_mode", "1");
  window.location.href = "index.html";
};

window.logoutUser = async function() {
  localStorage.removeItem("attendpulse_demo_mode");
  try {
    await signOut(auth);
  } catch {
    // ignore if demo
  }
  window.location.href = "login.html";
};

window.togglePasswordVisibility = function(inputId) {
  const input = document.getElementById(inputId);
  if (!input) return;
  input.type = input.type === "password" ? "text" : "password";
  const btn = input.parentElement.querySelector(".password-toggle");
  if (btn) btn.textContent = input.type === "password" ? "👁️" : "🙈";
};

function renderLoginFrontNotices() {
  const box = document.getElementById("loginFrontNotices");
  if (!box) return;
  const notices = loadPublicNotices();
  box.innerHTML = "";
  notices.slice(0, 4).forEach(n => {
    const item = document.createElement("div");
    item.className = "list-item-card";
    item.style.alignItems = "flex-start";
    const left = document.createElement("div");
    const title = document.createElement("div");
    title.className = "list-item-title";
    title.textContent = n.title;
    const sub = document.createElement("div");
    sub.className = "list-item-sub";
    sub.textContent = `${n.date} — ${n.body}`;
    left.append(title, sub);
    const badge = document.createElement("span");
    badge.className = "badge badge-info";
    badge.textContent = n.category;
    item.append(left, badge);
    box.appendChild(item);
  });
}

// ===== NOTIFICATIONS CENTER =====
function renderNotifications() {
  const listEl = document.getElementById("notifList");
  const badgeEl = document.getElementById("notifUnreadBadge");
  if (!listEl || !badgeEl) return;

  const notifs = erpState.notifications || [];
  const unread = notifs.filter(n => !n.read).length;

  if (unread > 0) {
    badgeEl.style.display = "flex";
    badgeEl.textContent = unread > 9 ? "9+" : String(unread);
  } else {
    badgeEl.style.display = "none";
  }

  listEl.innerHTML = "";
  if (notifs.length === 0) {
    const empty = document.createElement("p");
    empty.className = "muted-text";
    empty.textContent = "No notifications yet.";
    listEl.appendChild(empty);
    return;
  }

  notifs.slice(0, 12).forEach(n => {
    const item = document.createElement("div");
    item.className = `notif-item ${n.read ? "" : "unread"}`;
    const t = document.createElement("div");
    t.className = "notif-item-title";
    t.textContent = n.title;
    const m = document.createElement("div");
    m.className = "notif-item-msg";
    m.textContent = n.msg;
    const tm = document.createElement("div");
    tm.className = "notif-item-time";
    tm.textContent = `${n.type} • ${n.time}`;
    item.append(t, m, tm);
    listEl.appendChild(item);
  });
}

async function pushNotification(type, title, msg) {
  erpState.notifications = erpState.notifications || [];
  const nowStr = new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
  erpState.notifications.unshift({
    id: "nf-" + Date.now(),
    type,
    title,
    msg,
    time: `Today, ${nowStr}`,
    read: false
  });
  await persistErpState();
  renderNotifications();
}

window.toggleNotifications = function() {
  const dd = document.getElementById("notifDropdown");
  if (!dd) return;
  dd.classList.toggle("open");
};

window.markAllNotificationsRead = async function() {
  (erpState.notifications || []).forEach(n => { n.read = true; });
  await persistErpState();
  renderNotifications();
};

document.addEventListener("click", (e) => {
  const wrapper = document.querySelector(".notif-wrapper");
  const dd = document.getElementById("notifDropdown");
  if (wrapper && dd && !wrapper.contains(e.target)) {
    dd.classList.remove("open");
  }
});

// ===== COURSE, BRANCH & SEMESTER SELECTORS =====
function populateSelectOptions(sel, items, selectedVal) {
  if (!sel) return;
  sel.innerHTML = "";
  items.forEach(val => {
    const opt = document.createElement("option");
    opt.value = val;
    opt.textContent = val;
    if (val === selectedVal) opt.selected = true;
    sel.appendChild(opt);
  });
}

function populateAcademicSelectors() {
  const p = erpState.profile;
  populateSelectOptions(document.getElementById("globalCourseSelect"), COURSES, p.course || "B.Tech");
  populateSelectOptions(document.getElementById("globalBranchSelect"), BRANCHES, p.branch || BRANCHES[0]);
  populateSelectOptions(document.getElementById("globalSemesterSelect"), SEMESTERS, p.selectedSemesterFilter || "All Semesters");

  populateSelectOptions(document.getElementById("profCourse"), COURSES, p.course || "B.Tech");
  populateSelectOptions(document.getElementById("profBranch"), BRANCHES, p.branch || BRANCHES[0]);
  populateSelectOptions(document.getElementById("profSem"), SEMESTERS.slice(1), p.semester || "Semester 5");

  updateAcademicPill();
}

function updateAcademicPill() {
  const p = erpState.profile;
  const pill = document.getElementById("academicContextPill");
  if (pill) {
    const shortBranch = (p.branch || "").match(/\(([^)]+)\)/)?.[1] || p.branch;
    pill.textContent = `${p.course} • ${shortBranch} • ${p.selectedSemesterFilter || "All Semesters"}`;
  }
}

window.handleAcademicSelectionChange = async function() {
  const course = document.getElementById("globalCourseSelect")?.value;
  const branch = document.getElementById("globalBranchSelect")?.value;
  const semFilter = document.getElementById("globalSemesterSelect")?.value;
  if (course) erpState.profile.course = course;
  if (branch) erpState.profile.branch = branch;
  if (semFilter) {
    erpState.profile.selectedSemesterFilter = semFilter;
    if (semFilter !== "All Semesters") {
      const attSem = document.getElementById("attSemester");
      if (attSem) attSem.value = semFilter;
      const exSem = document.getElementById("exSemester");
      if (exSem) exSem.value = semFilter;
    }
  }
  erpState.profile.program = `${erpState.profile.course} ${erpState.profile.branch}`;
  await persistErpState();
  updateAcademicPill();
  renderAllErpModules();
  renderAttendanceFromRecords();
  showToast("info", "View Updated", `${erpState.profile.course} • ${erpState.profile.selectedSemesterFilter}`);
};

function getFilteredHistory() {
  const semFilter = erpState.profile?.selectedSemesterFilter || "All Semesters";
  if (semFilter === "All Semesters") return historyRecords;
  return historyRecords.filter(r => !r.semester || r.semester === semFilter);
}

// ===== NAVIGATION & PORTAL INITIALIZATION =====
window.switchSection = function(sectionId) {
  document.querySelectorAll(".portal-section").forEach(s => s.classList.remove("active"));
  const target = document.getElementById(`section-${sectionId}`);
  if (target) target.classList.add("active");

  document.querySelectorAll(".nav-item").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.section === sectionId);
  });

  const heading = document.getElementById("pageHeading");
  if (heading) heading.textContent = SECTION_TITLES[sectionId] || "AttendPulse";

  toggleSidebar(false);
  if (sectionId === "exams") updateExamChart();
  if (sectionId === "attendance") {
    const filtered = getFilteredHistory();
    updateChart(filtered);
    updateDoughnut(filtered);
  }
};

window.toggleSidebar = function(open) {
  const sb = document.getElementById("sidebar");
  const bd = document.getElementById("sidebarBackdrop");
  if (!sb || !bd) return;
  sb.classList.toggle("open", open);
  bd.classList.toggle("show", open);
};

function updateLiveClock() {
  const el = document.getElementById("liveClockChip");
  if (!el) return;
  const now = new Date();
  el.textContent = "📅 " + now.toLocaleDateString("en-IN", {
    weekday: "short", month: "short", day: "numeric"
  }) + " • " + now.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
}

function initPortalShell() {
  renderLoginFrontNotices();
  if (!document.getElementById("section-overview")) return;

  updateLiveClock();
  setInterval(updateLiveClock, 30000);

  const params = new URLSearchParams(window.location.search);
  if (params.get("demo") === "1") {
    localStorage.setItem("attendpulse_demo_mode", "1");
  }

  if (localStorage.getItem("attendpulse_demo_mode") === "1" || localStorage.getItem("digicampus_demo_mode") === "1") {
    isDemoMode = true;
    currentUser = { uid: "demo", displayName: "Pritam Raj", email: "pritamraj@shobhituniversity.ac.in" };
    bootstrapPortal(currentUser).then(() => {
      const sec = params.get("section");
      if (sec) switchSection(sec);
      const role = params.get("role");
      if (role === "teacher") switchServiceRole("teacher");
    });
    return;
  }

  onAuthStateChanged(auth, async (user) => {
    if (!user) {
      window.location.href = "login.html";
      return;
    }
    isDemoMode = false;
    currentUser = user;
    await bootstrapPortal(user);
  });
}

async function bootstrapPortal(user) {
  await hydrateErpState(user);
  if (!erpState.profile.name && user.displayName) {
    erpState.profile.name = user.displayName;
  }
  populateAcademicSelectors();
  showSkeleton(true);
  await loadHistory();
  renderAllErpModules();
  initAiWelcome();
}

function renderAllErpModules() {
  renderHeaderIdentity();
  renderNotifications();
  renderOverview();
  renderTimetable();
  renderAssignments();
  renderExams();
  renderServices();
  renderProfileAndNotices();
  updateSimulator();
}

function renderHeaderIdentity() {
  const p = erpState.profile;
  const initials = (p.name || "PR")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map(w => w[0].toUpperCase())
    .join("");

  const setTxt = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  };
  setTxt("sidebarAvatar", initials || "ST");
  setTxt("sidebarName", p.name || "Student");
  setTxt("sidebarRoll", p.rollNo || "");
  setTxt("welcomeText", `${p.university} • ${isDemoMode ? "Demo Preview Mode" : p.email}`);
  setTxt("heroSemesterTag", `${p.course} • ${p.branch} • ${p.selectedSemesterFilter || p.semester}`);
  setTxt("heroGreeting", `Welcome back, ${p.name}!`);
}

// ===== ATTENDANCE CALCULATOR & SUBJECT AGGREGATION =====
window.handleSubjectChange = function() {
  const sel = document.getElementById("subject");
  const custom = document.getElementById("customSubject");
  if (sel && custom) {
    custom.style.display = sel.value === "__custom__" ? "block" : "none";
    if (sel.value === "__custom__") custom.focus();
  }
};

function getTargetPct() {
  return Number(erpState.profile?.targetAttendance) || 75;
}

function renderResultDisplay(subject, total, attended) {
  const target = getTargetPct();
  const metrics = calculateAttendanceMetrics(total, attended, target);

  const ring = document.getElementById("percentageRing");
  if (ring) {
    const circumference = 2 * Math.PI * 60;
    const offset = circumference - (circumference * Math.min(metrics.percentage, 100)) / 100;
    ring.style.strokeDashoffset = offset;
  }

  animateCounter(document.getElementById("percentage"), 0, parseFloat(metrics.percentageText), "%");

  const progressBar = document.getElementById("progressBar");
  const statusBox = document.getElementById("status");
  const messageBox = document.getElementById("message");

  if (progressBar) {
    progressBar.style.width = Math.min(metrics.percentage, 100) + "%";
    progressBar.classList.add("animated");
  }

  if (metrics.status === "Safe") {
    statusBox.textContent = `${subject} — Safe ✅`;
    statusBox.style.color = "var(--success)";
    const missText = metrics.classesMissable === Infinity ? "all future" : metrics.classesMissable;
    messageBox.textContent = `Your attendance in ${subject} is ${metrics.percentageText}%. You can miss up to ${missText} class(es) safely! 🎉`;
    triggerConfetti();
  } else {
    statusBox.textContent = `${subject} — Low ⚠️`;
    statusBox.style.color = "var(--danger)";
    const needText = metrics.classesNeeded === Infinity
      ? "Target 100% cannot be reached after an absence."
      : `Attend next ${metrics.classesNeeded} consecutive class(es) to reach ${target}%.`;
    messageBox.textContent = `In ${subject} (${metrics.percentageText}%): ${needText}`;
  }

  return metrics;
}

window.calculateAttendance = async function() {
  if (!currentUser) { showToast("error", "Not Logged In", "Please login first"); return; }
  const semester = document.getElementById("attSemester")?.value || erpState.profile.semester || "Semester 5";
  let subject = document.getElementById("subject")?.value || "";
  if (subject === "__custom__") subject = document.getElementById("customSubject")?.value?.trim() || "";
  const totalRaw = document.getElementById("total")?.value.trim() || "";
  const attendedRaw = document.getElementById("attended")?.value.trim() || "";
  const total = Number(totalRaw);
  const attended = Number(attendedRaw);

  if (!subject) { showToast("warning", "Missing Subject", "Please select or type a subject"); return; }
  if (!totalRaw || !attendedRaw || !Number.isFinite(total) || !Number.isFinite(attended) || total <= 0 || attended < 0 || attended > total) {
    showToast("warning", "Invalid Input", "Check total and attended values");
    return;
  }

  const metrics = renderResultDisplay(subject, total, attended);
  await saveAttendanceRecord({ semester, subject, total, attended, percentage: metrics.percentageText, status: metrics.status });

  document.getElementById("total").value = "";
  document.getElementById("attended").value = "";
  document.getElementById("subject").value = "";
  const custom = document.getElementById("customSubject");
  if (custom) { custom.value = ""; custom.style.display = "none"; }
  showToast("success", "Saved!", `${subject} (${semester}): ${metrics.percentageText}% recorded`);
};

async function saveAttendanceRecord(record) {
  if (isDemoMode) {
    const demoItem = { id: "demo-" + Date.now(), ...record, createdAt: Date.now() };
    erpState.demoAttendanceSeed = [demoItem, ...(erpState.demoAttendanceSeed || [])];
    await persistErpState();
    await loadHistory();
    renderOverview();
    return;
  }
  try {
    await addDoc(collection(db, "users", currentUser.uid, "attendanceHistory"), {
      ...record,
      createdAt: serverTimestamp()
    });
    await loadHistory();
    renderOverview();
  } catch (e) {
    showToast("error", "Save Error", e.message);
  }
}

function renderAttendanceFromRecords() {
  const table = document.getElementById("historyTable");
  if (!table) return;
  table.innerHTML = "";
  const filtered = getFilteredHistory();
  const target = getTargetPct();

  filtered.forEach(data => {
    const tr = document.createElement("tr");
    const tdSubj = document.createElement("td"); tdSubj.textContent = data.subject ?? "";
    const tdSem = document.createElement("td"); tdSem.textContent = (data.semester || "Sem 5").replace("Semester ", "S");
    const tdTot = document.createElement("td"); tdTot.textContent = data.total ?? "";
    const tdAtt = document.createElement("td"); tdAtt.textContent = data.attended ?? "";
    const tdPct = document.createElement("td"); tdPct.textContent = `${data.percentage ?? 0}%`;

    const pctNum = Number(data.percentage) || 0;
    const tdStatus = document.createElement("td");
    tdStatus.textContent = pctNum >= target ? "Safe" : "Low";
    tdStatus.style.color = pctNum >= target ? "var(--success)" : "var(--danger)";
    tdStatus.style.fontWeight = "600";

    const tdAct = document.createElement("td");
    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "btn btn-danger btn-xs";
    delBtn.textContent = "Delete";
    delBtn.onclick = () => deleteHistoryItem(data.id);
    tdAct.appendChild(delBtn);

    tr.append(tdSubj, tdSem, tdTot, tdAtt, tdPct, tdStatus, tdAct);
    table.appendChild(tr);
  });

  renderSubjectQuickTable(filtered);
  updateChart(filtered);
  updateDoughnut(filtered);
  updateSummary(filtered);
  updateSimulator();
  renderOverview();
}

async function loadHistory() {
  if (!currentUser) return;
  let history = [];
  try {
    if (isDemoMode) {
      history = [...(erpState.demoAttendanceSeed || [])];
    } else {
      const q = query(collection(db, "users", currentUser.uid, "attendanceHistory"), orderBy("createdAt", "desc"));
      const snap = await getDocs(q);
      snap.forEach(d => history.push({ id: d.id, ...d.data() }));
    }
    historyRecords = history;
    renderAttendanceFromRecords();
    showSkeleton(false);
  } catch (e) {
    console.error(e.message);
    showSkeleton(false);
  }
}
window.loadHistory = loadHistory;

async function deleteHistoryItem(id) {
  if (!id) return;
  if (isDemoMode) {
    erpState.demoAttendanceSeed = (erpState.demoAttendanceSeed || []).filter(r => r.id !== id);
    await persistErpState();
    await loadHistory();
    showToast("info", "Deleted", "Record removed");
    return;
  }
  try {
    await deleteDoc(doc(db, "users", currentUser.uid, "attendanceHistory", id));
    await loadHistory();
    showToast("info", "Deleted", "Record removed from cloud");
  } catch (e) {
    showToast("error", "Delete Error", e.message);
  }
}

function getAggregatedSubjects(history) {
  const map = new Map();
  for (const r of history) {
    const subj = r.subject || "Unknown";
    if (!map.has(subj)) map.set(subj, { subject: subj, total: 0, attended: 0 });
    const entry = map.get(subj);
    entry.total += Number(r.total) || 0;
    entry.attended += Number(r.attended) || 0;
  }
  const target = getTargetPct();
  return Array.from(map.values()).map(item => ({
    ...item,
    ...calculateAttendanceMetrics(item.total, item.attended, target)
  }));
}

function renderSubjectQuickTable(history) {
  const tbody = document.getElementById("subjectSummaryTable");
  if (!tbody) return;
  tbody.innerHTML = "";
  const subjects = getAggregatedSubjects(history);
  if (subjects.length === 0) {
    const tr = document.createElement("tr");
    const td = document.createElement("td");
    td.colSpan = 6;
    td.textContent = "No subjects logged for selected semester filter.";
    td.style.textAlign = "center";
    tr.appendChild(td);
    tbody.appendChild(tr);
    return;
  }

  const target = getTargetPct();
  subjects.forEach(s => {
    const tr = document.createElement("tr");
    const tdName = document.createElement("td"); tdName.style.fontWeight = "600"; tdName.textContent = s.subject;
    const tdTot = document.createElement("td"); tdTot.textContent = s.total;
    const tdAtt = document.createElement("td"); tdAtt.textContent = s.attended;
    const tdPct = document.createElement("td"); tdPct.textContent = `${s.percentageText}%`; tdPct.style.fontWeight = "700";

    const tdStatus = document.createElement("td");
    const badge = document.createElement("span");
    badge.className = s.status === "Safe" ? "badge badge-success" : "badge badge-danger";
    badge.textContent = s.status === "Safe"
      ? `Safe (Can miss ${s.classesMissable === Infinity ? "∞" : s.classesMissable})`
      : `Low (Need ${s.classesNeeded === Infinity ? "∞" : s.classesNeeded} for ${target}%)`;
    tdStatus.appendChild(badge);

    const tdMark = document.createElement("td");
    tdMark.style.display = "flex";
    tdMark.style.gap = "6px";
    const pBtn = document.createElement("button");
    pBtn.type = "button";
    pBtn.className = "btn btn-success btn-xs";
    pBtn.textContent = "+1 Present";
    pBtn.onclick = () => quickMarkClass(s.subject, true);

    const aBtn = document.createElement("button");
    aBtn.type = "button";
    aBtn.className = "btn btn-danger btn-xs";
    aBtn.textContent = "+1 Absent";
    aBtn.onclick = () => quickMarkClass(s.subject, false);

    tdMark.append(pBtn, aBtn);
    tr.append(tdName, tdTot, tdAtt, tdPct, tdStatus, tdMark);
    tbody.appendChild(tr);
  });
}

async function quickMarkClass(subject, isPresent) {
  const target = getTargetPct();
  const semFilter = erpState.profile?.selectedSemesterFilter;
  const semester = semFilter && semFilter !== "All Semesters" ? semFilter : (erpState.profile.semester || "Semester 5");
  const total = 1;
  const attended = isPresent ? 1 : 0;
  const metrics = calculateAttendanceMetrics(total, attended, target);
  await saveAttendanceRecord({
    semester,
    subject,
    total,
    attended,
    percentage: metrics.percentageText,
    status: metrics.status
  });
  showToast("success", "Class Marked", `${subject}: +1 ${isPresent ? "Present" : "Absent"} recorded`);
}

window.updateSimulator = function() {
  const action = document.getElementById("simAction")?.value || "attend";
  const count = Number(document.getElementById("simCount")?.value || 5);
  const label = document.getElementById("simCountLabel");
  if (label) label.textContent = `${count} class${count > 1 ? "es" : ""}`;

  const filtered = getFilteredHistory();
  const totC = filtered.reduce((s, r) => s + (Number(r.total) || 0), 0);
  const totA = filtered.reduce((s, r) => s + (Number(r.attended) || 0), 0);
  const badge = document.getElementById("simProjectedBadge");
  const textEl = document.getElementById("simResultText");
  if (!badge || !textEl) return;

  if (totC === 0) {
    badge.textContent = "--%";
    textEl.textContent = "Add attendance records to simulate future impact.";
    return;
  }

  const newTotal = totC + count;
  const newAttended = action === "attend" ? totA + count : totA;
  const target = getTargetPct();
  const projected = (newAttended / newTotal) * 100;
  const current = (totA / totC) * 100;

  badge.textContent = `${projected.toFixed(2)}%`;
  badge.className = projected >= target ? "badge badge-success" : "badge badge-danger";
  const verb = action === "attend" ? "attend" : "miss";
  textEl.textContent = `Current (${erpState.profile.selectedSemesterFilter}): ${current.toFixed(2)}% → If you ${verb} next ${count} class(es), becomes ${projected.toFixed(2)}% (${projected >= target ? "Safe" : "Below " + target + "%"}).`;
};

function showSkeleton(show) {
  const el = document.getElementById("historySkeleton");
  if (el) el.style.display = show ? "block" : "none";
}

// ===== CHARTS =====
function getChartTextColor() {
  return getComputedStyle(document.documentElement).getPropertyValue("--text-secondary").trim() || "#b4b0d8";
}

function updateChart(history) {
  const canvas = document.getElementById("attendanceChart");
  if (!canvas || typeof Chart === "undefined") return;
  const subjects = getAggregatedSubjects(history);
  const labels = subjects.map(r => r.subject);
  const pcts = subjects.map(r => Number(r.percentageText));
  const target = getTargetPct();
  const colors = pcts.map(p => (p >= target ? "rgba(16,185,129,0.82)" : "rgba(239,68,68,0.82)"));
  if (attendanceChart) attendanceChart.destroy();
  const textColor = getChartTextColor();
  attendanceChart = new Chart(canvas, {
    type: "bar",
    data: {
      labels,
      datasets: [{ label: "Subject Attendance %", data: pcts, backgroundColor: colors, borderRadius: 8, borderSkipped: false }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: true,
      plugins: { legend: { labels: { color: textColor } } },
      scales: {
        y: { beginAtZero: true, max: 100, ticks: { color: textColor }, grid: { color: "rgba(128,128,128,0.14)" } },
        x: { ticks: { color: textColor }, grid: { display: false } }
      }
    }
  });
}

function updateDoughnut(history) {
  const canvas = document.getElementById("doughnutChart");
  if (!canvas || typeof Chart === "undefined") return;
  const subjects = getAggregatedSubjects(history);
  const target = getTargetPct();
  const safe = subjects.filter(r => r.percentage >= target).length;
  const low = subjects.length - safe;
  if (doughnutChart) doughnutChart.destroy();
  if (subjects.length === 0) return;
  const textColor = getChartTextColor();
  doughnutChart = new Chart(canvas, {
    type: "doughnut",
    data: {
      labels: [`Safe (≥${target}%)`, `Low (<${target}%)`],
      datasets: [{ data: [safe, low], backgroundColor: ["rgba(16,185,129,0.85)", "rgba(239,68,68,0.85)"], borderWidth: 0, hoverOffset: 8 }]
    },
    options: {
      responsive: true,
      plugins: {
        legend: { labels: { color: textColor } },
        title: { display: true, text: "Safe vs Low Subjects", color: textColor }
      }
    }
  });
}

function updateSummary(history) {
  const totalBox = document.getElementById("totalSubjects");
  const overallBox = document.getElementById("overallAttendance");
  const safeBox = document.getElementById("safeSubjects");
  const lowBox = document.getElementById("lowSubjects");
  const sugBox = document.getElementById("smartSuggestion");
  if (!totalBox) return;

  const target = getTargetPct();
  const subjects = getAggregatedSubjects(history);
  let totalClasses = 0, totalAttended = 0, safe = 0, low = 0;
  const lowNames = [];
  subjects.forEach(s => {
    totalClasses += s.total;
    totalAttended += s.attended;
    if (s.percentage >= target) safe++;
    else { low++; lowNames.push(s.subject); }
  });
  const overall = totalClasses > 0 ? Number(((totalAttended / totalClasses) * 100).toFixed(2)) : 0;

  animateCounter(totalBox, 0, history.length, "");
  animateCounter(overallBox, 0, overall, "%");
  animateCounter(safeBox, 0, safe, "");
  animateCounter(lowBox, 0, low, "");

  if (subjects.length === 0) {
    sugBox.textContent = "Add subject attendance to get smart suggestion.";
    sugBox.style.color = "var(--text-secondary)";
  } else if (overall >= target && low === 0) {
    sugBox.textContent = `🎉 Excellent! Safe (≥${target}%) across all ${subjects.length} subjects.`;
    sugBox.style.color = "var(--success)";
  } else if (overall >= target && low > 0) {
    sugBox.textContent = `⚡ Overall safe (${overall}%), but prioritize: ${lowNames.join(", ")}`;
    sugBox.style.color = "var(--warning)";
  } else {
    sugBox.textContent = `🚨 Alert! Overall (${overall}%) is below ${target}%. Focus on: ${lowNames.join(", ")}`;
    sugBox.style.color = "var(--danger)";
  }
}

function animateCounter(el, start, end, suffix) {
  if (!el) return;
  const duration = 600;
  const startTime = performance.now();
  function step(now) {
    const progress = Math.min((now - startTime) / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 3);
    const val = start + (end - start) * eased;
    el.textContent = (Number.isInteger(end) ? Math.round(val) : val.toFixed(2)) + suffix;
    if (progress < 1) requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}

window.clearHistory = async function() {
  if (!currentUser) return;
  if (!confirm("Clear all attendance history?")) return;
  if (isDemoMode) {
    erpState.demoAttendanceSeed = [];
    await persistErpState();
    await loadHistory();
    showToast("success", "Cleared", "All demo history removed");
    return;
  }
  try {
    const snap = await getDocs(collection(db, "users", currentUser.uid, "attendanceHistory"));
    const promises = [];
    snap.forEach(d => promises.push(deleteDoc(doc(db, "users", currentUser.uid, "attendanceHistory", d.id))));
    await Promise.all(promises);
    await loadHistory();
    showToast("success", "Cleared", "All history removed");
  } catch (e) {
    showToast("error", "Error", e.message);
  }
};

window.downloadPDF = async function() {
  const area = document.getElementById("reportArea");
  if (!area || typeof html2pdf === "undefined") return;
  const theme = document.documentElement.getAttribute("data-theme") || "dark";
  const bgColor = theme === "light" ? "#eef2ff" : "#0f0a1e";
  try {
    await html2pdf().set({
      margin: 8,
      filename: "AttendPulse_Report.pdf",
      image: { type: "jpeg", quality: 0.96 },
      html2canvas: { scale: 2, useCORS: true, backgroundColor: bgColor },
      jsPDF: { unit: "mm", format: "a4", orientation: "portrait" }
    }).from(area).save();
    showToast("success", "PDF Downloaded", "Saved as AttendPulse_Report.pdf");
  } catch (e) {
    showToast("error", "PDF Error", e.message || "Could not export PDF");
  }
};

// ===== VOICE INPUT & CSV =====
window.startVoiceInput = function(targetId) {
  if (!("webkitSpeechRecognition" in window) && !("SpeechRecognition" in window)) {
    showToast("warning", "Not Supported", "Voice input not supported in this browser");
    return;
  }
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  const recognition = new SpeechRecognition();
  recognition.lang = "en-US";
  recognition.interimResults = false;
  const btn = document.getElementById(targetId)?.parentElement?.querySelector(".mic-btn");
  if (btn) btn.classList.add("listening");

  recognition.onresult = (event) => {
    const transcript = event.results[0][0].transcript;
    const num = transcript.replace(/[^0-9]/g, "");
    if (num) {
      document.getElementById(targetId).value = num;
      showToast("success", "Voice Input", `Heard: "${transcript}" → ${num}`);
    } else {
      showToast("warning", "Voice Input", `Heard: "${transcript}" — no digits found`);
    }
    if (btn) btn.classList.remove("listening");
  };
  recognition.onerror = () => {
    showToast("error", "Voice Error", "Could not recognize speech");
    if (btn) btn.classList.remove("listening");
  };
  recognition.onend = () => { if (btn) btn.classList.remove("listening"); };
  recognition.start();
  showToast("info", "Listening...", "Speak a number now");
};

document.addEventListener("DOMContentLoaded", () => {
  const dropZone = document.getElementById("csvDropZone");
  if (dropZone) {
    dropZone.addEventListener("click", () => document.getElementById("csvFileInput")?.click());
    dropZone.addEventListener("dragover", e => { e.preventDefault(); dropZone.classList.add("drag-over"); });
    dropZone.addEventListener("dragleave", () => dropZone.classList.remove("drag-over"));
    dropZone.addEventListener("drop", e => {
      e.preventDefault();
      dropZone.classList.remove("drag-over");
      if (e.dataTransfer.files.length) handleCSVFile(e.dataTransfer.files[0]);
    });
  }
});

window.handleCSVFile = async function(file) {
  if (!file || !currentUser) return;
  if (!file.name.toLowerCase().endsWith(".csv")) {
    showToast("warning", "Invalid File", "Please upload a .csv file");
    return;
  }
  const text = await file.text();
  const lines = text.trim().split(/\r?\n/).filter(l => l.trim());
  const target = getTargetPct();
  const semester = document.getElementById("attSemester")?.value || erpState.profile.semester || "Semester 5";
  let count = 0;

  for (const line of lines) {
    const parts = line.split(",").map(s => s.trim());
    if (parts.length < 3) continue;
    const [subject, totalStr, attendedStr] = parts;
    if (!subject || !totalStr || !attendedStr) continue;
    const total = Number(totalStr), attended = Number(attendedStr);
    if (!Number.isFinite(total) || !Number.isFinite(attended) || total <= 0 || attended < 0 || attended > total) continue;

    const pctNum = (attended / total) * 100;
    const rec = { semester, subject, total, attended, percentage: pctNum.toFixed(2), status: pctNum >= target ? "Safe" : "Low" };

    if (isDemoMode) {
      erpState.demoAttendanceSeed.unshift({ id: "csv-" + Date.now() + "-" + count, ...rec });
      count++;
    } else {
      try {
        await addDoc(collection(db, "users", currentUser.uid, "attendanceHistory"), { ...rec, createdAt: serverTimestamp() });
        count++;
      } catch {
        // skip
      }
    }
  }
  if (isDemoMode) await persistErpState();
  const fileInput = document.getElementById("csvFileInput");
  if (fileInput) fileInput.value = "";
  await loadHistory();
  showToast("success", "CSV Imported", `${count} records added from ${file.name}`);
};

// ===== OVERVIEW FRONT PAGE =====
function renderOverview() {
  const ctx = buildContextSummary(erpState, historyRecords);
  const setTxt = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  };
  setTxt("kpiAttendance", `${ctx.overall}%`);
  setTxt("kpiAttendanceMeta", `${ctx.semesterFilter} • Target ${ctx.target}%`);
  setTxt("kpiCgpaLabel", ctx.semesterFilter === "All Semesters" ? "Cumulative CGPA" : `${ctx.semesterFilter} SGPA`);
  setTxt("kpiSgpa", ctx.sgpa.toFixed(2));
  setTxt("kpiCreditsMeta", `CGPA: ${ctx.cgpa.toFixed(2)} • ${ctx.totalCredits} Cr`);
  setTxt("kpiBacklogs", ctx.backlogs.length);
  setTxt("kpiBacklogsMeta", ctx.backlogs.length > 0 ? "Re-appear required" : "All subjects clear");
  setTxt("navBacklogCount", ctx.allBacklogs.length);
  setTxt("navPendingCount", ctx.pendingAsg.length);
  setTxt("navLeaveApprovalCount", ctx.pendingLeaves.length);

  const dueSum = ctx.dueFees.reduce((s, f) => s + (Number(f.amount) || 0), 0);
  setTxt("kpiFees", `₹${dueSum.toLocaleString("en-IN")}`);
  setTxt("kpiFeesMeta", `${ctx.pendingLeaves.length} pending leave approval`);
  setTxt("todayDayLabel", ctx.today);

  // Front Page Live College Notice Ticker
  const latestNotice = (erpState.notices || [])[0];
  setTxt(
    "frontNoticeTickerText",
    latestNotice ? `[${latestNotice.category} • ${latestNotice.date}] ${latestNotice.title} — ${latestNotice.body}` : "No college notices posted."
  );

  // Today's Schedule
  const schedBox = document.getElementById("overviewTodaySchedule");
  if (schedBox) {
    schedBox.innerHTML = "";
    const todaySlots = (erpState.timetable || []).filter(t => t.day === ctx.today);
    if (todaySlots.length === 0) {
      const empty = document.createElement("div");
      empty.className = "list-item-card";
      empty.textContent = `No classes scheduled for ${ctx.today}.`;
      schedBox.appendChild(empty);
    } else {
      todaySlots.forEach(s => {
        const card = document.createElement("div");
        card.className = "list-item-card";
        const left = document.createElement("div");
        const title = document.createElement("div");
        title.className = "list-item-title";
        title.textContent = `${s.subject} (${s.type})`;
        const sub = document.createElement("div");
        sub.className = "list-item-sub";
        sub.textContent = `${s.time} • ${s.room} • ${s.faculty}`;
        left.append(title, sub);
        const badge = document.createElement("span");
        badge.className = "badge badge-info";
        badge.textContent = s.type;
        card.append(left, badge);
        schedBox.appendChild(card);
      });
    }
  }

  // AI Smart Pulse
  const insightEl = document.getElementById("overviewAiInsight");
  if (insightEl) {
    insightEl.textContent = generateLocalAiReply("attendance summary", erpState, historyRecords).replace(/\*\*/g, "");
  }

  // Front Page Notices List
  const notBox = document.getElementById("overviewNotices");
  if (notBox) {
    notBox.innerHTML = "";
    (erpState.notices || []).slice(0, 3).forEach(n => {
      const card = document.createElement("div");
      card.className = "list-item-card";
      card.style.alignItems = "flex-start";
      const left = document.createElement("div");
      const title = document.createElement("div");
      title.className = "list-item-title";
      title.textContent = n.title;
      const sub = document.createElement("div");
      sub.className = "list-item-sub";
      sub.textContent = `${n.date} — ${n.body}`;
      left.append(title, sub);
      const b = document.createElement("span");
      b.className = "badge badge-info";
      b.textContent = n.category;
      card.append(left, b);
      notBox.appendChild(card);
    });
  }

  // Front Page Backlog & Leave Summary
  const backBox = document.getElementById("overviewBacklogSummary");
  if (backBox) {
    backBox.innerHTML = "";
    if (ctx.backlogs.length === 0) {
      const okCard = document.createElement("div");
      okCard.className = "list-item-card";
      okCard.textContent = `✅ Zero backlogs in ${ctx.semesterFilter}!`;
      backBox.appendChild(okCard);
    } else {
      ctx.backlogs.forEach(b => {
        const card = document.createElement("div");
        card.className = "list-item-card";
        const left = document.createElement("div");
        const title = document.createElement("div");
        title.className = "list-item-title";
        title.textContent = `${b.semester} — ${b.code}: ${b.subject}`;
        const sub = document.createElement("div");
        sub.className = "list-item-sub";
        sub.textContent = b.backReason || "Grade F — Carry-over / Back paper";
        left.append(title, sub);
        const badge = document.createElement("span");
        badge.className = "badge badge-danger";
        badge.textContent = "BACKLOG (F)";
        card.append(left, badge);
        backBox.appendChild(card);
      });
    }
  }
}

// ===== ATTENDPULSE AI ASSISTANT =====
function appendChatMessage(role, text, metaLabel) {
  const feed = document.getElementById("aiChatFeed");
  if (!feed) return;
  const wrap = document.createElement("div");
  wrap.className = `chat-msg ${role}`;

  if (metaLabel) {
    const meta = document.createElement("div");
    meta.className = "chat-meta";
    meta.textContent = metaLabel;
    wrap.appendChild(meta);
  }

  const body = document.createElement("div");
  const parts = String(text).split(/(\*\*[^*]+\*\*|\*[^*\n]+\*)/g);
  parts.forEach(part => {
    if (part.startsWith("**") && part.endsWith("**")) {
      const strong = document.createElement("strong");
      strong.textContent = part.slice(2, -2);
      body.appendChild(strong);
    } else if (part.startsWith("*") && part.endsWith("*") && part.length > 2) {
      const em = document.createElement("em");
      em.textContent = part.slice(1, -1);
      body.appendChild(em);
    } else {
      body.appendChild(document.createTextNode(part));
    }
  });
  wrap.appendChild(body);
  feed.appendChild(wrap);
  feed.scrollTop = feed.scrollHeight;
}

function initAiWelcome() {
  const feed = document.getElementById("aiChatFeed");
  if (!feed) return;
  feed.innerHTML = "";
  const badge = document.getElementById("aiModeBadge");
  const hasKey = Boolean(erpState.profile?.geminiApiKey?.trim());
  if (badge) badge.textContent = hasKey ? "Gemini Live AI Ready" : "AttendPulse AI (Local)";

  const welcome = generateLocalAiReply("summary", erpState, historyRecords);
  appendChatMessage("bot", welcome, "AttendPulse AI");
}

window.handleAiSubmit = async function() {
  const input = document.getElementById("aiUserInput");
  if (!input) return;
  const prompt = input.value.trim();
  if (!prompt) return;
  input.value = "";

  appendChatMessage("user", prompt, erpState.profile?.name || "You");
  const res = await askCampusAi(prompt, erpState, historyRecords);
  const badge = document.getElementById("aiModeBadge");
  if (badge) badge.textContent = res.mode;
  appendChatMessage("bot", res.text, res.mode);
};

window.sendQuickAiPrompt = function(prompt) {
  const input = document.getElementById("aiUserInput");
  if (!input) return;
  input.value = prompt;
  handleAiSubmit();
};

window.clearAiChat = function() {
  initAiWelcome();
};

window.startAiVoice = function() {
  if (!("webkitSpeechRecognition" in window) && !("SpeechRecognition" in window)) {
    showToast("warning", "Not Supported", "Voice input not supported in this browser");
    return;
  }
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  const recognition = new SpeechRecognition();
  recognition.lang = "en-US";
  recognition.onresult = (event) => {
    const transcript = event.results[0][0].transcript;
    const input = document.getElementById("aiUserInput");
    if (input) {
      input.value = transcript;
      handleAiSubmit();
    }
  };
  recognition.onerror = () => showToast("error", "Voice Error", "Could not recognize speech");
  recognition.start();
  showToast("info", "Listening...", "Ask AttendPulse AI");
};

// ===== TIMETABLE =====
function renderTimetable() {
  const days = ["All", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const today = new Date().toLocaleDateString("en-US", { weekday: "long" });
  const tabBar = document.getElementById("timetableDayTabs");
  if (tabBar) {
    tabBar.innerHTML = "";
    days.forEach(d => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `prompt-chip ${activeTimetableDay === d ? "active" : ""}`;
      btn.textContent = d === today ? `${d} (Today)` : d;
      btn.onclick = () => { activeTimetableDay = d; renderTimetable(); };
      tabBar.appendChild(btn);
    });
  }

  const grid = document.getElementById("timetableGrid");
  if (!grid) return;
  grid.innerHTML = "";

  const displayDays = activeTimetableDay === "All" ? days.slice(1) : [activeTimetableDay];
  displayDays.forEach(day => {
    const slots = (erpState.timetable || []).filter(t => t.day === day);
    const card = document.createElement("div");
    card.className = `day-card ${day === today ? "today" : ""}`;

    const header = document.createElement("div");
    header.className = "day-card-title";
    const spanDay = document.createElement("span");
    spanDay.textContent = day;
    header.appendChild(spanDay);
    if (day === today) {
      const b = document.createElement("span");
      b.className = "badge badge-info";
      b.textContent = "TODAY";
      header.appendChild(b);
    }
    card.appendChild(header);

    if (slots.length === 0) {
      const p = document.createElement("p");
      p.className = "muted-text";
      p.textContent = "No classes scheduled.";
      card.appendChild(p);
    } else {
      slots.forEach(s => {
        const slot = document.createElement("div");
        slot.className = "slot-item";
        const strong = document.createElement("strong");
        strong.textContent = `${s.time} — ${s.subject}`;
        const meta = document.createElement("div");
        meta.className = "muted-text";
        meta.textContent = `${s.type} • ${s.room} • ${s.faculty}`;
        slot.append(strong, meta);
        card.appendChild(slot);
      });
    }
    grid.appendChild(card);
  });
}

window.addTimetableSlot = async function() {
  const day = document.getElementById("ttDay").value;
  const time = document.getElementById("ttTime").value.trim();
  const subject = document.getElementById("ttSubject").value.trim();
  const faculty = document.getElementById("ttFaculty").value.trim();
  const room = document.getElementById("ttRoom").value.trim();
  const type = document.getElementById("ttType").value;
  if (!time || !subject || !faculty || !room) return;

  erpState.timetable.push({ day, time, subject, faculty, room, type });
  await persistErpState();
  renderTimetable();
  renderOverview();
  document.getElementById("ttTime").value = "";
  document.getElementById("ttSubject").value = "";
  document.getElementById("ttFaculty").value = "";
  document.getElementById("ttRoom").value = "";
  showToast("success", "Timetable Updated", `${subject} added to ${day}`);
};

// ===== ASSIGNMENTS =====
window.filterAssignments = function(status, btn) {
  activeAssignmentFilter = status;
  btn?.parentElement?.querySelectorAll(".prompt-chip").forEach(c => c.classList.remove("active"));
  btn?.classList.add("active");
  renderAssignments();
};

function renderAssignments() {
  const tbody = document.getElementById("assignmentsTable");
  if (!tbody) return;
  tbody.innerHTML = "";
  const list = (erpState.assignments || []).filter(a => activeAssignmentFilter === "All" || a.status === activeAssignmentFilter);

  list.forEach(a => {
    const tr = document.createElement("tr");
    const tdSubj = document.createElement("td"); tdSubj.textContent = a.subject;
    const tdTitle = document.createElement("td"); tdTitle.textContent = a.title;
    const tdDue = document.createElement("td"); tdDue.textContent = a.dueDate;

    const tdPri = document.createElement("td");
    const priB = document.createElement("span");
    priB.className = `badge ${a.priority === "High" ? "badge-danger" : (a.priority === "Medium" ? "badge-warning" : "badge-info")}`;
    priB.textContent = a.priority;
    tdPri.appendChild(priB);

    const tdStat = document.createElement("td");
    const statB = document.createElement("span");
    statB.className = `badge ${a.status === "Pending" ? "badge-warning" : "badge-success"}`;
    statB.textContent = a.status;
    tdStat.appendChild(statB);

    const tdAct = document.createElement("td");
    tdAct.style.display = "flex";
    tdAct.style.gap = "6px";
    if (a.status === "Pending") {
      const subBtn = document.createElement("button");
      subBtn.type = "button";
      subBtn.className = "btn btn-success btn-xs";
      subBtn.textContent = "Mark Submitted";
      subBtn.onclick = async () => {
        a.status = "Submitted";
        await persistErpState();
        renderAssignments();
        renderOverview();
        showToast("success", "Submitted", `${a.title} marked submitted`);
      };
      tdAct.appendChild(subBtn);
    }
    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "btn btn-danger btn-xs";
    delBtn.textContent = "Delete";
    delBtn.onclick = async () => {
      erpState.assignments = erpState.assignments.filter(x => x.id !== a.id);
      await persistErpState();
      renderAssignments();
      renderOverview();
    };
    tdAct.appendChild(delBtn);

    tr.append(tdSubj, tdTitle, tdDue, tdPri, tdStat, tdAct);
    tbody.appendChild(tr);
  });
}

window.addAssignment = async function() {
  const subject = document.getElementById("asgSubject").value.trim();
  const title = document.getElementById("asgTitle").value.trim();
  const dueDate = document.getElementById("asgDue").value;
  const priority = document.getElementById("asgPriority").value;
  if (!subject || !title || !dueDate) return;

  erpState.assignments.unshift({
    id: "asg-" + Date.now(),
    semester: erpState.profile.semester || "Semester 5",
    subject,
    title,
    dueDate,
    priority,
    status: "Pending"
  });
  await persistErpState();
  renderAssignments();
  renderOverview();
  document.getElementById("asgSubject").value = "";
  document.getElementById("asgTitle").value = "";
  showToast("success", "Assignment Added", `${subject}: ${title}`);
};

// ===== EXAMS, SGPA/CGPA & BACKLOGS =====
function renderExams() {
  const semFilter = erpState.profile?.selectedSemesterFilter || "All Semesters";
  const allExams = erpState.exams || [];
  const filtered = semFilter === "All Semesters"
    ? allExams
    : allExams.filter(e => (e.semester || "Semester 5") === semFilter);

  const semStats = computeSGPA(allExams, semFilter);
  const allStats = computeSGPA(allExams, "All Semesters");
  const backlogs = getBacklogs(allExams, semFilter);

  const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  setTxt("examSemLabel", semFilter === "All Semesters" ? "All Semesters SGPA" : `${semFilter} SGPA`);
  setTxt("examSgpaValue", semStats.sgpa.toFixed(2));
  setTxt("examCgpaValue", allStats.sgpa.toFixed(2));
  setTxt("examCreditsValue", semStats.totalCredits);
  setTxt("examPctMeta", `Estimated Score: ${Math.max(0, (semStats.sgpa - 0.5) * 10).toFixed(1)}%`);
  setTxt("examBacklogCount", backlogs.length);
  setTxt("backlogBannerBadge", `${backlogs.length} Active Backlog${backlogs.length === 1 ? "" : "s"}`);
  setTxt("examFilterBadge", semFilter);

  // Backlogs Table
  const bTbody = document.getElementById("backlogsTable");
  if (bTbody) {
    bTbody.innerHTML = "";
    if (backlogs.length === 0) {
      const tr = document.createElement("tr");
      const td = document.createElement("td");
      td.colSpan = 7;
      td.style.textAlign = "center";
      td.textContent = `🎉 Zero active backlogs in ${semFilter}!`;
      tr.appendChild(td);
      bTbody.appendChild(tr);
    } else {
      backlogs.forEach(b => {
        const tr = document.createElement("tr");
        const totalM = (Number(b.internal) || 0) + (Number(b.external) || 0);
        const tdSem = document.createElement("td"); tdSem.textContent = b.semester || "Semester 5";
        const tdCode = document.createElement("td"); tdCode.textContent = b.code;
        const tdSubj = document.createElement("td"); tdSubj.style.fontWeight = "600"; tdSubj.textContent = b.subject;
        const tdMarks = document.createElement("td"); tdMarks.textContent = `${totalM}/100`;
        const tdGrade = document.createElement("td");
        const gBadge = document.createElement("span");
        gBadge.className = "badge badge-danger";
        gBadge.textContent = b.grade;
        tdGrade.appendChild(gBadge);
        const tdReason = document.createElement("td"); tdReason.textContent = b.backReason || "Below passing criteria";
        const tdAct = document.createElement("td");
        const clrBtn = document.createElement("button");
        clrBtn.type = "button";
        clrBtn.className = "btn btn-success btn-xs";
        clrBtn.textContent = "Clear Back (Pass)";
        clrBtn.onclick = async () => {
          b.grade = "B";
          b.internal = Math.max(Number(b.internal) || 0, 22);
          b.external = Math.max(Number(b.external) || 0, 38);
          b.backReason = "";
          await persistErpState();
          await pushNotification("Backlog", `Backlog Cleared: ${b.subject}`, `${b.code} (${b.semester}) updated to Grade B.`);
          renderExams();
          renderOverview();
          showToast("success", "Backlog Cleared!", `${b.subject} updated to Pass (Grade B)`);
        };
        tdAct.appendChild(clrBtn);
        tr.append(tdSem, tdCode, tdSubj, tdMarks, tdGrade, tdReason, tdAct);
        bTbody.appendChild(tr);
      });
    }
  }

  // Full Marks & Grade Table
  const tbody = document.getElementById("examsTable");
  if (tbody) {
    tbody.innerHTML = "";
    filtered.forEach(ex => {
      const tr = document.createElement("tr");
      const totalM = (Number(ex.internal) || 0) + (Number(ex.external) || 0);
      const tdSem = document.createElement("td"); tdSem.textContent = (ex.semester || "Semester 5").replace("Semester ", "S");
      const tdCode = document.createElement("td"); tdCode.textContent = ex.code;
      const tdSubj = document.createElement("td"); tdSubj.textContent = ex.subject;
      const tdCr = document.createElement("td"); tdCr.textContent = ex.credits;
      const tdMarks = document.createElement("td"); tdMarks.textContent = `${totalM}/100`;

      const tdGrade = document.createElement("td");
      const sel = document.createElement("select");
      sel.style.padding = "5px 8px";
      sel.style.fontSize = "0.8rem";
      Object.keys(GRADE_POINTS).forEach(g => {
        const opt = document.createElement("option");
        opt.value = g;
        opt.textContent = g === "F" ? "F (Back)" : g;
        if (ex.grade === g) opt.selected = true;
        sel.appendChild(opt);
      });
      sel.onchange = async () => {
        ex.grade = sel.value;
        if (sel.value === "F") {
          ex.backReason = ex.backReason || "Marked Back / Re-appear";
          await pushNotification("Backlog", `Backlog Alert: ${ex.subject}`, `${ex.code} (${ex.semester}) marked Grade F.`);
        } else {
          ex.backReason = "";
        }
        await persistErpState();
        renderExams();
        renderOverview();
      };
      tdGrade.appendChild(sel);

      const tdAct = document.createElement("td");
      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "btn btn-danger btn-xs";
      delBtn.textContent = "Remove";
      delBtn.onclick = async () => {
        erpState.exams = erpState.exams.filter(x => x.id !== ex.id);
        await persistErpState();
        renderExams();
        renderOverview();
      };
      tdAct.appendChild(delBtn);

      tr.append(tdSem, tdCode, tdSubj, tdCr, tdMarks, tdGrade, tdAct);
      tbody.appendChild(tr);
    });
  }

  updateExamChart();
}

window.addExamCourse = async function() {
  const semester = document.getElementById("exSemester").value;
  const code = document.getElementById("exCode").value.trim();
  const subject = document.getElementById("exSubject").value.trim();
  const credits = Number(document.getElementById("exCredits").value) || 3;
  const grade = document.getElementById("exGrade").value;
  if (!code || !subject) return;

  const isBack = grade === "F";
  erpState.exams.push({
    id: "ex-" + Date.now(),
    semester,
    code,
    subject,
    credits,
    internal: isBack ? 12 : 26,
    external: isBack ? 19 : 58,
    grade,
    backReason: isBack ? "Theory Back — Re-appear Required" : ""
  });
  await persistErpState();
  if (isBack) {
    await pushNotification("Backlog", `New Backlog Added: ${subject}`, `${code} in ${semester} marked Grade F.`);
  }
  renderExams();
  renderOverview();
  document.getElementById("exCode").value = "";
  document.getElementById("exSubject").value = "";
  showToast("success", "Course Added", `${code} (${grade}) added to ${semester}`);
};

function updateExamChart() {
  const canvas = document.getElementById("examChart");
  if (!canvas || typeof Chart === "undefined") return;
  const semFilter = erpState.profile?.selectedSemesterFilter || "All Semesters";
  const exams = semFilter === "All Semesters"
    ? (erpState.exams || [])
    : (erpState.exams || []).filter(e => (e.semester || "Semester 5") === semFilter);

  if (examChart) examChart.destroy();
  const textColor = getChartTextColor();
  examChart = new Chart(canvas, {
    type: "bar",
    data: {
      labels: exams.map(e => e.subject),
      datasets: [{
        label: "Grade Points (0 = Back)",
        data: exams.map(e => GRADE_POINTS[e.grade] ?? 0),
        backgroundColor: exams.map(e => (e.grade === "F" ? "rgba(239, 68, 68, 0.85)" : "rgba(124, 58, 237, 0.82)")),
        borderRadius: 8
      }]
    },
    options: {
      responsive: true,
      plugins: { legend: { labels: { color: textColor } } },
      scales: {
        y: { beginAtZero: true, max: 10, ticks: { color: textColor }, grid: { color: "rgba(128,128,128,0.14)" } },
        x: { ticks: { color: textColor }, grid: { display: false } }
      }
    }
  });
}

// ===== MEDICAL LEAVE, TEACHER APPROVAL & FEES =====
window.switchServiceRole = function(role) {
  const studentView = document.getElementById("studentServicesView");
  const teacherView = document.getElementById("teacherApprovalView");
  const sBtn = document.getElementById("tabStudentServicesBtn");
  const tBtn = document.getElementById("tabTeacherApprovalBtn");
  if (!studentView || !teacherView) return;

  const isTeacher = role === "teacher";
  studentView.style.display = isTeacher ? "none" : "grid";
  teacherView.style.display = isTeacher ? "block" : "none";
  sBtn?.classList.toggle("active", !isTeacher);
  tBtn?.classList.toggle("active", isTeacher);
  if (isTeacher) renderTeacherApprovals();
};

function renderServices() {
  const pendingCount = (erpState.leaveRequests || []).filter(l => l.status === "Pending Teacher Approval").length;
  const pSpan = document.getElementById("teacherPendingCount");
  if (pSpan) pSpan.textContent = String(pendingCount);
  const fTag = document.getElementById("teacherFacultyTag");
  if (fTag) fTag.textContent = `Reviewer: ${erpState.profile?.mentor || "Nimra Mirza"}`;

  // Fees Table
  const tbody = document.getElementById("feesTable");
  if (tbody) {
    tbody.innerHTML = "";
    (erpState.fees || []).forEach(f => {
      const tr = document.createElement("tr");
      const tdTitle = document.createElement("td"); tdTitle.textContent = f.title;
      const tdDue = document.createElement("td"); tdDue.textContent = f.dueDate;
      const tdAmt = document.createElement("td"); tdAmt.textContent = `₹${Number(f.amount).toLocaleString("en-IN")}`;
      const tdStat = document.createElement("td");
      const b = document.createElement("span");
      b.className = `badge ${f.status === "Paid" ? "badge-success" : "badge-warning"}`;
      b.textContent = f.status;
      tdStat.appendChild(b);

      const tdAct = document.createElement("td");
      const btn = document.createElement("button");
      btn.type = "button";
      if (f.status === "Due") {
        btn.className = "btn btn-primary btn-xs";
        btn.textContent = "Pay Now";
        btn.onclick = async () => {
          f.status = "Paid";
          f.txnId = "TXN" + Math.floor(10000000 + Math.random() * 89999999);
          await persistErpState();
          await pushNotification("Fee", "Fee Payment Successful", `${f.title} cleared (Receipt: ${f.txnId}).`);
          renderServices();
          renderOverview();
          showToast("success", "Fee Paid!", `${f.title} cleared (Receipt: ${f.txnId})`);
        };
      } else {
        btn.className = "btn btn-outline btn-xs";
        btn.textContent = "Receipt";
        btn.onclick = () => showToast("info", "Fee Receipt", `${f.title} — Paid ₹${Number(f.amount).toLocaleString("en-IN")} | Txn: ${f.txnId || "VERIFIED"}`);
      }
      tdAct.appendChild(btn);
      tr.append(tdTitle, tdDue, tdAmt, tdStat, tdAct);
      tbody.appendChild(tr);
    });
  }

  // Student Leave Requests List
  const lvList = document.getElementById("leaveRequestsList");
  if (lvList) {
    lvList.innerHTML = "";
    (erpState.leaveRequests || []).forEach(lv => {
      const card = document.createElement("div");
      card.className = "list-item-card";
      card.style.alignItems = "flex-start";
      const left = document.createElement("div");
      const title = document.createElement("div");
      title.className = "list-item-title";
      title.textContent = `${lv.type} (${lv.fromDate} → ${lv.toDate})`;
      const sub = document.createElement("div");
      sub.className = "list-item-sub";
      sub.textContent = `${lv.reason}${lv.medicalDoc ? ` • Doc: ${lv.medicalDoc}` : ""}`;
      left.append(title, sub);
      if (lv.teacherRemark) {
        const rem = document.createElement("div");
        rem.className = "list-item-sub";
        rem.style.color = "var(--accent-secondary)";
        rem.textContent = `Teacher Remark (${lv.reviewedBy || "Faculty"}): ${lv.teacherRemark}`;
        left.appendChild(rem);
      }
      const badge = document.createElement("span");
      badge.className = `badge ${lv.status.includes("Approved") ? "badge-success" : (lv.status.includes("Rejected") ? "badge-danger" : "badge-warning")}`;
      badge.textContent = lv.status;
      card.append(left, badge);
      lvList.appendChild(card);
    });
  }

  renderTeacherApprovals();
}

function renderTeacherApprovals() {
  const container = document.getElementById("teacherApprovalList");
  if (!container) return;
  container.innerHTML = "";
  const list = erpState.leaveRequests || [];
  if (list.length === 0) {
    const p = document.createElement("p");
    p.className = "muted-text";
    p.textContent = "No leave requests submitted.";
    container.appendChild(p);
    return;
  }

  list.forEach(lv => {
    const card = document.createElement("div");
    card.className = "approval-card";

    const top = document.createElement("div");
    top.className = "card-header-row";
    top.style.marginBottom = "0";
    const info = document.createElement("div");
    const h = document.createElement("div");
    h.className = "list-item-title";
    h.textContent = `${lv.studentName || erpState.profile.name} (${lv.rollNo || erpState.profile.rollNo}) — ${lv.type}`;
    const meta = document.createElement("div");
    meta.className = "list-item-sub";
    meta.textContent = `${lv.course || erpState.profile.course} • ${lv.branch || erpState.profile.branch} • ${lv.semester || erpState.profile.semester}`;
    info.append(h, meta);

    const statusBadge = document.createElement("span");
    statusBadge.className = `badge ${lv.status.includes("Approved") ? "badge-success" : (lv.status.includes("Rejected") ? "badge-danger" : "badge-warning")}`;
    statusBadge.textContent = lv.status;
    top.append(info, statusBadge);

    const details = document.createElement("div");
    details.className = "list-item-sub";
    details.style.color = "var(--text-primary)";
    details.textContent = `Dates: ${lv.fromDate} to ${lv.toDate} | Reason: ${lv.reason}${lv.medicalDoc ? ` | Attachment: ${lv.medicalDoc}` : ""}`;

    card.append(top, details);

    if (lv.status === "Pending Teacher Approval") {
      const actions = document.createElement("div");
      actions.className = "approval-actions";

      const remarkInput = document.createElement("input");
      remarkInput.type = "text";
      remarkInput.placeholder = "Teacher remark (e.g. Medical certificate verified)...";

      const appBtn = document.createElement("button");
      appBtn.type = "button";
      appBtn.className = "btn btn-success btn-sm";
      appBtn.style.width = "auto";
      appBtn.textContent = "✅ Approve";
      appBtn.onclick = () => handleTeacherDecision(lv, true, remarkInput.value.trim());

      const rejBtn = document.createElement("button");
      rejBtn.type = "button";
      rejBtn.className = "btn btn-danger btn-sm";
      rejBtn.style.width = "auto";
      rejBtn.textContent = "❌ Reject";
      rejBtn.onclick = () => handleTeacherDecision(lv, false, remarkInput.value.trim());

      actions.append(remarkInput, appBtn, rejBtn);
      card.appendChild(actions);
    } else if (lv.teacherRemark) {
      const rem = document.createElement("div");
      rem.className = "list-item-sub";
      rem.textContent = `Reviewed by ${lv.reviewedBy || "Faculty"}: ${lv.teacherRemark}`;
      card.appendChild(rem);
    }

    container.appendChild(card);
  });
}

async function handleTeacherDecision(lv, approved, remark) {
  const reviewer = erpState.profile?.mentor || "Nimra Mirza";
  lv.status = approved ? "Approved by Teacher" : "Rejected by Teacher";
  lv.reviewedBy = reviewer;
  lv.teacherRemark = remark || (approved ? "Medical/OD proof verified and approved." : "Insufficient supporting document.");
  await persistErpState();
  await pushNotification(
    "Leave",
    `${lv.type} ${approved ? "Approved" : "Rejected"}`,
    `${lv.fromDate} to ${lv.toDate} — ${lv.status} by ${reviewer}.`
  );
  renderServices();
  renderOverview();
  showToast(approved ? "success" : "warning", `Leave ${approved ? "Approved" : "Rejected"}`, `${lv.type} updated by ${reviewer}`);
}

window.submitLeaveRequest = async function() {
  const type = document.getElementById("leaveType").value;
  const fromDate = document.getElementById("leaveFrom").value;
  const toDate = document.getElementById("leaveTo").value;
  const medicalDoc = document.getElementById("leaveDoc")?.value.trim() || "";
  const reason = document.getElementById("leaveReason").value.trim();
  if (!fromDate || !toDate || !reason) return;

  const p = erpState.profile;
  erpState.leaveRequests.unshift({
    id: "lv-" + Date.now(),
    studentName: p.name,
    rollNo: p.rollNo,
    course: p.course,
    branch: p.branch,
    semester: p.semester,
    type,
    fromDate,
    toDate,
    medicalDoc,
    reason,
    status: "Pending Teacher Approval",
    teacherRemark: "",
    reviewedBy: ""
  });
  await persistErpState();
  await pushNotification(
    "Leave",
    `New ${type} Request Submitted`,
    `${p.name} (${p.rollNo}) applied for ${fromDate} to ${toDate}. Sent to Teacher Approval Portal.`
  );
  renderServices();
  renderOverview();
  document.getElementById("leaveReason").value = "";
  if (document.getElementById("leaveDoc")) document.getElementById("leaveDoc").value = "";
  showToast("success", "Sent for Teacher Approval", `${type} added to Teacher Approval queue`);
};

window.draftLeaveWithAi = function() {
  switchSection("ai");
  sendQuickAiPrompt("Draft a formal medical leave letter for my HOD");
};

// ===== NOTICES & PROFILE =====
window.filterNotices = function(cat, btn) {
  activeNoticeFilter = cat;
  btn?.parentElement?.querySelectorAll(".prompt-chip").forEach(c => c.classList.remove("active"));
  btn?.classList.add("active");
  renderProfileAndNotices();
};

function renderProfileAndNotices() {
  const p = erpState.profile;
  const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v ?? ""; };

  const initials = (p.name || "PR").split(" ").filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join("");
  setTxt("idAvatar", initials || "ST");
  setTxt("idName", p.name);
  setTxt("idRoll", p.rollNo);
  setTxt("idEnroll", p.enrollNo);
  setTxt("idSem", p.semester);
  setTxt("idUni", p.university);
  setTxt("idProgram", `${p.course} • ${p.branch}`);
  setTxt("idMentor", p.mentor);
  setTxt("idHod", p.hod);

  setVal("profName", p.name);
  setVal("profRoll", p.rollNo);
  setVal("profEnroll", p.enrollNo);
  setVal("profTarget", p.targetAttendance || 75);
  setVal("profCourse", p.course || "B.Tech");
  setVal("profBranch", p.branch || BRANCHES[0]);
  setVal("profSem", p.semester || "Semester 5");
  setVal("profGeminiKey", p.geminiApiKey || "");

  const list = document.getElementById("noticesBoardList");
  if (list) {
    list.innerHTML = "";
    const filtered = (erpState.notices || []).filter(n => activeNoticeFilter === "All" || n.category === activeNoticeFilter);
    filtered.forEach(n => {
      const card = document.createElement("div");
      card.className = "list-item-card";
      card.style.alignItems = "flex-start";
      const left = document.createElement("div");
      const title = document.createElement("div");
      title.className = "list-item-title";
      title.textContent = n.title;
      const body = document.createElement("div");
      body.className = "list-item-sub";
      body.textContent = `${n.date} — ${n.body}`;
      left.append(title, body);
      const badge = document.createElement("span");
      badge.className = "badge badge-info";
      badge.textContent = n.category;
      card.append(left, badge);
      list.appendChild(card);
    });
  }
}

window.addNotice = async function() {
  const category = document.getElementById("notCat").value;
  const title = document.getElementById("notTitle").value.trim();
  const body = document.getElementById("notBody").value.trim();
  if (!title || !body) return;
  const date = new Date().toISOString().slice(0, 10);
  erpState.notices.unshift({ id: "not-" + Date.now(), category, date, title, body });
  await persistErpState();
  await pushNotification("Notice", `College Notice (${category}): ${title}`, body);
  renderProfileAndNotices();
  renderOverview();
  document.getElementById("notTitle").value = "";
  document.getElementById("notBody").value = "";
  showToast("success", "Notice Published", "Added to Notification Bell & Front Page!");
};

window.saveProfileSettings = async function() {
  erpState.profile.name = document.getElementById("profName").value.trim() || erpState.profile.name;
  erpState.profile.rollNo = document.getElementById("profRoll").value.trim() || erpState.profile.rollNo;
  erpState.profile.enrollNo = document.getElementById("profEnroll").value.trim() || erpState.profile.enrollNo;
  erpState.profile.course = document.getElementById("profCourse").value || erpState.profile.course;
  erpState.profile.branch = document.getElementById("profBranch").value || erpState.profile.branch;
  erpState.profile.semester = document.getElementById("profSem").value || erpState.profile.semester;
  erpState.profile.program = `${erpState.profile.course} ${erpState.profile.branch}`;
  const tgt = Number(document.getElementById("profTarget").value);
  if (Number.isFinite(tgt) && tgt >= 50 && tgt <= 95) erpState.profile.targetAttendance = tgt;
  erpState.profile.geminiApiKey = document.getElementById("profGeminiKey").value.trim();

  await persistErpState();
  populateAcademicSelectors();
  renderAllErpModules();
  renderAttendanceFromRecords();
  initAiWelcome();
  showToast("success", "Saved!", "Student profile & AI settings updated");
};

// ===== CONFETTI & PARTICLES =====
function triggerConfetti() {
  const canvas = document.getElementById("confettiCanvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  const colors = ["#7c3aed", "#06b6d4", "#10b981", "#f59e0b", "#ef4444", "#ec4899"];
  const particles = Array.from({ length: 100 }, () => ({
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
  }));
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
      p.life -= 0.009;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate((p.rot * Math.PI) / 180);
      ctx.globalAlpha = p.life;
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.restore();
    });
    if (alive) requestAnimationFrame(draw);
    else ctx.clearRect(0, 0, canvas.width, canvas.height);
  }
  draw();
}

(function initParticles() {
  const canvas = document.getElementById("particleCanvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  let w, h;
  const mouse = { x: null, y: null };
  const resize = () => { w = canvas.width = window.innerWidth; h = canvas.height = window.innerHeight; };
  resize();
  window.addEventListener("resize", resize);
  document.addEventListener("mousemove", e => { mouse.x = e.clientX; mouse.y = e.clientY; });

  const particles = Array.from({ length: 48 }, () => ({
    x: Math.random() * w, y: Math.random() * h,
    vx: (Math.random() - 0.5) * 0.45, vy: (Math.random() - 0.5) * 0.45, r: Math.random() * 2 + 1
  }));

  function draw() {
    ctx.clearRect(0, 0, w, h);
    particles.forEach((p, i) => {
      p.x += p.vx; p.y += p.vy;
      if (p.x < 0 || p.x > w) p.vx *= -1;
      if (p.y < 0 || p.y > h) p.vy *= -1;
      if (mouse.x !== null) {
        const dx = mouse.x - p.x, dy = mouse.y - p.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 140) { p.x -= dx * 0.004; p.y -= dy * 0.004; }
      }
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(124, 58, 237, 0.28)";
      ctx.fill();
      for (let j = i + 1; j < particles.length; j++) {
        const p2 = particles[j];
        const dx = p.x - p2.x, dy = p.y - p2.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 115) {
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p2.x, p2.y);
          ctx.strokeStyle = `rgba(124,58,237,${0.1 * (1 - dist / 115)})`;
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
document.addEventListener("keydown", (e) => {
  const mod = e.ctrlKey || e.metaKey;
  const key = e.key.toLowerCase();
  if (mod && key === "enter") {
    const attSec = document.getElementById("section-attendance");
    if (attSec && attSec.classList.contains("active")) {
      e.preventDefault();
      calculateAttendance();
    }
  }
  if (mod && key === "d") { e.preventDefault(); toggleTheme(); }
  if (mod && key === "p") { e.preventDefault(); downloadPDF(); }
  if (e.key === "Escape") {
    const attSec = document.getElementById("section-attendance");
    const tag = document.activeElement?.tagName;
    if (attSec && attSec.classList.contains("active") && tag !== "INPUT" && tag !== "SELECT") {
      clearHistory();
    }
  }
});

initPortalShell();
