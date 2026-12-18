import { calculateAttendanceMetrics, computeSGPA, getBacklogs } from "./erp-data.js";

function summarizeSubjects(history, target) {
  const bySubj = new Map();
  for (const r of history) {
    const name = r.subject || "Unknown";
    if (!bySubj.has(name)) {
      bySubj.set(name, { subject: name, total: 0, attended: 0 });
    }
    const entry = bySubj.get(name);
    entry.total += Number(r.total) || 0;
    entry.attended += Number(r.attended) || 0;
  }

  const list = [];
  for (const item of bySubj.values()) {
    const m = calculateAttendanceMetrics(item.total, item.attended, target);
    list.push({ ...item, ...m });
  }
  return list;
}

function getTodayName() {
  const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  return days[new Date().getDay()];
}

export function buildContextSummary(state, history) {
  const p = state.profile || {};
  const target = Number(p.targetAttendance) || 75;
  const semFilter = p.selectedSemesterFilter || "All Semesters";
  const filteredHistory = semFilter === "All Semesters"
    ? history
    : history.filter(r => !r.semester || r.semester === semFilter);

  const subjects = summarizeSubjects(filteredHistory, target);
  const totC = subjects.reduce((a, b) => a + b.total, 0);
  const totA = subjects.reduce((a, b) => a + b.attended, 0);
  const overall = totC > 0 ? ((totA / totC) * 100).toFixed(2) : "0.00";
  const { sgpa, totalCredits } = computeSGPA(state.exams || [], semFilter);
  const overallCgpa = computeSGPA(state.exams || [], "All Semesters");
  const backlogs = getBacklogs(state.exams || [], semFilter);
  const allBacklogs = getBacklogs(state.exams || [], "All Semesters");
  const pendingAsg = (state.assignments || []).filter(a => a.status === "Pending");
  const dueFees = (state.fees || []).filter(f => f.status === "Due");
  const pendingLeaves = (state.leaveRequests || []).filter(l => l.status === "Pending Teacher Approval");

  return {
    student: p.name || "Student",
    rollNo: p.rollNo || "",
    course: p.course || "B.Tech",
    branch: p.branch || "CSE",
    semesterFilter: semFilter,
    currentSemester: p.semester || "Semester 5",
    program: `${p.course || "B.Tech"} (${p.branch || "CSE"})`,
    target,
    overall,
    totalClasses: totC,
    totalAttended: totA,
    subjects,
    sgpa,
    cgpa: overallCgpa.sgpa,
    totalCredits,
    backlogs,
    allBacklogs,
    pendingAsg,
    dueFees,
    pendingLeaves,
    today: getTodayName()
  };
}

export function generateLocalAiReply(promptText, state, history) {
  const q = (promptText || "").toLowerCase().trim();
  const ctx = buildContextSummary(state, history);
  const lowSubs = ctx.subjects.filter(s => s.status === "Low");
  const safeSubs = ctx.subjects.filter(s => s.status === "Safe");

  // 1. Backlog / Back paper queries
  if (/(back|backlog|fail|reappear|re-appear|carry)/.test(q)) {
    if (ctx.allBacklogs.length === 0) {
      return `🎉 **Zero Backlogs!** You have cleared all subjects across every semester (${ctx.course} — ${ctx.branch}).`;
    }
    const list = ctx.allBacklogs.map(b =>
      `• **${b.semester}** — ${b.code}: **${b.subject}** (Marks: ${Number(b.internal) + Number(b.external)}/100, Grade: **${b.grade}** — *${b.backReason || "Re-appear"}*)`
    ).join("\n");
    return `**⚠️ Active Backlogs (${ctx.allBacklogs.length} subject(s)):**\n${list}\n\n💡 *Tip:* Register for carry-over / back-paper exams via the **Exams & Backlogs** tab before the deadline.`;
  }

  // 2. Attendance / Bunk / Recovery queries
  if (/(attend|bunk|skip|miss|low|safe|75|shortage|recover|percentage|%)/.test(q)) {
    const mentioned = ctx.subjects.find(s => q.includes(s.subject.toLowerCase()));
    if (mentioned) {
      if (mentioned.status === "Safe") {
        const missTxt = mentioned.classesMissable === Infinity ? "any number of" : mentioned.classesMissable;
        return `**${mentioned.subject} Attendance (${mentioned.percentageText}% — Safe ✅)**\n` +
          `• Attended **${mentioned.attended}/${mentioned.total}** classes (Target: ${ctx.target}%).\n` +
          `• You can safely miss up to **${missTxt} upcoming class(es)** without dropping below ${ctx.target}%.`;
      }
      const needTxt = mentioned.classesNeeded === Infinity ? "cannot be reached in finite steps" : `attend the next **${mentioned.classesNeeded} consecutive class(es)**`;
      return `**${mentioned.subject} Alert (${mentioned.percentageText}% — Low ⚠️)**\n` +
        `• Attended **${mentioned.attended}/${mentioned.total}** classes (Target: ${ctx.target}%).\n` +
        `• Action plan: You need to ${needTxt} to reach ${ctx.target}%.`;
    }

    if (ctx.subjects.length === 0) {
      return `No attendance records found for **${ctx.semesterFilter}**. Add subjects or switch to **All Semesters**!`;
    }

    const lines = [
      `**Overall Attendance (${ctx.semesterFilter}): ${ctx.overall}%** (${ctx.totalAttended}/${ctx.totalClasses} classes | Target: ${ctx.target}%)`,
      ``
    ];
    if (lowSubs.length > 0) {
      lines.push(`**⚠️ Urgent Attention Needed (${lowSubs.length}):**`);
      lowSubs.forEach(s => {
        const need = s.classesNeeded === Infinity ? "N/A" : `${s.classesNeeded} consecutive classes`;
        lines.push(`• **${s.subject}**: ${s.percentageText}% → Attend next **${need}**`);
      });
    } else {
      lines.push(`🎉 All ${ctx.subjects.length} subjects in ${ctx.semesterFilter} are above **${ctx.target}%**!`);
    }
    if (safeSubs.length > 0) {
      lines.push(`\n**✅ Safe Buffer (${safeSubs.length}):**`);
      safeSubs.forEach(s => {
        lines.push(`• **${s.subject}**: ${s.percentageText}% (can miss up to **${s.classesMissable}** class(es))`);
      });
    }
    return lines.join("\n");
  }

  // 3. Timetable / Schedule queries
  if (/(timetable|schedule|class today|next class|lecture|lab|room|faculty)/.test(q)) {
    const dayQuery = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"].find(d => q.includes(d));
    const targetDay = dayQuery ? dayQuery.charAt(0).toUpperCase() + dayQuery.slice(1) : ctx.today;
    const slots = (state.timetable || []).filter(t => t.day.toLowerCase() === targetDay.toLowerCase());
    if (slots.length === 0) {
      return `No scheduled classes found for **${targetDay}**.`;
    }
    const list = slots.map(s => `• **${s.time}** — ${s.subject} (${s.type}) | ${s.room} | *${s.faculty}*`).join("\n");
    return `**📅 ${targetDay}'s Schedule (${slots.length} sessions):**\n${list}`;
  }

  // 4. Assignments
  if (/(assignment|homework|due|submit|deadline|pending|task)/.test(q)) {
    if (ctx.pendingAsg.length === 0) {
      return `🎉 Great job! You have **0 pending assignments** right now.`;
    }
    const list = ctx.pendingAsg
      .slice()
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
      .map(a => `• **${a.subject}** — ${a.title} (Due: **${a.dueDate}**, Priority: ${a.priority})`)
      .join("\n");
    return `**📝 Pending Assignments (${ctx.pendingAsg.length}):**\n${list}`;
  }

  // 5. Exams / SGPA / CGPA / Grades
  if (/(exam|cgpa|sgpa|grade|result|marks|credit|viva)/.test(q)) {
    const examNotice = (state.notices || []).find(n => n.category === "Exam");
    let reply = `**🎓 Academic & CGPA Summary (${ctx.course} — ${ctx.branch}):**\n` +
      `• **${ctx.semesterFilter}** SGPA: **${ctx.sgpa} / 10.0** (${ctx.totalCredits} credits)\n` +
      `• **Cumulative CGPA (All Semesters):** **${ctx.cgpa} / 10.0**\n` +
      `• **Active Backlogs:** **${ctx.allBacklogs.length}** (${ctx.allBacklogs.map(b => b.subject).join(", ") || "None"})`;
    if (examNotice) {
      reply += `\n\n📢 **Latest Exam Notice:** ${examNotice.title} (${examNotice.date})`;
    }
    return reply;
  }

  // 6. Leave letter / OD / Teacher Approval
  if (/(leave|letter|application|medical|od|on-duty|absent|hod|mentor|teacher|approval)/.test(q)) {
    const profile = state.profile || {};
    return `**✉️ Draft Medical / OD Leave Application (For Teacher Approval):**\n\n` +
      `To,\nThe Class Mentor (${profile.mentor || "Faculty"}) / HOD (${profile.hod || "HOD"}),\n` +
      `${profile.course || "B.Tech"} — ${profile.branch || "CSE"},\n` +
      `${profile.university || "Shobhit Institute of Engineering & Technology"}\n\n` +
      `**Subject:** Application for Medical / On-Duty Leave Approval\n\n` +
      `Respected Sir/Madam,\n` +
      `I am **${ctx.student}** (Roll No: **${profile.rollNo || "N/A"}**, **${profile.semester || "Semester 5"}**). Due to medical/academic reasons, I could not attend classes on the mentioned dates. ` +
      `My current overall attendance is **${ctx.overall}%**. I have attached my supporting document in AttendPulse for your approval.\n\n` +
      `Kindly approve my leave request.\n\n` +
      `Thanking you,\n**${ctx.student}** (${profile.rollNo || ""})`;
  }

  // 7. Fees / Notices
  if (/(fee|payment|due|receipt|notice|circular|event|hackathon|notification)/.test(q)) {
    const dueTotal = ctx.dueFees.reduce((s, f) => s + (Number(f.amount) || 0), 0);
    const feeTxt = ctx.dueFees.length
      ? `⚠️ **Pending Fee Dues:** ₹${dueTotal.toLocaleString("en-IN")} (${ctx.dueFees.map(f => `${f.title} — Due ${f.dueDate}`).join("; ")})`
      : `✅ All semester fees are **Paid**!`;
    const latestNotices = (state.notices || []).slice(0, 3).map(n => `• **[${n.category}]** ${n.title} (${n.date})`).join("\n");
    return `${feeTxt}\n\n**📢 Recent College Notices:**\n${latestNotices}`;
  }

  // 8. Summary / Default
  return `Hi **${ctx.student}**! Here is your **AttendPulse AI Snapshot** (*${ctx.course} • ${ctx.branch} • ${ctx.semesterFilter}*):\n` +
    `• 📊 **Attendance:** ${ctx.overall}% (${lowSubs.length} subject(s) below ${ctx.target}%)\n` +
    `• 🎓 **CGPA / SGPA:** CGPA **${ctx.cgpa}** | ${ctx.semesterFilter} **${ctx.sgpa}**\n` +
    `• ⚠️ **Active Backlogs:** ${ctx.allBacklogs.length} subject(s)\n` +
    `• 🩺 **Pending Teacher Approvals:** ${ctx.pendingLeaves.length} leave request(s)\n` +
    `• 📝 **Pending Assignments:** ${ctx.pendingAsg.length}\n\n` +
    `Ask me: *"Show my backlogs"*, *"Check low attendance"*, *"Draft medical leave letter"*, or *"Show today's timetable"*.`;
}

export async function askCampusAi(promptText, state, history) {
  const apiKey = state.profile?.geminiApiKey?.trim();
  if (!apiKey) {
    return {
      mode: "AttendPulse AI (Smart Local)",
      text: generateLocalAiReply(promptText, state, history)
    };
  }

  const ctx = buildContextSummary(state, history);
  const systemContext =
    `You are AttendPulse AI, a smart college student & teacher ERP assistant for ${ctx.student} (${ctx.course}, ${ctx.branch}, ${ctx.semesterFilter}). ` +
    `Overall Attendance: ${ctx.overall}% (target ${ctx.target}%), ` +
    `Subjects: ${ctx.subjects.map(s => `${s.subject}: ${s.attended}/${s.total} (${s.percentageText}%)`).join(", ") || "None"}, ` +
    `CGPA: ${ctx.cgpa}, Active Backlogs: ${ctx.allBacklogs.map(b => `${b.semester} ${b.subject} (${b.grade})`).join("; ") || "None"}, ` +
    `Pending Leaves: ${ctx.pendingLeaves.length}, Pending Assignments: ${ctx.pendingAsg.length}. ` +
    `Answer concisely with practical bullet points.`;

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: `${systemContext}\n\nQuestion: ${promptText}` }] }]
        })
      }
    );
    if (!res.ok) throw new Error(`API ${res.status}`);
    const data = await res.json();
    const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!reply) throw new Error("Empty Gemini response");
    return { mode: "Gemini Live AI", text: reply };
  } catch {
    return {
      mode: "AttendPulse AI (Local Fallback)",
      text: generateLocalAiReply(promptText, state, history)
    };
  }
}
