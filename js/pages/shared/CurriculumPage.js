/**
 * CurriculumPage.js — FRONTEND VIEW (Options API: Curriculum & Study Plan)
 * -----------------------------------------------------------------------------
 * - Student : Directly displays their own programme's (SECVH) 4-year course
 *             list split into "Compulsory Courses" and "Elective Courses".
 * - Lecturer / Admin :
 *     Step 1: Displays "Select Curriculum" list (same layout as Admin Timetable).
 *     Step 2: Displays the chosen curriculum's 4-year Compulsory & Elective
 *             course list (same layout as Student view) with a "< Curriculums"
 *             back button.
 * Clicking any course card navigates to CurriculumSectionListPage.
 */
window.TTMS.pages.shared.CurriculumPage = {
  name: "CurriculumPage",
  props: {
    currentRole: {
      type: String,
      default: "Student"
    }
  },
  emits: ["navigate"],
  data() {
    return {
      // Controls which study year ("Year 1".."Year 4") is selected and whether
      // the year dropdown menu is currently open
      selectedYear: "Year 1",
      yearMenuOpen: false,
      years: ["Year 1", "Year 2", "Year 3", "Year 4"],

      // Used for Lecturer & Admin two-step flow (null = Step 1 Select Curriculum)
      selectedCurriculum: null,

      // TODO (TEAMMATE): Fallback curriculum list — replaced via api.getCurriculums() (shared cache)
      curriculums: [
        {
          code: "SECVH",
          name: "Bachelor of Computer Science (Graphics and Multimedia Software) with Honours",
          coursesCount: 14,
          sectionsCount: 28,
          highlighted: true
        },
        {
          code: "SECJH",
          name: "Bachelor of Computer Science (Software Engineering) with Honours",
          coursesCount: 15,
          sectionsCount: 32,
          highlighted: false
        },
        {
          code: "SECRH",
          name: "Bachelor of Computer Science (Computer Networks & Security) with Honours",
          coursesCount: 13,
          sectionsCount: 24,
          highlighted: false
        },
        {
          code: "SECPH",
          name: "Bachelor of Computer Science (Data Engineering) with Honours",
          coursesCount: 12,
          sectionsCount: 22,
          highlighted: false
        },
        {
          code: "SECBH",
          name: "Bachelor of Computer Science (Bioinformatics) with Honours",
          coursesCount: 11,
          sectionsCount: 18,
          highlighted: false
        }
      ],

      // Student's own default curriculum
      studentCurriculum: {
        code: "SECVH",
        name: "Bachelor of Computer Science (Graphics and Multimedia Software) with Honours"
      },

      // TODO (TEAMMATE): Fallback sample courses keyed by curriculum code -> year
      // Replaced dynamically via api.getCoursesByCurriculum(curriculumCode, year)
      coursesByCurriculum: {
        SECVH: {
          "Year 1": {
            compulsory: [
              { code: "SECR1013", name: "Digital Logic", enrolled: true },
              { code: "SECI1013", name: "Discrete Structure", enrolled: false },
              { code: "SECP1513", name: "Technology & Information System", enrolled: false },
              { code: "SECJ1013", name: "Programming Technique I", enrolled: false }
            ],
            elective: [
              { code: "UHLF1112", name: "French Language", enrolled: false },
              { code: "ULRF2492", name: "Photo Creative", enrolled: false }
            ]
          },
          "Year 2": {
            compulsory: [
              { code: "SECD2523", name: "Database", enrolled: false },
              { code: "SECR2043", name: "Operating Systems", enrolled: false },
              { code: "SECV2113", name: "Human Computer Interaction", enrolled: false },
              { code: "SECJ2013", name: "Data Structure & Algorithm", enrolled: false }
            ],
            elective: [
              { code: "UHLB2122", name: "Academic Communication Skills", enrolled: false }
            ]
          },
          "Year 3": {
            compulsory: [
              { code: "SECV3104", name: "Application Development", enrolled: false },
              { code: "SECV3213", name: "Fundamental of Computer Graphics", enrolled: false },
              { code: "SECV3223", name: "Multimedia Data Processing", enrolled: false }
            ],
            elective: [
              { code: "SECV3233", name: "Data Visualization", enrolled: false }
            ]
          },
          "Year 4": {
            compulsory: [
              { code: "SECV4114", name: "Final Year Project I", enrolled: false },
              { code: "SECV4124", name: "Final Year Project II", enrolled: false }
            ],
            elective: [
              { code: "SECV4213", name: "Virtual Reality", enrolled: false }
            ]
          }
        }
      }
    };
  },
  computed: {
    requiresCurriculumSelect() {
      return this.currentRole === "Lecturer" || this.currentRole === "Admin";
    },

    activeCurriculum() {
      return this.requiresCurriculumSelect
        ? (this.selectedCurriculum || this.curriculums[0])
        : this.studentCurriculum;
    },

    // Automatically picks the Compulsory/Elective lists for the active curriculum & year
    currentCourses() {
      const code = this.activeCurriculum.code;
      const byYear = this.coursesByCurriculum[code];
      if (byYear && byYear[this.selectedYear]) {
        return byYear[this.selectedYear];
      }
      // Derive clean fallback courses when viewing other curriculums offline
      const prefix = code.slice(0, 4);
      const base = this.coursesByCurriculum.SECVH[this.selectedYear] || { compulsory: [], elective: [] };
      return {
        compulsory: base.compulsory.map((c) => ({
          ...c,
          code: c.code.startsWith("SECV") ? `${prefix}${c.code.slice(4)}` : c.code,
          enrolled: false
        })),
        elective: base.elective.map((c) => ({
          ...c,
          code: c.code.startsWith("SECV") ? `${prefix}${c.code.slice(4)}` : c.code,
          enrolled: false
        }))
      };
    }
  },
  watch: {
    currentRole() {
      this.yearMenuOpen = false;
      this.selectedYear = "Year 1";
      this.selectedCurriculum = null;
      this.initRoleCurriculumView();
    }
  },
  mounted() {
    this.initRoleCurriculumView();
  },
  methods: {
    initRoleCurriculumView() {
      if (this.requiresCurriculumSelect) {
        this.loadCurriculums();
      } else {
        this.loadCoursesForYear(this.activeCurriculum.code, this.selectedYear);
      }
    },

    async loadCurriculums() {
      // CURRENT: Displays fallback `curriculums` list for Lecturer/Admin Step 1.
      // WHAT TO CHANGE (ZhiHui): Implement `api.getCurriculums()` in `api.js` using `?entity=kurikulum` (`persist: true`).
      const remote = await window.TTMS.services.api.getCurriculums();
      if (Array.isArray(remote) && remote.length) {
        this.curriculums = remote;
      }
    },

    // Fetches live curriculum courses from the API service when a curriculum is active
    // or when the user switches to a different study year
    async loadCoursesForYear(curriculumCode, year) {
      // CURRENT: Displays fallback Compulsory & Elective courses for the chosen curriculum & year.
      // WHAT TO CHANGE (ZhiHui): Implement `api.getCoursesByCurriculum(curriculumCode, year)` in `api.js`
      // using `?entity=kurikulum` -> `?entity=kurikulum_subjek&id_kurikulum={id}` (+ `kurikulum_subjek_elektif`).
      // For Student role, match `kod_kursus` from `?entity=pelajar_subjek&no_matrik={id}`.
      const remote = await window.TTMS.services.api.getCoursesByCurriculum(curriculumCode, year);
      if (remote) {
        if (!this.coursesByCurriculum[curriculumCode]) {
          this.coursesByCurriculum[curriculumCode] = {};
        }
        this.coursesByCurriculum[curriculumCode][year] = remote;
      }
    },

    // Step 1 -> Step 2 for Lecturer & Admin
    selectCurriculum(curr) {
      this.selectedCurriculum = curr;
      this.selectedYear = "Year 1";
      this.yearMenuOpen = false;
      this.loadCoursesForYear(curr.code, this.selectedYear);
    },

    backToCurriculumSelect() {
      this.selectedCurriculum = null;
      this.yearMenuOpen = false;
    },

    // Switches the active year, closes the dropdown, and loads that year's data
    selectYear(year) {
      this.selectedYear = year;
      this.yearMenuOpen = false;
      this.loadCoursesForYear(this.activeCurriculum.code, year);
    },

    // Navigates to the section list sub-page, passing the clicked course code/name
    openCourse(course) {
      this.$emit("navigate", {
        name: "curriculum-sections",
        params: { courseCode: course.code, courseName: course.name }
      });
    }
  },
  /*
   * TEMPLATE — HTML OUTPUT:
   * - Branch 1 (`requiresCurriculumSelect && !selectedCurriculum`):
   *   Curriculum picker list (Lecturer & Admin) matching Admin Timetable Step 1.
   * - Branch 2 (`v-else`):
   *   Programme course list (Student directly, or Lecturer/Admin after picking
   *   a curriculum) with Year dropdown and Compulsory / Elective course cards.
   */
  template: `
    <!-- STEP 1 (LECTURER & ADMIN): Select Curriculum -->
    <section v-if="requiresCurriculumSelect && !selectedCurriculum" class="curr-page">
      <div class="adm-tt-select-page">
        <div class="curr-top-row">
          <span class="curr-code-pill">Faculty Wide</span>
          <span class="curr-year-pill" style="cursor: default;">Sem 1, 26/27</span>
        </div>

        <div class="curr-list">
          <button
            v-for="curr in curriculums"
            :key="curr.code"
            type="button"
            class="curr-card"
            :class="{ 'curr-card-enrolled': curr.highlighted }"
            @click="selectCurriculum(curr)"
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
    </section>

    <!-- STEP 2 (OR STUDENT VIEW): Curriculum Course List -->
    <section v-else class="curr-page">
      <!-- Top bar for Lecturer/Admin after selecting a curriculum -->
      <div v-if="requiresCurriculumSelect" class="adm-tt-bar">
        <div class="adm-tt-bar-left">
          <button type="button" class="adm-tt-back-pill" @click="backToCurriculumSelect">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <polyline points="15 18 9 12 15 6"></polyline>
            </svg>
            <span>Curriculums</span>
          </button>
          <span class="adm-tt-curr-badge">{{ activeCurriculum.code }}</span>
        </div>

        <div class="curr-year-wrap">
          <button
            type="button"
            class="curr-year-pill"
            aria-haspopup="listbox"
            :aria-expanded="yearMenuOpen"
            @click="yearMenuOpen = !yearMenuOpen"
          >
            <span>{{ selectedYear }}</span>
            <svg :class="{ open: yearMenuOpen }" viewBox="0 0 12 8" fill="none" aria-hidden="true">
              <path d="M1.5 1.5L6 6L10.5 1.5" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
          </button>

          <div v-if="yearMenuOpen" class="tt-view-menu" role="listbox" aria-label="Select Year">
            <button
              v-for="year in years"
              :key="year"
              type="button"
              role="option"
              class="tt-view-option"
              :class="{ active: selectedYear === year }"
              :aria-selected="selectedYear === year"
              @click="selectYear(year)"
            >
              {{ year }}
            </button>
          </div>
        </div>
      </div>

      <!-- Original Student top bar -->
      <div v-else class="curr-top-row">
        <span class="curr-code-pill">{{ activeCurriculum.code }}</span>

        <div class="curr-year-wrap">
          <button
            type="button"
            class="curr-year-pill"
            aria-haspopup="listbox"
            :aria-expanded="yearMenuOpen"
            @click="yearMenuOpen = !yearMenuOpen"
          >
            <span>{{ selectedYear }}</span>
            <svg :class="{ open: yearMenuOpen }" viewBox="0 0 12 8" fill="none" aria-hidden="true">
              <path d="M1.5 1.5L6 6L10.5 1.5" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
          </button>

          <div v-if="yearMenuOpen" class="tt-view-menu" role="listbox" aria-label="Select Year">
            <button
              v-for="year in years"
              :key="year"
              type="button"
              role="option"
              class="tt-view-option"
              :class="{ active: selectedYear === year }"
              :aria-selected="selectedYear === year"
              @click="selectYear(year)"
            >
              {{ year }}
            </button>
          </div>
        </div>
      </div>

      <h1 class="curr-program-title">
        {{ activeCurriculum.name }}
      </h1>

      <h2 class="curr-group-title">Compulsory Courses</h2>
      <div class="curr-list">
        <button
          v-for="course in currentCourses.compulsory"
          :key="course.code"
          type="button"
          class="curr-card"
          @click="openCourse(course)"
        >
          <span class="curr-card-body">
            <span class="curr-card-code">{{ course.code }}</span>
            <span class="curr-card-name">{{ course.name }}</span>
          </span>
          <svg class="curr-chevron" viewBox="0 0 9 15" fill="none" aria-hidden="true">
            <path d="M1.5 1.5L7.5 7.5L1.5 13.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
        </button>
      </div>

      <h2 class="curr-group-title curr-elective-title">Elective Courses</h2>
      <div class="curr-list">
        <button
          v-for="course in currentCourses.elective"
          :key="course.code"
          type="button"
          class="curr-card"
          @click="openCourse(course)"
        >
          <span class="curr-card-body">
            <span class="curr-card-code">{{ course.code }}</span>
            <span class="curr-card-name">{{ course.name }}</span>
          </span>
          <svg class="curr-chevron" viewBox="0 0 9 15" fill="none" aria-hidden="true">
            <path d="M1.5 1.5L7.5 7.5L1.5 13.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
        </button>
      </div>
    </section>
  `
};
