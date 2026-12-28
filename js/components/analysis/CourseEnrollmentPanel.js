import api from "../../services/api.js";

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
      chartReady: false,
      onResize: null
    };
  },
  // Recalculate when these data used had changed
  computed: {
    // Used to filter courses by year and search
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
    // Sort the course cards
    sortedAdminCourses() {
      const list = this.filteredAdminCourses.slice();
      list.sort((a, b) =>
        this.adminCourseSort === "asc"
          ? a.students - b.students || a.code.localeCompare(b.code)
          : b.students - a.students || a.code.localeCompare(b.code)
      );
      return list;
    },
    // Pick 8 courses to display to the chart
    courseChartItems() {
      const list = this.filteredAdminCourses.slice();
      list.sort((a, b) =>
        this.adminCourseChartMode === "lowest"
          ? a.students - b.students || a.code.localeCompare(b.code)
          : b.students - a.students || a.code.localeCompare(b.code)
      );
      return list.slice(0, 8);
    },
    // Calculate totals and average
    courseEnrollmentSummary() {
      const list = this.sortedAdminCourses;
      let totalStudents = 0;
      let totalSections = 0;
      let lowSectionCount = 0;
      for (let i = 0; i < list.length; i++) {
        totalStudents += Number(list[i].students) || 0;
        totalSections += Number(list[i].sections) || 0;
        lowSectionCount += Number(list[i].lowSectionCount) || 0;
      }
      return {
        totalCourses: list.length,
        totalStudents,
        totalSections,
        avgPerSection: totalSections > 0 ? Math.round(totalStudents / totalSections) : 0,
        lowSectionCount
      };
    },
    // Check whether the filter is on
    hasActiveCourseFilter() {
      return this.adminCourseYear !== "ALL" || this.adminCourseSort !== "desc";
    },
    // Create chart heading
    chartTitle() {
      const prefix = this.adminCourseChartMode === "lowest" ? "Lowest Enrolled" : "Top Enrolled";
      return this.adminCourseYear === "ALL" ? prefix : `${prefix} (${this.adminCourseYear})`;
    }
  },
  // React to the changes
  // this.$nextTick() will wait until Vue has updated the screen, then run...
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
    // Fetch data from the server
    loadCourseEnrollment() {
      if (this.courses && this.courses.length) {
        this.$nextTick(() => this.drawChart());
        return;
      }
      this.adminCourseLoading = true;
      this.adminCourseError = "";
      api
        .getCourseEnrollmentAnalysis()
        .then((result) => {
          this.courses = (result && result.courses) || [];
        })
        .catch((err) => {
          console.log("[US017] Failed to load course enrollment:", err);
          this.courses = [];
          this.adminCourseError = "Unable to load course enrollment data, please try again later.";
        })
        .finally(() => {
          this.adminCourseLoading = false;
          this.$nextTick(() => this.drawChart());
        });
    },
    // Changes how sections are sorted
    setSectionSort(field) {
      if (this.adminSectionSortBy === field) {
        this.adminSectionSortDir = this.adminSectionSortDir === "desc" ? "asc" : "desc";
      } else {
        this.adminSectionSortBy = field;
        this.adminSectionSortDir = field === "students" ? "desc" : "asc";
      }
    },
    // Returns the sorted sections
    sortedSectionsForCourse(course) {
      const list = ((course && course.sectionList) || []).slice();
      const by = this.adminSectionSortBy;
      const dir = this.adminSectionSortDir;
      list.sort((a, b) => {
        if (by === "section") {
          const na = Number(a.rawSection);
          const nb = Number(b.rawSection);
          const cmp =
            Number.isFinite(na) && Number.isFinite(nb)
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
    // Find the highest / smallest sections
    getSectionHighLowEnroll(course) {
      const list = (course && course.sectionList) || [];
      if (!list.length) return { highest: null, lowest: null, hasRange: false };
      let highest = list[0];
      let lowest = list[0];
      for (let i = 1; i < list.length; i++) {
        if (list[i].students > highest.students) highest = list[i];
        if (list[i].students < lowest.students) lowest = list[i];
      }
      return {
        highest,
        lowest,
        hasRange: list.length > 1 && highest.students !== lowest.students
      };
    },
    // Draw bar chart
    drawChart() {
      // $refs is to access directly the DOM element (based on the reference name)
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

      const render = () => {
        requestAnimationFrame(() => {
          const container = this.$refs.chartBox;
          if (!container || this.adminCourseLoading || this.adminCourseError) return;
          const currentItems = this.courseChartItems;
          if (!currentItems.length) {
            this.chartReady = false;
            return;
          }
          const width =
            container.clientWidth ||
            (container.parentElement && container.parentElement.clientWidth) ||
            320;
          const height = container.clientHeight || 240;
          const rows = [["Course", "Students", { role: "style" }, { role: "annotation" }]];
          currentItems.forEach((c) => {
            rows.push([
              c.code,
              c.students,
              c.hasLowSection ? "#FEB254" : "#0077A8",
              String(c.students)
            ]);
          });
          const maxStudents = Math.max(...currentItems.map((c) => Number(c.students) || 0), 0);
          const data = window.google.visualization.arrayToDataTable(rows);
          const chart = new window.google.visualization.BarChart(container);
          chart.draw(data, {
            width,
            height,
            backgroundColor: "transparent",
            legend: { position: "none" },
            chartArea: { left: 72, right: 28, top: 10, bottom: 24 },
            hAxis: {
              minValue: 0,
              viewWindow: maxStudents === 0 ? { min: 0, max: 5 } : { min: 0 },
              format: "0"
            }
          });
          this.chartReady = true;
        });
      };

      // Check if the  Google chart library is loaded or not
      if (window.google.visualization && window.google.visualization.BarChart) {
        render();
      } else {
        window.google.charts.load("current", { packages: ["corechart"] });
        window.google.charts.setOnLoadCallback(render);
      }
    }
  },
  template: `
    <div class="ana-panel-stack">
      <h2 class="wl-page-heading">Course Enrollment</h2>

      <!-- Search Bar + Filter Icon Next to Search Bar -->
      <div class="ui-search-row">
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

      <!-- Loading / Exception Error State -->
      <div v-if="adminCourseLoading" class="wl-white-card">
        <div class="ui-empty-box">Loading course enrollment data...</div>
      </div>

      <div v-else-if="adminCourseError" class="wl-white-card">
        <div class="ui-error-box">
          <p class="ui-error-text">{{ adminCourseError }}</p>
        </div>
      </div>

      <template v-else>
        <!-- Card 1: Standard Google Charts Horizontal Bar Chart Card -->
        <div v-if="courseChartItems.length" class="wl-white-card">
          <div class="ana-chart-head">
            <h3 class="wl-card-heading">{{ chartTitle }}</h3>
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

          <div class="wl-legend-row">
            <span class="wl-legend-item"><span class="wl-legend-dot wl-dot-normal"></span>Normal</span>
            <span class="wl-legend-item"><span class="wl-legend-dot wl-dot-lowsec"></span>Has Low Sec (&lt;15)</span>
          </div>

          <div class="ana-chart-wrap ana-course-chart-wrap">
            <div ref="chartBox" :key="'course-' + adminCourseYear + '-' + adminCourseChartMode" class="ana-chart-canvas"></div>
          </div>
        </div>

        <!-- Card 2: Connected 3-Column Summary Card -->
        <div class="density-summary-card">
          <div class="density-summary-col">
            <span class="density-summary-val">{{ courseEnrollmentSummary.totalCourses }}</span>
            <span class="density-summary-lbl">Courses</span>
          </div>
          <div class="density-summary-col">
            <span class="density-summary-val">{{ courseEnrollmentSummary.avgPerSection }}</span>
            <span class="density-summary-lbl">Avg / Sec</span>
          </div>
          <div class="density-summary-col">
            <span class="density-summary-val">{{ courseEnrollmentSummary.lowSectionCount }}</span>
            <span class="density-summary-lbl">Low (&lt;15)</span>
          </div>
        </div>

        <!-- Card 3+: Standalone White Course Cards with Sortable Section Breakdown -->
        <div v-if="sortedAdminCourses.length" class="density-slot-list">
          <article
            v-for="c in sortedAdminCourses"
            :key="c.code"
            class="density-slot-card"
            :class="{ expanded: expandedCourseCode === c.code }"
          >
            <button
              type="button"
              class="density-slot-head-btn"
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

            <!-- Section-Level Enrollment Breakdown (Sortable List with Dividers) -->
            <div v-if="expandedCourseCode === c.code" class="density-slot-body">
              <template v-if="c.sectionList && c.sectionList.length">
                <div class="density-cls-head">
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

                <div class="density-cls-list">
                  <div
                    v-for="sec in sortedSectionsForCourse(c)"
                    :key="c.code + '-' + sec.sectionNo"
                    class="density-cls-row"
                    :class="{
                      'ana-sec-legend-high': getSectionHighLowEnroll(c).hasRange && sec.sectionNo === getSectionHighLowEnroll(c).highest.sectionNo,
                      'ana-sec-legend-low': getSectionHighLowEnroll(c).hasRange && sec.sectionNo === getSectionHighLowEnroll(c).lowest.sectionNo
                    }"
                  >
                    <span class="ana-sec-label">
                      <strong class="density-cls-code">Sec {{ sec.sectionNo }}</strong>
                      <span class="ana-sec-lec">{{ sec.lecturer }}</span>
                    </span>
                    <span class="ana-sec-count-wrap">
                      <span
                        v-if="getSectionHighLowEnroll(c).hasRange && sec.sectionNo === getSectionHighLowEnroll(c).highest.sectionNo"
                        class="ana-sec-high-pill"
                      >High</span>
                      <span
                        v-else-if="getSectionHighLowEnroll(c).hasRange && sec.sectionNo === getSectionHighLowEnroll(c).lowest.sectionNo"
                        class="ana-sec-low-pill"
                      >Low</span>
                      <span class="density-cls-count">{{ sec.students }}</span>
                    </span>
                  </div>
                </div>
              </template>

              <p v-else class="ui-empty-box" style="padding: calc(10 * var(--u)) 0;">
                No section records found.
              </p>
            </div>
          </article>
        </div>

        <div v-else class="wl-white-card">
          <div class="ui-empty-box">No courses found for the selected year or search filter.</div>
        </div>
      </template>
    </div>
  `
};
