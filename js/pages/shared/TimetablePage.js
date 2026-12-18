import api from "../../services/api.js";
import auth from "../../services/auth.js";

/**
 * TimetablePage.js — FRONTEND VIEW (Options API: Role-Based Class, Exam & Faculty Timetables)
 * -----------------------------------------------------------------------------
 * Renders two distinct experiences depending on the active role:
 *  - Student & Lecturer: Personal "My Class" / "Exam" tabs with Daily/Weekly
 *    view switcher and proportional hour-by-hour grid blocks.
 *  - Admin: Two-step flow -> (1) Pick a Curriculum, then (2) Inspect all
 *    courses and sections side-by-side across the week (with Year filter).
 */
export default {
  name: "TimetablePage",
  props: {
    currentRole: {
      type: String,
      default: "Student"
    }
  },
  data() {
    return {
      // Student/Lecturer UI state: Class vs Exam tab, Daily vs Weekly grid, active day
      activeTab: "class",
      viewMode: "weekly",
      menuOpen: false,
      selectedDayIndex: 1, // Tuesday, 08 December
      selectedClassEvent: null,
      errorMessage: "",

      // Admin curriculum-wide timetable state (Step 1 selection + Step 2 filters)
      selectedAdminCurriculum: null,
      adminYearFilter: "ALL",
      adminYearMenuOpen: false,
      selectedAdminEvent: null,

      hours: [
        "8:00", "9:00", "10:00", "11:00", "12:00", "13:00",
        "14:00", "15:00", "16:00", "17:00", "18:00", "19:00"
      ],

      weekDays: [
        { key: "mon", short: "Mon", dateNum: "07", fullLabel: "Monday, 07 December" },
        { key: "tue", short: "Tue", dateNum: "08", fullLabel: "Tuesday, 08 December" },
        { key: "wed", short: "Wed", dateNum: "09", fullLabel: "Wednesday, 09 December" },
        { key: "thu", short: "Thu", dateNum: "10", fullLabel: "Thursday, 10 December" },
        { key: "fri", short: "Fri", dateNum: "11", fullLabel: "Friday, 11 December" }
      ],

      adminYearOptions: [
        { value: "ALL", label: "All Years" },
        { value: "Year 1", label: "Year 1" },
        { value: "Year 2", label: "Year 2" },
        { value: "Year 3", label: "Year 3" },
        { value: "Year 4", label: "Year 4" }
      ],

      // TODO (TEAMMATE): Fallback sample timetables — replaced via api.getTimetable() below
      studentEvents: [
        {
          id: "stu-mon-1",
          day: "mon",
          startHour: 9,
          durationHours: 2,
          code: "SECJ1043",
          title: "SECJ1043 Programming Technique",
          section: "Section 02",
          venue: "N28a BT2",
          color: "#DFF5D8"
        },
        {
          id: "stu-tue-1",
          day: "tue",
          startHour: 8,
          durationHours: 2,
          code: "SECI1034",
          title: "SECI1034 Discrete Structure",
          section: "Section 05",
          venue: "N28 BK3",
          color: "#D7E8FF"
        },
        {
          id: "stu-tue-2",
          day: "tue",
          startHour: 11,
          durationHours: 2,
          code: "SECD2613",
          title: "Data Structure & Algorithm",
          section: "Section 01",
          venue: "N28 BK6",
          color: "#F6D7FF"
        },
        {
          id: "stu-wed-1",
          day: "wed",
          startHour: 10,
          durationHours: 2,
          code: "SECR1013",
          title: "SECR1013 Digital Logic",
          section: "Section 03",
          venue: "N28 DK1",
          color: "#FFE6C9"
        },
        {
          id: "stu-thu-1",
          day: "thu",
          startHour: 14,
          durationHours: 2,
          code: "SECP1513",
          title: "SECP1513 Technology & Info Sys",
          section: "Section 01",
          venue: "N28 BK4",
          color: "#D7E8FF"
        },
        {
          id: "stu-fri-1",
          day: "fri",
          startHour: 9,
          durationHours: 2,
          code: "SECI1034",
          title: "SECI1034 Discrete Structure",
          section: "Section 05",
          venue: "N28 BK3",
          color: "#FFF3C4"
        }
      ],

      lecturerEvents: [
        {
          id: "lec-mon-1",
          day: "mon",
          startHour: 8,
          durationHours: 2,
          code: "SECV3104",
          title: "SECV3104 Application Development",
          section: "Section 01 (36 students)",
          venue: "N28 DK2",
          color: "#FFE6C9"
        },
        {
          id: "lec-tue-1",
          day: "tue",
          startHour: 10,
          durationHours: 2,
          code: "SECI1013",
          title: "SECI1013 Discrete Structure",
          section: "Section 05 (38 students)",
          venue: "N28 BK3",
          color: "#D7E8FF"
        },
        {
          id: "lec-tue-2",
          day: "tue",
          startHour: 14,
          durationHours: 2,
          code: "SECV3213",
          title: "SECV3213 Computer Graphics",
          section: "Section 02 (32 students)",
          venue: "N28a BT1",
          color: "#DFF5D8"
        },
        {
          id: "lec-wed-1",
          day: "wed",
          startHour: 15,
          durationHours: 2,
          code: "SECV2113",
          title: "SECV2113 Human Computer Interaction",
          section: "Section 03 (35 students)",
          venue: "Hyflex Room",
          color: "#F6D7FF"
        },
        {
          id: "lec-thu-1",
          day: "thu",
          startHour: 9,
          durationHours: 2,
          code: "SECV3104",
          title: "SECV3104 Application Development",
          section: "Section 02 (34 students)",
          venue: "N28a BT2",
          color: "#FFF3C4"
        }
      ],

      adminCurriculums: [],

      // TODO (TEAMMATE): Fallback Admin curriculum weekly timetable — replaced via api.getCurriculumWeeklyTimetable()
      adminCurriculumSchedules: {
        SECVH: [
          { id: "a1", day: "mon", startHour: 8, durationHours: 2, year: "Year 1", code: "SECR1013", title: "SECR1013 Digital Logic", section: "Sec 01", lecturer: "Dr. Nurul Huda", venue: "N28 DK1", color: "#D7E8FF" },
          { id: "a2", day: "mon", startHour: 8, durationHours: 2, year: "Year 2", code: "SECD2523", title: "SECD2523 Database", section: "Sec 02", lecturer: "Dr. Daniel Tan", venue: "N28 BK4", color: "#DFF5D8" },
          { id: "a3", day: "mon", startHour: 11, durationHours: 2, year: "Year 3", code: "SECV3104", title: "SECV3104 App Development", section: "Sec 01", lecturer: "Dr. Ahmad Razali", venue: "N28 DK2", color: "#FFE6C9" },
          { id: "a4", day: "tue", startHour: 8, durationHours: 2, year: "Year 1", code: "SECI1013", title: "SECI1013 Discrete Structure", section: "Sec 05", lecturer: "Dr. Siti Aminah", venue: "N28 BK3", color: "#F6D7FF" },
          { id: "a5", day: "tue", startHour: 10, durationHours: 2, year: "Year 1", code: "SECI1013", title: "SECI1013 Discrete Structure", section: "Sec 02", lecturer: "Dr. Siti Aminah", venue: "N28 BK5", color: "#FFF3C4" },
          { id: "a6", day: "tue", startHour: 10, durationHours: 2, year: "Year 2", code: "SECV2113", title: "SECV2113 HCI", section: "Sec 01", lecturer: "Dr. Ahmad Razali", venue: "Hyflex Room", color: "#D7E8FF" },
          { id: "a7", day: "tue", startHour: 14, durationHours: 2, year: "Year 3", code: "SECV3213", title: "SECV3213 Computer Graphics", section: "Sec 02", lecturer: "Dr. Ahmad Razali", venue: "N28a BT1", color: "#DFF5D8" },
          { id: "a8", day: "wed", startHour: 9, durationHours: 2, year: "Year 1", code: "SECJ1013", title: "SECJ1013 Programming Tech I", section: "Sec 03", lecturer: "Dr. Mohd Farhan", venue: "N28a BT2", color: "#FFE6C9" },
          { id: "a9", day: "wed", startHour: 14, durationHours: 2, year: "Year 3", code: "SECV3223", title: "SECV3223 Multimedia Proc", section: "Sec 01", lecturer: "Dr. Aisyah Rahman", venue: "N28 BK2", color: "#F6D7FF" },
          { id: "a10", day: "thu", startHour: 10, durationHours: 2, year: "Year 2", code: "SECJ2013", title: "SECJ2013 Data Structures", section: "Sec 01", lecturer: "Dr. Mohd Farhan", venue: "N28 BK6", color: "#D7E8FF" },
          { id: "a11", day: "thu", startHour: 10, durationHours: 2, year: "Year 4", code: "SECV4213", title: "SECV4213 Virtual Reality", section: "Sec 01", lecturer: "Dr. Ahmad Razali", venue: "Graphics Studio 1", color: "#FFF3C4" },
          { id: "a12", day: "fri", startHour: 9, durationHours: 2, year: "Year 1", code: "SECP1513", title: "SECP1513 Tech & Info Sys", section: "Sec 01", lecturer: "Dr. Daniel Tan", venue: "N28 BK4", color: "#DFF5D8" }
        ]
      }
    };
  },
  computed: {
    activeRoleEvents() {
      return this.currentRole === "Lecturer" ? this.lecturerEvents : this.studentEvents;
    },

    selectedDay() {
      return this.weekDays[this.selectedDayIndex];
    },

    dailyEvents() {
      const dayKey = this.selectedDay.key;
      return this.activeRoleEvents.filter((item) => item.day === dayKey);
    },

    // Filters the chosen Admin curriculum's schedule by Year (or shows all years)
    adminEventsForCurriculum() {
      if (!this.selectedAdminCurriculum) return [];
      const code = this.selectedAdminCurriculum.code;
      const baseList = this.adminCurriculumSchedules[code] || this.adminCurriculumSchedules.SECVH.map((item, idx) => ({
        ...item,
        id: `${code}-${idx}`,
        code: `${code.slice(0, 4)}${item.code.slice(4)}`
      }));
      if (this.adminYearFilter === "ALL") return baseList;
      return baseList.filter((item) => item.year === this.adminYearFilter);
    }
  },
  watch: {
    currentRole() {
      this.menuOpen = false;
      this.adminYearMenuOpen = false;
      this.selectedAdminEvent = null;
      this.loadRoleTimetableData();
    }
  },
  watch: {
    currentRole() {
      this.loadRoleTimetableData();
    }
  },
  mounted() {
    this.loadRoleTimetableData();
  },
  methods: {
    eventsForDay(dayKey) {
      return this.activeRoleEvents.filter((item) => item.day === dayKey);
    },

    /**
     * Split overlapping classes on the same day into side-by-side lanes.
     */
    adminEventsForDay(dayKey) {
      const list = this.adminEventsForCurriculum
        .filter((item) => item.day === dayKey)
        .slice()
        .sort((a, b) => a.startHour - b.startHour);

      const positioned = [];
      let cluster = [];
      let clusterEnd = -1;

      function flushCluster() {
        if (!cluster.length) return;
        const total = cluster.length;
        cluster.forEach((ev, idx) => {
          positioned.push({
            ...ev,
            laneIndex: idx,
            totalLanes: total
          });
        });
        cluster = [];
      }

      list.forEach((ev) => {
        const evEnd = ev.startHour + ev.durationHours;
        if (cluster.length && ev.startHour >= clusterEnd) {
          flushCluster();
        }
        cluster.push(ev);
        clusterEnd = Math.max(clusterEnd, evEnd);
      });
      flushCluster();
      return positioned;
    },

    // Converts a class's startHour & durationHours into exact vertical CSS coordinates
    // (each 1-hour slot on the timetable grid is 49.5px tall in 402px design units)
    eventBlockStyle(item) {
      const topUnits = 9 + (item.startHour - 8) * 49.5;
      const heightUnits = item.durationHours * 49.5 - 2;
      return {
        top: `calc(${topUnits} * var(--u))`,
        height: `calc(${heightUnits} * var(--u))`,
        backgroundColor: item.color
      };
    },

    // Extends `eventBlockStyle` so overlapping Admin classes share horizontal width
    adminEventBlockStyle(item) {
      const base = this.eventBlockStyle(item);
      const total = item.totalLanes || 1;
      const lane = item.laneIndex || 0;
      if (total === 1) {
        return base;
      }
      const pct = 100 / total;
      return {
        ...base,
        left: `calc(${lane * pct}% + 1.5 * var(--u))`,
        right: "auto",
        width: `calc(${pct}% - 3 * var(--u))`
      };
    },

    // Day stepper & view mode controls for Student/Lecturer
    prevDay() {
      this.selectedDayIndex = (this.selectedDayIndex - 1 + this.weekDays.length) % this.weekDays.length;
    },

    nextDay() {
      this.selectedDayIndex = (this.selectedDayIndex + 1) % this.weekDays.length;
    },

    selectViewMode(mode) {
      this.viewMode = mode;
      this.menuOpen = false;
    },

    openDayFromWeekly(dayIdx) {
      this.selectedDayIndex = dayIdx;
      this.viewMode = "daily";
    },

    // Fetches timetable data appropriate for the current role from api.js
    async loadRoleTimetableData() {
      const session = auth.getSession();

      if (this.currentRole === "Admin") {
        // CURRENT: Loads fallback `adminCurriculums` unless `api.getCurriculums()` returns live data.
        // WHAT TO CHANGE (SinQi & ZhiHui): Implement `api.getCurriculums()` using `?entity=kurikulum` (cached).
        const remoteCurrs = await api.getCurriculums();
        if (Array.isArray(remoteCurrs) && remoteCurrs.length > 0) {
          this.adminCurriculums = remoteCurrs;
        }
        return;
      }

      // CURRENT: Displays sample `studentEvents` / `lecturerEvents` and an Exam placeholder tab.
      // WHAT TO CHANGE (SinQi):
      //   1. Implement `api.getTimetable(role, userId)` using `pelajar_subjek` / `pensyarah_subjek` -> `jadual_subjek`.
      //   2. Implement `api.getExamTimetable()` using `api.localDbUrl` (TTMS has no exam endpoint)
      //      and replace the `.tt-exam-placeholder` block in the template below with searchable exam cards.
      this.errorMessage = "";
      try {
        const userId = this.currentRole === "Lecturer" ? (session.staffNo || session.username) : session.username;
        const remoteTt = await api.getTimetable(this.currentRole, userId);
        if (Array.isArray(remoteTt)) {
          if (this.currentRole === "Lecturer") this.lecturerEvents = remoteTt;
          else this.studentEvents = remoteTt;
        }
      } catch (err) {
        this.errorMessage = "Unable to connect to the TTMS web data service. Showing offline timetable.";
      }
    },

    openClassDetail(item) {
      this.selectedClassEvent = item;
    },

    closeClassDetail() {
      this.selectedClassEvent = null;
    },

    formatSlotTime(item) {
      const start = `${item.startHour}:00`;
      const end = `${item.startHour + item.durationHours}:00`;
      return `${start} - ${end}`;
    },

    downloadTimetablePdf() {
      window.print();
    },

    // Admin Step 1 -> Step 2: opens the selected curriculum and loads its weekly grid
    async openAdminCurriculum(curr) {
      this.selectedAdminCurriculum = curr;
      this.adminYearFilter = "ALL";
      this.selectedAdminEvent = null;

      // CURRENT: Uses fallback `adminCurriculumSchedules` when `api.getCurriculumWeeklyTimetable()` returns null.
      // WHAT TO CHANGE (SinQi / ZhiHui): Implement `api.getCurriculumWeeklyTimetable(code, semKey)` in `api.js`
      // using `kurikulum_subjek`, `subjek_seksyen`, `jadual_subjek`, and `jadual_ruang`.
      const sem = await api.getActiveSessionSemester();
      const semKey = sem ? `${sem.sesi}-${sem.semester}` : "2026/2027-1";
      const remoteWeekly = await api.getCurriculumWeeklyTimetable(curr.code, semKey);
      if (remoteWeekly) {
        this.adminCurriculumSchedules[curr.code] = remoteWeekly;
      }
    },

    // Admin Step 2 -> Step 1: goes back to the curriculum picker list
    backToCurriculumSelect() {
      this.selectedAdminCurriculum = null;
      this.adminYearMenuOpen = false;
      this.selectedAdminEvent = null;
    },

    selectAdminYear(val) {
      this.adminYearFilter = val;
      this.adminYearMenuOpen = false;
      this.selectedAdminEvent = null;
    }
  },
  /*
   * TEMPLATE — HTML OUTPUT:
   * - Top branch (`v-if="currentRole === 'Admin'"`): Curriculum picker list OR
   *   multi-lane faculty-wide Weekly timetable grid with a Year filter.
   * - Bottom branch (`v-else`): Student/Lecturer My Class / Exam tabs with Daily
   *   day-card view and Weekly overview grid.
   */
  template: `
    <!-- ADMIN TIMETABLE: Step 1 (Select Curriculum) -> Step 2 (Faculty-Wide Weekly View) -->
    <section v-if="currentRole === 'Admin'" class="tt-page">
      <div v-if="!selectedAdminCurriculum" class="adm-tt-select-page">
        <div class="curr-top-row">
          <span class="curr-code-pill">Faculty Wide</span>
          <span class="curr-year-pill" style="cursor: default;">Sem 1, 26/27</span>
        </div>


        <div class="curr-list">
          <button
            v-for="curr in adminCurriculums"
            :key="curr.code"
            type="button"
            class="curr-card"
            :class="{ 'curr-card-enrolled': curr.highlighted }"
            @click="openAdminCurriculum(curr)"
          >
            <span class="curr-card-body">
              <span class="curr-card-code">{{ curr.code }}</span>
              <span class="curr-card-name">{{ curr.name }}</span>
              <span class="adm-curr-meta">{{ curr.coursesCount }} Courses • {{ curr.sectionsCount }} Sections</span>
            </span>
            <svg class="curr-chevron" viewBox="0 0 9 15" fill="none" aria-hidden="true">
              <path d="M1.5 1.5L7.5 7.5L1.5 13.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
          </button>
        </div>
      </div>

      <div v-else>
        <div class="adm-tt-bar">
          <div class="adm-tt-bar-left">
            <button type="button" class="adm-tt-back-pill" @click="backToCurriculumSelect">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <polyline points="15 18 9 12 15 6"></polyline>
              </svg>
              <span>Curriculums</span>
            </button>
            <span class="adm-tt-curr-badge">{{ selectedAdminCurriculum.code }}</span>
          </div>

          <div class="curr-year-wrap">
            <button
              type="button"
              class="curr-year-pill"
              aria-haspopup="listbox"
              :aria-expanded="adminYearMenuOpen"
              @click="adminYearMenuOpen = !adminYearMenuOpen"
            >
              <span>{{ adminYearFilter === 'ALL' ? 'All Years' : adminYearFilter }}</span>
              <svg :class="{ open: adminYearMenuOpen }" viewBox="0 0 12 8" fill="none" aria-hidden="true">
                <path d="M1.5 1.5L6 6L10.5 1.5" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
              </svg>
            </button>

            <div v-if="adminYearMenuOpen" class="tt-view-menu" role="listbox" aria-label="Filter by Year">
              <button
                v-for="opt in adminYearOptions"
                :key="opt.value"
                type="button"
                role="option"
                class="tt-view-option"
                :class="{ active: adminYearFilter === opt.value }"
                :aria-selected="adminYearFilter === opt.value"
                @click="selectAdminYear(opt.value)"
              >
                {{ opt.label }}
              </button>
            </div>
          </div>
        </div>

        <div class="tt-card">
          <header class="tt-card-header">
            <div class="tt-weekly-days-row">
              <div></div>
              <div
                v-for="day in weekDays"
                :key="day.key"
                class="tt-week-day-btn"
                style="cursor: default;"
              >
                <span>{{ day.short }}</span>
                <span class="tt-week-day-num">{{ day.dateNum }}</span>
              </div>
            </div>
          </header>

          <div class="tt-grid-body">
            <div class="tt-time-col" aria-hidden="true">
              <div v-for="hour in hours" :key="hour" class="tt-time-slot">
                {{ hour }}
              </div>
            </div>

            <div class="tt-events-area">
              <div class="tt-hour-lines" aria-hidden="true">
                <div v-for="hour in hours" :key="hour" class="tt-hour-line"></div>
              </div>

              <div class="tt-weekly-cols">
                <div v-for="day in weekDays" :key="day.key" class="tt-weekly-col">
                  <button
                    v-for="item in adminEventsForDay(day.key)"
                    :key="item.id"
                    type="button"
                    class="tt-week-event"
                    :class="{ 'tt-event-split': item.totalLanes > 1 }"
                    :style="adminEventBlockStyle(item)"
                    :title="item.title + ' • ' + item.section + ' • ' + item.venue"
                    @click="selectedAdminEvent = item"
                  >
                    <span class="tt-week-event-code">{{ item.code }}</span>
                    <span class="tt-week-event-meta">{{ item.section }}</span>
                    <span class="tt-week-event-meta">{{ item.venue }}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div v-if="selectedAdminEvent" class="adm-tt-detail-bar">
            <div class="adm-tt-detail-info">
              <p class="adm-tt-detail-title">
                {{ selectedAdminEvent.title }} ({{ selectedAdminEvent.section }})
              </p>
              <p class="adm-tt-detail-sub">
                {{ selectedAdminEvent.year }} • {{ selectedAdminEvent.lecturer }} • {{ selectedAdminEvent.venue }}
              </p>
            </div>
            <button
              type="button"
              class="adm-tt-detail-close"
              aria-label="Close course details"
              @click="selectedAdminEvent = null"
            >
              &times;
            </button>
          </div>
        </div>
      </div>
    </section>

    <!-- STUDENT & LECTURER TIMETABLE -->
    <section v-else class="tt-page">
      <!-- Top Row: Folder Tabs + Daily/Weekly Dropdown -->
      <div class="tt-top-bar">
        <div class="tt-tabs" role="tablist" aria-label="Timetable Tabs">
          <button
            type="button"
            role="tab"
            class="tt-tab tt-tab-class"
            :class="{ active: activeTab === 'class' }"
            :aria-selected="activeTab === 'class'"
            @click="activeTab = 'class'"
          >
            My Class
          </button>
        </div>

        <div v-if="activeTab === 'class'" class="tt-view-control" style="display: flex; align-items: center; gap: calc(8 * var(--u));">
          <button
            v-if="viewMode === 'weekly'"
            type="button"
            class="tt-view-pill"
            aria-label="Download Weekly Timetable PDF"
            @click="downloadTimetablePdf"
          >
            <span>PDF</span>
          </button>
          <button
            type="button"
            class="tt-view-pill"
            aria-haspopup="listbox"
            :aria-expanded="menuOpen"
            @click="menuOpen = !menuOpen"
          >
            <span>{{ viewMode === 'daily' ? 'Daily' : 'Weekly' }}</span>
            <svg :class="{ open: menuOpen }" viewBox="0 0 12 8" fill="none" aria-hidden="true">
              <path d="M1.5 1.5L6 6L10.5 1.5" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
          </button>

          <div v-if="menuOpen" class="tt-view-menu" role="listbox" aria-label="Timetable View">
            <button
              type="button"
              role="option"
              class="tt-view-option"
              :class="{ active: viewMode === 'daily' }"
              :aria-selected="viewMode === 'daily'"
              @click="selectViewMode('daily')"
            >
              Daily
            </button>
            <button
              type="button"
              role="option"
              class="tt-view-option"
              :class="{ active: viewMode === 'weekly' }"
              :aria-selected="viewMode === 'weekly'"
              @click="selectViewMode('weekly')"
            >
              Weekly
            </button>
          </div>
        </div>
      </div>

      <!-- Exception Flow Error Banner -->
      <p v-if="errorMessage" class="login-error" style="margin-bottom: calc(10 * var(--u));">{{ errorMessage }}</p>

      <!-- Main Timetable Card -->
      <div class="tt-card">
        <template v-if="true">
          <!-- Card Header: Daily or Weekly -->
          <header class="tt-card-header">
            <div v-if="viewMode === 'daily'" class="tt-daily-header-row">
              <h2 class="tt-date-title">{{ selectedDay.fullLabel }}</h2>
              <div class="tt-day-nav">
                <button type="button" class="tt-day-nav-btn" aria-label="Previous day" @click="prevDay">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <polyline points="15 18 9 12 15 6"></polyline>
                  </svg>
                </button>
                <button type="button" class="tt-day-nav-btn" aria-label="Next day" @click="nextDay">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <polyline points="9 18 15 12 9 6"></polyline>
                  </svg>
                </button>
              </div>
            </div>

            <div v-else>
              <div class="tt-weekly-days-row">
                <div></div>
                <button
                  v-for="(day, idx) in weekDays"
                  :key="day.key"
                  type="button"
                  class="tt-week-day-btn"
                  :class="{ active: idx === selectedDayIndex }"
                  @click="openDayFromWeekly(idx)"
                >
                  <span>{{ day.short }}</span>
                  <span class="tt-week-day-num">{{ day.dateNum }}</span>
                </button>
              </div>
            </div>
          </header>

          <!-- Calendar Grid -->
          <div class="tt-grid-body">
            <div class="tt-time-col" aria-hidden="true">
              <div v-for="hour in hours" :key="hour" class="tt-time-slot">
                {{ hour }}
              </div>
            </div>

            <div class="tt-events-area">
              <div class="tt-hour-lines" aria-hidden="true">
                <div v-for="hour in hours" :key="hour" class="tt-hour-line"></div>
              </div>

              <!-- Daily View Blocks -->
              <div v-if="viewMode === 'daily'" class="tt-daily-events">
                <article
                  v-for="item in dailyEvents"
                  :key="item.id"
                  class="tt-event-block"
                  style="cursor: pointer;"
                  :style="eventBlockStyle(item)"
                  @click="openClassDetail(item)"
                >
                  <h3 class="tt-event-title">{{ item.title }}</h3>
                  <p class="tt-event-meta">{{ item.section }}</p>
                  <p class="tt-event-meta">{{ item.venue }}</p>
                </article>

                <div v-if="!dailyEvents.length" class="tt-empty-day">
                  No class scheduled for the selected period.
                </div>
              </div>

              <!-- Weekly View Columns -->
              <div v-else class="tt-weekly-cols">
                <div v-for="(day, idx) in weekDays" :key="day.key" class="tt-weekly-col">
                  <button
                    v-for="item in eventsForDay(day.key)"
                    :key="item.id"
                    type="button"
                    class="tt-week-event"
                    :style="eventBlockStyle(item)"
                    :title="item.title + ' • ' + item.section + ' • ' + item.venue"
                    @click="openClassDetail(item)"
                  >
                    <span class="tt-week-event-code">{{ item.code }}</span>
                    <span class="tt-week-event-meta">{{ item.section }}</span>
                    <span class="tt-week-event-meta">{{ item.venue }}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </template>
      </div>

      <!-- Alternative Flow 1: Detailed Class Information Card Modal -->
      <div v-if="selectedClassEvent" class="notif-modal-backdrop" @click.self="closeClassDetail">
        <div class="notif-modal-card" role="dialog" aria-modal="true" aria-label="Class Details">
          <div class="notif-modal-head">
            <h2 class="notif-modal-title">{{ selectedClassEvent.code }}</h2>
            <button type="button" class="notif-close-btn" aria-label="Close class details" @click="closeClassDetail">
              &times;
            </button>
          </div>
          <div class="ven-list" style="gap: calc(6 * var(--u));">
            <p class="ven-name">{{ selectedClassEvent.courseName || selectedClassEvent.title }}</p>
            <p class="ven-location">Section: {{ selectedClassEvent.section }}</p>
            <p class="ven-location">Lecturer: {{ selectedClassEvent.lecturer || 'Faculty Lecturer' }}</p>
            <p class="ven-location">Time: {{ formatSlotTime(selectedClassEvent) }}</p>
            <p class="ven-location">Venue: {{ selectedClassEvent.venue }}</p>
          </div>
        </div>
      </div>
    </section>
  `
};
