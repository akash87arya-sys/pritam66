// AttendPulse ERP seed data, multi-semester grades/backlogs, and storage helpers

export const GRADE_POINTS = {
  "O": 10,
  "A+": 9,
  "A": 8,
  "B+": 7,
  "B": 6,
  "C": 5,
  "P": 4,
  "F": 0
};

export const COURSES = ["B.Tech", "BCA", "MCA", "B.Sc (CS)", "MBA", "Diploma"];

export const BRANCHES = [
  "Computer Science & Engineering (CSE)",
  "CSE (AI & Machine Learning)",
  "CSE (Data Science)",
  "Information Technology (IT)",
  "Electronics & Communication (ECE)",
  "Mechanical Engineering (ME)",
  "Civil Engineering (CE)",
  "Computer Applications"
];

export const SEMESTERS = [
  "All Semesters",
  "Semester 1",
  "Semester 2",
  "Semester 3",
  "Semester 4",
  "Semester 5",
  "Semester 6",
  "Semester 7",
  "Semester 8"
];

export const PUBLIC_NOTICES_KEY = "attendpulse_public_notices";

export function getDefaultErpState(user = {}) {
  const displayName = user.displayName || "Pritam Raj";
  const email = user.email || "pritamraj@shobhituniversity.ac.in";

  return {
    profile: {
      name: displayName,
      email,
      rollNo: "MRT24UGBCS050",
      enrollNo: "20240110085",
      course: "B.Tech",
      branch: "Computer Science & Engineering (CSE)",
      program: "B.Tech Computer Science & Engineering (CSE)",
      semester: "Semester 5",
      selectedSemesterFilter: "All Semesters",
      university: "Shobhit Institute of Engineering & Technology",
      mentor: "Nimra Mirza",
      hod: "Dr. Sandeep Kumar",
      phone: "+91 98765 43210",
      bloodGroup: "O+",
      targetAttendance: 75,
      geminiApiKey: ""
    },
    timetable: [
      { day: "Monday", time: "09:00 - 10:00", subject: "DBMS", faculty: "Dr. A. Sharma", room: "CSE-201", type: "Lecture" },
      { day: "Monday", time: "10:00 - 11:00", subject: "DAA", faculty: "Prof. R. Verma", room: "CSE-204", type: "Lecture" },
      { day: "Monday", time: "11:15 - 12:15", subject: "Operating System", faculty: "Ms. N. Mirza", room: "CSE-201", type: "Lecture" },
      { day: "Monday", time: "01:30 - 03:30", subject: "IWT", faculty: "Mr. K. Gupta", room: "Web Lab-2", type: "Lab" },

      { day: "Tuesday", time: "09:00 - 10:00", subject: "Computer Network", faculty: "Dr. S. Kumar", room: "CSE-202", type: "Lecture" },
      { day: "Tuesday", time: "10:00 - 11:00", subject: "IWT", faculty: "Mr. K. Gupta", room: "CSE-201", type: "Lecture" },
      { day: "Tuesday", time: "11:15 - 01:15", subject: "DBMS", faculty: "Dr. A. Sharma", room: "DB Lab-1", type: "Lab" },

      { day: "Wednesday", time: "09:00 - 10:00", subject: "Operating System", faculty: "Ms. N. Mirza", room: "CSE-201", type: "Lecture" },
      { day: "Wednesday", time: "10:00 - 11:00", subject: "DBMS", faculty: "Dr. A. Sharma", room: "CSE-201", type: "Lecture" },
      { day: "Wednesday", time: "11:15 - 12:15", subject: "DAA", faculty: "Prof. R. Verma", room: "CSE-204", type: "Lecture" },
      { day: "Wednesday", time: "02:00 - 03:00", subject: "Computer Network", faculty: "Dr. S. Kumar", room: "CSE-202", type: "Lecture" },

      { day: "Thursday", time: "09:00 - 10:00", subject: "IWT", faculty: "Mr. K. Gupta", room: "CSE-201", type: "Lecture" },
      { day: "Thursday", time: "10:00 - 11:00", subject: "Computer Network", faculty: "Dr. S. Kumar", room: "CSE-202", type: "Lecture" },
      { day: "Thursday", time: "11:15 - 01:15", subject: "Operating System", faculty: "Ms. N. Mirza", room: "OS Lab-3", type: "Lab" },

      { day: "Friday", time: "09:00 - 10:00", subject: "DAA", faculty: "Prof. R. Verma", room: "CSE-204", type: "Lecture" },
      { day: "Friday", time: "10:00 - 11:00", subject: "DBMS", faculty: "Dr. A. Sharma", room: "CSE-201", type: "Lecture" },
      { day: "Friday", time: "11:15 - 12:15", subject: "Minor Project Lab", faculty: "Ms. N. Mirza", room: "Project Hub", type: "Lab" },

      { day: "Saturday", time: "09:30 - 11:30", subject: "Aptitude & Placement Prep", faculty: "T&P Cell", room: "Auditorium", type: "Seminar" }
    ],
    assignments: [
      { id: "asg-1", semester: "Semester 5", title: "ER Diagram & Normalization (BCNF) Case Study", subject: "DBMS", dueDate: "2026-12-12", priority: "High", status: "Pending" },
      { id: "asg-2", semester: "Semester 5", title: "Dynamic Programming & Dijkstra Analysis Report", subject: "DAA", dueDate: "2026-12-15", priority: "High", status: "Pending" },
      { id: "asg-3", semester: "Semester 5", title: "Responsive Glassmorphic Portal UI", subject: "IWT", dueDate: "2026-12-10", priority: "Medium", status: "Submitted" },
      { id: "asg-4", semester: "Semester 5", title: "CPU Scheduling & Banker's Algorithm Simulation", subject: "Operating System", dueDate: "2026-12-18", priority: "Medium", status: "Pending" },
      { id: "asg-5", semester: "Semester 5", title: "TCP/IP Subnetting & Packet Tracer Lab", subject: "Computer Network", dueDate: "2026-12-08", priority: "Low", status: "Graded" }
    ],
    exams: [
      // Semester 1
      { id: "ex-101", semester: "Semester 1", code: "BAS-101", subject: "Engineering Mathematics I", credits: 4, internal: 26, external: 56, grade: "A", backReason: "" },
      { id: "ex-102", semester: "Semester 1", code: "BCS-101", subject: "Programming in C", credits: 4, internal: 28, external: 62, grade: "A+", backReason: "" },
      // Semester 2
      { id: "ex-201", semester: "Semester 2", code: "BAS-201", subject: "Engineering Mathematics II", credits: 4, internal: 24, external: 52, grade: "B+", backReason: "" },
      { id: "ex-202", semester: "Semester 2", code: "BCS-202", subject: "Data Structures", credits: 4, internal: 27, external: 60, grade: "A+", backReason: "" },
      // Semester 3 (contains 1 Backlog)
      { id: "ex-301", semester: "Semester 3", code: "BCS-301", subject: "Digital Logic Design", credits: 4, internal: 25, external: 54, grade: "A", backReason: "" },
      { id: "ex-302", semester: "Semester 3", code: "BCS-303", subject: "Discrete Mathematics", credits: 4, internal: 14, external: 21, grade: "F", backReason: "External Theory Back (<40%)" },
      // Semester 4 (contains 1 Backlog)
      { id: "ex-401", semester: "Semester 4", code: "BCS-401", subject: "Computer Organization", credits: 4, internal: 26, external: 55, grade: "A", backReason: "" },
      { id: "ex-402", semester: "Semester 4", code: "BCS-402", subject: "Theory of Automata", credits: 3, internal: 12, external: 19, grade: "F", backReason: "Theory Back — Re-appear Required" },
      // Semester 5 (Current)
      { id: "ex-501", semester: "Semester 5", code: "BCS-501", subject: "DBMS", credits: 4, internal: 28, external: 61, grade: "A+", backReason: "" },
      { id: "ex-502", semester: "Semester 5", code: "BCS-502", subject: "DAA", credits: 4, internal: 26, external: 57, grade: "A", backReason: "" },
      { id: "ex-503", semester: "Semester 5", code: "BCS-503", subject: "Operating System", credits: 4, internal: 29, external: 64, grade: "O", backReason: "" },
      { id: "ex-504", semester: "Semester 5", code: "BCS-504", subject: "Computer Network", credits: 3, internal: 25, external: 54, grade: "A", backReason: "" },
      { id: "ex-505", semester: "Semester 5", code: "BCS-505", subject: "IWT", credits: 3, internal: 28, external: 60, grade: "A+", backReason: "" },
      { id: "ex-551", semester: "Semester 5", code: "BCS-551", subject: "Minor Project", credits: 2, internal: 46, external: 45, grade: "O", backReason: "" }
    ],
    fees: [
      { id: "fee-1", title: "Semester V Tuition & Academic Fee", dueDate: "2026-10-15", amount: 48500, status: "Paid", txnId: "TXN98241105" },
      { id: "fee-2", title: "University Examination & Back Paper Fee", dueDate: "2026-12-20", amount: 4500, status: "Due", txnId: "" },
      { id: "fee-3", title: "Library & AttendPulse Portal Fee", dueDate: "2026-10-15", amount: 1500, status: "Paid", txnId: "TXN98241189" }
    ],
    leaveRequests: [
      {
        id: "lv-1",
        studentName: displayName,
        rollNo: "MRT24UGBCS050",
        course: "B.Tech",
        branch: "Computer Science & Engineering (CSE)",
        semester: "Semester 5",
        type: "On-Duty (OD)",
        fromDate: "2026-11-22",
        toDate: "2026-11-23",
        reason: "Smart India Hackathon Internal Round",
        medicalDoc: "SIH_Participation_Slip.pdf",
        status: "Approved by Teacher",
        teacherRemark: "Approved — Hackathon OD verified.",
        reviewedBy: "Nimra Mirza"
      },
      {
        id: "lv-2",
        studentName: displayName,
        rollNo: "MRT24UGBCS050",
        course: "B.Tech",
        branch: "Computer Science & Engineering (CSE)",
        semester: "Semester 5",
        type: "Medical Leave",
        fromDate: "2026-12-04",
        toDate: "2026-12-06",
        reason: "Viral fever with doctor prescription & rest advice",
        medicalDoc: "Medical_Certificate_Dec04.pdf",
        status: "Pending Teacher Approval",
        teacherRemark: "",
        reviewedBy: ""
      }
    ],
    notices: [
      { id: "not-1", category: "Exam", date: "2026-12-07", title: "End-Semester Practical, Back Paper & Minor Project Viva Schedule", body: "Minor Project presentations and carry-over/back paper registrations for B.Tech CSE will run Dec 14–18, 2026. Minimum 75% attendance is mandatory." },
      { id: "not-2", category: "Academic", date: "2026-12-05", title: "75% Attendance & Medical Leave Verification Notice", body: "Students below 75% or applying for Medical Leave must submit prescriptions for Teacher/HOD approval before Dec 12." },
      { id: "not-3", category: "Event", date: "2026-12-03", title: "AI & Cloud Computing Bootcamp — Registration Open", body: "School of Computational Sciences & Engineering is hosting a 2-day Firebase + Generative AI workshop in Auditorium Hall B." },
      { id: "not-4", category: "Placement", date: "2026-12-01", title: "T&P Aptitude & DSA Assessment Mock Drive", body: "Mandatory mock coding test this Saturday at 09:30 AM for pre-final year students." }
    ],
    notifications: [
      { id: "nf-1", type: "Notice", title: "New College Notice: End-Semester & Back Paper Schedule", msg: "Minor Project viva & back paper registrations scheduled Dec 14–18, 2026.", time: "Today", read: false },
      { id: "nf-2", type: "Leave", title: "Medical Leave Pending Teacher Approval", msg: "Medical Leave (2026-12-04 to 2026-12-06) is awaiting review by Nimra Mirza.", time: "Today", read: false },
      { id: "nf-3", type: "Backlog", title: "2 Active Backlogs Detected", msg: "Discrete Mathematics (Sem 3) & Theory of Automata (Sem 4) need re-appear clearance.", time: "System", read: false }
    ],
    demoAttendanceSeed: [
      { id: "demo-1", semester: "Semester 5", subject: "DBMS", total: 42, attended: 36, percentage: "85.71", status: "Safe" },
      { id: "demo-2", semester: "Semester 5", subject: "Operating System", total: 40, attended: 33, percentage: "82.50", status: "Safe" },
      { id: "demo-3", semester: "Semester 5", subject: "DAA", total: 38, attended: 27, percentage: "71.05", status: "Low" },
      { id: "demo-4", semester: "Semester 5", subject: "Computer Network", total: 36, attended: 29, percentage: "80.56", status: "Safe" },
      { id: "demo-5", semester: "Semester 5", subject: "IWT", total: 34, attended: 23, percentage: "67.65", status: "Low" }
    ]
  };
}

export function calculateAttendanceMetrics(total, attended, target = 75) {
  const pct = total > 0 ? (attended / total) * 100 : 0;
  let classesNeeded = 0;
  let classesMissable = 0;

  if (total > 0) {
    if (pct < target) {
      if (target >= 100) {
        classesNeeded = attended === total ? 0 : Infinity;
      } else {
        classesNeeded = Math.max(0, Math.ceil((target * total - 100 * attended) / (100 - target)));
      }
    } else if (target > 0) {
      classesMissable = Math.max(0, Math.floor((100 * attended) / target - total));
    } else {
      classesMissable = Infinity;
    }
  }

  return {
    percentage: pct,
    percentageText: pct.toFixed(2),
    status: pct >= target ? "Safe" : "Low",
    classesNeeded,
    classesMissable
  };
}

export function computeSGPA(exams, semesterFilter = "All Semesters") {
  const filtered = semesterFilter === "All Semesters"
    ? exams
    : exams.filter(e => (e.semester || "Semester 5") === semesterFilter);

  let totalCredits = 0;
  let weightedPoints = 0;
  for (const ex of filtered) {
    const cr = Number(ex.credits) || 0;
    const gp = GRADE_POINTS[ex.grade] ?? 0;
    totalCredits += cr;
    weightedPoints += cr * gp;
  }
  const sgpa = totalCredits > 0 ? weightedPoints / totalCredits : 0;
  return { totalCredits, sgpa: Number(sgpa.toFixed(2)), count: filtered.length };
}

export function getBacklogs(exams, semesterFilter = "All Semesters") {
  return (exams || []).filter(ex => {
    const matchesSem = semesterFilter === "All Semesters" || (ex.semester || "Semester 5") === semesterFilter;
    const totalMarks = (Number(ex.internal) || 0) + (Number(ex.external) || 0);
    const isBack = ex.grade === "F" || totalMarks < 40;
    return matchesSem && isBack;
  });
}

export function storageKeyForUser(uid) {
  return `attendpulse_erp_${uid || "demo"}`;
}

export function syncPublicNotices(notices) {
  try {
    localStorage.setItem(PUBLIC_NOTICES_KEY, JSON.stringify((notices || []).slice(0, 8)));
  } catch {
    // ignore
  }
}

export function loadPublicNotices() {
  try {
    const raw = localStorage.getItem(PUBLIC_NOTICES_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore
  }
  return getDefaultErpState().notices;
}

export function loadLocalErpState(uid, user) {
  const fallback = getDefaultErpState(user);
  try {
    const raw = localStorage.getItem(storageKeyForUser(uid)) || localStorage.getItem(`digicampus_erp_${uid || "demo"}`);
    if (!raw) {
      syncPublicNotices(fallback.notices);
      return fallback;
    }
    const parsed = JSON.parse(raw);
    const merged = {
      ...fallback,
      ...parsed,
      profile: { ...fallback.profile, ...(parsed.profile || {}) }
    };
    syncPublicNotices(merged.notices);
    return merged;
  } catch {
    return fallback;
  }
}

export function saveLocalErpState(uid, state) {
  try {
    localStorage.setItem(storageKeyForUser(uid), JSON.stringify(state));
    syncPublicNotices(state.notices);
  } catch {
    // ignore storage quota errors
  }
}
