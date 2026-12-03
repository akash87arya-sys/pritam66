# 📊 Smart Attendance Calculator

> A secure, premium, and highly interactive Glassmorphic web portal to calculate, track, and optimize subject-wise student attendance using cloud synchronizations, voice logging, bulk imports, and advanced analytics.

[![Vercel Deployment](https://img.shields.io/badge/Deploy-Vercel-black?style=for-the-badge&logo=vercel)](https://vercel.com)
[![Firebase Powered](https://img.shields.io/badge/Backend-Firebase-FFCA28?style=for-the-badge&logo=firebase&logoColor=black)](https://firebase.google.com)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue?style=for-the-badge)](https://opensource.org/licenses/MIT)

---

## ✨ Features Breakdown

### 🎨 Premium Glassmorphic UI/UX
*   **Dual Mode support:** Switch between a rich, deep-violet dark mode and a high-contrast soft lavender light mode using CSS Custom Properties.
*   **Subtle Physics Systems:** Real-time canvas particle background with interactive mouse-hover parallax effects.
*   **Aesthetic Celebrations:** Celebrates with an interactive confetti physics canvas when subject status reaches "Safe".
*   **Smooth Visual Elements:** SVG percentage rings animated using calculated stroke dashboards, dynamic shimmer progress bars, and staggered entrance animations.

### 🔐 Secure Database Sync (NoSQL Cloud)
*   **User Isolation:** Powered by **Firebase Authentication** so every student logs into their private secure workspace.
*   **Realtime Storage:** Powered by **Firebase Firestore**. Attendance metrics are stored instantly in the cloud, guaranteeing cross-device availability and no data loss on cache clearing.

### 🎤 Intelligent Voice Input
*   **Hands-Free logging:** Integration with the native **Web Speech API** (`webkitSpeechRecognition`).
*   **Dynamic Scrubbing:** Parses natural voice transcripts with advanced regular expressions, isolating numbers from spoken phrases and filling inputs instantly.

### 📊 Dynamic Recommendation Engine
*   Solves continuous linear equations to provide the **exact consecutive lectures to attend** to return a subject from a "Low" (<75%) standing to a "Safe" (≥75%) standing.
*   *Algorithm Formula:*
    $$x = \max(0, \lceil 3T - 4A \rceil)$$
    *(Where $T$ is Total conducted classes and $A$ is Attended classes).*

### 📁 Bulk CSV Scheduling Upload
*   Allows drag-and-drop parsing of CSV files.
*   Immediately compiles columns (`Subject, Total Classes, Attended Classes`), validates logs, calculates fields, and runs concurrent uploads onto the NoSQL database.

### 📈 Interactive Charts & PDF Statement
*   **Visual Data Representation:** Rendered using **Chart.js**. High-performance subject bar charts color-coded by performance targets, alongside safe-vs-low Doughnut splits.
*   **Professional PDF Statements:** Converts the workspace DOM dynamically using `html2pdf.js` with scale-2 anti-aliasing to download standard A4 printable PDF statements.

---

## 🛠️ Tech Stack

*   **Markup:** HTML5 (Semantic elements)
*   **Styling:** CSS3 (Variables, Backdrop Filters, Keyframes)
*   **Scripting:** Modern Vanilla JavaScript (ES6 Modules)
*   **Identity Provider:** Google Firebase Auth (Web Modular SDK v12)
*   **Database Engine:** Google Firebase Firestore
*   **Visualizing APIs:** Chart.js (CDN-integrated)
*   **PDF Compiler:** html2pdf.js (CDN-integrated)

---

## ⚙️ Local Installation & Setup

Ensure you have [Node.js](https://nodejs.org/) installed (v16.0.0 or higher recommended).

### 1. Clone the Directory
Go into your project directory:
```bash
cd "smart attendance calculator"
```

### 2. Configure Environment Variables
Create a file named `.env` in the root directory (matching the layout of `.env.example`) and fill it with your Firebase Web Config credentials:
```env
FIREBASE_API_KEY=your_api_key_here
FIREBASE_AUTH_DOMAIN=your_auth_domain_here
FIREBASE_PROJECT_ID=your_project_id_here
FIREBASE_STORAGE_BUCKET=your_storage_bucket_here
FIREBASE_MESSAGING_SENDER_ID=your_messaging_sender_id_here
FIREBASE_APP_ID=your_app_id_here
FIREBASE_MEASUREMENT_ID=your_measurement_id_here
```

### 3. Install Dependencies
Install the required local server tools and builders:
```bash
npm install
```

### 4. Build/Compile configurations
Run the build script to inject your environment variables into the main web modules:
```bash
npm run build
```

### 5. Launch the Portal
Start your local dev server:
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) (or the terminal-reported port) in your web browser.

---

## 🚀 Deployment (Vercel)

The codebase is pre-configured for instant zero-config deployments to **Vercel**.

1.  **Install Vercel CLI globally:**
    ```bash
    npm install -g vercel
    ```
2.  **Deploy using the terminal:**
    ```bash
    vercel
    ```
3.  Ensure to set up all matching Environment Variables inside your Vercel Project Dashboard (`Settings > Environment Variables`).

---

## 📁 Repository Structure

```
├── .env.example         # Template for environment keys
├── .gitignore           # Git ignore configurations
├── package.json         # Project manifests and scripts
├── vercel.json          # Deployment routing overrides for Vercel
├── build.js             # Environment-to-firebase build pipeline
├── firebase.js          # Compiled Firebase config (generated by build)
├── firebase.example.js  # Template for Firebase web configurations
├── index.html           # Main dashboard user interface
├── login.html           # User sign-in interface
├── register.html        # Account creation interface
├── script.js            # Unified dashboard core scripts
├── style.css            # Custom CSS Glassmorphism styling rules
└── PROJECT_REPORT.md    # Comprehensive academic project report
```

---

## 📜 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.
