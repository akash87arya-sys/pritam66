# MINOR PROJECT REPORT ON
# ATTENDPULSE — SMART CAMPUS, ATTENDANCE & AI PORTAL

**Degree:** B.Tech Computer Science & Engineering  
**Submitted To:** Nimra Mirza (Project Guide)  
**Head of Department:** Dr. Sandeep Kumar  
**Submitted By:**
- **Pritam Raj** — Roll No: `MRT24UGBCS050` | Enroll No: `20240110085`
- **Deepak Kumar** — Roll No: `MRT24UGBCS052` | Enroll No: `20240110088`
- **Akash Kumar** — Roll No: `MRT24UGBCS025` | Enroll No: `20240110043`

**Institution:** School of Computational Sciences & Engineering, Shobhit Institute of Engineering & Technology (Deemed-to-be University), Meerut  
**Date:** December-2026  

---

## Abstract
**AttendPulse** is a full-featured, responsive Glassmorphic web-based university ERP and attendance intelligence portal designed for college students and faculty. Unlike basic single-screen attendance calculators, AttendPulse unifies **Subject-Wise Attendance Tracking & Predictive Bunk/Recovery Planning**, an integrated **AttendPulse AI Assistant**, **Course/Branch/Semester (`All Semesters`, Sem 1–8) filtering**, **CGPA/SGPA & Active Backlog tracking**, **Student Medical/OD Leave Application with Teacher Approval Workflow**, **Live College Notice Broadcasts (Notification Bell + Front Page)**, **Weekly Timetable**, **Assignments**, **Fee Ledger**, and **Cloud Sync (Firebase Auth & Firestore)**.

---

## Key Modules Implemented
1. **Dashboard Overview & Front Page Circulars:** Real-time KPI cards (Overall Attendance %, CGPA/SGPA, Active Backlogs, Leave Approvals & Fee Dues), live Notice Ticker, Today's Schedule, and AI Smart Pulse.
2. **Smart Attendance & Simulator:** Percentage ring, recovery classes required ($x = \lceil(TN - 100A)/(100-T)\rceil$), safe-miss buffer ($y = \lfloor 100A/T - N \rfloor$), `+1 Present / +1 Absent` quick mark, What-If Bunk/Attend simulator, Web Speech API voice input, Bulk CSV import, Chart.js analytics, and PDF export.
3. **AttendPulse AI Assistant:** Built-in context-aware campus AI engine (plus optional Gemini LLM API integration) answering queries on low-attendance alerts, bunk buffers, active backlogs, CGPA, timetable, assignments, and automated medical leave letter drafting.
4. **Course, Branch, Semester & Backlog Tracker:** Supports `B.Tech`, `BCA`, `MCA`, `B.Sc (CS)`, `MBA`, `Diploma` across branches (`CSE`, `AI/ML`, `DS`, `IT`, `ECE`, `ME`, `CE`), with semester-wise (`Semester 1–8` or `All Semesters`) SGPA/CGPA calculation and automatic `Grade F` / `< 40` backlog flagging with clearance workflow.
5. **Medical Leave & Teacher Approval Portal:** Students submit medical/OD leave requests with supporting documents and AI-drafted letters (`Pending Teacher Approval`), while teachers review, add remarks, and approve/reject requests with instant Bell Notification alerts.
6. **College Notices & Notification Center:** Notices published on the portal sync automatically to the Topbar Notification Bell (`🔔`), the Dashboard Front Page, and the Login Front Page (`login.html`).
