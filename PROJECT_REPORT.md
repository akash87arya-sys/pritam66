# PROJECT REPORT ON
# SMART ATTENDANCE CALCULATOR & ANALYTICS PORTAL

**Course/Degree:** Bachelor of Technology / Computer Science & Engineering (College Project)  
**Author/Developer:** Pritam Raj  
**Project Repository:** Smart Attendance Calculator  
**Technologies:** HTML5, CSS3 (Glassmorphism), JavaScript (ES6+), Firebase (Auth & Firestore), Chart.js, html2pdf.js, Web Speech API

---

## 📄 Certificate of Authenticity

This is to certify that the project entitled **"Smart Attendance Calculator & Analytics Portal"** is a bonafide work carried out by **Pritam Raj** in partial fulfillment of the requirements for the award of the degree in Computer Science and Engineering. The implementation, code design, and documentation are original and have not been submitted to any other university or institution for the award of any degree.

**Date:** December 3, 2026  
**Signature of Student:** ___________________  
**Signature of Project Guide:** ___________________

---

## 📑 Table of Contents
1. [Abstract](#1-abstract)
2. [Introduction & Motivation](#2-introduction--motivation)
3. [System Objectives](#3-system-objectives)
4. [System Architecture & Design](#4-system-architecture--design)
   - 4.1 System Components Diagram
   - 4.2 Data Flow & User Journey
5. [Mathematical & Logical Formulation](#5-mathematical--logical-formulation)
   - 5.1 Attendance Percentage Formula
   - 5.2 Dynamic Suggestion (Minimum Class Calculation) Algorithm
6. [Database Schema Design (Firebase Firestore)](#6-database-schema-design-firebase-firestore)
7. [Salient Features & Modules](#7-salient-features--modules)
   - 7.1 Glassmorphic UI & Styling Architecture
   - 7.2 Cloud Authentication (Firebase Auth)
   - 7.3 Speech Recognition Engine (Web Speech API)
   - 7.4 Bulk Import via CSV Parsing
   - 7.5 Interactive Analytics (Chart.js)
   - 7.6 Particle & Physics Simulation Systems
   - 7.7 PDF Report Generation (html2pdf.js)
8. [System Requirements](#8-system-requirements)
9. [Installation & Setup Guide](#9-installation--setup-guide)
10. [Test Cases & Results](#10-test-cases--results)
11. [Conclusion & Future Enhancements](#11-conclusion--future-enhancements)
12. [References](#12-references)

---

## 1. Abstract

In modern educational institutions, maintaining a minimum attendance threshold (typically 75%) is mandatory for academic eligibility. Students often face difficulties in keeping track of their subject-wise attendance, calculating how many classes they can afford to miss, or figuring out how many consecutive classes they must attend to return to the safe zone. 

The **Smart Attendance Calculator** is a state-of-the-art, secure, and highly interactive web application designed to solve this problem. Featuring a premium **Glassmorphic Dark/Light interface**, it allows users to secure their data in the cloud via **Firebase Authentication & Firestore**. Key innovations include **Voice Input** for hands-free class logging using the Web Speech API, **Bulk CSV Import** for instant scheduling uploads, **Interactive Analytics** (using Chart.js) depicting subject-wise metrics, and a **dynamic recommendation engine** that solves complex linear equations to output exact class attendance targets. Users can also export a professional PDF of their attendance statement locally with a single shortcut.

---

## 2. Introduction & Motivation

Student academic success is highly correlated with regular attendance. However, tracking attendance across multiple lectures, labs, and tutorials is a tedious manual task. Standard calculators only compute static ratios, leaving students to manually guess how their future choices will affect their standings. 

### Motivation:
- **Anxiety Reduction:** Students often stress over whether missing a class today will drop them below the 75% line.
- **Data Persistence:** Local storage calculators risk losing data on browser cache clear. Cloud-sync guarantees cross-device availability.
- **Accessibility & Automation:** Modern web standards allow hands-free operation (speech inputs) and drag-and-drop actions (CSV bulk upload), making attendance logging fast and frictionless.

---

## 3. System Objectives

The Smart Attendance Calculator aims to achieve the following technological and functional objectives:
1. **User Security:** Provide password-restricted individual user spaces so students can privately track their attendance.
2. **Visual Clarity:** Build a modern, highly engaging user interface with animations and dynamic visual assets (progress rings, bar charts, doughnut charts).
3. **Advanced Actionable Analytics:** Classify subjects dynamically into "Safe" and "Low" states, calculating overall cumulative attendance metrics.
4. **Active Recommendations:** Rather than simply stating the current percentage, calculate the precise number of future classes to attend consecutively to restore a low status.
5. **Portability & Export:** Empower users to download high-fidelity reports of their academic records for off-line submission or review.

---

## 4. System Architecture & Design

The application utilizes a decoupling of concerns pattern, keeping all view representations in clean, high-performance HTML5 templates, with advanced modular interactions driven by modern ES6 JavaScript.

### 4.1 System Components Diagram

The interaction between the user browser, local APIs, third-party libraries, and the Google Firebase Cloud ecosystem is mapped below:

```mermaid
graph TD
    User([Student / End User]) <-->|Interacts via UI| WebApp[Smart Attendance Portal]
    
    subgraph Frontend Client (HTML5 / CSS3 / ES6)
        WebApp <-->|Dynamic Styling & Variables| ThemeEngine[Theme Engine: Light/Dark]
        WebApp -->|Renders Visual Data| ChartJS[Chart.js: Bar & Doughnut Canvas]
        WebApp -->|Local Recognition| WebSpeech[Web Speech API: Voice input]
        WebApp -->|File Processing| CSVParser[CSV Upload & Parsing Handler]
        WebApp -->|Screen Capture to A4| HTML2PDF[html2pdf.js Report Renderer]
    end
    
    subgraph Cloud Infrastructure (Google Firebase)
        WebApp <-->|Secures Session| FirebaseAuth[Firebase Auth Services]
        WebApp <-->|NoSQL Realtime Sync| Firestore[Firestore NoSQL Database]
    end
    
    Firestore -->|Stores| UserColl[users/ {uid} / attendanceHistory]
```

### 4.2 Data Flow & User Journey

1. **Authentication:** The user registers or logs in. Firebase Auth verifies the credentials and returns a secure JSON Web Token (JWT).
2. **Data Initialization:** Upon verification, the `onAuthStateChanged` hook fires, pulling the user's past data from Firestore sorted by execution timestamp.
3. **Calculation & Analysis:** The user adds attendance records (via dropdown list, custom input, voice recognition, or CSV drag-and-drop). The calculator immediately runs calculations, fires the animated progress ring, logs records in Firestore, and re-renders the charts.
4. **Notification:** Success notifications triggers particle explosions (Confetti) if targets are reached, or flashes toast alerts in case of errors or updates.

---

## 5. Mathematical & Logical Formulation

### 5.1 Attendance Percentage Formula

For any given subject, the attendance percentage ($P$) is calculated as the ratio of Attended Classes ($A$) to Total Conducted Classes ($T$):

$$P = \left( \frac{A}{T} \right) \times 100$$

Where:
- $T \in \mathbb{Z}^+$ (Total classes conducted, greater than 0)
- $A \in \mathbb{Z}^0$ (Attended classes, $0 \le A \le T$)

### 5.2 Dynamic Suggestion (Minimum Class Calculation) Algorithm

When a subject's current attendance percentage is below the threshold of $75\%$ ($P < 75$), the system must determine the minimum number of consecutive classes ($x$) the student must attend to reach exactly or exceed $75\%$.

#### Mathematical Derivation:
Let $x$ be the number of future consecutive classes the student must attend (meaning each of these classes will add $+1$ to both Attended and Total classes). 

To cross the $75\%$ ($0.75$) mark:

$$\frac{A + x}{T + x} \ge 0.75$$

Multiply both sides by $(T + x)$ (since $T + x > 0$):

$$A + x \ge 0.75 \cdot (T + x)$$

$$A + x \ge 0.75T + 0.75x$$

Rearrange the terms to solve for $x$:

$$x - 0.75x \ge 0.75T - A$$

$$0.25x \ge 0.75T - A$$

Multiply both sides by $4$ to isolate $x$:

$$x \ge 4(0.75T - A)$$

$$x \ge 3T - 4A$$

Therefore, the minimum integer value of consecutive classes $x$ is:

$$x = \max(0, \lceil 3T - 4A \rceil)$$

#### Algorithmic Implementation (JavaScript):
The system implements this logic using a performance-optimized simulation loop to prevent floating point inaccuracies and double-check cumulative values:

```javascript
let needed = 0;
let tempTotal = total;
let tempAttended = attended;

while ((tempAttended / tempTotal) * 100 < 75) {
  tempAttended++;
  tempTotal++;
  needed++;
}
// 'needed' contains the exact number of consecutive classes required.
```

---

## 6. Database Schema Design (Firebase Firestore)

The application employs Google Firestore, a cloud-hosted NoSQL document database. Data is organized under hierarchical paths ensuring individual user data isolation.

### Path Structure: `/users/{userId}/attendanceHistory/{documentId}`

| Field Name | Data Type | Description | Example Value |
| :--- | :--- | :--- | :--- |
| `subject` | `String` | Name of the subject being tracked | `"Computer Network"` |
| `total` | `Number` | Total count of classes conducted | `40` |
| `attended` | `Number` | Count of classes attended by user | `32` |
| `percentage`| `String` | Calculated percentage string (2 decimals) | `"80.00"` |
| `status` | `String` | Status classification (`"Safe"` or `"Low"`) | `"Safe"` |
| `createdAt` | `Timestamp`| Firestore server-generated creation date | `ServerTimestamp` |

---

## 7. Salient Features & Modules

### 7.1 Glassmorphic UI & Styling Architecture
The design utilizes a highly modern CSS Glassmorphic design structure. Key visual features include:
- **Backdrop Filters:** `backdrop-filter: blur(20px)` combines with a semi-transparent border `border: 1px solid rgba(255, 255, 255, 0.1)` to mimic frosted glass.
- **Dynamic CSS Variables:** Theme toggling shifts custom parameters dynamically, seamlessly sliding all elements between vibrant deep-violet night spaces and high-contrast pastel daylight schemes.
- **Float Keyframes:** Animates giant glowing radial back-orbs behind the layout to represent depth.

### 7.2 Cloud Authentication (Firebase Auth)
The login and registration components connect directly to the Firebase Auth SDK.
- Includes client-side validations preventing blank registrations or weak passwords (< 6 characters).
- Implements secure, non-persistent, reactive redirection: illegal access attempts are immediately routed back to `/login` using the `onAuthStateChanged` auth listener.

### 7.3 Speech Recognition Engine (Web Speech API)
Integrating natural interface elements, the voice recognition module leverages the browser’s Web Speech API:
- Activates voice listeners (`webkitSpeechRecognition`) on clicking the inline microphone icon.
- Uses advanced regular expressions (`/[^0-9]/g`) to scrub transcription results, isolating pure integers from user spoken phrases (e.g., spoken "forty five" is transcribed to `45` and mapped instantly to the targeted field).

### 7.4 Bulk Import via CSV Parsing
To bypass tedious record typing, the drag-and-drop CSV parser allows direct upload:
- Implements interactive Event Listeners (`dragover`, `dragleave`, `drop`) on the upload portal.
- Splits row text streams (`split('\n')`), maps variables, filters anomalous lines, calculates performance fields, and pushes all items concurrently onto the cloud collection.

### 7.5 Interactive Analytics (Chart.js)
Using canvas-rendered instances, the Analytics module visually portrays academic status:
- **Subject Bar Chart:** A responsive vertical bar chart showing percentage progress of every subject. Dynamic coloring renders bars green (safe) or red (low) depending on whether they clear the 75% margin.
- **Doughnut Distribution Chart:** Focuses on overall curriculum health, indicating the division between Safe vs Low subjects.

### 7.6 Particle & Physics Simulation Systems
- **Interactive Background Particles:** Rendered in real-time on HTML5 `<canvas>`, points connect with dynamic lines based on distance. Mouse hover interactions trigger parallax repulsion vectors.
- **Confetti Explosion Canvas:** Triggered upon entering "Safe" status results. Particles are instantiated at the center-screen with randomized horizontal velocities and negative gravity offsets, creating an aesthetic celebration event.

### 7.7 PDF Report Generation (html2pdf.js)
Translates live elements to printable media:
- Uses `html2pdf.js` to serialize the targeted DOM division.
- Renders page-by-page screen canvases with double-scale pixel densities (`scale: 2`) to produce high-resolution, un-blurred A4 vectors for printing.

---

## 8. System Requirements

### Hardware Requirements:
*   **Processor:** Quad-core Intel Core i3 or equivalent AMD/Apple Silicon processor.
*   **Memory:** 4 GB RAM minimum.
*   **Storage:** 50 MB of free storage (development files are extremely compact).
*   **Network:** Active internet connection (required for cloud Firestore sync and CDN dependencies).

### Software Requirements:
*   **Operating System:** Windows 10/11, macOS Catalina or higher, Linux.
*   **Runtime Environment:** Node.js (v16.0.0 or higher) for the local development server.
*   **Web Browser:** Modern WebKit/Chromium browser (Google Chrome, Microsoft Edge, Brave, or Safari) supporting CSS custom variables and Web Speech APIs.

---

## 9. Installation & Setup Guide

To deploy and execute the Smart Attendance Calculator project locally, follow these sequential commands:

1.  **Clone or Access the Directory:**
    Ensure you are in the workspace folder.
    ```bash
    cd "smart attendance calculator"
    ```

2.  **Environment Configuration:**
    Create a local `.env` file (refer to `.env.example`) and populate it with your Google Firebase configurations:
    ```env
    FIREBASE_API_KEY=your_api_key_here
    FIREBASE_AUTH_DOMAIN=your_auth_domain_here
    FIREBASE_PROJECT_ID=your_project_id_here
    FIREBASE_STORAGE_BUCKET=your_storage_bucket_here
    FIREBASE_MESSAGING_SENDER_ID=your_messaging_sender_id_here
    FIREBASE_APP_ID=your_app_id_here
    FIREBASE_MEASUREMENT_ID=your_measurement_id_here
    ```

3.  **Install Local Server & Dependencies:**
    ```bash
    npm install
    ```

4.  **Execute the Build Pipeline:**
    Run the compiler script to convert environment definitions into the public Web configuration (`firebase.js`):
    ```bash
    npm run build
    ```

5.  **Start Development server:**
    Run the application locally:
    ```bash
    npm run dev
    ```
    Access the portal via your browser at `http://localhost:3000` (or the terminal-reported port).

---

## 10. Test Cases & Results

| Test ID | Module Tested | Test Scenario | Expected Outcome | Result (Pass/Fail) |
| :--- | :--- | :--- | :--- | :--- |
| **TC-01** | Authentication | Attempt registration with 4 character password. | UI intercepts process, displays error "Min 6 characters". | **PASS** |
| **TC-02** | Calculation | Input Total: `40`, Attended: `30` (75.00%). | Ring updates to 75%, Confetti triggers, status reports "Safe". | **PASS** |
| **TC-03** | Recommendation| Input Total: `10`, Attended: `6` (60.00%). | Suggests attending next `6` classes consecutively. (Formula check: 3*10 - 4*6 = 6). | **PASS** |
| **TC-04** | Web Speech API | Spoke "forty eight" inside Attended input voice prompt. | Text parsed as `48`, correctly filled into the input container. | **PASS** |
| **TC-05** | Bulk CSV Import| Drag-and-drop a CSV file containing 3 valid class records. | Displays success toast, parses and appends 3 items onto Firestore. | **PASS** |
| **TC-06** | Data Persistence| Reload page / Login from separate browser. | Retrieves complete stored history logs from Firestore instantly. | **PASS** |

---

## 11. Conclusion & Future Enhancements

### Conclusion:
The **Smart Attendance Calculator & Analytics Portal** successfully accomplishes all laid-out parameters. Moving tracking structures into a secure cloud system using a lightweight, reactive frontend stack provides exceptional speeds, data longevity, and convenience. The dynamic suggestion algorithm acts as a helpful academic assistant, taking the stress away from calculations and letting students plan their attendance schedules methodically.

### Future Scope & Enhancements:
1.  **Push Notifications:** Integrate Firebase Cloud Messaging (FCM) to send daily morning alerts prompting users to log attendance.
2.  **Timetable Integration:** Implement schedule configurations allowing automatic detection of which subject is scheduled for a given day.
3.  **Predictive Machine Learning:** Utilize regression analysis to model student attendance behavior and forecast end-of-semester results based on attendance history patterns.

---

## 12. References

1.  **Google Firebase Documentation:** [https://firebase.google.com/docs](https://firebase.google.com/docs)
2.  **MDN Web Speech API Documentation:** [https://developer.mozilla.org/en-US/docs/Web/API/Web_Speech_API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Speech_API)
3.  **Chart.js Official Guides:** [https://www.chartjs.org/docs/latest/](https://www.chartjs.org/docs/latest/)
4.  **html2pdf.js Git Pages:** [https://ekoopmans.github.io/html2pdf.js/](https://ekoopmans.github.io/html2pdf.js/)
5.  **CSS Glassmorphism Principles:** [https://css-tricks.com/glassmorphism-css-yolo/](https://css-tricks.com/glassmorphism-css-yolo/)
