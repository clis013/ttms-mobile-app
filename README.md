# TTMS Mobile App (UTM FSKSM Timetable System)

A mobile-first read-only web application for **Students**, **Lecturers**, and **Admins (Academic Advisors)** to view timetables, check venue availability, detect schedule/venue clashes, and analyse faculty workload & enrollment. Built strictly with **HTML5**, **CSS3**, **JavaScript (ES Modules)**, **Vue.js 3 (Options API)**, **AJAX (`fetch()` + JSON)**, **Google Charts API**, and **Browser `localStorage`**, integrated live with the existing UTM FSKSM TTMS JSON Web Service.

---

## 1. How to Run Locally

Because the project uses **ES Modules** (`<script type="module">`) with zero build tools, serve the folder over HTTP (not `file://`):

```bash
npx serve
```

Open the local URL shown in your terminal (e.g. `http://localhost:3000`).

### Login & Testing Helpers
- **Student / Lecturer**: Log in using real UTM TTMS Matric / Staff ID and password.
- **Admin**: Username `ADMIN123`, Password `1234` (automatically obtains an elevated `adminSessionId` via TTMS).
- **Floating Role & Clash Demo Menu** *(bottom-right circle button)*: Quickly switch between `Student`, `Lecturer`, and `Admin` views, or toggle **Clash Demo: ON/OFF** to preview sample schedule & venue clashes across all roles.

---

## 2. System Architecture Overview

The application follows a **Client-Server SPA Architecture** integrated with external JSON web services, organized internally into a **3-Layer Modular Frontend Architecture**:

1. **Presentation Layer** (`index.html`, `css/`, `js/pages/`, `js/components/`): Renders responsive mobile views, reusable UI components, and Google Charts visualizations.
2. **Application Layer** (`js/app.js`, `js/services/auth.js`, `js/services/api.js`, `js/services/clashDetector.js`): Manages state-based routing, 2-step authentication, multi-endpoint data aggregation, proactive clash detection, and cache coordination.
3. **Data Layer** (`js/services/storage.js` + External UTM TTMS Web Services): Persists session/cached JSON in `localStorage` and retrieves live JSON entities via `fetch()`.

---

## 3. Project Structure

```text
ttms-mobile-app/
├── index.html                              # App shell loading CSS, Vue 3 CDN, Google Charts CDN, and js/app.js
├── README.md                               # Project documentation, architecture & API/library mapping
├── AGENTS.md                               # Project tech stack constraints & TTMS API specification
├── UserStory.md                            # User stories and acceptance criteria
├── assets/                                 # App logos and static visual assets (TTMSLogo.png, icons)
├── css/                                    # Modular stylesheets (no external CSS framework)
│   ├── base.css                            # App shell, root variables, header, bottom nav, shared UI (.ui-*)
│   ├── home.css                            # Home dashboard base layout
│   ├── timetable.css                       # Personal & Admin curriculum weekly/daily timetable grids
│   ├── auth-profile.css                    # Login page & Profile/Settings page
│   ├── directory.css                       # Lecturer directory/detail, Student directory & Venue schedule/availability
│   ├── analysis.css                        # Analysis page shell, chart containers & clash cards
│   ├── theme.css                           # Analytic navy/ocean/ivory theme & refined dashboard styles
│   └── analysis-modules.css                # Personal Workload, Student Density, Course Enrollment, Lecturer Workload & Print
└── js/
    ├── app.js                              # Root Vue 3 (Options API) controller, state router & background clash runner
    ├── components/
    │   ├── BottomNav.js                    # Bottom navigation bar (Home, Timetable, Analysis, Profile)
    │   ├── ClassDetailModal.js             # Reusable centered modal for class/slot schedule details
    │   └── analysis/
    │       ├── CourseEnrollmentPanel.js    # Admin Course Enrollment Analysis sub-component (US017)
    │       └── StudentDensityPanel.js      # Admin Weekly/Daily Student Density sub-component (US018)
    ├── pages/
    │   ├── admin/
    │   │   └── StudentListPage.js          # Admin-only Student search directory & personal timetable viewer
    │   └── shared/
    │       ├── LoginPage.js                # TTMS login form view
    │       ├── HomePage.js                 # Role-adaptive dashboard (Next Class, Snapshot/Metrics, Quick Actions, Alerts)
    │       ├── TimetablePage.js            # Personal Weekly/Daily timetable (Student/Lecturer) & Faculty Curriculum timetable (Admin)
    │       ├── LecturerListPage.js         # Lecturer search directory & teaching summary cards
    │       ├── LecturerDetailPage.js       # Selected lecturer's subjects, sections & weekly teaching timetable
    │       ├── VenueListPage.js            # Faculty venue directory, room timetable & Check Venue Availability tool
    │       ├── AnalysisPage.js             # Role-adaptive Analytics & Clash Detection container page
    │       └── ProfileSettingPage.js       # User profile summary, session info & logout
    └── services/
        ├── storage.js                      # Safe JSON wrapper around browser localStorage
        ├── auth.js                         # 2-step TTMS login, admin session elevation & session state management
        ├── api.js                          # TTMS AJAX (fetch) client, in-memory/localStorage cache & data aggregators
        ├── clashDetector.js                # Proactive Student, Lecturer & Admin (Student/Lecturer/Venue) clash detection + solutions
        └── clashDemoData.js                # Sample TTMS-format clashing schedules/venues for Clash Demo mode
```

---

## 4. External Libraries, Browser APIs & Web Services

### A. External Frontend Libraries (Loaded via CDN in `index.html`)

| Library | Source / CDN | Purpose | Modules Using It |
| :--- | :--- | :--- | :--- |
| **Vue.js 3 (Global Build)** | `https://unpkg.com/vue@3/dist/vue.global.js` | Reactive UI rendering using **Vue Options API** (`data`, `computed`, `methods`, `watch`, `mounted`, `props`, `$emit`) without a build step. | **All Modules** (`app.js`, all files in `js/pages/` and `js/components/`). |
| **Google Charts API** | `https://www.gstatic.com/charts/loader.js` (`corechart` package) | Renders interactive `ColumnChart`, `BarChart`, and Donut (`PieChart`) data visualizations. | **Timetable & Workload Analysis Module only**:<br>• `AnalysisPage.js` (Personal Workload Mon–Fri `ColumnChart` + Course Hours Donut `PieChart`; Admin Lecturer Workload histogram `ColumnChart` + expanded lecturer daily `ColumnChart`)<br>• `StudentDensityPanel.js` (Student Density `ColumnChart`)<br>• `CourseEnrollmentPanel.js` (Top/Lowest Course Enrollment `BarChart`) |

### B. Browser Native APIs

| Browser API | Wrapper / Service | Purpose | Modules Using It |
| :--- | :--- | :--- | :--- |
| **Fetch API (`fetch()`)** | `js/services/api.js` | Asynchronous HTTP `GET` requests (AJAX) retrieving JSON text from UTM TTMS endpoints. | **All Modules** (Authentication, Home, Timetable, Lecturer/Student Directory, Venue, Clash Detection, Analysis). |
| **Web Storage (`localStorage`)** | `js/services/storage.js` | Client-side JSON persistence for login sessions, active semester cache, and pre-computed clash reports. | • **Authentication Module** (`auth.js` -> `ttms_session`)<br>• **All Data Modules** (`api.js` -> `ttms_cache_*`)<br>• **Clash Detection & Home Alerts** (`clashDetector.js` -> `ttms_clash_report_*`) |

### C. External UTM TTMS Web Services
1. **TTMS JSON Data Web Service**: `http://web.fc.utm.my/ttms/web_man_webservice_json.cgi?entity=...`
2. **TTMS Admin Session Elevation**: `http://web.fc.utm.my/ttms/auth-admin.php?session_id=...` *(elevates a valid user `session_id` to an Admin `session_id` required for protected entities `pensyarah`, `pelajar`, and `subjek_pelajar`)*.

---

## 5. Module-to-API & Library Mapping

| System Module | Frontend Views & Services | TTMS Web Service Entities / Endpoints Used | Libraries & Storage Used |
| :--- | :--- | :--- | :--- |
| **1. Authentication & Role-Based Access** | `LoginPage.js`, `ProfileSettingPage.js`, `app.js`, `auth.js`, `api.js` | • `?entity=authentication&login=...&password=...` (Step 1 login)<br>• `auth-admin.php?session_id=...` (Step 2 admin elevation)<br>• `?entity=sesisemester` (Active academic session & semester) | Vue.js 3, `fetch()`, `localStorage` (`storage.js`) |
| **2. Information & Timetable Viewing**<br>*(Personal, Lecturer, Student & Admin Faculty Timetables + Home Dashboard)* | `HomePage.js`, `TimetablePage.js`, `LecturerListPage.js`, `LecturerDetailPage.js`, `StudentListPage.js`, `ClassDetailModal.js`, `api.js` | • `?entity=sesisemester`<br>• `?entity=pelajar_subjek&no_matrik=...` (Student enrolled courses)<br>• `?entity=pensyarah_subjek&no_pekerja=...` (Lecturer assigned courses)<br>• `?entity=jadual_subjek&sesi=...&semester=...&kod_subjek=...&seksyen=...` (Class day, time & room)<br>• `?entity=pensyarah&session_id=...` *(Protected: Lecturer directory)*<br>• `?entity=pelajar&session_id=...` *(Protected: Admin student directory)*<br>• `?entity=subjek_seksyen` & `?entity=subjek_pensyarah` (Section enrollment & lecturer names)<br>• `?entity=kurikulum` & `?entity=kurikulum_subjek` & `?entity=kurikulum_subjek_elektif` (Admin curriculum timetable) | Vue.js 3, `fetch()`, `localStorage` + in-memory cache (`api.js`), Browser Print (`window.print()` for PDF timetable export) |
| **3. Venue Info, Timetable & Availability** | `VenueListPage.js`, `ClassDetailModal.js`, `api.js` | • `?entity=ruang&kod_fakulti=FSKSM` (Faculty rooms, type, capacity)<br>• `?entity=jadual_ruang&sesi=...&semester=...&kod_ruang=...` (Room schedule slots & availability calculation) | Vue.js 3, `fetch()`, `localStorage` + in-memory cache |
| **4. Clash Detection & Resolution**<br>*(Personal & Faculty-Wide Clashes + Home Alerts)* | `AnalysisPage.js` (*Clash* tab), `HomePage.js` (*Attention & Alerts*), `app.js`, `clashDetector.js`, `clashDemoData.js` | • **Student**: `pelajar_subjek` + `jadual_subjek` + `subjek_seksyen` (conflict-free alternative sections)<br>• **Lecturer**: `pensyarah_subjek` + `jadual_subjek` + `ruang` + `jadual_ruang` (time & venue double-booking detection + substitute rooms)<br>• **Admin**: `stat_students_dayhours`, `stat_lecturers_dayhours`, `subjek_seksyen`, `ruang`, `jadual_ruang` | Vue.js 3, `fetch()`, `localStorage` (`ttms_clash_report_*`) |
| **5. Timetable, Workload, Enrollment & Density Analysis** | `AnalysisPage.js`, `CourseEnrollmentPanel.js`, `StudentDensityPanel.js`, `api.js` | • **Personal Workload (Student/Lecturer)**: `pelajar_subjek` / `pensyarah_subjek` + `jadual_subjek`<br>• **Admin Student Density**: `?entity=stat_students_dayhours&sesi=...&semester=...` (`jsonstr_dtseq` parsed via `JSON.parse`)<br>• **Admin Course Enrollment**: `?entity=subjek_seksyen&sesi=...&semester=...`<br>• **Admin Lecturer Workload**: `?entity=stat_lecturers_dayhours&sesi=...&semester=...` joined with `pensyarah` & `subjek_seksyen` | Vue.js 3, **Google Charts API** (`ColumnChart`, `BarChart`, Donut `PieChart`), `fetch()`, `localStorage` + in-memory cache |
