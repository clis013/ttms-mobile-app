import api from "../../services/api.js";

/**
 * StudentListPage.js — FRONTEND VIEW (Options API: Admin-Only Student Directory)
 * -----------------------------------------------------------------------------
 * Allows Academic Advisors / Admins to search students by name, matric ID,
 * programme, year, or email, filter by Curriculum and Year, and tap a student
 * card to expand an inline preview (or load their timetable).
 */
export default {
  name: "StudentListPage",
  data() {
    return {
      // Reactive search text, dropdown filter selections, and selected student card
      searchQuery: "",
      selectedCurriculum: "ALL",
      selectedYear: "ALL",
      curriculumMenuOpen: false,
      yearMenuOpen: false,
      selectedStudent: null,
      selectedStudentEvent: null,
      hours: [
        "8:00", "9:00", "10:00", "11:00", "12:00", "13:00",
        "14:00", "15:00", "16:00", "17:00", "18:00", "19:00"
      ],
      weekDays: [
        { key: "mon", short: "Mon", dateNum: "07" },
        { key: "tue", short: "Tue", dateNum: "08" },
        { key: "wed", short: "Wed", dateNum: "09" },
        { key: "thu", short: "Thu", dateNum: "10" },
        { key: "fri", short: "Fri", dateNum: "11" }
      ],
      sampleTimetable: [],

      // TODO (TEAMMATE): Fallback curriculum filter options — can reuse api.getCurriculums()
      curriculumOptions: [
        { value: "ALL", label: "All Curriculums" },
        { value: "SECVH", label: "SECVH" },
        { value: "SECJH", label: "SECJH" },
        { value: "SECRH", label: "SECRH" },
        { value: "SECBH", label: "SECBH" },
        { value: "SECPH", label: "SECPH" }
      ],

      yearOptions: [
        { value: "ALL", label: "All Years" },
        { value: "Year 1", label: "Year 1" },
        { value: "Year 2", label: "Year 2" },
        { value: "Year 3", label: "Year 3" },
        { value: "Year 4", label: "Year 4" }
      ],

      // Start empty so hardcoded sample students don't flash before live TTMS data loads
      loading: true,
      students: []
    };
  },
  computed: {
    selectedCurriculumLabel() {
      const match = this.curriculumOptions.find((opt) => opt.value === this.selectedCurriculum);
      return match ? match.label : "All Curriculums";
    },

    selectedYearLabel() {
      const match = this.yearOptions.find((opt) => opt.value === this.selectedYear);
      return match ? match.label : "All Years";
    },

    // Live-filters the student list whenever search text, curriculum, or year changes
    filteredStudents() {
      const q = this.searchQuery.trim().toLowerCase();
      return this.students.filter((stu) => {
        const matchesCurriculum =
          this.selectedCurriculum === "ALL" || stu.curriculum === this.selectedCurriculum;
        const matchesYear =
          this.selectedYear === "ALL" || stu.year === this.selectedYear;
        if (!matchesCurriculum || !matchesYear) return false;
        if (!q) return true;
        return (
          (stu.name || "").toLowerCase().includes(q) ||
          (stu.id || "").toLowerCase().includes(q) ||
          (stu.curriculum || "").toLowerCase().includes(q) ||
          (stu.year || "").toLowerCase().includes(q)
        );
      });
    }
  },
  mounted() {
    // CURRENT: Admin-only directory (guarded in app.js) showing sample `students` with search & filters.
    // WHAT TO CHANGE (SinQi):
    //   1. Implement `api.getStudents()` using `?entity=pelajar&session_id={adminSessionId}&limit=1000&offset=0`.
    //   2. Add a Student Timetable view/button when clicking a student card using `?entity=pelajar_subjek&no_matrik={id}` -> `?entity=jadual_subjek`.
    Promise.all([
      api.getStudents(),
      api.getCurriculums()
    ]).then(([remoteStudents, remoteCurrs]) => {
      if (remoteStudents) this.students = remoteStudents;
      this.loading = false;
      if (remoteCurrs) {
        this.curriculumOptions = [
          { value: "ALL", label: "All Curriculums" },
          ...remoteCurrs.map((c) => ({ value: c.code, label: c.code }))
        ];
      }
    });
  },
  methods: {
    // Opens/closes each dropdown (closing the other one so menus never overlap)
    toggleCurriculumMenu() {
      this.curriculumMenuOpen = !this.curriculumMenuOpen;
      this.yearMenuOpen = false;
    },

    toggleYearMenu() {
      this.yearMenuOpen = !this.yearMenuOpen;
      this.curriculumMenuOpen = false;
    },

    selectCurriculum(value) {
      this.selectedCurriculum = value;
      this.curriculumMenuOpen = false;
    },

    selectYear(value) {
      this.selectedYear = value;
      this.yearMenuOpen = false;
    },

    // Clears search text and resets both dropdowns back to "All"
    resetFilters() {
      this.searchQuery = "";
      this.selectedCurriculum = "ALL";
      this.selectedYear = "ALL";
      this.curriculumMenuOpen = false;
      this.yearMenuOpen = false;
    },

    // Clicking a student card toggles its selected preview state
    async selectStudent(student) {
      this.selectedStudent = student;
      this.sampleTimetable = [];
      try {
        const remote = await api.getTimetable("Student", student.id);
        if (Array.isArray(remote)) {
          this.sampleTimetable = remote;
        }
      } catch (err) {
        // Leave empty if offline
      }
    },

    closeStudentTimetable() {
      this.selectedStudent = null;
    },

    eventsForDay(dayKey) {
      return this.sampleTimetable.filter((item) => item.day === dayKey);
    },

    eventBlockStyle(item) {
      const hourHeight = 40;
      const top = (item.startHour - 8) * hourHeight + 2;
      const height = item.durationHours * hourHeight - 4;
      return {
        top: `calc(${top} * var(--u))`,
        height: `calc(${height} * var(--u))`,
        backgroundColor: item.color || "#D7E8FF"
      };
    }
  },
  /*
   * TEMPLATE — HTML OUTPUT:
   * Search box + Curriculum & Year filter pills + result counter + grid of
   * student profile cards (with avatar SVG, matric ID, advisor, and programme tag).
   */
  template: `
    <section class="lec-page">
      <!-- Student Directory List -->
      <template v-if="!selectedStudent">
        <!-- Search Bar -->
      <div class="lec-search-wrap">
        <input
          v-model="searchQuery"
          type="search"
          class="lec-search-input"
          placeholder="Search here ..."
          aria-label="Search student by name or matric ID"
        />
        <button
          type="button"
          class="lec-search-icon-btn"
          :aria-label="searchQuery ? 'Clear search' : 'Search'"
          @click="searchQuery ? (searchQuery = '') : null"
        >
          <svg v-if="!searchQuery" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="M20 20l-3.8-3.8" />
          </svg>
          <svg v-else viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true">
            <path d="M18 6L6 18M6 6l12 12" />
          </svg>
        </button>
      </div>

      <!-- Curriculum & Year Filter Row + Count -->
      <div class="lec-filter-row">
        <div class="stu-filter-group">
          <!-- Curriculum Filter -->
          <div class="lec-filter-wrap">
            <button
              type="button"
              class="lec-filter-pill"
              aria-haspopup="listbox"
              :aria-expanded="curriculumMenuOpen"
              @click="toggleCurriculumMenu"
            >
              <span>{{ selectedCurriculumLabel }}</span>
              <svg :class="{ open: curriculumMenuOpen }" viewBox="0 0 12 8" fill="none" aria-hidden="true">
                <path d="M1.5 1.5L6 6L10.5 1.5" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
              </svg>
            </button>

            <div v-if="curriculumMenuOpen" class="lec-filter-menu" role="listbox" aria-label="Filter by curriculum">
              <button
                v-for="opt in curriculumOptions"
                :key="opt.value"
                type="button"
                role="option"
                class="tt-view-option"
                :class="{ active: selectedCurriculum === opt.value }"
                :aria-selected="selectedCurriculum === opt.value"
                @click="selectCurriculum(opt.value)"
              >
                {{ opt.label }}
              </button>
            </div>
          </div>

          <!-- Year Filter -->
          <div class="lec-filter-wrap">
            <button
              type="button"
              class="lec-filter-pill stu-year-pill"
              aria-haspopup="listbox"
              :aria-expanded="yearMenuOpen"
              @click="toggleYearMenu"
            >
              <span>{{ selectedYearLabel }}</span>
              <svg :class="{ open: yearMenuOpen }" viewBox="0 0 12 8" fill="none" aria-hidden="true">
                <path d="M1.5 1.5L6 6L10.5 1.5" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
              </svg>
            </button>

            <div v-if="yearMenuOpen" class="lec-filter-menu" role="listbox" aria-label="Filter by year">
              <button
                v-for="opt in yearOptions"
                :key="opt.value"
                type="button"
                role="option"
                class="tt-view-option"
                :class="{ active: selectedYear === opt.value }"
                :aria-selected="selectedYear === opt.value"
                @click="selectYear(opt.value)"
              >
                {{ opt.label }}
              </button>
            </div>
          </div>
        </div>

        <span class="lec-count">
          {{ filteredStudents.length }} {{ filteredStudents.length === 1 ? 'student' : 'students' }}
        </span>
      </div>

      <!-- Loading State -->
      <div v-if="loading" class="lec-empty">
        <p>Loading students...</p>
      </div>

      <!-- Student Cards -->
      <div v-else-if="filteredStudents.length" class="lec-list">
        <button
          v-for="student in filteredStudents"
          :key="student.id"
          type="button"
          class="lec-card lec-card-flush"
          @click="selectStudent(student)"
        >
          <div class="lec-photo-box" :style="{ backgroundColor: student.bgTint }" aria-hidden="true">
            <svg class="lec-photo-svg" viewBox="0 0 92 108" preserveAspectRatio="xMidYMid slice" fill="none">
              <rect x="0" y="0" width="92" height="108" :fill="student.bgTint" />
              <circle cx="46" cy="40" r="16" fill="#DFB294" />
              <path d="M29 38C29 26 37 20 46 20C55 20 63 26 63 38C60 32 54 30 46 30C38 30 32 32 29 38Z" :fill="student.hairColor" />
              <path d="M18 108C18 79 30 66 46 66C62 66 74 79 74 108H18Z" :fill="student.shirtColor" />
              <path d="M38 66L46 80L54 66" fill="#FFFDF8" />
            </svg>
          </div>

          <div class="lec-card-info">
            <div class="lec-card-header-row">
              <h2 class="lec-name">{{ student.name }}</h2>
              <span class="stu-pills-top">
                <span class="lec-curr-pill">{{ student.curriculum }}</span>
                <span class="stu-year-tag">{{ student.year }}</span>
              </span>
            </div>

            <div class="lec-meta-lines">
              <span class="lec-meta-line">Matric ID: {{ student.id }} • {{ student.semester }}</span>
            </div>
          </div>
        </button>
      </div>

      <!-- Empty State -->
      <div v-else class="lec-empty">
        <p>No student found.</p>
        <button type="button" class="lec-reset-btn" @click="resetFilters">
          Show All Students
        </button>
      </div>
      </template>

      <!-- Student Timetable View (Admin Only) -->
      <template v-else>
        <div class="ven-sched-info">
          <div>
            <h2 class="ven-sched-name">{{ selectedStudent.name }}</h2>
            <p class="ven-sched-loc">{{ selectedStudent.id }} • {{ selectedStudent.curriculum }} • {{ selectedStudent.year }}</p>
          </div>
          <span class="lec-curr-pill">{{ selectedStudent.semester }}</span>
        </div>

        <div class="tt-card">
          <header class="tt-card-header">
            <div class="tt-weekly-days-row">
              <div></div>
              <div v-for="day in weekDays" :key="day.key" class="tt-week-day-btn">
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
                    v-for="item in eventsForDay(day.key)"
                    :key="item.id"
                    type="button"
                    class="tt-week-event"
                    :style="eventBlockStyle(item)"
                    :title="item.code + ' • ' + item.venue"
                    @click="selectedStudentEvent = item"
                  >
                    <span class="tt-week-event-code">{{ item.code }}</span>
                    <span class="tt-week-event-meta">{{ item.venue }}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Class Detail Modal -->
        <div v-if="selectedStudentEvent" class="notif-modal-backdrop" @click.self="selectedStudentEvent = null">
          <div class="notif-modal-card" role="dialog" aria-modal="true" aria-label="Class Details">
            <div class="notif-modal-head">
              <h2 class="notif-modal-title">{{ selectedStudentEvent.code }}</h2>
              <button type="button" class="notif-close-btn" aria-label="Close class details" @click="selectedStudentEvent = null">
                &times;
              </button>
            </div>
            <div class="ven-list" style="gap: calc(6 * var(--u));">
              <p class="ven-name">{{ selectedStudentEvent.courseName || selectedStudentEvent.title }}</p>
              <p class="ven-location">Section: {{ selectedStudentEvent.section || '-' }}</p>
              <p class="ven-location">Lecturer: {{ selectedStudentEvent.lecturer || 'Faculty Lecturer' }}</p>
              <p class="ven-location">Time: {{ selectedStudentEvent.startHour }}:00 - {{ selectedStudentEvent.startHour + selectedStudentEvent.durationHours }}:00</p>
              <p class="ven-location">Venue: {{ selectedStudentEvent.venue }}</p>
            </div>
          </div>
        </div>
      </template>
    </section>
  `
};
