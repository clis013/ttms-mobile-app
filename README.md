# TTMS Mobile App (FSKSM Timetable System)

A mobile-first web application for viewing UTM FSKSM timetables, built with **HTML5**, **CSS3**, **Vue 3 (Options API)**, **ES Modules**, and **Google Charts API**, connected to the UTM TTMS JSON web service.

---

## How to Run Locally

Because the project uses **ES Modules** (`<script type="module">`), it must be served over HTTP (not `file://`):

```bash
npx serve
```

Then open the `http://localhost:3000` URL shown in your terminal.

### Login Credentials
- **Student / Lecturer**: Log in with your real UTM TTMS Matric/Staff ID and password.
- **Admin**: Username `ADMIN123`, Password `1234` (automatically elevates `adminSessionId` via TTMS).

---

## Current Project Structure

| Folder / File | Description |
| --- | --- |
| `index.html` | Main HTML entry point loading Vue 3, Google Charts, `css/style.css`, and `js/app.js` (`type="module"`). |
| `js/app.js` | Root Vue controller managing state-based routing, role-based access (`Student`, `Lecturer`, `Admin`), and back-button navigation. |
| `js/services/storage.js` | Safe `localStorage` JSON wrapper. |
| `js/services/auth.js` | 2-step TTMS authentication (`?entity=authentication` → `auth-admin.php`) + Admin login + logout. |
| `js/services/api.js` | TTMS API client (`getJson`, `cachedFetch`, `getActiveSessionSemester`, `getTimetable`, `getCurriculumWeeklyTimetable`, `getLecturers`, `getStudents`, `getVenues`, `getVenueSchedule`). |
| `js/components/BottomNav.js` | Reusable bottom navigation bar (`Home`, `Star`, `Analysis`, `Profile`). |
| `js/pages/shared/` | Shared & role-adaptive pages: `LoginPage.js`, `HomePage.js`, `TimetablePage.js`, `LecturerListPage.js`, `LecturerDetailPage.js`, `VenueListPage.js`, `AnalysisPage.js`, `StarPage.js`, `ProfileSettingPage.js`. |
| `js/pages/admin/` | Admin-only page: `StudentListPage.js` (student directory & timetable). |
| `css/style.css` | Custom mobile-first stylesheet (no external CSS framework). |
| `assets/` | Logos and images (`TTMSLogo.png`). |

---

## Module & Use Case Status (Teammate Handoff)

### Implemented with Live TTMS Data
- **Authentication (Login & Logout)**: `auth.js`, `LoginPage.js`, `ProfileSettingPage.js`.
- **View Personal Timetable (Student & Lecturer)**: `TimetablePage.js` + `api.getTimetable()` (Weekly default, Daily toggle, Class Detail modal, PDF print).
- **View Faculty-Wide Timetable (Admin)**: `TimetablePage.js` + `api.getCurriculums()` + `api.getCurriculumWeeklyTimetable()` (with Year filter and merged sections like `Sec 4-6`).
- **View Lecturer Info & Timetable**: `LecturerListPage.js` + `LecturerDetailPage.js` + `api.getLecturers()`.
- **View Student Info & Timetable (Admin Only)**: `StudentListPage.js` + `api.getStudents()` (paginated).
- **View Venue Info, Schedule & Availability**: `VenueListPage.js` + `api.getVenues()` + `api.getVenueSchedule()`.

### Remaining Work for Teammates
- **Clash Detection (`AnalysisPage.js`)**: Connect the Student, Lecturer, and Admin (Student & Time, Lecturer & Time, Space & Time) clash detection tabs to live TTMS overlap calculations.
- **Timetable & Workload Analysis (`AnalysisPage.js`)**: Connect `api.getWorkloadAnalysis()` using `stat_students_dayhours`, `stat_lecturers_dayhours`, and `subjek_seksyen`.
- **Starred / Saved Items (`StarPage.js`)**: Persist starred items in `localStorage` via `storage.js`.
