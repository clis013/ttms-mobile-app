# UTM FSKSM TTMS Mobile Viewer — Team Guide

Mobile-friendly, **read-only** timetable viewer built on the UTM FSKSM TTMS JSON Web Service (`http://web.fc.utm.my/ttms/web_man_webservice_json.cgi`).

> **Working Live Reference Example:** Open the app and click **More** on the Home screen (`#/more`).  
> Look at [js/pages/shared/MoreDemoPage.js](js/pages/shared/MoreDemoPage.js) and `fetchLiveLecturerExample()` in [js/services/api.js](js/services/api.js) to see a complete working API call from start to finish.

---

## 1. How the Code Is Built (Vue 3 CDN — No npm / No Build Tools)

**Important:** This project **does NOT use `npm`, Vite, Webpack, or `.vue` files** (as required by [AGENTS.md](AGENTS.md)).  
Vue 3 and Google Charts are loaded directly via `<script>` tags in [index.html](index.html), so you can open and run the app without installing packages or running a build command.

### There Are Two Types of `.js` Files in This Project

1. **Service Files (`js/services/`) — Plain JavaScript (NOT Vue):**
   - [storage.js](js/services/storage.js), [auth.js](js/services/auth.js), and [api.js](js/services/api.js) are just normal JavaScript objects filled with helper functions (`login()`, `getJson()`, `cachedFetch()`, etc.).
   - They do **not** have `data()`, `mounted()`, `watch`, or `template`.

2. **Page & UI Files (`js/pages/`, [BottomNav.js](js/components/BottomNav.js), [app.js](js/app.js)) — Vue 3 Options API:**
   - Every page is a Vue component object stored on the global browser `window` object (`window.TTMS.pages...`).
   - Using `window.TTMS...` lets [index.html](index.html) load each file with a regular `<script src="...">` tag (which avoids `file://` CORS errors when you double-click `index.html`), and then [js/app.js](js/app.js) connects them all inside `Vue.createApp({ components: { ... } }).mount("#app")`.

### What Each Keyword Inside a Page File Means

| Keyword | Plain-English Meaning |
| :--- | :--- |
| `name` | Name of the page component (for Vue debugging). |
| `props` | Inputs sent **down** from [app.js](js/app.js) / [index.html](index.html) into your page (e.g. `currentRole` tells your page if user is `"Student"`, `"Lecturer"`, or `"Admin"`). |
| `emits` | Signals your page sends **up** to [app.js](js/app.js) via `this.$emit("navigate", ...)` to change screens. |
| `data()` | The page's **live variables** (e.g., `searchQuery`, `lecturers`, `loading`). Whenever you update `this.lecturers = ...`, Vue automatically updates the screen. |
| `computed` | Values calculated automatically from `data()` (e.g., `filteredEvents` updates immediately whenever `searchQuery` changes). |
| `watch` | Watches a variable or prop (like `currentRole`) and automatically re-runs a function when it changes (e.g., reloading data if you switch demo roles). |
| `mounted()` | Runs **once automatically** right after the page appears on screen. This is where you trigger your initial API load. |
| `methods` | Your page's action functions (e.g., what happens when the user clicks Search, switches tabs, or loads API data). |
| `template` | The HTML of that page using Vue syntax (`{{ variable }}`, `v-if`, `v-for`, `v-model`, `@click`). |

*(Note: A few pages wrap their file in `(function () { ... })();` — that just keeps private sample arrays inside that file so names don't clash with other files.)*

---

## 2. Project Folder Structure (Shared vs Role-Restricted Pages)

```text
TTMS/
├── index.html                           # App shell + <script> loading order
├── css/style.css                        # Mobile-scaled stylesheet (--u unit, single-dash CSS)
└── js/
    ├── app.js                           # Root Vue app, hash router (#/...), role guards (ROLE_ONLY_ROUTES)
    ├── components/
    │   └── BottomNav.js                 # Shared 4-tab bottom navigation bar
    ├── services/
    │   ├── storage.js                   # Creates window.TTMS + JSON localStorage helper
    │   ├── auth.js                      # 2-step TTMS login (authentication -> auth-admin.php)
    │   └── api.js                       # ALL fetch() calls, caching, and TTMS helpers live here
    └── pages/
        ├── shared/                      # Pages shared across roles (adapt UI via `currentRole` prop)
        │   ├── LoginPage.js
        │   ├── HomePage.js              # Student/Lecturer schedule OR Admin alerts
        │   ├── TimetablePage.js         # Student/Lecturer Daily+Weekly OR Admin Curriculum View
        │   ├── CurriculumPage.js        # Student direct OR Lecturer/Admin 2-step selector
        │   ├── CurriculumSectionListPage.js
        │   ├── AnalysisPage.js          # Student (2 tabs) / Lecturer (3 tabs) / Admin (3 tabs)
        │   ├── ProfileSettingPage.js    # Role-specific profile & Lecturer Google Chart
        │   ├── StarPage.js
        │   ├── AnnouncementPage.js
        │   ├── LecturerListPage.js
        │   ├── LecturerDetailPage.js
        │   ├── VenueListPage.js
        │   ├── EventsPage.js
        │   └── MoreDemoPage.js          # Working live API reference example
        ├── student/                     # Student-only pages
        │   └── CurriculumSectionDetailPage.js
        └── admin/                       # Admin-only pages (blocked for Student & Lecturer in app.js)
            └── StudentListPage.js
```

**Role Access Guards in [js/app.js](js/app.js):**
- `ROLE_ONLY_ROUTES` locks `students` (`#/students` -> [StudentListPage.js](js/pages/admin/StudentListPage.js)) to `["Admin"]` only. Student/Lecturer users are redirected back to `#/home`.

---

## 3. Which Files Each Member Can Touch (Avoid Merge Conflicts)

**Rule:** Only edit the pages and `api.js` functions assigned to you. Look at the inline `TODO` comments inside each file for exact instructions on what the current code does, what to change, and which TTMS entities to use.

| Member | Module | Page Files You Own | `api.js` Methods You Own |
| :--- | :--- | :--- | :--- |
| **SinQi** | Info & Timetable Viewing | • [LecturerListPage.js](js/pages/shared/LecturerListPage.js)<br>• [LecturerDetailPage.js](js/pages/shared/LecturerDetailPage.js)<br>• [StudentListPage.js](js/pages/admin/StudentListPage.js)<br>• [EventsPage.js](js/pages/shared/EventsPage.js)<br>• [TimetablePage.js](js/pages/shared/TimetablePage.js) *(Daily/Weekly/Exam/Admin timetable)*<br>• [HomePage.js](js/pages/shared/HomePage.js) *(Today's schedule section)* | • `getTimetable()`<br>• `getExamTimetable()`<br>• `getLecturers()`<br>• `getLecturerSchedule()`<br>• `getStudents()`<br>• `getEvents()` |
| **ZhiHui** | Venue Info & Availability + Course & Curriculum | • [VenueListPage.js](js/pages/shared/VenueListPage.js)<br>• [CurriculumPage.js](js/pages/shared/CurriculumPage.js)<br>• [CurriculumSectionListPage.js](js/pages/shared/CurriculumSectionListPage.js)<br>• [CurriculumSectionDetailPage.js](js/pages/student/CurriculumSectionDetailPage.js) | • `getVenues()`<br>• `getCurriculums()`<br>• `getCoursesByCurriculum()`<br>• `getCourseSections()`<br>• `getSectionDetail()`<br>• `getCurriculumWeeklyTimetable()` |
| **Nicole** | Timetable & Workload Analysis | • [AnalysisPage.js](js/pages/shared/AnalysisPage.js) *(Student: `Timetable`; Lecturer: `Workload` & `Timetable`; Admin: `Student` & `Course`)*<br>• [ProfileSettingPage.js](js/pages/shared/ProfileSettingPage.js) *(workload numbers & donut chart)* | • `getWorkloadAnalysis()`<br>• `getProfile()` |
| **Vera** | Clash Detection & Authentication | • [js/services/auth.js](js/services/auth.js)<br>• [LoginPage.js](js/pages/shared/LoginPage.js)<br>• [js/app.js](js/app.js) *(login/logout & role guards)*<br>• [HomePage.js](js/pages/shared/HomePage.js) *(Clash quick button & Admin Alerts)*<br>• [AnalysisPage.js](js/pages/shared/AnalysisPage.js) *(`Clash` tab for all 3 roles)* | • `getAdminSession()`<br>• `getAdminAlerts()`<br>• New clash helper methods (e.g. `detectPersonalClashes()`, `detectFacultyClashes()`) |

> **Shared Files Note:**  
> - `HomePage.js`: **SinQi** wires upcoming schedules; **Vera** wires Clash quick button & Admin Alerts.  
> - `AnalysisPage.js`: **Nicole** wires `Timetable` / `Workload` / `Student` / `Course` tabs; **Vera** wires the `Clash` tab data.  
> - [AnnouncementPage.js](js/pages/shared/AnnouncementPage.js) & [StarPage.js](js/pages/shared/StarPage.js): Shared UI placeholders (coordinate before editing).

---

## 4. Current Status: What Is Done vs What You Need to Do

### Member 1: SinQi — Info & Timetable Viewing
- **Already Done:** UI for `HomePage`, `TimetablePage` (Student/Lecturer Daily & Weekly grid + Admin Curriculum picker + multi-lane grid), `LecturerListPage`, `LecturerDetailPage`, `StudentListPage` (Admin guard included), and `EventsPage` (search + cards). Shared helpers in `api.js` (`getActiveSessionSemester()`, `mapTtmsDayToKey()`, `mapTtmsSlotToHour()`, `mergeConsecutiveSlots()`, plus working example `fetchLiveLecturerExample()`).
- **What You Need to Do:**
  1. Implement `api.getTimetable(role, userId)`, `api.getLecturers()`, `api.getLecturerSchedule(id)`, and `api.getStudents()` in `api.js`.
  2. Add a Student Timetable detail view/modal when Admin clicks a student in `StudentListPage.js`.
  3. Wire `api.getExamTimetable()` and `api.getEvents()` to `localDbUrl` (TTMS CGI has no exam/events endpoints), and build the `TimetablePage` Exam tab UI (with search).
  4. Wire Admin `TimetablePage` weekly grid to `api.getCurriculumWeeklyTimetable()` (coordinate with ZhiHui).

### Member 2: ZhiHui — Venue Info & Course / Curriculum Info
- **Already Done:** `VenueListPage.js` UI (search + Block filter + status pill), `CurriculumPage.js` UI (Student direct Year 1–4 Compulsory/Elective + Lecturer/Admin shared 2-step `Select Curriculum` -> Course list), `CurriculumSectionListPage.js` UI, and `CurriculumSectionDetailPage.js` skeleton.
- **What You Need to Do:**
  1. Implement `api.getVenues()` (`ruang` + fresh `jadual_ruang` check against Days `1..5` × Slots `2..11`) and optional room schedule detail when clicking a venue.
  2. Implement `api.getCurriculums()` (`kurikulum`) and `api.getCoursesByCurriculum(code, year)` (`kurikulum_subjek` + `kurikulum_subjek_elektif`, matching Student's `kod_kursus` from `pelajar_subjek`).
  3. Implement `api.getCourseSections(courseCode)` (`subjek_seksyen` + `jadual_subjek` + `pelajar_subjek`) and `api.getSectionDetail(code, sec)` (`subjek_pelajar` with `adminSessionId`), and finish `CurriculumSectionDetailPage.js` UI.

### Member 3: Nicole — Timetable & Workload Analysis
- **Already Done:** `AnalysisPage.js` full role tabs UI (Student: `Timetable | Clash`; Lecturer: `Workload | Timetable | Clash`; Admin: `Student | Course | Clash`), Google Charts (`ColumnChart`, `BarChart`, `PieChart`) + offline CSS bar fallback, `ProfileSettingPage.js` Lecturer donut chart, and `api.parseJsonField()` helper.
- **What You Need to Do:**
  1. Implement `api.getWorkloadAnalysis(role)` in `api.js`:
     - Student: `pelajar_subjek` + `jadual_subjek` (weekly hours, busiest day, daily hours/gaps).
     - Lecturer: `stat_lecturers_dayhours` or `pensyarah_subjek` + `jadual_subjek` (weekly working hours, assigned courses, per-course & daily breakdown).
     - Admin (`Student` tab): `stat_students_dayhours` -> parse `jsonstr_dtseq` with `this.parseJsonField()` to count students per `(day, time)`.
     - Admin (`Course` tab): `subjek_seksyen` -> rank course demand & flag sections with `< 15` students.
  2. Implement `api.getProfile(role, userId)` for `ProfileSettingPage.js`.

### Member 4: Vera — Clash Detection & Authentication
- **Already Done:** `auth.js` 2-step login (`authentication` -> `auth-admin.php`), session storage + cache clearing on logout, `LoginPage.js` UI, `app.js` route guards, `HomePage.js` Admin alert cards, and `AnalysisPage.js` `Clash` tab UI for all 3 roles.
- **What You Need to Do:**
  1. Test real TTMS login in `auth.js` / `LoginPage.js` (verify Admin `description` role mapping if Admin accounts return a different label).
  2. Implement clash calculation in `api.js` (TTMS has no clash endpoint):
     - Personal Clashes + Alternative Section Solution (Student/Lecturer): compare `(hari, masa)`, then inspect `subjek_seksyen` + `jadual_subjek` for non-clashing sections.
     - Faculty-Wide Clashes (Admin): detect Venue (`jadual_ruang`), Lecturer (`pensyarah_subjek` / `stat_lecturers_dayhours`), and Cohort (`kod_kursus` + `tahun_kursus` + `jadual_subjek`) clashes.
  3. Feed live clash data into `api.getAdminAlerts()` (`HomePage.js`) and `AnalysisPage.js` `Clash` tab, and wire `HomePage.js` `Clash` quick button (`route: "analysis"`).

---

## 5. How API Fetching Works (Plain-English Flow + Code Template)

### How the Flow Works (Step by Step in Plain Words)

Think of the app like a **restaurant**:
- Your **Vue Page** (e.g. `VenueListPage.js`) is the **Dining Table** — it only knows how to display food (data) on the screen. It **never** drives to the market (`fetch("http://...")`) by itself.
- **`js/services/api.js`** is the **Kitchen** — it knows UTM TTMS's web addresses, talks to the TTMS server, caches shared ingredients so we don't buy them twice, and puts the finished dish into the exact shape your page needs.

**Here is what happens from the moment a user opens your page:**
1. **Page opens (`mounted()`) or user clicks a button:** Your page calls one method in `api.js` (for example: *"Hey `api.js`, please give me `getVenues()`"*).
2. **Offline / Sample guard:** `api.js` first checks if `this.baseUrl` is turned on. If `this.baseUrl` is still empty (`""`), `api.js` immediately returns `null`, so your page stays safe and displays its sample fallback array.
3. **Reuse active semester (`getActiveSessionSemester()`):** Almost every TTMS query needs `{ sesi, semester }`. `api.js` fetches `sesisemester` **only once**, saves it in memory + `localStorage`, and reuses it on every later page.
4. **Fetch once or fetch fresh (`cachedFetch()` vs `getJson()`):**
   - For shared lists (`kurikulum`, `pensyarah`, `subjek_seksyen`), `api.js` checks `cachedFetch(...)`: if we already downloaded that list earlier, it hands back the saved copy immediately without hitting the network again.
   - Otherwise `getJson()` builds the URL, sends a `fetch()` GET request to UTM TTMS, and converts the text response into JavaScript objects (`response.json()`).
5. **Chaining (when TTMS needs 2 steps):** For timetables, TTMS gives your subject codes in Step 1 (`pelajar_subjek` / `pensyarah_subjek`), and then `api.js` uses `Promise.all(...)` to fetch the time & room (`jadual_subjek`) for all subjects at the same time instead of one by one.
6. **Shape & return:** `api.js` renames TTMS Malay field names (`kod_subjek`, `nama_subjek`) into the simple property names your page template already uses (`code`, `name`), and returns the array.
7. **Screen updates automatically:** Back in your page, `if (remote) { this.items = remote; }` puts the live array into `data()`. Vue detects the change and refreshes the HTML (`v-for`, `{{ }}`) automatically! If the server fails or CORS blocks it, `catch (err)` handles the error cleanly so your sample items remain visible instead of a blank screen.

*(Note: All `fetch()` calls live inside `api.js`. Newer pages use `async / await` + `try / catch`, while 3 early stubs — `AnnouncementPage.js`, `EventsPage.js`, `VenueListPage.js` — use `.then(...)`. Both work identically; use the `async / await` template below when updating or adding pages.)*

---

### Copy-Paste Template (Part 1: Inside `js/services/api.js`)

```javascript
async getYourFeatureData(filterValue) {
  // 1. Keep sample UI working when baseUrl is ""
  if (!this.baseUrl) return null;

  // 2. Get current { sesi, semester } (fetched ONCE and reused automatically)
  const sem = await this.getActiveSessionSemester();

  // 3. Fetch data from TTMS (wrap in this.cachedFetch if it's a shared list)
  const rows = await this.cachedFetch(
    `my_key_${sem.sesi}_${sem.semester}`,
    () => this.getJson("", {
      entity: "subjek_seksyen",     // Replace with the entity name from AGENTS.md
      sesi: sem.sesi,
      semester: sem.semester
    })
  );

  // 4. Optional Step 2 chaining in parallel:
  // const schedules = await Promise.all(
  //   rows.map((r) => this.getJson("", { entity: "jadual_subjek", ... }))
  // );

  // 5. Convert TTMS fields into the exact shape your page's data() expects
  return Array.isArray(rows) ? rows.map((r) => ({
    code: r.kod_subjek,
    name: r.nama_subjek
  })) : [];
},
```

### Copy-Paste Template (Part 2: Inside Your Vue Page File)

```javascript
data() {
  return {
    loading: false,
    errorMessage: "",
    items: [
      // Keep your sample fallback items here so offline preview still works
    ]
  };
},

mounted() {
  this.loadMyData();
},

methods: {
  async loadMyData() {
    const api = window.TTMS.services.api;
    this.loading = true;
    this.errorMessage = "";

    try {
      const remote = await api.getYourFeatureData(this.selectedFilter);
      if (remote) {
        this.items = remote; // Replaces fallback with live TTMS data
      }
    } catch (err) {
      console.warn("[MyPage] Live fetch failed:", err);
      this.errorMessage = err.message || "Unable to load live data.";
    } finally {
      this.loading = false;
    }
  }
}
```

**For Local DB POST requests** (Announcements, Exam Timetable, Faculty Events):
```javascript
const res = await window.TTMS.services.api.postJson("/endpoint.php", { id: 123 });
```

---

## 6. Rules & Checklist Before Testing / Pushing to GitHub

1. **Follow Syllabus Rules ([AGENTS.md](AGENTS.md)):**
   - **Vue 3 Options API only:** No `npm`, no Vite, no `.vue` files, no `setup()`, `ref()`, `reactive()`, or `onMounted()`.
   - **No jQuery & No Direct DOM Edits:** Never use `$()` or `document.getElementById()` / `.innerHTML` — update Vue `data()` instead.
   - **CSS Rules:** Single-dash class names only (`.my-card`), no `--` or `__`, keep `--u` ratios intact.
   - **Read-Only App:** No create/update/delete calls against TTMS.
2. **Protected Endpoints Require Real Login (`adminSessionId`):**
   - `pensyarah`, `pelajar`, and `subjek_pelajar` need `window.TTMS.services.auth.getSession().adminSessionId`, which is empty (`""`) during Quick Fill Demo (`demo1234`). Test those with a real UTM TTMS account.
3. **Missing TTMS Endpoints -> `localDbUrl`:**
   - Exam Timetable, Announcements, and Faculty Events do not exist in TTMS CGI — use `api.localDbUrl`.
4. **Turning On Live API & How to Run the App:**
   - Set `baseUrl: "http://web.fc.utm.my/ttms/web_man_webservice_json.cgi"` in [js/services/api.js](js/services/api.js).
   - Open [index.html](index.html) and press **`F5`** in your editor/browser to run the app directly (all scripts use classic `<script>` tags so running `index.html` works out of the box with no build tools or server setup).
   - Open Browser DevTools (`F12` -> **Console**) to verify live `[TTMS API]`, `[TTMS Cache]`, and `[TTMS Auth]` logs.
