import api from "../../services/api.js";

/**
 * FILE PURPOSE: Shared Lecturer List Page (Options API for Student, Lecturer, and Admin).
 * - Opened from the "Lecturer" quick button on the Home page.
 * - Fetches live lecturers from `api.getLecturers()` (`?entity=pensyarah`).
 * - Displays flush-left geometric profile illustration + Lecturer Name,
 *   number of subjects, number of sections, and number of students taught.
 * - Tapping a card opens `LecturerDetailPage` with taught subject/section breakdown + weekly schedule.
 */
export default {
  name: "LecturerListPage",
  props: {
    currentRole: {
      type: String,
      default: "Student"
    }
  },
  emits: ["navigate"],
  data() {
    return {
      searchQuery: "",
      selectedFilter: "ALL",
      filterMenuOpen: false,
      loading: true,
      errorMessage: "",

      filterOptions: [
        { value: "ALL", label: "All Lecturers" },
        { value: "ACTIVE", label: "Active Teaching" },
        { value: "NONE", label: "No Sections (0)" }
      ],

      lecturers: []
    };
  },
  computed: {
    selectedFilterLabel() {
      const match = this.filterOptions.find((opt) => opt.value === this.selectedFilter);
      return match ? match.label : "All Lecturers";
    },

    filteredLecturers() {
      const q = this.searchQuery.trim().toLowerCase();
      return this.lecturers.filter((lec) => {
        if (this.selectedFilter === "ACTIVE" && !(Number(lec.sectionsCount) > 0)) {
          return false;
        }
        if (this.selectedFilter === "NONE" && Number(lec.sectionsCount) > 0) {
          return false;
        }
        if (
          this.selectedFilter !== "ALL" &&
          this.selectedFilter !== "ACTIVE" &&
          this.selectedFilter !== "NONE" &&
          lec.department !== this.selectedFilter
        ) {
          return false;
        }

        if (!q) return true;
        return (
          (lec.name || "").toLowerCase().includes(q) ||
          (lec.id || "").toLowerCase().includes(q) ||
          (lec.department || "").toLowerCase().includes(q)
        );
      });
    }
  },
  async mounted() {
    this.loading = true;
    this.errorMessage = "";
    try {
      const remoteLecturers = await api.getLecturers();
      if (Array.isArray(remoteLecturers) && remoteLecturers.length) {
        this.lecturers = remoteLecturers;
        const uniqueDepts = [
          ...new Set(
            remoteLecturers
              .map((l) => String(l.department || "").trim())
              .filter((d) => d && d !== "-")
          )
        ];
        const deptOpts =
          uniqueDepts.length > 1
            ? uniqueDepts.map((d) => ({ value: d, label: `Dept: ${d}` }))
            : [];
        this.filterOptions = [
          { value: "ALL", label: "All Lecturers" },
          { value: "ACTIVE", label: "Active Teaching" },
          { value: "NONE", label: "No Sections (0)" },
          ...deptOpts
        ];
      } else {
        this.errorMessage = "Unable to retrieve lecturer records from TTMS.";
      }
    } catch (err) {
      this.errorMessage = "Unable to connect to the TTMS web data service.";
    } finally {
      this.loading = false;
    }
  },
  methods: {
    selectFilter(value) {
      this.selectedFilter = value;
      this.filterMenuOpen = false;
    },

    resetFilters() {
      this.searchQuery = "";
      this.selectedFilter = "ALL";
      this.filterMenuOpen = false;
    },

    openWorkload(lecturer) {
      this.$emit("navigate", {
        name: "analysis",
        params: {
          tab: "lecturer",
          lecturerName: lecturer.name || "",
          lecturerId: lecturer.id || ""
        }
      });
    },

    openLecturer(lecturer) {
      this.$emit("navigate", {
        name: "lecturer-detail",
        params: {
          lecturerId: lecturer.id,
          lecturerName: lecturer.name,
          department: lecturer.department,
          subjectsCount: lecturer.subjectsCount ?? 0,
          sectionsCount: lecturer.sectionsCount ?? 0,
          studentsCount: lecturer.studentsCount ?? 0,
          bgTint: lecturer.bgTint || "#1C7CE8",
          suitColor: lecturer.suitColor || lecturer.shirtColor || "#4A5A6A",
          hairColor: lecturer.hairColor || "#1F1D1C"
        }
      });
    }
  },
  template: `
    <section class="lec-page">
      <!-- Search Bar + Filter Icon -->
      <div class="ui-search-row">
        <div class="ui-search-wrap">
          <input
            v-model="searchQuery"
            type="search"
            class="ui-search-input"
            placeholder="Search lecturer name or staff ID..."
            aria-label="Search lecturer by name or staff ID"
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
            :class="{ active: filterMenuOpen || selectedFilter !== 'ALL' }"
            :aria-expanded="filterMenuOpen"
            aria-label="Filter lecturers"
            @click="filterMenuOpen = !filterMenuOpen"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
            </svg>
            <span v-if="selectedFilter !== 'ALL'" class="ui-filter-badge-txt">{{ selectedFilterLabel }}</span>
            <span v-if="selectedFilter !== 'ALL'" class="ui-filter-dot" aria-hidden="true"></span>
          </button>

          <div v-if="filterMenuOpen" class="ui-filter-popover" role="dialog" aria-label="Filter lecturers">
            <div class="ui-filter-group">
              <span class="ui-filter-group-label">Filter Lecturers</span>
              <div class="ui-filter-pills">
                <button
                  v-for="opt in filterOptions"
                  :key="opt.value"
                  type="button"
                  class="ui-filter-pill"
                  :class="{ active: selectedFilter === opt.value }"
                  @click="selectFilter(opt.value)"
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
          {{ loading ? 'Loading...' : (filteredLecturers.length + ' ' + (filteredLecturers.length === 1 ? 'lecturer' : 'lecturers')) }}
        </span>
      </div>

      <!-- Loading State -->
      <div v-if="loading" class="ui-empty-box">
        Loading lecturers from TTMS...
      </div>

      <!-- Exception Error State -->
      <div v-else-if="errorMessage && !lecturers.length" class="ui-error-box">
        <p class="ui-error-text">{{ errorMessage }}</p>
      </div>

      <!-- Lecturer Cards -->
      <div v-else-if="filteredLecturers.length" class="lec-list">
        <div
          v-for="lecturer in filteredLecturers"
          :key="lecturer.id"
          role="button"
          tabindex="0"
          class="lec-card lec-card-flush"
          @click="openLecturer(lecturer)"
          @keydown.enter.prevent="openLecturer(lecturer)"
        >
          <div class="lec-photo-box" :style="{ backgroundColor: lecturer.bgTint || '#1C7CE8' }" aria-hidden="true">
            <svg class="lec-photo-svg" viewBox="0 0 92 108" preserveAspectRatio="xMidYMid slice" fill="none">
              <rect x="0" y="0" width="92" height="108" :fill="lecturer.bgTint || '#1C7CE8'" />
              <circle cx="46" cy="41" r="16" fill="#E6BDA0" />
              <path d="M29.5 40C29.5 25.5 37 19.5 46 19.5C55 19.5 62.5 25.5 62.5 40C59.5 32.5 53.5 29.5 46 29.5C38.5 29.5 32.5 32.5 29.5 40Z" :fill="lecturer.hairColor || '#1F1D1C'" />
              <path d="M18 108C18 79 30 66 46 66C62 66 74 79 74 108H18Z" :fill="lecturer.suitColor || lecturer.shirtColor || '#4A5A6A'" />
              <polygon points="38.5,66 46,82 53.5,66" fill="#FFFFFF" />
            </svg>
          </div>

          <div class="lec-card-info">
            <h2 class="lec-name">{{ lecturer.name }}</h2>

            <div class="lec-card-bottom-row">
              <div class="lec-meta-lines">
                <span class="lec-meta-line">Subjects: <strong class="lec-stat-num">{{ lecturer.subjectsCount ?? 0 }}</strong></span>
                <span class="lec-meta-line">Sections: <strong class="lec-stat-num">{{ lecturer.sectionsCount ?? 0 }}</strong></span>
                <span class="lec-meta-line">Students: <strong class="lec-stat-num">{{ lecturer.studentsCount ?? 0 }}</strong></span>
              </div>

              <button
                v-if="currentRole === 'Admin'"
                type="button"
                class="lec-workload-btn"
                @click.stop="openWorkload(lecturer)"
              >
                Workload
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- Empty Search State (US006 Alternative Flow 1) -->
      <div v-else class="ui-empty-box">
        <p style="margin: 0 0 calc(8 * var(--u));">No lecturer found.</p>
        <button type="button" class="ui-retry-btn" @click="resetFilters">
          Show All Lecturers
        </button>
      </div>
    </section>
  `
};
