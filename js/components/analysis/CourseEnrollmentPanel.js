import api from "../../services/api.js";

/**
 * CourseEnrollmentPanel.js — Admin Course Enrollment Analysis (US017)
 * -----------------------------------------------------------------------------
 * Self-contained Options API component rendered inside AnalysisPage's "Course" tab.
 * Fetches live `subjek_seksyen` data via `api.getCourseEnrollmentAnalysis()`,
 * supports Student Year & Order filtering, search, Google Charts BarChart (Top/Lowest),
 * and expandable course cards with a sortable borderless section list.
 */
export default {
  name: "CourseEnrollmentPanel",
  data() {
    return {
      courses: [],
      adminCourseYear: "ALL",
      adminCourseYearOptions: [
        { value: "ALL", label: "All" },
        { value: "Year 1", label: "Year 1" },
        { value: "Year 2", label: "Year 2" },
        { value: "Year 3", label: "Year 3" },
        { value: "Year 4", label: "Year 4" },
        { value: "Other", label: "Other" }
      ],
      adminCourseSearch: "",
      adminCourseSort: "desc",
      adminCourseFilterOpen: false,
      adminCourseChartMode: "top",
      adminSectionSortBy: "students",
      adminSectionSortDir: "desc",
      adminCourseLoading: false,
      adminCourseError: "",
      expandedCourseCode: null,
      chartReady: false
    };
  },
  computed: {
    filteredAdminCourses() {
      const q = this.adminCourseSearch.trim().toLowerCase();
      return (this.courses || []).filter((c) => {
        const matchYear = this.adminCourseYear === "ALL" || c.year === this.adminCourseYear;
        if (!matchYear) return false;
        if (!q) return true;
        return (
          (c.code || "").toLowerCase().includes(q) ||
          (c.name || "").toLowerCase().includes(q)
        );
      });
    },

    sortedAdminCourses() {
      const list = [...this.filteredAdminCourses];
      list.sort((a, b) =>
        this.adminCourseSort === "asc"
          ? a.students - b.students || a.code.localeCompare(b.code)
          : b.students - a.students || a.code.localeCompare(b.code)
      );
      return list;
    },

    courseChartItems() {
      const list = [...this.filteredAdminCourses];
      list.sort((a, b) =>
        this.adminCourseChartMode === "lowest"
          ? a.students - b.students || a.code.localeCompare(b.code)
          : b.students - a.students || a.code.localeCompare(b.code)
      );
      return list.slice(0, 8);
    },

    courseEnrollmentSummary() {
      const list = this.sortedAdminCourses;
      const totalCourses = list.length;
      const totalStudents = list.reduce((sum, c) => sum + (Number(c.students) || 0), 0);
      const totalSections = list.reduce((sum, c) => sum + (Number(c.sections) || 0), 0);
      const avgPerSection = totalSections > 0 ? Math.round(totalStudents / totalSections) : 0;
      const lowSectionCount = list.reduce((sum, c) => sum + (Number(c.lowSectionCount) || 0), 0);
      return {
        totalCourses,
        totalStudents,
        totalSections,
        avgPerSection,
        lowSectionCount
      };
    },

    hasActiveCourseFilter() {
      return this.adminCourseYear !== "ALL" || this.adminCourseSort !== "desc";
    },

    chartTitle() {
      const prefix = this.adminCourseChartMode === "lowest" ? "Lowest Enrolled" : "Top Enrolled";
      return this.adminCourseYear === "ALL" ? prefix : `${prefix} (${this.adminCourseYear})`;
    },

    fallbackBars() {
      const items = this.courseChartItems;
      const max = Math.max(...items.map((c) => c.students), 1);
      return items.map((c) => ({
        label: c.code.slice(0, 8),
        value: c.students,
        pct: Math.round((c.students / max) * 100),
        color: c.hasLowSection ? "#FEB254" : "#0077A8"
      }));
    }
  },
  watch: {
    adminCourseYear() {
      this.expandedCourseCode = null;
      this.$nextTick(() => this.drawChart());
    },
    adminCourseSort(val) {
      this.adminCourseChartMode = val === "asc" ? "lowest" : "top";
      this.$nextTick(() => this.drawChart());
    },
    adminCourseChartMode() {
      this.$nextTick(() => this.drawChart());
    },
    adminCourseSearch() {
      this.$nextTick(() => this.drawChart());
    }
  },
  mounted() {
    this.loadCourseEnrollment();
    this.onResize = () => this.drawChart();
    window.addEventListener("resize", this.onResize);
  },
  unmounted() {
    if (this.onResize) {
      window.removeEventListener("resize", this.onResize);
    }
  },
  methods: {
    async loadCourseEnrollment() {
      if (this.courses && this.courses.length) {
        this.$nextTick(() => this.drawChart());
        return;
      }
      this.adminCourseLoading = true;
      this.adminCourseError = "";
      try {
        const result = await api.getCourseEnrollmentAnalysis();
        this.courses = (result && result.courses) || [];
        this.$nextTick(() => this.drawChart());
      } catch (err) {
        console.log("[US017] Failed to load course enrollment:", err);
        this.courses = [];
        this.adminCourseError = "Unable to load course enrollment data, please try again later.";
      } finally {
        this.adminCourseLoading = false;
      }
    },

    setSectionSort(field) {
      if (this.adminSectionSortBy === field) {
        this.adminSectionSortDir = this.adminSectionSortDir === "desc" ? "asc" : "desc";
      } else {
        this.adminSectionSortBy = field;
        this.adminSectionSortDir = field === "students" ? "desc" : "asc";
      }
    },

    sortedSectionsForCourse(course) {
      const list = [...((course && course.sectionList) || [])];
      const by = this.adminSectionSortBy;
      const dir = this.adminSectionSortDir;
      list.sort((a, b) => {
        if (by === "section") {
          const na = Number(a.rawSection);
          const nb = Number(b.rawSection);
          const cmp = Number.isFinite(na) && Number.isFinite(nb)
            ? na - nb
            : String(a.rawSection).localeCompare(String(b.rawSection));
          return dir === "asc" ? cmp : -cmp;
        }
        const cmp = (Number(a.students) || 0) - (Number(b.students) || 0);
        if (cmp !== 0) return dir === "asc" ? cmp : -cmp;
        return String(a.sectionNo).localeCompare(String(b.sectionNo));
      });
      return list;
    },

    getSectionExtremes(course) {
      const list = (course && course.sectionList) || [];
      if (!list.length) {
        return { highest: null, lowest: null, hasRange: false };
      }
      let highest = list[0];
      let lowest = list[0];
      for (let i = 1; i < list.length; i++) {
        if (list[i].students > highest.students) highest = list[i];
        if (list[i].students < lowest.students) lowest = list[i];
      }
      const hasRange = list.length > 1 && highest.students !== lowest.students;
      return { highest, lowest, hasRange };
    },

    drawChart() {
      const el = this.$refs.chartBox;
      const items = this.courseChartItems;
      if (!el || !items.length || this.adminCourseLoading || this.adminCourseError) {
        this.chartReady = false;
        return;
      }
      if (typeof window.google === "undefined" || !window.google.charts) {
        this.chartReady = false;
        return;
      }

      window.google.charts.load("current", { packages: ["corechart"] });
      window.google.charts.setOnLoadCallback(() => {
        const container = this.$refs.chartBox;
        if (!container) return;

        const currentItems = this.courseChartItems;
        if (!currentItems.length) {
          this.chartReady = false;
          return;
        }

        const width = container.clientWidth || 310;
        const height = container.clientHeight || 240;
        const rows = [["Course", "Students", { role: "style" }, { role: "annotation" }]];
        currentItems.forEach((c) => {
          rows.push([c.code, c.students, c.hasLowSection ? "#FEB254" : "#0077A8", String(c.students)]);
        });

        const data = window.google.visualization.arrayToDataTable(rows);
        const chart = new window.google.visualization.BarChart(container);
        chart.draw(data, {
          width,
          height,
          backgroundColor: "transparent",
          legend: { position: "none" },
          chartArea: { left: 72, right: 28, top: 10, bottom: 24 },
          hAxis: { minValue: 0 }
        });
        this.chartReady = true;
      });
    }
  },
  template: `
    <div class="ana-panel-stack">
      <div class="ana-clash-header">
        <h2 class="ana-section-title">Course Enrollment</h2>

        <!-- Filter Icon Button + Popover (Student Year & Sort Order) -->
        <div class="ui-filter-wrap">
          <button
            type="button"
            class="ui-filter-icon-btn"
            :class="{ active: adminCourseFilterOpen || hasActiveCourseFilter }"
            :aria-expanded="adminCourseFilterOpen"
            aria-label="Filter courses by student year and enrollment order"
            @click="adminCourseFilterOpen = !adminCourseFilterOpen"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
            </svg>
            <span v-if="adminCourseYear !== 'ALL'" class="ui-filter-badge-txt">{{ adminCourseYear }}</span>
            <span v-if="hasActiveCourseFilter" class="ui-filter-dot" aria-hidden="true"></span>
          </button>

          <div v-if="adminCourseFilterOpen" class="ui-filter-popover" role="dialog" aria-label="Course Enrollment Filters">
            <div class="ui-filter-group">
              <span class="ui-filter-group-label">Student Year</span>
              <div class="ui-filter-pills">
                <button
                  v-for="opt in adminCourseYearOptions"
                  :key="opt.value"
                  type="button"
                  class="ui-filter-pill"
                  :class="{ active: adminCourseYear === opt.value }"
                  @click="adminCourseYear = opt.value"
                >
                  {{ opt.label }}
                </button>
              </div>
            </div>

            <div class="ui-filter-group">
              <span class="ui-filter-group-label">Order</span>
              <div class="ui-filter-pills">
                <button
                  type="button"
                  class="ui-filter-pill"
                  :class="{ active: adminCourseSort === 'desc' }"
                  @click="adminCourseSort = 'desc'"
                >
                  Highest First
                </button>
                <button
                  type="button"
                  class="ui-filter-pill"
                  :class="{ active: adminCourseSort === 'asc' }"
                  @click="adminCourseSort = 'asc'"
                >
                  Lowest First
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Quick Search Box -->
      <div class="ui-search-wrap">
        <input
          v-model="adminCourseSearch"
          type="search"
          class="ui-search-input"
          placeholder="Search course code or name..."
          aria-label="Search course enrollment by code or name"
        />
        <button
          type="button"
          class="ui-search-icon-btn"
          :aria-label="adminCourseSearch ? 'Clear search' : 'Search'"
          @click="adminCourseSearch ? (adminCourseSearch = '') : null"
        >
          <svg v-if="!adminCourseSearch" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="M20 20l-3.8-3.8" />
          </svg>
          <svg v-else viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true">
            <path d="M18 6L6 18M6 6l12 12" />
          </svg>
        </button>
      </div>

      <!-- Loading / Exception Error State -->
      <div v-if="adminCourseLoading" class="ui-empty-box">
        Loading course enrollment data...
      </div>

      <div v-else-if="adminCourseError" class="ui-error-box">
        <p class="ui-error-text">{{ adminCourseError }}</p>
      </div>

      <template v-else>
        <!-- 3 Live Summary KPI Boxes -->
        <div class="ana-metrics ana-metrics-three">
          <div class="ana-metric-box">
            <span class="ana-metric-val">{{ courseEnrollmentSummary.totalCourses }}</span>
            <span class="ana-metric-label">Courses</span>
          </div>
          <div class="ana-metric-box">
            <span class="ana-metric-val">{{ courseEnrollmentSummary.avgPerSection }}</span>
            <span class="ana-metric-label">Avg / Sec</span>
          </div>
          <div class="ana-metric-box">
            <span class="ana-metric-val">{{ courseEnrollmentSummary.lowSectionCount }}</span>
            <span class="ana-metric-label">Low (&lt;15)</span>
          </div>
        </div>

        <!-- Google Charts Horizontal Bar Chart with Top / Lowest Switch -->
        <div v-if="courseChartItems.length" class="ana-chart-panel">
          <div class="ana-chart-head">
            <h3 class="ana-section-title">{{ chartTitle }}</h3>
            <div class="ana-chart-toggle" role="group" aria-label="Chart enrollment ranking mode">
              <button
                type="button"
                class="ana-chart-toggle-btn"
                :class="{ active: adminCourseChartMode === 'top' }"
                @click="adminCourseChartMode = 'top'"
              >
                Top
              </button>
              <button
                type="button"
                class="ana-chart-toggle-btn"
                :class="{ active: adminCourseChartMode === 'lowest' }"
                @click="adminCourseChartMode = 'lowest'"
              >
                Lowest
              </button>
            </div>
          </div>

          <div class="ana-legend-inline">
            <span class="ana-legend-item"><i class="ana-dot" style="background-color: #0077A8;"></i>Normal</span>
            <span class="ana-legend-item"><i class="ana-dot" style="background-color: #FEB254;"></i>Has Low Sec (&lt;15)</span>
          </div>

          <div class="ana-chart-wrap ana-course-chart-wrap">
            <div ref="chartBox" :key="'course-' + adminCourseYear + '-' + adminCourseChartMode" class="ana-chart-canvas"></div>
            <div v-if="!chartReady" class="ana-bars">
              <div v-for="bar in fallbackBars" :key="bar.label" class="ana-bar-col">
                <span class="ana-bar-val">{{ bar.value }}</span>
                <div class="ana-bar-track">
                  <div class="ana-bar-fill" :style="{ height: bar.pct + '%', backgroundColor: bar.color }"></div>
                </div>
                <span class="ana-bar-label">{{ bar.label }}</span>
              </div>
            </div>
          </div>
        </div>

        <!-- Ranked Course List with Expandable Section Distribution -->
        <div v-if="sortedAdminCourses.length" class="ana-course-list">
          <article
            v-for="c in sortedAdminCourses"
            :key="c.code"
            class="ana-course-card"
            :class="{ expanded: expandedCourseCode === c.code }"
          >
            <button
              type="button"
              class="ana-course-head-btn"
              :aria-expanded="expandedCourseCode === c.code"
              @click="expandedCourseCode = (expandedCourseCode === c.code ? null : c.code)"
            >
              <div class="ana-course-info">
                <div class="ana-course-code-row">
                  <span class="ana-course-code">{{ c.code }}</span>
                  <span class="ana-course-year-tag">{{ c.year }}</span>
                  <span v-if="c.hasLowSection" class="ana-course-low-tag">
                    {{ c.lowSectionCount }} Low
                  </span>
                </div>
                <span class="ana-course-name">{{ c.name }}</span>
                <span class="ana-course-sub">
                  {{ c.sections }} {{ c.sections === 1 ? 'section' : 'sections' }}
                </span>
              </div>

              <div class="ana-course-right">
                <span class="ana-course-total">{{ c.students }}</span>
                <span class="ana-course-total-lbl">students</span>
              </div>

              <svg
                class="ana-course-chevron"
                :class="{ open: expandedCourseCode === c.code }"
                viewBox="0 0 12 8"
                fill="none"
                aria-hidden="true"
              >
                <path d="M1.5 1.5L6 6L10.5 1.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
              </svg>
            </button>

            <!-- Section-Level Enrollment Breakdown (Borderless Sortable List) -->
            <div v-if="expandedCourseCode === c.code" class="ana-sec-panel">
              <template v-if="c.sectionList && c.sectionList.length">
                <div class="ana-sec-panel-head">
                  <button
                    type="button"
                    class="ana-sec-sort-btn"
                    :class="{ active: adminSectionSortBy === 'section' }"
                    @click="setSectionSort('section')"
                  >
                    <span>Section</span>
                    <span v-if="adminSectionSortBy === 'section'" class="ana-sec-sort-arrow">
                      {{ adminSectionSortDir === 'asc' ? '&#8593;' : '&#8595;' }}
                    </span>
                  </button>
                  <button
                    type="button"
                    class="ana-sec-sort-btn"
                    :class="{ active: adminSectionSortBy === 'students' }"
                    @click="setSectionSort('students')"
                  >
                    <span>Students</span>
                    <span v-if="adminSectionSortBy === 'students'" class="ana-sec-sort-arrow">
                      {{ adminSectionSortDir === 'asc' ? '&#8593;' : '&#8595;' }}
                    </span>
                  </button>
                </div>

                <div class="ana-sec-legend-list">
                  <div
                    v-for="sec in sortedSectionsForCourse(c)"
                    :key="c.code + '-' + sec.sectionNo"
                    class="ana-sec-legend-row"
                    :class="{
                      'ana-sec-legend-high': getSectionExtremes(c).hasRange && sec.sectionNo === getSectionExtremes(c).highest.sectionNo,
                      'ana-sec-legend-low': getSectionExtremes(c).hasRange && sec.sectionNo === getSectionExtremes(c).lowest.sectionNo
                    }"
                  >
                    <span class="ana-sec-label">
                      <strong>Sec {{ sec.sectionNo }}</strong>
                      <span class="ana-sec-lec">{{ sec.lecturer }}</span>
                    </span>
                    <span class="ana-sec-count-wrap">
                      <span
                        v-if="getSectionExtremes(c).hasRange && sec.sectionNo === getSectionExtremes(c).highest.sectionNo"
                        class="ana-sec-high-pill"
                      >High</span>
                      <span
                        v-else-if="getSectionExtremes(c).hasRange && sec.sectionNo === getSectionExtremes(c).lowest.sectionNo"
                        class="ana-sec-low-pill"
                      >Low</span>
                      <span class="ana-sec-count">{{ sec.students }}</span>
                    </span>
                  </div>
                </div>
              </template>

              <p v-else class="ui-empty-box" style="padding: calc(8 * var(--u)) 0;">
                No section records found.
              </p>
            </div>
          </article>
        </div>

        <div v-else class="ui-empty-box">
          No courses found for the selected year or search filter.
        </div>
      </template>
    </div>
  `
};
