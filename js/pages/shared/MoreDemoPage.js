/**
 * MoreDemoPage.js — COMPLETE WORKING API EXAMPLE FOR TEAMMATES (Options API)
 * =============================================================================
 * Opened from the "More" quick button on the Home screen.
 *
 * PURPOSE:
 *   Shows Dr. Goh's sample lecturer card & timetable initially, then lets the
 *   user search any lecturer by NAME or Staff ID (`no_pekerja`) to fetch that
 *   lecturer's live profile info and weekly teaching timetable from UTM TTMS.
 *
 * ACTUAL DATA FLOW (FRONTEND <-> SERVICE <-> TTMS API):
 *   1. Initial view (`data()` + empty `mounted()`):
 *        - Before searching any name, displays ONLY Dr. Goh's sample card and
 *          3 sample timetable blocks (`FALLBACK_LECTURERS[0]`, `dataSource: "sample"`).
 *        - No quick-selection lecturer-name buttons are rendered.
 *   2. User submits the Search form (`loadLecturerFromApi()`):
 *        - Blank query -> resets cleanly back to Dr. Goh's sample.
 *        - Non-empty query -> calls `api.fetchLiveLecturerExample(query)`:
 *            (a) `api.getActiveSessionSemester({ allowLiveDemo: true })`
 *                -> Fetches `?entity=sesisemester` ONCE, caches in memory +
 *                   `localStorage`, and reuses `{ sesi, semester }` on every search.
 *            (b) Resolves the lecturer's assigned subjects (`targetSubjects`)
 *                and name from `query`:
 *                  - Numeric ID  -> uses `query` directly as `no_pekerja`,
 *                                   fetches `?entity=pensyarah_subjek&no_pekerja=...` (cached),
 *                                   then looks up lecturer name (`pensyarah` if
 *                                   `adminSessionId` exists, else `?entity=subjek_pensyarah`).
 *                  - Name search -> if `adminSessionId` exists, searches cached
 *                                   `?entity=pensyarah` -> `?entity=pensyarah_subjek`;
 *                                   otherwise (Public Mode), searches cached
 *                                   `?entity=subjek_seksyen` by `sec.pensyarah`, which
 *                                   already includes each subject, section, and student count.
 *            (c) `?entity=jadual_subjek&sesi=...&semester=...&kod_subjek=...&seksyen=...`
 *                -> Runs in parallel (`Promise.all`) for every valid subject+section
 *                   (cached per subject+section), maps `(hari, masa, ruang)` via
 *                   `mapTtmsDayToKey()` & `mapTtmsSlotToHour()`, and merges consecutive
 *                   hours with `mergeConsecutiveSlots()`.
 *   3. Vue updates `this.lecturerInfo`, `this.scheduleEvents`, and `this.dataSource = "live"`,
 *      re-rendering the summary card and `.tt-card` timetable grid automatically.
 *      Clicking any class block sets `this.selectedEvent` to show the detail bar.
 *   4. If the live request fails (e.g., CORS on `file://`, offline, or no match found),
 *      `catch (err)` falls back to searching `FALLBACK_LECTURERS`, sets
 *      `dataSource = "fallback"`, and shows `errorMessage` above Dr. Goh / matched sample.
 *
 * WHAT TEAMMATES CAN COPY & REUSE IN THEIR OWN PAGES:
 *   - Copy the `loading` / `errorMessage` / `dataSource` state pattern in `data()`.
 *   - Copy `try { ... } catch (err) { ... } finally { this.loading = false; }`.
 *   - Reuse `api.getJson()`, `api.cachedFetch()`, `api.getActiveSessionSemester()`,
 *     `api.mapTtmsDayToKey()`, `api.mapTtmsSlotToHour()`, and `api.mergeConsecutiveSlots()`.
 *   - Reuse `eventsForDay(dayKey)` and `eventBlockStyle(item)` for weekly grids.
 */
(function () {
  // Sample fallback lecturers used ONLY if live TTMS fetch fails (e.g., CORS / offline)
  const FALLBACK_LECTURERS = [
    {
      noPekerja: "L1012",
      name: "Dr. Goh Eg Su (Sample)",
      department: "SECVH • FSKSM",
      subjectCount: 2,
      totalStudents: 72,
      subjects: [
        { code: "SECV3104", name: "Application Development", section: "01", students: 36 },
        { code: "SECV3213", name: "Computer Graphics", section: "02", students: 36 }
      ],
      schedule: [
        { id: "fb-g1", day: "mon", startHour: 10, durationHours: 2, code: "SECV3104", title: "SECV3104 Application Development", section: "Sec 01", venue: "N28 DK2", color: "#D7E8FF" },
        { id: "fb-g2", day: "tue", startHour: 14, durationHours: 2, code: "SECV3213", title: "SECV3213 Computer Graphics", section: "Sec 02", venue: "N28a BT1", color: "#F6D7FF" },
        { id: "fb-g3", day: "wed", startHour: 9, durationHours: 2, code: "SECV3104", title: "SECV3104 Application Development", section: "Sec 01", venue: "Hyflex Room", color: "#DFF5D8" }
      ]
    },
    {
      noPekerja: "L1024",
      name: "Dr. Ahmad Razali (Sample)",
      department: "SECVH • FSKSM",
      subjectCount: 2,
      totalStudents: 64,
      subjects: [
        { code: "SECV3104", name: "Application Development", section: "03", students: 34 },
        { code: "SECV4213", name: "Virtual Reality", section: "01", students: 30 }
      ],
      schedule: [
        { id: "fb-a1", day: "mon", startHour: 8, durationHours: 2, code: "SECV3104", title: "SECV3104 Application Development", section: "Sec 03", venue: "N28 BK2", color: "#FFE6C9" },
        { id: "fb-a2", day: "wed", startHour: 14, durationHours: 2, code: "SECV3213", title: "SECV3213 Computer Graphics", section: "Sec 01", venue: "Graphics Studio 1", color: "#D7E8FF" },
        { id: "fb-a3", day: "fri", startHour: 10, durationHours: 2, code: "SECV4213", title: "SECV4213 Virtual Reality", section: "Sec 01", venue: "N28a BT2", color: "#DFF5D8" }
      ]
    },
    {
      noPekerja: "L1038",
      name: "Dr. Siti Aminah (Sample)",
      department: "SECVH • FSKSM",
      subjectCount: 2,
      totalStudents: 70,
      subjects: [
        { code: "SECI1013", name: "Discrete Structure", section: "05", students: 38 },
        { code: "SECV2113", name: "Human Computer Interaction", section: "01", students: 32 }
      ],
      schedule: [
        { id: "fb-s1", day: "tue", startHour: 8, durationHours: 2, code: "SECI1013", title: "SECI1013 Discrete Structure", section: "Sec 05", venue: "N28 BK3", color: "#D7E8FF" },
        { id: "fb-s2", day: "thu", startHour: 15, durationHours: 2, code: "SECV2113", title: "SECV2113 HCI", section: "Sec 01", venue: "Hyflex Room", color: "#F6D7FF" }
      ]
    }
  ];

  window.TTMS.pages.shared.MoreDemoPage = {
    name: "MoreDemoPage",

    data() {
      return {
        // Accepts either Lecturer Name (e.g. "Johanna") or Staff ID (no_pekerja)
        searchQuery: "",
        // REUSABLE STATE: loading flag + error message + source label ("sample" / "live" / "fallback")
        loading: false,
        errorMessage: "",
        dataSource: "sample",
        usedAdminSession: false,
        activeSesi: "2026/2027",
        activeSemester: 1,

        // Before searching any name, display only Dr. Goh sample
        lecturerInfo: FALLBACK_LECTURERS[0],
        // Weekly timetable slots (initialized with Dr. Goh sample; updated by TTMS `jadual_subjek` on search)
        scheduleEvents: FALLBACK_LECTURERS[0].schedule,
        // Clicked block shown in the bottom detail bar
        selectedEvent: null,

        // Timetable hours displayed down the left column (8:00 AM to 7:00 PM)
        hours: [
          "8:00", "9:00", "10:00", "11:00", "12:00", "13:00",
          "14:00", "15:00", "16:00", "17:00", "18:00", "19:00"
        ]
      };
    },

    computed: {
      // Dynamically shows Sun–Thu, Mon–Fri, or Sun–Fri depending on which days exist in the slots
      weekDays() {
        const hasSun = this.scheduleEvents.some((ev) => ev.day === "sun");
        const hasFri = this.scheduleEvents.some((ev) => ev.day === "fri");
        const hasSat = this.scheduleEvents.some((ev) => ev.day === "sat");
        if (hasSun || hasFri || hasSat) {
          const cols = [];
          if (hasSun) cols.push({ key: "sun", short: "Sun" });
          cols.push(
            { key: "mon", short: "Mon" },
            { key: "tue", short: "Tue" },
            { key: "wed", short: "Wed" },
            { key: "thu", short: "Thu" }
          );
          if (hasFri || !hasSun) cols.push({ key: "fri", short: "Fri" });
          if (hasSat) cols.push({ key: "sat", short: "Sat" });
          return cols;
        }
        return [
          { key: "mon", short: "Mon" },
          { key: "tue", short: "Tue" },
          { key: "wed", short: "Wed" },
          { key: "thu", short: "Thu" },
          { key: "fri", short: "Fri" }
        ];
      },

      gridStartHour() {
        const has7am = this.scheduleEvents.some((ev) => ev.startHour < 8);
        return has7am ? 7 : 8;
      },

      displayHours() {
        return this.gridStartHour === 7
          ? ["7:00", ...this.hours]
          : this.hours;
      }
    },

    // Display Dr. Goh sample initially; live TTMS fetch runs when user searches a name/ID.
    // (Teammates building auto-load pages can call `this.loadLecturerFromApi()` here.)
    mounted() {},

    methods: {
      /**
       * REUSABLE FETCH METHOD:
       * Calls `api.fetchLiveLecturerExample(query)` using the typed Name/ID
       * and updates Vue `data()`. Blank search resets back to Dr. Goh sample.
       */
      async loadLecturerFromApi(overrideQuery = null) {
        const api = window.TTMS.services.api;
        const query = String(overrideQuery !== null ? overrideQuery : this.searchQuery || "").trim();
        this.errorMessage = "";
        this.selectedEvent = null;

        if (!query) {
          this.loading = false;
          this.dataSource = "sample";
          this.lecturerInfo = FALLBACK_LECTURERS[0];
          this.scheduleEvents = FALLBACK_LECTURERS[0].schedule;
          return;
        }

        this.loading = true;
        console.log("[MoreDemoPage] Starting fetch for query:", query);
        try {
          const result = await api.fetchLiveLecturerExample(query);
          console.log("[MoreDemoPage] Live API success:", result);
          this.dataSource = "live";
          this.usedAdminSession = Boolean(result.usedAdminSession);
          this.activeSesi = result.sesi;
          this.activeSemester = result.semester;
          this.lecturerInfo = result.lecturer;
          this.scheduleEvents = result.schedule;
        } catch (err) {
          console.warn("[MoreDemoPage] Live API failed, using fallback:", err);
          // Offline / CORS fallback: also supports searching fallback lecturers by name or ID
          const q = query.toLowerCase();
          const fallbackMatches = FALLBACK_LECTURERS.filter(
            (l) =>
              l.name.toLowerCase().includes(q) ||
              l.noPekerja.toLowerCase().includes(q)
          );
          const picked = fallbackMatches[0] || FALLBACK_LECTURERS[0];

          this.dataSource = "fallback";
          this.activeSesi = "2026/2027";
          this.activeSemester = 1;
          this.lecturerInfo = picked;
          this.scheduleEvents = picked.schedule;

          const noFallbackHit = fallbackMatches.length === 0;
          this.errorMessage = noFallbackHit
            ? `Live TTMS unavailable (${err.message || "CORS/Network"}), and no sample lecturer matched "${query}".`
            : `Live TTMS fetch failed (${err.message || "Network/CORS"}). Showing matching sample data below.`;
        } finally {
          this.loading = false;
        }
      },

      // REUSABLE HELPER: Returns only the timetable blocks belonging to a specific day column
      eventsForDay(dayKey) {
        return this.scheduleEvents.filter((item) => item.day === dayKey);
      },

      // REUSABLE HELPER: Calculates top offset and height on the proportional `--u` grid
      eventBlockStyle(item) {
        const topUnits = 9 + (item.startHour - this.gridStartHour) * 49.5;
        const heightUnits = item.durationHours * 49.5 - 2;
        return {
          top: `calc(${topUnits} * var(--u))`,
          height: `calc(${heightUnits} * var(--u))`,
          backgroundColor: item.color
        };
      }
    },

    /*
     * TEMPLATE — HTML OUTPUT:
     * 1. Top Search Bar (search by Lecturer Name or Staff ID) + Search button
     * 2. Status pill (Sample Preview / Live TTMS API / Fallback Sample)
     * 3. Lecturer Info summary card + assigned subject pills
     * 4. Weekly teaching timetable grid (reusing `.tt-card` from style.css)
     */
    template: `
      <section class="lec-detail-page">
        <!-- Lecturer Name / Staff ID Search Bar -->
        <form class="demo-fetch-row" @submit.prevent="loadLecturerFromApi()">
          <input
            v-model="searchQuery"
            type="search"
            class="lec-search-input demo-staff-input"
            placeholder="Search lecturer name or Staff ID..."
            aria-label="Search lecturer by name or Staff ID"
          />
          <button type="submit" class="demo-fetch-btn" :disabled="loading">
            {{ loading ? 'Loading...' : 'Search' }}
          </button>
        </form>

        <!-- API Connection Status Pill -->
        <div class="demo-status-row">
          <span
            class="ven-status-tag"
            :class="dataSource === 'live' ? 'tag-available' : 'tag-used'"
          >
            {{ dataSource === 'live' ? 'Live TTMS API' : (loading ? 'Connecting...' : (dataSource === 'fallback' ? 'Fallback Sample' : 'Sample Preview')) }}
          </span>
          <span class="lec-count">
            {{ usedAdminSession ? 'Admin Session • ' : 'Public Mode • ' }}{{ activeSesi }} • Sem {{ activeSemester }}
          </span>
        </div>

        <p v-if="errorMessage" class="demo-error-box">
          {{ errorMessage }}
        </p>

        <!-- Lecturer Info Summary Card -->
        <article class="lec-detail-summary">
          <div class="lec-card-header-row">
            <h1 class="lec-name">{{ lecturerInfo.name }}</h1>
            <span class="lec-curr-pill">{{ lecturerInfo.noPekerja }}</span>
          </div>

          <div class="lec-meta-lines">
            <span class="lec-meta-line">{{ lecturerInfo.department }}</span>
            <span class="lec-meta-line">
              Subjects: {{ lecturerInfo.subjectCount }} • Total Students: {{ lecturerInfo.totalStudents }}
            </span>
          </div>

          <div v-if="lecturerInfo.subjects && lecturerInfo.subjects.length" class="demo-subject-list">
            <span
              v-for="sub in lecturerInfo.subjects"
              :key="sub.code + '-' + sub.section"
              class="lec-curr-tag"
            >
              {{ sub.code }} (Sec {{ sub.section }})
            </span>
          </div>
        </article>

        <!-- Lecturer Weekly Timetable Grid -->
        <div class="tt-card">
          <header class="tt-card-header">
            <div class="tt-weekly-days-row" :style="{ gridTemplateColumns: 'calc(51.68 * var(--u)) repeat(' + weekDays.length + ', minmax(0, 1fr))' }">
              <div></div>
              <div
                v-for="day in weekDays"
                :key="day.key"
                class="tt-week-day-btn"
                style="cursor: default;"
              >
                <span>{{ day.short }}</span>
              </div>
            </div>
          </header>

          <div class="tt-grid-body">
            <div class="tt-time-col" aria-hidden="true">
              <div v-for="hour in displayHours" :key="hour" class="tt-time-slot">
                {{ hour }}
              </div>
            </div>

            <div class="tt-events-area">
              <div class="tt-hour-lines" aria-hidden="true">
                <div v-for="hour in displayHours" :key="hour" class="tt-hour-line"></div>
              </div>

              <div class="tt-weekly-cols" :style="{ gridTemplateColumns: 'repeat(' + weekDays.length + ', minmax(0, 1fr))' }">
                <div v-for="day in weekDays" :key="day.key" class="tt-weekly-col">
                  <button
                    v-for="item in eventsForDay(day.key)"
                    :key="item.id"
                    type="button"
                    class="tt-week-event"
                    :style="eventBlockStyle(item)"
                    :title="item.title + ' • ' + item.section + ' • ' + item.venue"
                    @click="selectedEvent = item"
                  >
                    <span class="tt-week-event-code">{{ item.code }}</span>
                    <span class="tt-week-event-meta">{{ item.section }}</span>
                    <span class="tt-week-event-meta">{{ item.venue }}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div v-if="selectedEvent" class="adm-tt-detail-bar">
            <div class="adm-tt-detail-info">
              <p class="adm-tt-detail-title">
                {{ selectedEvent.title }} ({{ selectedEvent.section }})
              </p>
              <p class="adm-tt-detail-sub">
                {{ selectedEvent.venue }} • {{ selectedEvent.startHour }}:00 – {{ selectedEvent.startHour + selectedEvent.durationHours }}:00
              </p>
            </div>
            <button
              type="button"
              class="adm-tt-detail-close"
              aria-label="Close course details"
              @click="selectedEvent = null"
            >
              &times;
            </button>
          </div>
        </div>
      </section>
    `
  };
})();
