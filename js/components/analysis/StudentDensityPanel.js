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
      chartReady: false,
      onResize: null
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
      const opts = [{ value: "ALL", label: "All Slots" }];
      for (let i = 0; i < slots.length; i++) {
        opts.push({ value: String(slots[i].hour), label: slots[i].label });
      }
      return opts;
    },
    filteredDensitySlots() {
      const slots = this.activeDensity.slots || [];
      if (this.adminDensitySlot === "ALL") return slots;
      const out = [];
      for (let i = 0; i < slots.length; i++) {
        if (String(slots[i].hour) === String(this.adminDensitySlot)) {
          out.push(slots[i]);
        }
      }
      return out;
    },
    hasActiveDensityFilter() {
      return this.adminDensityDay !== "ALL" || this.adminDensitySlot !== "ALL";
    },
    activeDensityFilterBadge() {
      const parts = [];
      if (this.adminDensityDay !== "ALL") parts.push(this.adminDensityDay);
      if (this.adminDensitySlot !== "ALL") {
        let matchedLabel = `${this.adminDensitySlot}:00`;
        for (let i = 0; i < this.densitySlotOptions.length; i++) {
          if (this.densitySlotOptions[i].value === String(this.adminDensitySlot)) {
            matchedLabel = this.densitySlotOptions[i].label;
            break;
          }
        }
        parts.push(matchedLabel);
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
      let max = 1;
      for (let i = 0; i < slots.length; i++) {
        if (slots[i].students > max) max = slots[i].students;
      }
      const peakCutoff = max * 0.8;
      const bars = [];
      for (let i = 0; i < slots.length; i++) {
        const h = slots[i];
        bars.push({
          key: h.key,
          label: h.label,
          value: h.students,
          pct: h.students > 0 ? Math.round((h.students / max) * 100) : 0,
          color: h.students >= peakCutoff && h.students > 0 ? "#D97706" : "#0077A8"
        });
      }
      return bars;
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
    this.loadStudentDensity(false);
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
      const dayColors = {
        Mon: "#0B5C8E",
        Tue: "#42A5E5",
        Wed: "#2EB8AC",
        Thu: "#F5A642",
        Fri: "#1E3A5F",
        Sat: "#7C3AED",
        Sun: "#94A3B8"
      };
      const baseDays = ["Mon", "Tue", "Wed", "Thu", "Fri"];
      const metrics = [];
      let total = 0;
      for (let i = 0; i < baseDays.length; i++) {
        const d = baseDays[i];
        const students = map[d] || 0;
        total += students;
        metrics.push({ day: d, students, color: dayColors[d] });
      }
      if (map.Sat > 0) {
        total += map.Sat;
        metrics.push({ day: "Sat", students: map.Sat, color: dayColors.Sat });
      }
      if (map.Sun > 0) {
        total += map.Sun;
        metrics.push({ day: "Sun", students: map.Sun, color: dayColors.Sun });
      }
      const out = [];
      for (let i = 0; i < metrics.length; i++) {
        const m = metrics[i];
        out.push({
          day: m.day,
          students: m.students,
          color: m.color,
          pct: total > 0 ? Number(((m.students / total) * 100).toFixed(2)) : 0
        });
      }
      return out;
    },
    loadStudentDensity(forceRefresh) {
      const shouldRefresh = Boolean(forceRefresh);
      this.densityLoading = true;
      this.densityError = "";
      this.chartReady = false;
      api
        .getStudentDensityAnalysis({ forceRefresh: shouldRefresh })
        .then((result) => {
          this.studentDensity = result;
          this.selectedDensitySlotKey = null;
        })
        .catch((err) => {
          console.log("[US018] Failed to load student density:", err);
          this.studentDensity = null;
          this.densityError = "Unable to generate student density analysis, please try again later";
        })
        .finally(() => {
          this.densityLoading = false;
          this.$nextTick(() => this.drawChart());
        });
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

      const render = () => {
        requestAnimationFrame(() => {
          const container = this.$refs.chartBox;
          if (!container || this.densityLoading || this.densityError) return;
          const bars = this.fallbackBars;
          if (!bars.length) {
            this.chartReady = false;
            return;
          }
          const width =
            container.clientWidth ||
            (container.parentElement && container.parentElement.clientWidth) ||
            320;
          const height = container.clientHeight || 225;
          const rows = [["Label", "Value", { role: "style" }, { role: "annotation" }]];
          for (let i = 0; i < bars.length; i++) {
            const b = bars[i];
            rows.push([b.label, b.value, b.color, String(b.value)]);
          }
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
            chartArea: { left: 42, right: 6, top: 18, bottom: 32 },
            vAxis: { minValue: 0 }
          });
          this.chartReady = true;
        });
      };

      if (window.google.visualization && window.google.visualization.ColumnChart) {
        render();
      } else {
        window.google.charts.load("current", { packages: ["corechart"] });
        window.google.charts.setOnLoadCallback(render);
      }
    }
  },
  template: `
    <div class="ana-panel-stack">
      <div class="ana-clash-header">
        <h2 class="wl-page-heading">
          {{ adminDensityDay === 'ALL' ? 'Weekly Student Density' : (adminDensityDay + ' Student Density') }}
        </h2>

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

      <div v-if="densityLoading" class="wl-white-card">
        <div class="ui-empty-box">Loading student density analysis...</div>
      </div>

      <div v-else-if="densityError" class="wl-white-card">
        <div class="ui-error-box">
          <p class="ui-error-text">{{ densityError }}</p>
          <button type="button" class="ui-retry-btn" @click="loadStudentDensity(true)">
            Try Again
          </button>
        </div>
      </div>

      <div v-else-if="!activeDensity.hasClasses" class="density-empty-state">
        <div class="density-summary-card">
          <div class="density-summary-col">
            <span class="density-summary-val">-</span>
            <span class="density-summary-lbl">Peak hour</span>
          </div>
          <div class="density-summary-col">
            <span class="density-summary-val">0</span>
            <span class="density-summary-lbl">Peak students</span>
          </div>
          <div class="density-summary-col">
            <span class="density-summary-val">-</span>
            <span class="density-summary-lbl">Off-Peak hour</span>
          </div>
        </div>
        <div class="wl-white-card">
          <div class="ui-empty-box">No classes scheduled for the selected day.</div>
        </div>
      </div>

      <template v-else>
        <!-- Card 1: Google ColumnChart + Peak/Normal Legend -->
        <div class="wl-white-card">
          <div class="wl-legend-row">
            <span class="wl-legend-item"><span class="wl-legend-dot wl-dot-busy"></span>Peak (≥80% max)</span>
            <span class="wl-legend-item"><span class="wl-legend-dot wl-dot-normal"></span>Normal</span>
          </div>

          <div class="density-chart-wrap">
            <div ref="chartBox" :key="'density-' + adminDensityDay + '-' + adminDensitySlot" class="ana-chart-canvas"></div>
          </div>
        </div>

        <!-- Card 2: Connected 3-Column Summary Card -->
        <div class="density-summary-card">
          <div class="density-summary-col">
            <span class="density-summary-val">{{ activeDensity.peakHour }}</span>
            <span class="density-summary-lbl">Peak hour</span>
          </div>
          <div class="density-summary-col">
            <span class="density-summary-val">{{ activeDensity.peakStudents }}</span>
            <span class="density-summary-lbl">Peak students</span>
          </div>
          <div class="density-summary-col">
            <span class="density-summary-val">{{ activeDensity.offPeakHour }}</span>
            <span class="density-summary-lbl">Off-Peak hour</span>
          </div>
        </div>

        <!-- Card 3+: Expandable Time Slot Cards -->
        <div class="density-slot-list">
          <article
            v-for="h in filteredDensitySlots"
            :key="h.key"
            class="density-slot-card"
            :class="{ expanded: selectedDensitySlotKey === h.key }"
          >
            <button
              type="button"
              class="density-slot-head-btn"
              :aria-expanded="selectedDensitySlotKey === h.key"
              @click="toggleDensitySlot(h.key)"
            >
              <div class="ana-course-info">
                <span class="ana-course-code density-slot-time">{{ h.time24 }}</span>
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

            <div v-if="selectedDensitySlotKey === h.key" class="density-slot-body">
              <!-- Day Distribution Segmented Progress Bar (All Week) -->
              <div v-if="adminDensityDay === 'ALL'" class="density-prog-wrap">
                <div class="density-prog-track" role="img" aria-label="Student distribution across weekdays">
                  <div
                    v-for="seg in getSlotDayMetrics(h)"
                    :key="seg.day"
                    v-show="seg.students > 0"
                    class="density-prog-seg"
                    :style="{ flexGrow: seg.students, flexShrink: 1, flexBasis: '0%', backgroundColor: seg.color }"
                    :title="seg.day + ': ' + seg.students + ' students (' + seg.pct + '%)'"
                  ></div>
                </div>
                <div class="density-prog-labels">
                  <div v-for="seg in getSlotDayMetrics(h)" :key="'lbl-' + seg.day" class="density-prog-col">
                    <span class="density-prog-day">
                      <span class="density-prog-dot" :style="{ backgroundColor: seg.color }"></span>
                      {{ seg.day }}
                    </span>
                    <span class="density-prog-val">{{ seg.students }}</span>
                  </div>
                </div>
              </div>

              <template v-if="h.classes && h.classes.length">
                <div class="density-cls-head">
                  <span>Classes</span>
                  <span>Students</span>
                </div>

                <div class="density-cls-list">
                  <div v-for="cls in h.classes" :key="cls.subsec" class="density-cls-row">
                    <span class="density-cls-left">
                      <strong class="density-cls-code">{{ cls.code }}</strong>
                      <span v-if="cls.section" class="density-cls-sec">Sec {{ cls.section }}</span>
                    </span>
                    <span class="density-cls-count">{{ cls.students }}</span>
                  </div>
                </div>
              </template>

              <p v-else class="ui-empty-box" style="padding: calc(10 * var(--u)) 0;">
                No active classes during this time slot.
              </p>
            </div>
          </article>
        </div>
      </template>
    </div>
  `
};
