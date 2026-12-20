import api from "../../services/api.js";

/**
 * StudentDensityPanel.js — Admin Student Density Analysis (US018)
 * -----------------------------------------------------------------------------
 * Self-contained Options API component rendered inside AnalysisPage's "Student" tab.
 * Fetches live `stat_students_dayhours` data via `api.getStudentDensityAnalysis()`,
 * supports Day + Time Slot filtering, Google Charts ColumnChart visualization,
 * and expandable time slot cards with a connected Mon-Fri metric strip.
 */
export default {
  name: "StudentDensityPanel",
  data() {
    return {
      adminDensityDay: "ALL",
      adminDensitySlot: "ALL",
      adminDensityFilterOpen: false,
      adminDensityDayOptions: [
        { value: "ALL", label: "All Week" },
        { value: "Mon", label: "Mon" },
        { value: "Tue", label: "Tue" },
        { value: "Wed", label: "Wed" },
        { value: "Thu", label: "Thu" },
        { value: "Fri", label: "Fri" },
        { value: "Sat", label: "Sat" },
        { value: "Sun", label: "Sun" }
      ],
      selectedDensitySlotKey: null,
      studentDensity: null,
      densityLoading: false,
      densityError: "",
      chartReady: false
    };
  },
  computed: {
    activeDensity() {
      if (!this.studentDensity) {
        return {
          hasClasses: false,
          peakHour: "-",
          peakStudents: 0,
          offPeakHour: "-",
          offPeakStudents: 0,
          slots: [],
          totalStudentRecords: 0,
          sesi: "",
          semester: ""
        };
      }
      if (this.adminDensityDay === "ALL") {
        return {
          hasClasses: this.studentDensity.hasAnyClasses,
          peakHour: this.studentDensity.peakHour,
          peakStudents: this.studentDensity.peakStudents,
          offPeakHour: this.studentDensity.offPeakHour,
          offPeakStudents: this.studentDensity.offPeakStudents,
          slots: this.studentDensity.densityByHour || [],
          totalStudentRecords: this.studentDensity.totalStudentRecords || 0,
          sesi: this.studentDensity.sesi || "",
          semester: this.studentDensity.semester || ""
        };
      }
      const dayInfo = this.studentDensity.byDay && this.studentDensity.byDay[this.adminDensityDay];
      if (!dayInfo) {
        return {
          hasClasses: false,
          peakHour: "-",
          peakStudents: 0,
          offPeakHour: "-",
          offPeakStudents: 0,
          slots: [],
          totalStudentRecords: this.studentDensity.totalStudentRecords || 0,
          sesi: this.studentDensity.sesi || "",
          semester: this.studentDensity.semester || ""
        };
      }
      return {
        hasClasses: dayInfo.hasClasses,
        peakHour: dayInfo.peakHour,
        peakStudents: dayInfo.peakStudents,
        offPeakHour: dayInfo.offPeakHour,
        offPeakStudents: dayInfo.offPeakStudents,
        slots: dayInfo.slots || [],
        totalStudentRecords: this.studentDensity.totalStudentRecords || 0,
        sesi: this.studentDensity.sesi || "",
        semester: this.studentDensity.semester || ""
      };
    },

    densitySlotOptions() {
      const slots = this.activeDensity.slots || [];
      return [
        { value: "ALL", label: "All Slots" },
        ...slots.map((h) => ({ value: String(h.hour), label: h.label }))
      ];
    },

    filteredDensitySlots() {
      const slots = this.activeDensity.slots || [];
      if (this.adminDensitySlot === "ALL") return slots;
      return slots.filter((h) => String(h.hour) === String(this.adminDensitySlot));
    },

    hasActiveDensityFilter() {
      return this.adminDensityDay !== "ALL" || this.adminDensitySlot !== "ALL";
    },

    activeDensityFilterBadge() {
      const parts = [];
      if (this.adminDensityDay !== "ALL") parts.push(this.adminDensityDay);
      if (this.adminDensitySlot !== "ALL") {
        const match = this.densitySlotOptions.find((o) => o.value === String(this.adminDensitySlot));
        parts.push(match ? match.label : `${this.adminDensitySlot}:00`);
      }
      return parts.join(" · ");
    },

    chartTitle() {
      return this.adminDensityDay === "ALL"
        ? "Weekly Students by Hour"
        : `Students on Campus (${this.adminDensityDay})`;
    },

    fallbackBars() {
      const slots = this.filteredDensitySlots;
      const max = Math.max(...slots.map((h) => h.students), 1);
      const peakCutoff = max * 0.8;
      return slots.map((h) => ({
        key: h.key,
        label: h.label,
        value: h.students,
        pct: h.students > 0 ? Math.round((h.students / max) * 100) : 0,
        color: h.students >= peakCutoff && h.students > 0 ? "#D97706" : "#0077A8"
      }));
    }
  },
  watch: {
    adminDensityDay() {
      this.selectedDensitySlotKey = null;
      this.chartReady = false;
      this.$nextTick(() => this.drawChart());
    },
    adminDensitySlot() {
      this.selectedDensitySlotKey = null;
      this.$nextTick(() => this.drawChart());
    }
  },
  mounted() {
    this.loadStudentDensity();
    this.onResize = () => this.drawChart();
    window.addEventListener("resize", this.onResize);
  },
  unmounted() {
    if (this.onResize) {
      window.removeEventListener("resize", this.onResize);
    }
  },
  methods: {
    toggleDensitySlot(slotKey) {
      this.selectedDensitySlotKey = this.selectedDensitySlotKey === slotKey ? null : slotKey;
    },

    getSlotDayMetrics(slot) {
      const map = {};
      const raw = (slot && slot.dayBreakdown) || [];
      for (let i = 0; i < raw.length; i++) {
        map[raw[i].day] = Number(raw[i].students) || 0;
      }
      const baseDays = ["Mon", "Tue", "Wed", "Thu", "Fri"];
      const metrics = baseDays.map((d) => ({ day: d, students: map[d] || 0 }));
      if (map.Sat > 0) metrics.push({ day: "Sat", students: map.Sat });
      if (map.Sun > 0) metrics.push({ day: "Sun", students: map.Sun });
      return metrics;
    },

    async loadStudentDensity(forceRefresh = false) {
      this.densityLoading = true;
      this.densityError = "";
      this.chartReady = false;
      try {
        const result = await api.getStudentDensityAnalysis({ forceRefresh });
        this.studentDensity = result;
        this.selectedDensitySlotKey = null;
        this.$nextTick(() => this.drawChart());
      } catch (err) {
        console.log("[US018] Failed to load student density:", err);
        this.studentDensity = null;
        this.densityError = "Unable to generate student density analysis, please try again later";
      } finally {
        this.densityLoading = false;
      }
    },

    drawChart() {
      const el = this.$refs.chartBox;
      if (!el || this.densityLoading || this.densityError || !this.activeDensity.hasClasses) {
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

        const bars = this.fallbackBars;
        if (!bars.length) {
          this.chartReady = false;
          return;
        }

        const width = container.clientWidth || 310;
        const height = container.clientHeight || 205;
        const rows = [["Label", "Value", { role: "style" }, { role: "annotation" }]];
        bars.forEach((b) => rows.push([b.label, b.value, b.color, String(b.value)]));

        const data = window.google.visualization.arrayToDataTable(rows);
        const chart = new window.google.visualization.ColumnChart(container);
        window.google.visualization.events.addListener(chart, "select", () => {
          const selection = chart.getSelection();
          if (selection && selection.length && selection[0].row !== null) {
            const picked = bars[selection[0].row];
            if (picked && picked.key) {
              this.toggleDensitySlot(picked.key);
            }
          }
        });
        chart.draw(data, {
          width,
          height,
          backgroundColor: "transparent",
          legend: { position: "none" },
          chartArea: { left: 38, right: 10, top: 16, bottom: 28 },
          vAxis: { minValue: 0 }
        });
        this.chartReady = true;
      });
    }
  },
  template: `
    <div class="ana-panel-stack">
      <div class="ana-clash-header">
        <div>
          <h2 class="ana-section-title">Student Density</h2>
          <p v-if="studentDensity && !densityLoading && !densityError" class="density-subtitle">
            {{ studentDensity.sesi }} Sem {{ studentDensity.semester }} · {{ studentDensity.totalStudentRecords }} students
          </p>
        </div>

        <!-- Filter Icon Button + Popover (Day & Time Slot Selection) -->
        <div class="ui-filter-wrap">
          <button
            type="button"
            class="ui-filter-icon-btn"
            :class="{ active: adminDensityFilterOpen || hasActiveDensityFilter }"
            :aria-expanded="adminDensityFilterOpen"
            aria-label="Filter student density by day and time slot"
            @click="adminDensityFilterOpen = !adminDensityFilterOpen"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
            </svg>
            <span v-if="activeDensityFilterBadge" class="ui-filter-badge-txt">{{ activeDensityFilterBadge }}</span>
            <span v-if="hasActiveDensityFilter" class="ui-filter-dot" aria-hidden="true"></span>
          </button>

          <div v-if="adminDensityFilterOpen" class="ui-filter-popover" role="dialog" aria-label="Student Density Filters">
            <div class="ui-filter-group">
              <span class="ui-filter-group-label">Day</span>
              <div class="ui-filter-pills">
                <button
                  v-for="opt in adminDensityDayOptions"
                  :key="opt.value"
                  type="button"
                  class="ui-filter-pill"
                  :class="{ active: adminDensityDay === opt.value }"
                  @click="adminDensityDay = opt.value"
                >
                  {{ opt.label }}
                </button>
              </div>
            </div>

            <div class="ui-filter-group">
              <span class="ui-filter-group-label">Time Slot</span>
              <div class="ui-filter-pills">
                <button
                  v-for="opt in densitySlotOptions"
                  :key="opt.value"
                  type="button"
                  class="ui-filter-pill"
                  :class="{ active: String(adminDensitySlot) === opt.value }"
                  @click="adminDensitySlot = opt.value"
                >
                  {{ opt.label }}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div v-if="densityLoading" class="ui-empty-box">
        Loading student density analysis...
      </div>

      <div v-else-if="densityError" class="ui-error-box">
        <p class="ui-error-text">{{ densityError }}</p>
        <button type="button" class="ui-retry-btn" @click="loadStudentDensity(true)">
          Try Again
        </button>
      </div>

      <div v-else-if="!activeDensity.hasClasses" class="density-empty-state">
        <div class="ana-metrics ana-metrics-three">
          <div class="ana-metric-box">
            <span class="ana-metric-val">0</span>
            <span class="ana-metric-label">Active Students</span>
          </div>
          <div class="ana-metric-box">
            <span class="ana-metric-val">-</span>
            <span class="ana-metric-label">Peak Hour</span>
          </div>
          <div class="ana-metric-box">
            <span class="ana-metric-val">-</span>
            <span class="ana-metric-label">Off-Peak</span>
          </div>
        </div>
        <div class="ui-empty-box">
          No classes scheduled for the selected day.
        </div>
      </div>

      <template v-else>
        <div class="ana-metrics ana-metrics-three">
          <div class="ana-metric-box">
            <span class="ana-metric-val">{{ activeDensity.peakHour }}</span>
            <span class="ana-metric-label">Peak Hour</span>
          </div>
          <div class="ana-metric-box">
            <span class="ana-metric-val">{{ activeDensity.peakStudents }}</span>
            <span class="ana-metric-label">Peak Students</span>
          </div>
          <div class="ana-metric-box">
            <span class="ana-metric-val">{{ activeDensity.offPeakHour }}</span>
            <span class="ana-metric-label">Off-Peak</span>
          </div>
        </div>

        <div class="ana-chart-panel">
          <div class="density-chart-head">
            <h2 class="ana-section-title">{{ chartTitle }}</h2>
          </div>
          <div class="ana-chart-wrap">
            <div ref="chartBox" :key="'density-' + adminDensityDay + '-' + adminDensitySlot" class="ana-chart-canvas"></div>
            <div v-if="!chartReady" class="ana-bars">
              <button
                v-for="bar in fallbackBars"
                :key="bar.key"
                type="button"
                class="ana-bar-col density-bar-btn"
                @click="toggleDensitySlot(bar.key)"
              >
                <span class="ana-bar-val density-bar-val">{{ bar.value }}</span>
                <div class="ana-bar-track">
                  <div class="ana-bar-fill" :style="{ height: bar.pct + '%', backgroundColor: bar.color }"></div>
                </div>
                <span class="ana-bar-label density-bar-label">{{ bar.label }}</span>
              </button>
            </div>
          </div>
        </div>

        <div class="ana-course-list">
          <article
            v-for="h in filteredDensitySlots"
            :key="h.key"
            class="ana-course-card"
            :class="{ expanded: selectedDensitySlotKey === h.key }"
          >
            <button
              type="button"
              class="ana-course-head-btn"
              :aria-expanded="selectedDensitySlotKey === h.key"
              @click="toggleDensitySlot(h.key)"
            >
              <div class="ana-course-info">
                <div class="ana-course-code-row">
                  <span class="ana-course-code density-slot-time">{{ h.time24 }}</span>
                </div>
                <span class="ana-course-sub">
                  {{ h.classCount }} active {{ h.classCount === 1 ? 'class' : 'classes' }}
                </span>
              </div>

              <div class="ana-course-right">
                <span class="ana-course-total">{{ h.students }}</span>
                <span class="ana-course-total-lbl">{{ adminDensityDay === 'ALL' ? 'total' : 'students' }}</span>
              </div>

              <svg
                class="ana-course-chevron"
                :class="{ open: selectedDensitySlotKey === h.key }"
                viewBox="0 0 12 8"
                fill="none"
                aria-hidden="true"
              >
                <path d="M1.5 1.5L6 6L10.5 1.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
              </svg>
            </button>

            <div v-if="selectedDensitySlotKey === h.key" class="ana-sec-panel">
              <div v-if="adminDensityDay === 'ALL'" class="density-day-metrics">
                <div v-for="b in getSlotDayMetrics(h)" :key="b.day" class="density-day-metric-col">
                  <span class="density-day-metric-val">{{ b.students }}</span>
                  <span class="density-day-metric-lbl">{{ b.day }}</span>
                </div>
              </div>

              <template v-if="h.classes && h.classes.length">
                <div class="ana-sec-panel-head">
                  <span class="ui-filter-group-label">Active Classes</span>
                  <span class="ui-filter-group-label">Students</span>
                </div>

                <div class="ana-sec-legend-list">
                  <div v-for="cls in h.classes" :key="cls.subsec" class="ana-sec-legend-row">
                    <span class="ana-sec-label">
                      <strong>{{ cls.code }}</strong>
                      <span v-if="cls.section" class="ana-sec-lec">Sec {{ cls.section }}</span>
                    </span>
                    <span class="ana-sec-count-wrap">
                      <span class="ana-sec-count">{{ cls.students }}</span>
                    </span>
                  </div>
                </div>
              </template>

              <p v-else class="ui-empty-box" style="padding: calc(8 * var(--u)) 0;">
                No active classes during this time slot.
              </p>
            </div>
          </article>
        </div>
      </template>
    </div>
  `
};
