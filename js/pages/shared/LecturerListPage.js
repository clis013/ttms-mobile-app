import api from "../../services/api.js";

/**
 * FILE PURPOSE: Shared Lecturer List Page (Options API for Student, Lecturer, and Admin).
 * - Opened from the "Lecturers" quick button on the Home page.
 * - Searches lecturers in real time, filters by curriculum, and opens LecturerDetailPage on click.
 */
export default {
  name: "LecturerListPage",
  emits: ["navigate"],
  data() {
    return {
      searchQuery: "",
      selectedCurriculum: "ALL",
      filterMenuOpen: false,

      // TODO (TEAMMATE): Fallback curriculum filter options — can reuse api.getCurriculums()
      curriculumOptions: [
        { value: "ALL", label: "All Curriculums" },
        { value: "SECVH", label: "SECVH" },
        { value: "SECJH", label: "SECJH" },
        { value: "SECRH", label: "SECRH" },
        { value: "SECBH", label: "SECBH" },
        { value: "SECPH", label: "SECPH" }
      ],

      // TODO (TEAMMATE): Fallback lecturer list — replaced via api.getLecturers() (shared cache)
      lecturers: [
        {
          id: "L1012",
          name: "Dr. Goh Eg Su",
          curriculum: "SECVH",
          role: "Senior Lecturer",
          office: "N28-312",
          email: "gohegsu@utm.my",
          courses: "SECV3104, SECV3213",
          bgTint: "#1C7CE8",
          suitColor: "#6B7278",
          hairColor: "#1F1D1C"
        },
        {
          id: "L1024",
          name: "Dr. Ahmad Razali",
          curriculum: "SECVH",
          role: "Senior Lecturer",
          office: "N28-315",
          email: "ahmad.razali@utm.my",
          courses: "SECV3104, SECV3213",
          bgTint: "#2E6F9E",
          suitColor: "#8E7F72",
          hairColor: "#2C221E"
        },
        {
          id: "L1038",
          name: "Dr. Siti Aminah",
          curriculum: "SECVH",
          role: "Associate Professor",
          office: "N28-405",
          email: "siti.aminah@utm.my",
          courses: "SECI1013, SECV2113",
          bgTint: "#4F6D8A",
          suitColor: "#2C2E35",
          hairColor: "#3D2B24"
        },
        {
          id: "L1052",
          name: "Dr. Mohd Farhan",
          curriculum: "SECJH",
          role: "Senior Lecturer",
          office: "N28-218",
          email: "farhan@utm.my",
          courses: "SECJ1013, SECJ2013",
          bgTint: "#3B6E8C",
          suitColor: "#4A5A6A",
          hairColor: "#241E1C"
        },
        {
          id: "L1069",
          name: "Dr. Nurul Huda",
          curriculum: "SECRH",
          role: "Senior Lecturer",
          office: "N28a-109",
          email: "nurul.huda@utm.my",
          courses: "SECR1013, SECR2043",
          bgTint: "#367399",
          suitColor: "#5C4338",
          hairColor: "#3A2821"
        },
        {
          id: "L1081",
          name: "Dr. Daniel Tan",
          curriculum: "SECPH",
          role: "Senior Lecturer",
          office: "N28-321",
          email: "daniel.tan@utm.my",
          courses: "SECP1513, SECD2523",
          bgTint: "#296999",
          suitColor: "#4C5E44",
          hairColor: "#1E1C1A"
        },
        {
          id: "L1094",
          name: "Dr. Aisyah Rahman",
          curriculum: "SECBH",
          role: "Lecturer",
          office: "N28-207",
          email: "aisyah.r@utm.my",
          courses: "SECB2103, SECD2613",
          bgTint: "#436B94",
          suitColor: "#6A323A",
          hairColor: "#2C2220"
        }
      ]
    };
  },
  computed: {
    selectedFilterLabel() {
      const match = this.curriculumOptions.find((opt) => opt.value === this.selectedCurriculum);
      return match ? match.label : "All Curriculums";
    },

    // Automatically filters the lecturer list in real time by curriculum pill + search text
    filteredLecturers() {
      const q = this.searchQuery.trim().toLowerCase();
      return this.lecturers.filter((lec) => {
        const matchesCurriculum =
          this.selectedCurriculum === "ALL" || lec.curriculum === this.selectedCurriculum;
        if (!matchesCurriculum) return false;
        if (!q) return true;
        return (
          (lec.name || "").toLowerCase().includes(q) ||
          (lec.id || "").toLowerCase().includes(q) ||
          (lec.curriculum || "").toLowerCase().includes(q) ||
          (lec.courses || "").toLowerCase().includes(q)
        );
      });
    }
  },
  mounted() {
    // CURRENT: Calls `api.getLecturers()` and `api.getCurriculums()` on mount; shows sample `lecturers` while null.
    // WHAT TO CHANGE (SinQi): Implement `api.getLecturers()` using `?entity=pensyarah` (requires `adminSessionId`)
    // and `api.getCurriculums()` (`?entity=kurikulum`). Keep search & curriculum dropdown filter as-is.
    Promise.all([
      api.getLecturers(),
      api.getCurriculums()
    ]).then(([remoteLecturers, remoteCurrs]) => {
      if (remoteLecturers) {
        this.lecturers = remoteLecturers;
        const uniqueDepts = [...new Set(remoteLecturers.map((l) => l.curriculum).filter(Boolean))];
        if (uniqueDepts.length) {
          this.curriculumOptions = [
            { value: "ALL", label: "All Curriculums" },
            ...uniqueDepts.map((d) => ({ value: d, label: d }))
          ];
        }
      } else if (remoteCurrs) {
        this.curriculumOptions = [
          { value: "ALL", label: "All Curriculums" },
          ...remoteCurrs.map((c) => ({ value: c.code, label: c.code }))
        ];
      }
    });
  },
  methods: {
    selectCurriculum(value) {
      this.selectedCurriculum = value;
      this.filterMenuOpen = false;
    },

    resetFilters() {
      this.searchQuery = "";
      this.selectedCurriculum = "ALL";
      this.filterMenuOpen = false;
    },

    // Opens the selected lecturer's weekly schedule inner page (LecturerDetailPage)
    openLecturer(lecturer) {
      this.$emit("navigate", {
        name: "lecturer-detail",
        params: {
          lecturerId: lecturer.id,
          lecturerName: lecturer.name,
          curriculum: lecturer.curriculum,
          role: lecturer.role,
          office: lecturer.office,
          email: lecturer.email
        }
      });
    }
  },
  // HTML UI OUTPUT: Search bar, curriculum filter dropdown, and flush-image lecturer cards
  template: `
    <section class="lec-page">
      <!-- Search Bar -->
      <div class="lec-search-wrap">
        <input
          v-model="searchQuery"
          type="search"
          class="lec-search-input"
          placeholder="Search here ..."
          aria-label="Search lecturer by name or staff ID"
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

      <!-- Curriculum Filter Dropdown & Count -->
      <div class="lec-filter-row">
        <div class="lec-filter-wrap">
          <button
            type="button"
            class="lec-filter-pill"
            aria-haspopup="listbox"
            :aria-expanded="filterMenuOpen"
            @click="filterMenuOpen = !filterMenuOpen"
          >
            <span>{{ selectedFilterLabel }}</span>
            <svg :class="{ open: filterMenuOpen }" viewBox="0 0 12 8" fill="none" aria-hidden="true">
              <path d="M1.5 1.5L6 6L10.5 1.5" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
          </button>

          <div v-if="filterMenuOpen" class="lec-filter-menu" role="listbox" aria-label="Filter by curriculum">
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

        <span class="lec-count">
          {{ filteredLecturers.length }} {{ filteredLecturers.length === 1 ? 'lecturer' : 'lecturers' }}
        </span>
      </div>

      <!-- Lecturer Cards -->
      <div v-if="filteredLecturers.length" class="lec-list">
        <button
          v-for="lecturer in filteredLecturers"
          :key="lecturer.id"
          type="button"
          class="lec-card lec-card-flush"
          @click="openLecturer(lecturer)"
        >
          <div class="lec-photo-box" :style="{ backgroundColor: lecturer.bgTint }" aria-hidden="true">
            <svg class="lec-photo-svg" viewBox="0 0 92 108" preserveAspectRatio="xMidYMid slice" fill="none">
              <rect x="0" y="0" width="92" height="108" :fill="lecturer.bgTint" />
              <circle cx="46" cy="40" r="16" fill="#E6BDA0" />
              <path d="M29 39C29 25 37 19 46 19C55 19 63 25 63 39C60 32 54 29 46 29C38 29 32 32 29 39Z" :fill="lecturer.hairColor || '#2B221E'" />
              <path d="M18 108C18 79 30 66 46 66C62 66 74 79 74 108H18Z" :fill="lecturer.suitColor" />
              <path d="M38 66L46 82L54 66" fill="#F4F6F8" />
            </svg>
          </div>

          <div class="lec-card-info">
            <div class="lec-card-header-row">
              <h2 class="lec-name">{{ lecturer.name }}</h2>
              <span class="lec-curr-pill">{{ lecturer.curriculum }}</span>
            </div>

            <div class="lec-meta-lines">
              <span class="lec-meta-line">{{ lecturer.role }}</span>
              <span class="lec-meta-line">Room: {{ lecturer.office }}</span>
              <span class="lec-meta-line">{{ lecturer.email }}</span>
            </div>
          </div>
        </button>
      </div>

      <!-- Empty State -->
      <div v-else class="lec-empty">
        <p>No lecturer found matching your search or curriculum filter.</p>
        <button type="button" class="lec-reset-btn" @click="resetFilters">
          Show All Lecturers
        </button>
      </div>
    </section>
  `
};
