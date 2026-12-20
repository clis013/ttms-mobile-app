import api from "../../services/api.js";
import auth from "../../services/auth.js";
import ClassDetailModal from "../../components/ClassDetailModal.js";

/**
 * TimetablePage.js — FRONTEND VIEW (Options API: Personal & Faculty-Wide Timetables)
 * -----------------------------------------------------------------------------
 * Renders two role-based timetable experiences connected to live TTMS APIs:
 *  - Student & Lecturer (US003):
 *      • "Your Schedule" header + burnt-amber Weekly/Daily dropdown pill (+ PDF export)
 *      • Stacked dateNum / day headers (e.g. 14 Mon .. 18 Fri for 17/12 test week)
 *      • Left 8:00–19:00 time column on warm ivory canvas + 5 separate white day strips
 *      • Pastel class blocks showing Course Name, short Section (Sec XX), and Venue
 *      • Tap any block -> centered Class Detail modal
 *  - Admin (Faculty-Wide Timetable, US005):
 *      • Step 1: Select a programme (`kod_kursus`) from live `api.getCurriculums()`
 *      • Step 2: Inspect the programme's active semester weekly timetable (default Year 1)
 *                matched against TTMS curriculum, with a top-right Year dropdown pill
 */
export default {
  name: "TimetablePage",
  components: { ClassDetailModal },
  props: {
    currentRole: {
      type: String,
      default: "Student"
    }
  },
  data() {
    return {
      viewMode: "weekly",
      printingWeekly: false,
      menuOpen: false,
      selectedDayIndex: api.getTodayWeekdayIndex(),
      selectedClassEvent: null,
      loadingTimetable: false,
      errorMessage: "",

      // Admin kod_kursus faculty-wide timetable state
      activeSemInfo: null,
      selectedAdminCurriculum: null,
      adminYearFilter: "Year 1",
      adminYearMenuOpen: false,
      adminListLoading: false,
      adminLoading: false,
      adminErrorMessage: "",
      selectedAdminEvent: null,

      hours: [
        "8:00", "9:00", "10:00", "11:00", "12:00", "13:00",
        "14:00", "15:00", "16:00", "17:00", "18:00", "19:00"
      ],

      weekDays: api.getCurrentWeekDays(),

      adminYearOptions: [
        { value: "Year 1", label: "Year 1" },
        { value: "Year 2", label: "Year 2" },
        { value: "Year 3", label: "Year 3" },
        { value: "Year 4", label: "Year 4" }
      ],

      // Offline demo fallback schedules (replaced automatically when live TTMS data loads)
      studentEvents: [
        {
          id: "stu-tue-1",
          day: "tue",
          startHour: 8,
          durationHours: 2,
          code: "SECI1013",
          title: "SECI1013 Discrete Structure",
          courseName: "Discrete Structure",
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
          title: "SECD2613 Data Structure & Algorithm",
          courseName: "Data Structure & Algorithm",
          section: "Section 01",
          venue: "N28 BK6",
          color: "#F6D7FF"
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
          courseName: "Application Development",
          section: "Section 01",
          venue: "N28 DK2",
          color: "#D7E8FF"
        },
        {
          id: "lec-tue-1",
          day: "tue",
          startHour: 10,
          durationHours: 2,
          code: "SECI1013",
          title: "SECI1013 Discrete Structure",
          courseName: "Discrete Structure",
          section: "Section 05",
          venue: "N28 BK3",
          color: "#F6D7FF"
        },
        {
          id: "lec-thu-1",
          day: "thu",
          startHour: 14,
          durationHours: 2,
          code: "SECV3213",
          title: "SECV3213 Computer Graphics",
          courseName: "Computer Graphics",
          section: "Section 02",
          venue: "N28a BT1",
          color: "#DFF5D8"
        }
      ],

      adminCurriculums: [],
      adminCurriculumSchedules: {}
    };
  },
  computed: {
    activeRoleEvents() {
      return this.currentRole === "Lecturer" ? this.lecturerEvents : this.studentEvents;
    },

    selectedDay() {
      return this.weekDays[this.selectedDayIndex] || this.weekDays[0];
    },

    dailyEvents() {
      const dayKey = this.selectedDay.key;
      return this.activeRoleEvents
        .filter((item) => item.day === dayKey)
        .slice()
        .sort((a, b) => a.startHour - b.startHour);
    },

    adminEventsForCurriculum() {
      if (!this.selectedAdminCurriculum) return [];
      const key = `${this.selectedAdminCurriculum.code}__${this.adminYearFilter}`;
      return this.adminCurriculumSchedules[key] || [];
    },

    activeSemShortLabel() {
      if (!this.activeSemInfo || !this.activeSemInfo.sesi) return "Sem 1, 26/27";
      const parts = String(this.activeSemInfo.sesi).split("/");
      const shortSesi = parts.length === 2
        ? `${parts[0].slice(-2)}/${parts[1].slice(-2)}`
        : this.activeSemInfo.sesi;
      return `Sem ${this.activeSemInfo.semester}, ${shortSesi}`;
    },

    activeSemLongLabel() {
      if (!this.activeSemInfo || !this.activeSemInfo.sesi) return "Sem 1, 2026/2027";
      return `Sem ${this.activeSemInfo.semester}, ${this.activeSemInfo.sesi}`;
    }
  },
  watch: {
    currentRole() {
      this.menuOpen = false;
      this.adminYearMenuOpen = false;
      this.selectedClassEvent = null;
      this.selectedAdminEvent = null;
      this.weekDays = api.getCurrentWeekDays();
      this.selectedDayIndex = api.getTodayWeekdayIndex();
      this.loadRoleTimetableData();
    }
  },
  mounted() {
    this.weekDays = api.getCurrentWeekDays();
    this.selectedDayIndex = api.getTodayWeekdayIndex();
    this.loadRoleTimetableData();

    // Ensure printing/PDF export always restores view state after print dialog closes
    this.onAfterPrint = () => {
      this.printingWeekly = false;
    };
    window.addEventListener("afterprint", this.onAfterPrint);
  },
  unmounted() {
    if (this.onAfterPrint) {
      window.removeEventListener("afterprint", this.onAfterPrint);
      this.onAfterPrint = null;
    }
  },
  methods: {
    /**
     * Positions overlapping events on the same day into side-by-side lanes;
     * single non-overlapping classes span 100% of the white column strip.
     */
    layoutDayLanes(rawList) {
      const list = rawList.slice().sort((a, b) => a.startHour - b.startHour);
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

    eventsForDay(dayKey) {
      return this.layoutDayLanes(
        this.activeRoleEvents.filter((item) => item.day === dayKey)
      );
    },

    adminEventsForDay(dayKey) {
      return this.layoutDayLanes(
        this.adminEventsForCurriculum.filter((item) => item.day === dayKey)
      );
    },

    // Extracts clean course name without repeating the leading subject code
    displayCourseName(item) {
      if (item.courseName && item.courseName !== item.code) {
        return item.courseName;
      }
      const raw = String(item.title || item.code || "").trim();
      if (item.code && raw.toUpperCase().startsWith(String(item.code).toUpperCase())) {
        const stripped = raw.slice(String(item.code).length).trim();
        if (stripped) return stripped;
      }
      return raw;
    },

    // Formats "Section 05" -> "Sec 05" to fit cleanly inside weekly column blocks
    displayShortSection(item) {
      const raw = String(item.section || "").trim();
      if (!raw) return "";
      return raw.replace(/^Section\s+/i, "Sec ").replace(/\s*\(.*\)$/, "");
    },

    // Max lines for the course title inside a weekly block based on hour height
    courseTitleClampStyle(item) {
      const dur = Number(item.durationHours) || 1;
      const maxLines = dur >= 3 ? 4 : dur >= 2 ? 3 : 1;
      return {
        WebkitLineClamp: String(maxLines),
        lineClamp: String(maxLines)
      };
    },

    // Vertical & horizontal CSS positioning (49.8u per hour across 12 hours = 597.6u)
    stripBlockStyle(item) {
      const slotH = 49.8;
      const topUnits = 3.5 + (item.startHour - 8) * slotH;
      const heightUnits = item.durationHours * slotH - 5;
      const base = {
        top: `calc(${topUnits} * var(--u))`,
        height: `calc(${heightUnits} * var(--u))`,
        backgroundColor: item.color || "#D7E8FF"
      };
      const total = item.totalLanes || 1;
      const lane = item.laneIndex || 0;
      if (total <= 1) {
        return base;
      }
      const pct = 100 / total;
      return {
        ...base,
        left: `calc(${lane * pct}% + 1 * var(--u))`,
        right: "auto",
        width: `calc(${pct}% - 2 * var(--u))`
      };
    },

    dailyBlockStyle(item) {
      const slotH = 49.8;
      const topUnits = 3.5 + (item.startHour - 8) * slotH;
      const heightUnits = item.durationHours * slotH - 5;
      return {
        top: `calc(${topUnits} * var(--u))`,
        height: `calc(${heightUnits} * var(--u))`,
        backgroundColor: item.color || "#D7E8FF"
      };
    },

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

    async loadRoleTimetableData() {
      const session = auth.getSession();

      if (this.currentRole === "Admin") {
        this.adminErrorMessage = "";
        this.adminListLoading = true;
        try {
          const [sem, remoteCurrs] = await Promise.all([
            api.getActiveSessionSemester(),
            api.getCurriculums()
          ]);
          if (sem) this.activeSemInfo = sem;
          if (Array.isArray(remoteCurrs)) {
            this.adminCurriculums = remoteCurrs;
          }
        } catch (err) {
          this.adminErrorMessage = "Unable to connect to the TTMS web data service.";
        } finally {
          this.adminListLoading = false;
        }
        return;
      }

      this.errorMessage = "";
      this.loadingTimetable = true;
      try {
        const userId =
          this.currentRole === "Lecturer"
            ? session.staffNo || session.username
            : session.username;
        if (!userId) return;
        const remoteTt = await api.getTimetable(this.currentRole, userId);
        if (Array.isArray(remoteTt) && (remoteTt.length > 0 || session.role === this.currentRole)) {
          if (this.currentRole === "Lecturer") this.lecturerEvents = remoteTt;
          else this.studentEvents = remoteTt;
        }
      } catch (err) {
        this.errorMessage = "Unable to connect to the TTMS web data service.";
      } finally {
        this.loadingTimetable = false;
      }
    },

    openClassDetail(item) {
      this.selectedClassEvent = item;
    },

    closeClassDetail() {
      this.selectedClassEvent = null;
    },

    formatSlotTime(item) {
      if (!item) return "";
      const start = `${item.startHour}:00`;
      const end = `${item.startHour + item.durationHours}:00`;
      return `${start} - ${end}`;
    },

    formatDayFull(dayKey) {
      const map = {
        mon: "Monday",
        tue: "Tuesday",
        wed: "Wednesday",
        thu: "Thursday",
        fri: "Friday",
        sat: "Saturday",
        sun: "Sunday"
      };
      return map[String(dayKey || "").toLowerCase()] || dayKey || "-";
    },

    formatModalTitle(item) {
      if (!item) return "";
      const name = this.displayCourseName(item);
      if (item.code && name && name.toUpperCase() !== String(item.code).toUpperCase()) {
        return `${item.code} - ${name}`;
      }
      return item.code || name || "";
    },

    formatVenueDisplay(item) {
      if (!item) return "TBA";
      if (item.venueName && item.venue && item.venueName !== item.venue) {
        return `${item.venue} (${item.venueName})`;
      }
      return item.venueName || item.venue || "TBA";
    },

    downloadTimetablePdf() {
      this.menuOpen = false;
      this.selectedClassEvent = null;
      this.printingWeekly = true;
      this.$nextTick(() => {
        window.setTimeout(() => {
          window.print();
          // Fallback reset for browsers that delay or skip afterprint
          this.printingWeekly = false;
        }, 80);
      });
    },

    formatYearsRange(curr) {
      const years = Array.isArray(curr && curr.years) && curr.years.length ? curr.years : [1, 2, 3, 4];
      if (years.length === 1) return `Year ${years[0]}`;
      return `Years ${years[0]}-${years[years.length - 1]}`;
    },

    buildYearOptions(curr) {
      const years = Array.isArray(curr && curr.years) && curr.years.length ? curr.years : [1, 2, 3, 4];
      return years.map((y) => ({
        value: `Year ${y}`,
        label: `Year ${y}`
      }));
    },

    async loadAdminCurriculumTimetable(curr, yearLabel) {
      if (!curr) return;
      const cacheKey = `${curr.code}__${yearLabel}`;
      this.adminErrorMessage = "";
      this.selectedAdminEvent = null;

      if (Array.isArray(this.adminCurriculumSchedules[cacheKey])) {
        this.adminLoading = false;
        return;
      }

      this.adminLoading = true;
      try {
        const remoteWeekly = await api.getCurriculumWeeklyTimetable(curr.code, yearLabel);
        if (Array.isArray(remoteWeekly)) {
          this.adminCurriculumSchedules[cacheKey] = remoteWeekly;
        } else {
          this.adminCurriculumSchedules[cacheKey] = [];
        }
      } catch (err) {
        this.adminErrorMessage = "Unable to retrieve timetable data from the TTMS web data service.";
        this.adminCurriculumSchedules[cacheKey] = [];
      } finally {
        this.adminLoading = false;
      }
    },

    async openAdminCurriculum(curr) {
      this.selectedAdminCurriculum = curr;
      this.adminYearOptions = this.buildYearOptions(curr);
      this.adminYearFilter = this.adminYearOptions.some((o) => o.value === "Year 1")
        ? "Year 1"
        : (this.adminYearOptions[0] ? this.adminYearOptions[0].value : "Year 1");
      this.adminYearMenuOpen = false;
      await this.loadAdminCurriculumTimetable(curr, this.adminYearFilter);
    },

    backToCurriculumSelect() {
      this.selectedAdminCurriculum = null;
      this.adminYearMenuOpen = false;
      this.adminErrorMessage = "";
      this.selectedAdminEvent = null;
    },

    async selectAdminYear(val) {
      this.adminYearFilter = val;
      this.adminYearMenuOpen = false;
      await this.loadAdminCurriculumTimetable(this.selectedAdminCurriculum, val);
    }
  },
  template: `
    <!-- ADMIN TIMETABLE (US005): Step 1 (Select kod_kursus) -> Step 2 (Weekly Strip Grid with Year Dropdown) -->
    <section v-if="currentRole === 'Admin'" class="tt-strip-page">
      <div v-if="!selectedAdminCurriculum" class="adm-tt-select-page">
        <div class="tt-sched-topbar">
          <h1 class="tt-sched-heading">Faculty Timetable</h1>
          <span class="tt-mode-pill adm-sem-static">{{ activeSemShortLabel }}</span>
        </div>

        <div class="tt-admin-pad">
          <p v-if="adminErrorMessage" class="login-error tt-error-msg">{{ adminErrorMessage }}</p>
          <p v-else-if="adminListLoading" class="adm-tt-status">Loading programmes...</p>

          <div v-else-if="adminCurriculums.length" class="curr-list">
            <button
              v-for="curr in adminCurriculums"
              :key="curr.code"
              type="button"
              class="curr-card"
              @click="openAdminCurriculum(curr)"
            >
              <span class="curr-card-body">
                <span class="curr-card-code">{{ curr.code }}</span>
                <span class="curr-card-name">{{ curr.name }}</span>
                <span class="adm-curr-meta">{{ curr.studentCount || 0 }} Students • {{ formatYearsRange(curr) }}</span>
              </span>
              <svg class="curr-chevron" viewBox="0 0 9 15" fill="none" aria-hidden="true">
                <path d="M1.5 1.5L7.5 7.5L1.5 13.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
              </svg>
            </button>
          </div>

          <p v-else class="adm-tt-status">No programme records found for the current semester.</p>
        </div>
      </div>

      <div v-else>
        <div class="tt-sched-topbar">
          <div class="adm-tt-bar-left">
            <button type="button" class="adm-tt-back-pill" @click="backToCurriculumSelect">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <polyline points="15 18 9 12 15 6"></polyline>
              </svg>
              <span>Programmes</span>
            </button>
            <span class="adm-tt-curr-badge">{{ selectedAdminCurriculum.code }}</span>
          </div>

          <div class="tt-mode-wrap">
            <button
              type="button"
              class="tt-mode-pill"
              aria-haspopup="listbox"
              :aria-expanded="adminYearMenuOpen"
              @click="adminYearMenuOpen = !adminYearMenuOpen"
            >
              <span>{{ adminYearFilter }}</span>
              <svg :class="{ open: adminYearMenuOpen }" viewBox="0 0 12 8" fill="none" aria-hidden="true">
                <path d="M1.5 1.5L6 6L10.5 1.5" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" />
              </svg>
            </button>

            <div v-if="adminYearMenuOpen" class="tt-view-menu" role="listbox" aria-label="Select Student Year">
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

        <p class="adm-tt-subtitle">{{ activeSemLongLabel }} • {{ selectedAdminCurriculum.name }}</p>
        <p v-if="adminErrorMessage" class="login-error tt-error-msg">{{ adminErrorMessage }}</p>
        <p v-if="adminLoading" class="tt-loading-hint">Loading {{ selectedAdminCurriculum.code }} {{ adminYearFilter }} timetable...</p>

        <!-- Stacked Date Number + Day Short Name Header -->
        <div class="tt-strip-head-row">
          <div class="tt-strip-head-spacer" aria-hidden="true"></div>
          <div class="tt-strip-days-grid">
            <div v-for="day in weekDays" :key="day.key" class="tt-strip-day-label">
              <span class="tt-strip-day-num">{{ day.dateNum }}</span>
              <span class="tt-strip-day-name">{{ day.short }}</span>
            </div>
          </div>
        </div>

        <!-- Time Column + 5 White Vertical Day Strips -->
        <div class="tt-strip-grid adm-tt-grid-wrap">
          <div class="tt-strip-time-col" aria-hidden="true">
            <div v-for="hour in hours" :key="hour" class="tt-strip-time-slot">
              {{ hour }}
            </div>
          </div>

          <div class="tt-strip-cols-grid">
            <div v-for="day in weekDays" :key="day.key" class="tt-strip-col">
              <button
                v-for="item in adminEventsForDay(day.key)"
                :key="item.id"
                type="button"
                class="tt-strip-block"
                :class="{ 'tt-strip-block-split': item.totalLanes > 1 }"
                :style="stripBlockStyle(item)"
                :title="item.title + ' • ' + item.section + ' • ' + item.venue"
                @click="selectedAdminEvent = item"
              >
                <span class="tt-strip-block-title" :style="courseTitleClampStyle(item)">
                  {{ item.totalLanes > 1 ? item.code : displayCourseName(item) }}
                </span>
                <span class="tt-strip-block-sub">{{ item.section }}</span>
                <span v-if="item.totalLanes <= 2" class="tt-strip-block-sub">{{ item.venue }}</span>
              </button>
            </div>
          </div>

          <div v-if="!adminLoading && !adminErrorMessage && !adminEventsForCurriculum.length" class="adm-tt-empty">
            No class scheduled for the selected semester.
          </div>
        </div>

        <!-- Admin Course Block Detail Modal (US005 Alternative Flow 1) -->
        <class-detail-modal
          :visible="Boolean(selectedAdminEvent)"
          :title="formatModalTitle(selectedAdminEvent)"
          :badge="selectedAdminEvent && selectedAdminEvent.isElective ? 'Elective' : ''"
          aria-label="Course Schedule Details"
          @close="selectedAdminEvent = null"
        >
          <template v-if="selectedAdminEvent">
            <div class="ui-modal-meta-list">
              <div class="ui-modal-meta-row">
                <span class="ui-modal-meta-label">Day</span>
                <span class="ui-modal-meta-value">{{ formatDayFull(selectedAdminEvent.day) }}</span>
              </div>
              <div class="ui-modal-meta-row">
                <span class="ui-modal-meta-label">Time</span>
                <span class="ui-modal-meta-value">{{ formatSlotTime(selectedAdminEvent) }}</span>
              </div>
              <div class="ui-modal-meta-row">
                <span class="ui-modal-meta-label">Venue</span>
                <span class="ui-modal-meta-value">{{ (selectedAdminEvent.venueNames && selectedAdminEvent.venueNames.length) ? selectedAdminEvent.venueNames.join(', ') : selectedAdminEvent.venue }}</span>
              </div>
              <div v-if="selectedAdminEvent.venueCodes && selectedAdminEvent.venueCodes.length" class="ui-modal-meta-row">
                <span class="ui-modal-meta-label">Venue Code</span>
                <span class="ui-modal-meta-value">
                  <span class="ui-modal-code-badge">{{ selectedAdminEvent.venueCodes.join(', ') }}</span>
                </span>
              </div>
              <div class="ui-modal-meta-row">
                <span class="ui-modal-meta-label">Enrolled Students</span>
                <span class="ui-modal-meta-value">{{ selectedAdminEvent.studentsCount != null ? selectedAdminEvent.studentsCount : '-' }}</span>
              </div>
              <div v-if="!(selectedAdminEvent.sectionDetails && selectedAdminEvent.sectionDetails.length)" class="ui-modal-meta-row">
                <span class="ui-modal-meta-label">Section</span>
                <span class="ui-modal-meta-value">
                  <span class="ui-modal-code-badge">{{ selectedAdminEvent.section }}</span>
                </span>
              </div>
              <div v-if="!(selectedAdminEvent.sectionDetails && selectedAdminEvent.sectionDetails.length)" class="ui-modal-meta-row">
                <span class="ui-modal-meta-label">Lecturer</span>
                <span class="ui-modal-meta-value">{{ selectedAdminEvent.lecturer || 'TBA' }}</span>
              </div>
            </div>

            <div v-if="selectedAdminEvent.sectionDetails && selectedAdminEvent.sectionDetails.length" class="adm-sec-list">
              <p class="adm-sec-heading">Sections &amp; Lecturers</p>
              <div v-for="sec in selectedAdminEvent.sectionDetails" :key="sec.section" class="adm-sec-item">
                <span class="adm-sec-main">Sec {{ sec.section }} • {{ sec.lecturer || 'TBA' }}</span>
                <span class="adm-sec-meta">{{ sec.venue }}<template v-if="sec.venueCode"> ({{ sec.venueCode }})</template> • {{ sec.studentsCount }} students</span>
              </div>
            </div>
          </template>
        </class-detail-modal>
      </div>
    </section>

    <!-- STUDENT & LECTURER PERSONAL TIMETABLE (US003) -->
    <section v-else class="tt-strip-page">
      <!-- Top Bar: "Your Schedule" + Burnt-Amber Weekly/Daily Pill -->
      <div class="tt-sched-topbar">
        <h1 class="tt-sched-heading">Your Schedule</h1>

        <div class="tt-mode-wrap">
          <button
            type="button"
            class="tt-mode-pill"
            aria-haspopup="listbox"
            :aria-expanded="menuOpen"
            @click="menuOpen = !menuOpen"
          >
            <span>{{ viewMode === 'daily' ? 'Daily' : 'Weekly' }}</span>
            <svg :class="{ open: menuOpen }" viewBox="0 0 12 8" fill="none" aria-hidden="true">
              <path d="M1.5 1.5L6 6L10.5 1.5" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
          </button>

          <div v-if="menuOpen" class="tt-view-menu" role="listbox" aria-label="Timetable View">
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
            <div class="tt-menu-divider" aria-hidden="true"></div>
            <button
              type="button"
              class="tt-view-option"
              @click="downloadTimetablePdf"
            >
              Download PDF
            </button>
          </div>
        </div>
      </div>

      <!-- Exception Flow Error Banner -->
      <p v-if="errorMessage" class="login-error tt-error-msg">{{ errorMessage }}</p>

      <!-- WEEKLY VIEW: Stacked Date Headers + 5 White Vertical Day Strips (also forced when exporting PDF) -->
      <template v-if="viewMode === 'weekly' || printingWeekly">
        <div class="tt-strip-head-row">
          <div class="tt-strip-head-spacer" aria-hidden="true"></div>
          <div class="tt-strip-days-grid">
            <button
              v-for="(day, idx) in weekDays"
              :key="day.key"
              type="button"
              class="tt-strip-day-btn"
              :class="{ today: day.isToday }"
              :title="'Open ' + day.fullLabel"
              @click="openDayFromWeekly(idx)"
            >
              <span class="tt-strip-day-num">{{ day.dateNum }}</span>
              <span class="tt-strip-day-name">{{ day.short }}</span>
            </button>
          </div>
        </div>

        <div class="tt-strip-grid">
          <div class="tt-strip-time-col" aria-hidden="true">
            <div v-for="hour in hours" :key="hour" class="tt-strip-time-slot">
              {{ hour }}
            </div>
          </div>

          <div class="tt-strip-cols-grid">
            <div v-for="day in weekDays" :key="day.key" class="tt-strip-col">
              <button
                v-for="item in eventsForDay(day.key)"
                :key="item.id"
                type="button"
                class="tt-strip-block"
                :class="{ 'tt-strip-block-split': item.totalLanes > 1 }"
                :style="stripBlockStyle(item)"
                :title="item.title + ' • ' + item.section + ' • ' + item.venue"
                @click="openClassDetail(item)"
              >
                <span class="tt-strip-block-title" :style="courseTitleClampStyle(item)">
                  {{ displayCourseName(item) }}
                </span>
                <span class="tt-strip-block-sub">{{ displayShortSection(item) }}</span>
                <span class="tt-strip-block-sub">{{ item.venue }}</span>
              </button>
            </div>
          </div>
        </div>
      </template>

      <!-- DAILY VIEW (US003 Alternative Flow 2 & 4) -->
      <template v-else>
        <div class="tt-daily-bar">
          <h2 class="tt-daily-date">{{ selectedDay.fullLabel }}</h2>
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

        <div class="tt-strip-grid">
          <div class="tt-strip-time-col" aria-hidden="true">
            <div v-for="hour in hours" :key="hour" class="tt-strip-time-slot">
              {{ hour }}
            </div>
          </div>

          <div class="tt-daily-strip">
            <article
              v-for="item in dailyEvents"
              :key="item.id"
              class="tt-daily-block"
              :style="dailyBlockStyle(item)"
              role="button"
              tabindex="0"
              @click="openClassDetail(item)"
              @keydown.enter.prevent="openClassDetail(item)"
            >
              <h3 class="tt-daily-block-title">{{ item.code ? (item.code + ' ' + displayCourseName(item)) : displayCourseName(item) }}</h3>
              <p class="tt-daily-block-meta">{{ item.section }} • {{ formatSlotTime(item) }}</p>
              <p class="tt-daily-block-meta">{{ item.venue }}</p>
            </article>

            <div v-if="!dailyEvents.length" class="tt-empty-day">
              No class scheduled for the selected period.
            </div>
          </div>
        </div>
      </template>

      <!-- US003 Alternative Flow 1: Centered Detailed Class Information Modal -->
      <class-detail-modal
        :visible="Boolean(selectedClassEvent)"
        :title="formatModalTitle(selectedClassEvent)"
        aria-label="Class Details"
        @close="closeClassDetail"
      >
        <template v-if="selectedClassEvent">
          <div class="ui-modal-meta-list">
            <div class="ui-modal-meta-row">
              <span class="ui-modal-meta-label">Section</span>
              <span class="ui-modal-meta-value">
                <span class="ui-modal-code-badge">{{ selectedClassEvent.section }}</span>
              </span>
            </div>
            <div class="ui-modal-meta-row">
              <span class="ui-modal-meta-label">Day</span>
              <span class="ui-modal-meta-value">{{ formatDayFull(selectedClassEvent.day) }}</span>
            </div>
            <div class="ui-modal-meta-row">
              <span class="ui-modal-meta-label">Time</span>
              <span class="ui-modal-meta-value">{{ formatSlotTime(selectedClassEvent) }}</span>
            </div>
            <div class="ui-modal-meta-row">
              <span class="ui-modal-meta-label">Venue</span>
              <span class="ui-modal-meta-value">{{ formatVenueDisplay(selectedClassEvent) }}</span>
            </div>
            <div class="ui-modal-meta-row">
              <span class="ui-modal-meta-label">Venue Code</span>
              <span class="ui-modal-meta-value">
                <span class="ui-modal-code-badge">{{ selectedClassEvent.venueCode || '-' }}</span>
              </span>
            </div>
            <div v-if="selectedClassEvent.lecturer" class="ui-modal-meta-row">
              <span class="ui-modal-meta-label">Lecturer</span>
              <span class="ui-modal-meta-value">{{ selectedClassEvent.lecturer }}</span>
            </div>
            <div v-if="selectedClassEvent.studentsCount !== null && selectedClassEvent.studentsCount !== undefined" class="ui-modal-meta-row">
              <span class="ui-modal-meta-label">Enrolled Students</span>
              <span class="ui-modal-meta-value">{{ selectedClassEvent.studentsCount }}</span>
            </div>
          </div>
        </template>
      </class-detail-modal>
    </section>
  `
};
