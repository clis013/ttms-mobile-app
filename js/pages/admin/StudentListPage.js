import api from "../../services/api.js";
import ClassDetailModal from "../../components/ClassDetailModal.js";

/**
 * StudentListPage.js — FRONTEND VIEW (Options API: Admin-Only Student Directory)
 * -----------------------------------------------------------------------------
 * Allows Academic Advisors / Admins to search students by name, matric ID,
 * programme, year, or email, filter by Curriculum and Year, and tap a student
 * card to expand an inline preview (or load their timetable).
 */
export default {
  name: "StudentListPage",
  components: { ClassDetailModal },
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
      weekDays: api.getCurrentWeekDays(),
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
        <!-- Search Bar + Filter Icon -->
        <div class="ui-search-row">
          <div class="ui-search-wrap">
            <input
              v-model="searchQuery"
              type="search"
              class="ui-search-input"
              placeholder="Search student name or matric ID..."
              aria-label="Search student by name or matric ID"
            />
            <button
              type="button"
              class="ui-search-icon-btn"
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

          <div class="ui-filter-wrap">
            <button
              type="button"
              class="ui-filter-icon-btn"
              :class="{ active: curriculumMenuOpen || selectedCurriculum !== 'ALL' || selectedYear !== 'ALL' }"
              :aria-expanded="curriculumMenuOpen"
              aria-label="Filter students by curriculum and year"
              @click="curriculumMenuOpen = !curriculumMenuOpen"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
              </svg>
              <span v-if="selectedCurriculum !== 'ALL' || selectedYear !== 'ALL'" class="ui-filter-badge-txt">
                {{ [selectedCurriculum !== 'ALL' ? selectedCurriculum : '', selectedYear !== 'ALL' ? selectedYearLabel : ''].filter(Boolean).join(' · ') }}
              </span>
              <span v-if="selectedCurriculum !== 'ALL' || selectedYear !== 'ALL'" class="ui-filter-dot" aria-hidden="true"></span>
            </button>

            <div v-if="curriculumMenuOpen" class="ui-filter-popover" role="dialog" aria-label="Student Filters">
              <div class="ui-filter-group">
                <span class="ui-filter-group-label">Curriculum</span>
                <div class="ui-filter-pills">
                  <button
                    v-for="opt in curriculumOptions"
                    :key="opt.value"
                    type="button"
                    class="ui-filter-pill"
                    :class="{ active: selectedCurriculum === opt.value }"
                    @click="selectedCurriculum = opt.value"
                  >
                    {{ opt.label }}
                  </button>
                </div>
              </div>

              <div class="ui-filter-group">
                <span class="ui-filter-group-label">Year</span>
                <div class="ui-filter-pills">
                  <button
                    v-for="opt in yearOptions"
                    :key="opt.value"
                    type="button"
                    class="ui-filter-pill"
                    :class="{ active: selectedYear === opt.value }"
                    @click="selectedYear = opt.value"
                  >
                    {{ opt.label }}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Result Count -->
        <div class="ui-filter-row" style="justify-content: flex-end;">
          <span class="lec-count">
            {{ filteredStudents.length }} {{ filteredStudents.length === 1 ? 'student' : 'students' }}
          </span>
        </div>

        <!-- Loading State -->
        <div v-if="loading" class="ui-empty-box">
          Loading students...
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
        <class-detail-modal
          :visible="Boolean(selectedStudentEvent)"
          :title="selectedStudentEvent ? selectedStudentEvent.code : ''"
          aria-label="Class Details"
          @close="selectedStudentEvent = null"
        >
          <template v-if="selectedStudentEvent">
            <p class="ven-name">{{ selectedStudentEvent.courseName || selectedStudentEvent.title }}</p>
            <p class="ven-location">Section: {{ selectedStudentEvent.section || '-' }}</p>
            <p class="ven-location">Lecturer: {{ selectedStudentEvent.lecturer || 'Faculty Lecturer' }}</p>
            <p class="ven-location">Time: {{ selectedStudentEvent.startHour }}:00 - {{ selectedStudentEvent.startHour + selectedStudentEvent.durationHours }}:00</p>
            <p class="ven-location">Venue: {{ selectedStudentEvent.venue }}</p>
          </template>
        </class-detail-modal>
      </template>
    </section>
  `
};
