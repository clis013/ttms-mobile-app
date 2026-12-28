import api from "../../services/api.js";
import clashDetector from "../../services/clashDetector.js";
import StudentDensityPanel from "../../components/analysis/StudentDensityPanel.js";
import CourseEnrollmentPanel from "../../components/analysis/CourseEnrollmentPanel.js";

/**
 * AnalysisPage.js main responsibilities
 * - Display personal workload analysis for students and lecturers.
   - Display faculty-wide lecturer workload analysis for admin.
   - Display timetable and venue clash detection results.
 */
export default {
  name: "AnalysisPage",
  components: {
    StudentDensityPanel,
    CourseEnrollmentPanel
  },
  props: {
    currentRole: {
      type: String,
      default: "Student"
    },
    routeParams: {
      type: Object,
      default: function () {
        return {};
      }
    },
    clashReport: {
      type: Object,
      default: null
    },
    clashLoading: {
      type: Boolean,
      default: false
    },
    clashError: {
      type: String,
      default: ""
    },
    clashDemoMode: {
      type: Boolean,
      default: false
    }
  },
  emits: ["refresh-clashes", "toggle-clash-demo"],
  data() {
    return {
      activeTab: "workload",
      chartReady: false,
      expandedClashId: null,
      adminClashType: "student",
      adminClashMenuOpen: false,
      adminClashOptions: [
        { value: "student", label: "Student & Time" },
        { value: "lecturer", label: "Lecturer & Time" },
        { value: "venue", label: "Space & Time" }
      ],
      secondaryChartReady: false,
      onResize: null,

      showAssignedSectionsDetail: false,
      personalWorkload: null,
      personalLoading: false,
      personalError: "",

      adminLecturerSearch: "",
      adminLecturerFilter: "all",
      adminLecturerFilterOpen: false,
      adminLecturerRangeFilter: "",
      adminLecturerSort: "highest",
      adminLecturerPage: 1,
      adminLecturerPageSize: 10,
      expandedLecturerId: null,
      pendingLecturerTarget: null,
      lecturerWorkloadLoading: false,
      lecturerWorkloadError: "",
      lecturerWorkloadSummary: {
        totalLecturers: 0,
        activeCount: 0,
        inactiveCount: 0,
        overloadedCount: 0,
        balancedCount: 0,
        avgWeeklyHours: 0,
        maxWeeklyHours: 0,
        totalWeeklyHours: 0
      },
      adminLecturerWorkload: []
    };
  },
  computed: {
    tabs() {
      if (this.currentRole === "Admin") {
        return [
          { id: "student", label: "Student" },
          { id: "course", label: "Course" },
          { id: "lecturer", label: "Lecturer" },
          { id: "clash", label: "Clash" }
        ];
      }
      return [
        { id: "workload", label: "Personal Workload" },
        { id: "clash", label: "Clash" }
      ];
    },
    // To check that the report exists and belongs to the current role
    hasClashReportForRole() {
      return Boolean(this.clashReport && this.clashReport.role === this.currentRole);
    },
    // Show a demo message
    clashLastCheckedLabel() {
      if (!this.hasClashReportForRole) return "";
      if (this.clashReport.isDemo || this.clashDemoMode) {
        return "Previewing sample clash data (" + this.currentRole + ")";
      }
      if (!this.clashReport.generatedAt) return "";
      try {
        const d = new Date(this.clashReport.generatedAt);
        return "Last checked " + d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      } catch (e) {
        return "";
      }
    },
    // Pick the clash list
    activeClashes() {
      if (!this.hasClashReportForRole) return [];
      if (this.currentRole === "Lecturer") return this.clashReport.lecturerClashes || [];
      if (this.currentRole === "Admin") {
        if (this.adminClashType === "lecturer") return this.clashReport.lecturerClashes || [];
        if (this.adminClashType === "venue") return this.clashReport.venueClashes || [];
        return this.clashReport.studentClashes || [];
      }
      return this.clashReport.studentClashes || [];
    },
    // Show message when there are no clash
    clashEmptyMessage() {
      if (this.currentRole === "Admin") {
        return "No faculty-wide timetable or venue clashes were detected.";
      }
      return "No timetable clashes were detected.";
    },
    // Find the label for the selected type
    adminClashLabel() {
      for (let i = 0; i < this.adminClashOptions.length; i++) {
        if (this.adminClashOptions[i].value === this.adminClashType) {
          return this.adminClashOptions[i].label;
        }
      }
      return "Student & Time";
    },
    // Calculate personal workload
    activePersonalWorkload() {
      if (this.personalWorkload) return this.personalWorkload;
      return api.calculatePersonalWorkload([], this.currentRole, { source: "live" });
    },
    //makes data for daily workload bar chart
    //identifies the max hours & calculate the percentage   
    personalDailyBars() {
      const wl = this.activePersonalWorkload;
      if (!wl || !Array.isArray(wl.dailyHours)) return [];
      let max = 1;
      for (let i = 0; i < wl.dailyHours.length; i++) {
        if (wl.dailyHours[i].hours > max) max = wl.dailyHours[i].hours;
      }
      const bars = [];
      for (let i = 0; i < wl.dailyHours.length; i++) {
        const d = wl.dailyHours[i];
        let color = "#0077A8";
        if (d.hours === 0) color = "transparent";
        else if (d.isBusiest) color = "#D97706";
        else if (d.isLightest) color = "#2EB8AC";
        bars.push({
          key: d.day,
          label: d.day,
          value: d.hours,
          pct: d.hours > 0 ? Math.round((d.hours / max) * 100) : 0,
          color
        });
      }
      return bars;
    },
    // Collect each course hours (donut style)
    personalDonutStyle() {
      const list = (this.activePersonalWorkload && this.activePersonalWorkload.courseBreakdown) || [];
      const segments = [];
      for (let i = 0; i < list.length; i++) {
        segments.push({ value: list[i].hours, color: list[i].color });
      }
      return this.buildConicGradientStyle(segments);
    },
    // Count how many lecturer fall in each hour range
    adminLecturerHistogramBars() {
      const buckets = [
        { key: "0", label: "0h", min: 0, max: 0, count: 0, color: "#94A3B8" },
        { key: "1-4", label: "1-4h", min: 1, max: 4, count: 0, color: "#0077A8" },
        { key: "5-8", label: "5-8h", min: 5, max: 8, count: 0, color: "#0077A8" },
        { key: "9-12", label: "9-12h", min: 9, max: 12, count: 0, color: "#0077A8" },
        { key: "13-14", label: "13-14h", min: 13, max: 14, count: 0, color: "#0077A8" },
        { key: "15+", label: "15+h", min: 15, max: 999, count: 0, color: "#D97706" }
      ];
      for (let i = 0; i < this.adminLecturerWorkload.length; i++) {
        const hrs = Number(this.adminLecturerWorkload[i].weeklyHours) || 0;
        for (let j = 0; j < buckets.length; j++) {
          if (hrs >= buckets[j].min && hrs <= buckets[j].max) {
            buckets[j].count += 1;
            break;
          }
        }
      }
      let max = 1;
      for (let i = 0; i < buckets.length; i++) {
        if (buckets[i].count > max) max = buckets[i].count;
      }
      const out = [];
      for (let i = 0; i < buckets.length; i++) {
        const b = buckets[i];
        out.push({
          key: b.key,
          label: b.label,
          value: b.count,
          pct: b.count > 0 ? Math.round((b.count / max) * 100) : 0,
          color: this.adminLecturerRangeFilter === b.key ? "#001540" : b.color
        });
      }
      return out;
    },

    /*It supports:
    1. Searching by lecturer name or ID.
    2. Filtering active and inactive lecturers.
    3. Filtering overloaded lecturers.
    4. Filtering by weekly teaching-hour ranges.
    5. Sorting by highest hours, lowest hours or consecutive hours.*/
    filteredAdminLecturers() {
      const q = this.adminLecturerSearch.trim().toLowerCase();
      const rangeMap = {
        "0": [0, 0],
        "1-4": [1, 4],
        "5-8": [5, 8],
        "9-12": [9, 12],
        "13-14": [13, 14],
        "15+": [15, 999]
      };
      const activeRange = this.adminLecturerRangeFilter ? rangeMap[this.adminLecturerRangeFilter] : null;
      const list = [];

      for (let i = 0; i < this.adminLecturerWorkload.length; i++) {
        const lec = this.adminLecturerWorkload[i];
        const matchesQuery =
          !q ||
          lec.name.toLowerCase().includes(q) ||
          String(lec.id || "").toLowerCase().includes(q);
        if (!matchesQuery) continue;
        if (this.adminLecturerFilter === "active" && !lec.isActive) continue;
        if (this.adminLecturerFilter === "inactive" && lec.isActive) continue;
        if (this.adminLecturerFilter === "overloaded" && lec.workloadCategory !== "Overloaded") continue;
        if (activeRange) {
          const hrs = Number(lec.weeklyHours) || 0;
          if (hrs < activeRange[0] || hrs > activeRange[1]) continue;
        }
        list.push(lec);
      }

      if (this.adminLecturerSort === "highest") {
        list.sort((a, b) => b.weeklyHours - a.weeklyHours || b.sectionsCount - a.sectionsCount);
      } else if (this.adminLecturerSort === "lowest") {
        list.sort((a, b) => a.weeklyHours - b.weeklyHours || a.sectionsCount - b.sectionsCount);
      } else if (this.adminLecturerSort === "consecutive") {
        list.sort((a, b) => b.consecutiveHours - a.consecutiveHours || b.weeklyHours - a.weeklyHours);
      }
      return list;
    },
    // Return true if any setting differ from the default
    hasActiveLecturerFilter() {
      return (
        this.adminLecturerFilter !== "all" ||
        this.adminLecturerSort !== "highest" ||
        Boolean(this.adminLecturerRangeFilter)
      );
    },
    // Divide total number by 10
    adminLecturerTotalPages() {
      return Math.max(1, Math.ceil(this.filteredAdminLecturers.length / this.adminLecturerPageSize));
    },
    // Display 10 lecturer list for 1 page
    paginatedAdminLecturers() {
      const start = (this.adminLecturerPage - 1) * this.adminLecturerPageSize;
      return this.filteredAdminLecturers.slice(start, start + this.adminLecturerPageSize);
    },
    // Create range text
    adminLecturerRangeText() {
      const total = this.filteredAdminLecturers.length;
      if (!total) return "0";
      const start = (this.adminLecturerPage - 1) * this.adminLecturerPageSize + 1;
      const end = Math.min(start + this.adminLecturerPageSize - 1, total);
      return `${start}-${end} of ${total}`;
    },
    chartTitle() {
      if (this.currentRole === "Student" && this.activeTab === "workload") return "Weekly Class Hours";
      if (this.currentRole === "Lecturer" && this.activeTab === "workload") return "Weekly Teaching Hours";
      return "";
    }
  },
  watch: {
    routeParams: {
      immediate: true,
      handler(params) {
        if (params && params.tab === "clash") {
          this.activeTab = "clash";
          if (
            params.clashType &&
            (params.clashType === "student" || params.clashType === "lecturer" || params.clashType === "venue")
          ) {
            this.adminClashType = params.clashType;
          }
        } else if (params && params.tab === "lecturer" && this.currentRole === "Admin") {
          this.activeTab = "lecturer";
          if (params.lecturerName) {
            this.adminLecturerSearch = params.lecturerName;
            this.adminLecturerFilter = "all";
            this.adminLecturerRangeFilter = "";
            this.adminLecturerPage = 1;
            this.pendingLecturerTarget = {
              id: params.lecturerId != null ? String(params.lecturerId) : "",
              name: String(params.lecturerName || "").trim()
            };
            this.$nextTick(() => this.applyPendingLecturerTarget());
          }
        }
      }
    },
    currentRole() {
      this.activeTab = this.tabs[0].id;
      this.chartReady = false;
      this.adminLecturerFilterOpen = false;
      this.loadAnalysisData();
      this.$nextTick(() => this.drawActiveChart());
    },
    activeTab(newTab) {
      this.chartReady = false;
      if (
        this.currentRole === "Admin" &&
        newTab === "lecturer" &&
        !this.lecturerWorkloadLoading &&
        !this.adminLecturerWorkload.length
      ) {
        this.loadFacultyLecturerWorkload(false);
      }
      this.$nextTick(() => this.drawActiveChart());
    },
    adminLecturerSearch() { this.adminLecturerPage = 1; },
    adminLecturerFilter() { this.adminLecturerPage = 1; },
    adminLecturerRangeFilter() { this.adminLecturerPage = 1; this.$nextTick(() => this.drawActiveChart()); },
    adminLecturerSort() { this.adminLecturerPage = 1; },
    expandedLecturerId(newId) {
      if (!newId) return;
      for (let i = 0; i < this.adminLecturerWorkload.length; i++) {
        const lec = this.adminLecturerWorkload[i];
        if (lec.id === newId && lec.isActive) {
          this.$nextTick(() => this.drawLecturerMiniChart(lec));
          break;
        }
      }
    }
  },
  /*mounted() runs after the component has been inserted into the page.
  It helps to:
1. Check the requested tab.
2. Set the initial active tab.
3. Load analysis data.
4. Draw the charts.
5. Add a window resize listener.
  */
  mounted() {
    const requestedTab = this.routeParams && this.routeParams.tab;
    let validTab = false;
    if (requestedTab) {
      for (let i = 0; i < this.tabs.length; i++) {
        if (this.tabs[i].id === requestedTab) {
          validTab = true;
          break;
        }
      }
    }
    this.activeTab = validTab ? requestedTab : this.tabs[0].id;
    this.loadAnalysisData();
    this.$nextTick(() => {
      this.applyPendingLecturerTarget();
      this.drawActiveChart();
    });
    this.onResize = () => this.drawActiveChart();
    window.addEventListener("resize", this.onResize);
  },

  //Runs when the component is removed frm the page
  unmounted() {
    if (this.onResize) {
      window.removeEventListener("resize", this.onResize);
    }
  },
  methods: {
    // Open / close clash card
    toggleClash(id) {
      this.expandedClashId = this.expandedClashId === id ? null : id;
    },
    // Changes the type 
    selectAdminClashType(val) {
      this.adminClashType = val;
      this.adminClashMenuOpen = false;
      this.expandedClashId = null;
    },
    // Switches tab
    selectTab(tabId) {
      this.activeTab = tabId;
    },
    // Open the lecturer that you selected to 
    applyPendingLecturerTarget() {
      if (!this.pendingLecturerTarget || !this.adminLecturerWorkload.length) return;
      const list = this.filteredAdminLecturers;
      if (!list.length) return;
      const targetId = this.pendingLecturerTarget.id;
      const targetName = this.pendingLecturerTarget.name.toLowerCase();
      let match = null;
      if (targetId) {
        for (let i = 0; i < list.length; i++) {
          if (String(list[i].id) === targetId) {
            match = list[i];
            break;
          }
        }
      }
      if (!match && targetName) {
        for (let i = 0; i < list.length; i++) {
          if (String(list[i].name || "").trim().toLowerCase() === targetName) {
            match = list[i];
            break;
          }
        }
      }
      if (!match) match = list[0];
      this.expandedLecturerId = match.id;
      this.pendingLecturerTarget = null;
    },
    //Determine which data should be retrieved based on the role
    loadAnalysisData() {
      if (this.currentRole === "Admin") {
        if (this.activeTab === "lecturer") {
          return this.loadFacultyLecturerWorkload(false);
        }
        return null;
      }
      return this.loadPersonalWorkload();
    },
    // Make a donut using CSS
    buildConicGradientStyle(segments) {
      let total = 0;
      for (let i = 0; i < segments.length; i++) {
        total += Number(segments[i].value) || 0;
      }
      if (!total) {
        return { background: "conic-gradient(#E2EEF6 0deg 360deg)" };
      }
      let cursor = 0;
      const stops = [];
      for (let i = 0; i < segments.length; i++) {
        const seg = segments[i];
        const val = Number(seg.value) || 0;
        if (val <= 0) continue;
        const start = cursor;
        cursor += (val / total) * 360;
        stops.push(`${seg.color} ${start.toFixed(1)}deg ${cursor.toFixed(1)}deg`);
      }
      return { background: `conic-gradient(${stops.join(", ")})` };
    },
    /* Retrieve students/lecturers personal workload data
    */
    loadPersonalWorkload() {
      this.personalLoading = true;
      this.personalError = "";
      this.chartReady = false;
      this.secondaryChartReady = false;
      return api
        .getPersonalWorkloadAnalysis(this.currentRole)
        .then((result) => {
          this.personalWorkload = result;
        })
        .catch(() => {
          this.personalWorkload = null;
          this.personalError = "Unable to load workload analysis at the moment, please try again later";
        })
        .finally(() => {
          this.personalLoading = false;
          this.$nextTick(() => {
            this.drawActiveChart();
            this.drawSecondaryChart();
          });
        });
    },
    //Retrieve lecturer wokload info  
    /*Get lecturer names,IDs,weekly teaching hours,assign course&sec,consecutive teaching hours*/
    loadFacultyLecturerWorkload(forceRefresh) {
      const shouldRefresh = Boolean(forceRefresh);
      if (!shouldRefresh && this.adminLecturerWorkload.length) {
        this.$nextTick(() => {
          this.applyPendingLecturerTarget();
          this.drawActiveChart();
        });
        return null;
      }
      this.lecturerWorkloadLoading = true;
      this.lecturerWorkloadError = "";
      this.chartReady = false;
      return api
        .getFacultyLecturerWorkload({ forceRefresh: shouldRefresh })
        .then((result) => {
          if (result && Array.isArray(result.lecturers)) {
            this.adminLecturerWorkload = result.lecturers;
            this.lecturerWorkloadSummary = result.summary || this.lecturerWorkloadSummary;
          }
        })
        .catch(() => {
          this.lecturerWorkloadError = "Failed to retrieve lecturer workload data, please try again later";
        })
        .finally(() => {
          this.lecturerWorkloadLoading = false;
          this.$nextTick(() => {
            this.applyPendingLecturerTarget();
            this.drawActiveChart();
          });
        });
    },
    //This is the small daily teaching-hours chart when admin expands certain lecturer's details
    drawLecturerMiniChart(lec) {
      if (!lec || !lec.isActive || typeof window.google === "undefined" || !window.google.charts) return;
      const elId = "lec-mini-chart-" + lec.id;
      const render = () => {
        requestAnimationFrame(() => {
          const box = document.getElementById(elId);
          if (!box) return;
          const width = box.clientWidth || (box.parentElement && box.parentElement.clientWidth) || 300;
          const height = box.clientHeight || 135;
          const rows = [["Day", "Hours", { role: "style" }, { role: "annotation" }]];
          const days = lec.dailyHours || [];
          for (let i = 0; i < days.length; i++) {
            const d = days[i];
            rows.push([d.day, d.hours, "#0077A8", d.hours > 0 ? d.hours + "h" : "0"]);
          }
          const data = window.google.visualization.arrayToDataTable(rows);
          const chart = new window.google.visualization.ColumnChart(box);
          chart.draw(data, {
            width,
            height,
            backgroundColor: "transparent",
            legend: { position: "none" },
            chartArea: { left: 28, right: 8, top: 18, bottom: 24 },
            vAxis: { minValue: 0 }
          });
        });
      };
      if (window.google.visualization && window.google.visualization.ColumnChart) {
        render();
      } else {
        //use google charts to create the visual charts
        window.google.charts.load("current", { packages: ["corechart"] });
        window.google.charts.setOnLoadCallback(render);
      }
    },
    //Showing the distribution of cllass/teaching hours by course
    drawSecondaryChart() {
      const container = this.$refs.secondaryChartBox;
      if (!container || this.activeTab !== "workload" || this.currentRole === "Admin") return;
      const list = (this.activePersonalWorkload && this.activePersonalWorkload.courseBreakdown) || [];
      if (!list.length || typeof window.google === "undefined" || !window.google.charts) {
        this.secondaryChartReady = false;
        return;
      }
      window.google.charts.load("current", { packages: ["corechart"] });
      window.google.charts.setOnLoadCallback(() => {
        const box = this.$refs.secondaryChartBox;
        if (!box || this.activeTab !== "workload" || this.currentRole === "Admin") return;
        const width = box.clientWidth || 190;
        const height = box.clientHeight || 190;
        const rows = [["Course", "Hours"]];
        const slices = {};
        for (let i = 0; i < list.length; i++) {
          rows.push([list[i].code, list[i].hours]);
          slices[i] = { color: list[i].color };
        }
        const data = window.google.visualization.arrayToDataTable(rows);
        const chart = new window.google.visualization.PieChart(box);
        chart.draw(data, {
          width,
          height,
          pieHole: 0.38,
          backgroundColor: "transparent",
          legend: { position: "none" },
          pieSliceText: "value",
          pieSliceTextStyle: { color: "#FFFFFF", fontSize: 12, bold: true },
          tooltip: { text: "both" },
          slices,
          chartArea: { left: 6, right: 6, top: 6, bottom: 6 }
        });
        const labels = box.querySelectorAll("svg text");
        for (let i = 0; i < labels.length; i++) {
          const t = (labels[i].textContent || "").trim();
          if (/^\d+(\.\d+)?$/.test(t)) {
            labels[i].textContent = `${t}h`;
          }
        }
        this.secondaryChartReady = true;
      });
    },
    // Draw main chart
    drawActiveChart() {
      const el = this.$refs.chartBox;
      if (!el || this.activeTab === "clash") return;
      if (this.currentRole !== "Admin" && this.activeTab === "workload") {
        if (this.personalLoading || this.personalError || !this.activePersonalWorkload.hasClasses) {
          this.chartReady = false;
          return;
        }
      }
      if (this.currentRole === "Admin" && this.activeTab === "lecturer") {
        if (this.lecturerWorkloadLoading || this.lecturerWorkloadError || !this.adminLecturerHistogramBars.length) {
          this.chartReady = false;
          return;
        }
      }
      if (this.currentRole === "Admin" && (this.activeTab === "student" || this.activeTab === "course")) {
        return;
      }
      if (typeof window.google === "undefined" || !window.google.charts) {
        this.chartReady = false;
        return;
      }

      window.google.charts.load("current", { packages: ["corechart"] });
      window.google.charts.setOnLoadCallback(() => {
        const container = this.$refs.chartBox;
        if (!container || this.activeTab === "clash") return;

        const width = container.clientWidth || 310;
        const height = container.clientHeight || 205;
        const baseOptions = {
          width,
          height,
          backgroundColor: "transparent",
          legend: { position: "none" },
          chartArea: { left: 38, right: 10, top: 16, bottom: 28 },
          vAxis: { minValue: 0 }
        };

        if (this.currentRole === "Admin" && this.activeTab === "lecturer") {
          const bars = this.adminLecturerHistogramBars;
          const rows = [["Range", "Lecturers", { role: "style" }]];
          for (let i = 0; i < bars.length; i++) {
            rows.push([bars[i].label, bars[i].value, bars[i].color]);
          }
          const data = window.google.visualization.arrayToDataTable(rows);
          const chart = new window.google.visualization.ColumnChart(container);
          window.google.visualization.events.addListener(chart, "select", () => {
            const selection = chart.getSelection();
            if (selection && selection.length && selection[0].row !== null) {
              const picked = bars[selection[0].row];
              if (picked && picked.key) {
                this.adminLecturerRangeFilter = this.adminLecturerRangeFilter === picked.key ? "" : picked.key;
              }
            }
          });
          chart.draw(data, baseOptions);
          this.chartReady = true;
          return;
        }

        if (this.currentRole !== "Admin" && this.activeTab === "workload") {
          const bars = this.personalDailyBars;
          const rows = [["Day", "Hours", { role: "style" }]];
          for (let i = 0; i < bars.length; i++) {
            rows.push([bars[i].label, bars[i].value, bars[i].color]);
          }
          const data = window.google.visualization.arrayToDataTable(rows);
          const chart = new window.google.visualization.ColumnChart(container);
          chart.draw(data, {
            width,
            height,
            backgroundColor: "transparent",
            legend: { position: "none" },
            chartArea: { left: 36, right: 12, top: 14, bottom: 28 },
            bar: { groupWidth: "48%" },
            hAxis: { textStyle: { color: "#1E293B", fontSize: 11 } },
            vAxis: {
              minValue: 0,
              baselineColor: "#001540",
              gridlines: { color: "#E6ECF2" },
              textStyle: { color: "#334E68", fontSize: 11 }
            }
          });
          this.chartReady = true;
          this.drawSecondaryChart();
        }
      });
    }
  },
  template: `
    <section class="ana-page">
      <!-- Role-specific inner tabs -->
      <div class="ui-tabs" role="tablist" aria-label="Analysis Tabs">
        <button
          v-for="tab in tabs"
          :key="tab.id"
          type="button"
          role="tab"
          class="ui-tab"
          :class="{ active: activeTab === tab.id }"
          :aria-selected="activeTab === tab.id"
          @click="selectTab(tab.id)"
        >
          {{ tab.label }}
        </button>
      </div>

      <!-- Main Card -->
      <div class="ana-card" :class="{ 'ana-card-plain': (currentRole !== 'Admin' && activeTab === 'workload') || (currentRole === 'Admin' && activeTab !== 'clash') }">
        <!-- ==================== STUDENT & LECTURER: PERSONAL WORKLOAD (US015) ==================== -->
        <template v-if="currentRole !== 'Admin' && activeTab === 'workload'">
          <h2 class="wl-page-heading">{{ chartTitle }}</h2>

          <div v-if="personalLoading" class="wl-white-card">
            <div class="ui-empty-box">Loading personal workload analysis...</div>
          </div>

          <div v-else-if="personalError" class="wl-white-card">
            <div class="ui-error-box">
              <p class="ui-error-text">{{ personalError }}</p>
              <button type="button" class="ui-retry-btn" @click="loadPersonalWorkload">
                Try Again
              </button>
            </div>
          </div>

          <div v-else-if="!activePersonalWorkload.hasClasses" class="wl-white-card">
            <div class="ui-empty-box">No timetable records found for workload analysis.</div>
          </div>

          <template v-else>
            <!-- Card 1: Weekly Class / Teaching Hours Bar Chart (Mon - Fri) -->
            <div class="wl-white-card">
              <div class="wl-legend-row">
                <span class="wl-legend-item"><span class="wl-legend-dot wl-dot-busy"></span>Busiest</span>
                <span class="wl-legend-item"><span class="wl-legend-dot wl-dot-normal"></span>Regular</span>
                <span class="wl-legend-item"><span class="wl-legend-dot wl-dot-light"></span>Lightest</span>
              </div>
              <div class="ana-chart-wrap">
                <div ref="chartBox" :key="'p1-' + currentRole + '-' + activeTab" class="ana-chart-canvas"></div>
                <div v-if="!chartReady" class="ana-bars">
                  <div
                    v-for="bar in personalDailyBars"
                    :key="bar.key"
                    class="ana-bar-col"
                  >
                    <span class="ana-bar-val">{{ bar.value }}h</span>
                    <div class="ana-bar-track">
                      <div
                        class="ana-bar-fill"
                        :class="{ 'is-zero': bar.value === 0 }"
                        :style="{ height: bar.pct + '%', backgroundColor: bar.color }"
                      ></div>
                    </div>
                    <span class="ana-bar-label">{{ bar.label }}</span>
                  </div>
                </div>
              </div>
            </div>

            <!-- Card 2 & 3: 2-Column Horizontal KPI Cards -->
            <div class="wl-kpi-grid">
              <div class="wl-kpi-card">
                <span class="wl-kpi-num">{{ activePersonalWorkload.weeklyHours }}h</span>
                <span class="wl-kpi-text">
                  {{ currentRole === 'Lecturer' ? 'Teaching hours per week' : 'Class hours per week' }}
                </span>
              </div>
              <div class="wl-kpi-card">
                <span class="wl-kpi-num">{{ activePersonalWorkload.averageDailyHours }}h</span>
                <span class="wl-kpi-text">
                  {{ currentRole === 'Lecturer' ? 'Avg daily teaching hours' : 'Avg daily class hours' }}
                </span>
              </div>
            </div>

            <!-- Card 4: Longest Consecutive Hours -->
            <div class="wl-consec-card">
              <span class="wl-kpi-num">{{ activePersonalWorkload.longestConsecutiveHours }}h</span>
              <span class="wl-consec-title">
                {{ currentRole === 'Lecturer' ? 'Longest Consecutive Teaching Hours' : 'Longest Consecutive Class Hours' }}
              </span>
              <span v-if="activePersonalWorkload.longestConsecutiveRange" class="wl-consec-pill">
                {{ activePersonalWorkload.longestConsecutiveDay }}, {{ activePersonalWorkload.longestConsecutiveRange }}
              </span>
            </div>

            <!-- Lecturer Extra Card: Number of Assigned Sections -->
            <template v-if="currentRole === 'Lecturer'">
              <button
                type="button"
                class="wl-consec-card wl-sections-toggle-card"
                :class="{ open: showAssignedSectionsDetail }"
                :aria-expanded="showAssignedSectionsDetail"
                @click="showAssignedSectionsDetail = !showAssignedSectionsDetail"
              >
                <span class="wl-kpi-num">{{ activePersonalWorkload.totalSections }}</span>
                <span class="wl-consec-title">Number of Assigned Sections</span>
                <svg class="ana-clash-chevron" :class="{ open: showAssignedSectionsDetail }" viewBox="0 0 12 8" fill="none" aria-hidden="true">
                  <path d="M1.5 1.5L6 6L10.5 1.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
                </svg>
              </button>

              <div v-if="showAssignedSectionsDetail" class="wl-sections-panel">
                <div v-for="c in activePersonalWorkload.courseBreakdown" :key="'sec-' + c.code" class="wl-sections-row">
                  <div class="wl-sections-course">
                    <span class="ana-dot" :style="{ backgroundColor: c.color }"></span>
                    <div class="wl-sections-text">
                      <span class="wl-sections-code">{{ c.code }}</span>
                      <span class="wl-sections-name">{{ c.name }}</span>
                    </div>
                  </div>
                  <div class="wl-sections-chips">
                    <span v-for="sec in c.sectionList" :key="c.code + '-' + sec" class="wl-section-chip">
                      {{ sec }}
                    </span>
                  </div>
                </div>
              </div>
            </template>

            <!-- Card 5: Course Workload Breakdown Donut Chart + Legend -->
            <div class="wl-white-card">
              <h3 class="wl-card-heading">
                {{ currentRole === 'Lecturer' ? 'Teaching Hours by Course' : 'Class Hours by Course' }}
              </h3>
              <div class="wl-donut-card">
                <div class="wl-donut-wrap">
                  <div ref="secondaryChartBox" :key="'p2-' + currentRole + '-' + activeTab" class="ana-chart-canvas"></div>
                  <div v-if="!secondaryChartReady" class="wl-css-donut" :style="personalDonutStyle">
                    <div class="wl-css-donut-hole"></div>
                  </div>
                  <div class="wl-donut-center">
                    <strong>{{ activePersonalWorkload.totalCourses }}</strong>
                    <span>{{ activePersonalWorkload.totalCourses === 1 ? 'Course' : 'Courses' }}</span>
                  </div>
                </div>
                <div class="wl-course-list">
                  <div v-for="c in activePersonalWorkload.courseBreakdown" :key="c.code" class="wl-course-item">
                    <div class="wl-course-top">
                      <span class="ana-dot" :style="{ backgroundColor: c.color }"></span>
                      <span class="wl-course-code">{{ c.code }}</span>
                      <span class="wl-course-meta">{{ c.hours }}h ({{ c.pct }}%)</span>
                    </div>
                    <div class="wl-course-name">
                      {{ c.name }}
                      <span v-if="currentRole === 'Lecturer'"> · {{ c.sections }} sec</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </template>
        </template>

        <!-- ==================== ADMIN: STUDENT DENSITY (US018) ==================== -->
        <student-density-panel v-else-if="currentRole === 'Admin' && activeTab === 'student'"></student-density-panel>

        <!-- ==================== ADMIN: COURSE ENROLLMENT (US017) ==================== -->
        <course-enrollment-panel v-else-if="currentRole === 'Admin' && activeTab === 'course'"></course-enrollment-panel>

        <!-- ==================== ADMIN: LECTURER WORKLOAD (US016) ==================== -->
        <template v-else-if="currentRole === 'Admin' && activeTab === 'lecturer'">
          <h2 class="wl-page-heading">Faculty Lecturer Workload</h2>

          <!-- Search Bar + Filter Icon Next to Search Bar -->
          <div class="ui-search-row">
            <div class="ui-search-wrap">
              <input
                v-model="adminLecturerSearch"
                type="search"
                class="ui-search-input"
                placeholder="Search lecturer name or ID..."
                aria-label="Search lecturer workload"
              />
              <button
                type="button"
                class="ui-search-icon-btn"
                :aria-label="adminLecturerSearch ? 'Clear search' : 'Search'"
                @click="adminLecturerSearch ? (adminLecturerSearch = '') : null"
              >
                <svg v-if="!adminLecturerSearch" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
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
                :class="{ active: adminLecturerFilterOpen || hasActiveLecturerFilter }"
                :aria-expanded="adminLecturerFilterOpen"
                aria-label="Filter and sort lecturers"
                @click="adminLecturerFilterOpen = !adminLecturerFilterOpen"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
                </svg>
                <span v-if="adminLecturerFilter !== 'all'" class="ui-filter-badge-txt">
                  {{ adminLecturerFilter === 'active' ? 'Active' : 'Unassigned' }}
                </span>
                <span v-if="hasActiveLecturerFilter" class="ui-filter-dot" aria-hidden="true"></span>
              </button>

              <div v-if="adminLecturerFilterOpen" class="ui-filter-popover" role="dialog" aria-label="Lecturer Workload Filters">
                <div class="ui-filter-group">
                  <span class="ui-filter-group-label">Status</span>
                  <div class="ui-filter-pills">
                    <button
                      type="button"
                      class="ui-filter-pill"
                      :class="{ active: adminLecturerFilter === 'all' }"
                      @click="adminLecturerFilter = 'all'"
                    >
                      All ({{ lecturerWorkloadSummary.totalLecturers }})
                    </button>
                    <button
                      type="button"
                      class="ui-filter-pill"
                      :class="{ active: adminLecturerFilter === 'active' }"
                      @click="adminLecturerFilter = 'active'"
                    >
                      Active ({{ lecturerWorkloadSummary.activeCount }})
                    </button>
                    <button
                      type="button"
                      class="ui-filter-pill"
                      :class="{ active: adminLecturerFilter === 'inactive' }"
                      @click="adminLecturerFilter = 'inactive'"
                    >
                      Unassigned ({{ lecturerWorkloadSummary.inactiveCount }})
                    </button>
                  </div>
                </div>

                <div class="ui-filter-group">
                  <span class="ui-filter-group-label">Sort By</span>
                  <div class="ui-filter-pills">
                    <button
                      type="button"
                      class="ui-filter-pill"
                      :class="{ active: adminLecturerSort === 'highest' }"
                      @click="adminLecturerSort = 'highest'"
                    >
                      Highest Hours
                    </button>
                    <button
                      type="button"
                      class="ui-filter-pill"
                      :class="{ active: adminLecturerSort === 'lowest' }"
                      @click="adminLecturerSort = 'lowest'"
                    >
                      Lowest Hours
                    </button>
                    <button
                      type="button"
                      class="ui-filter-pill"
                      :class="{ active: adminLecturerSort === 'consecutive' }"
                      @click="adminLecturerSort = 'consecutive'"
                    >
                      Most Consecutive
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div v-if="lecturerWorkloadLoading" class="wl-white-card">
            <div class="ui-empty-box">Loading faculty lecturer workload...</div>
          </div>

          <div v-else-if="lecturerWorkloadError" class="wl-white-card">
            <div class="ui-error-box">
              <p class="ui-error-text">{{ lecturerWorkloadError }}</p>
              <button type="button" class="ui-retry-btn" @click="loadFacultyLecturerWorkload(true)">
                Try Again
              </button>
            </div>
          </div>

          <template v-else>
            <!-- Card 1: Workload Range Histogram Card -->
            <div class="wl-white-card">
              <h3 class="wl-card-heading">Lecturers by Weekly Hours</h3>
              <div class="ana-chart-wrap">
                <div ref="chartBox" :key="'adm-lec-hist'" class="ana-chart-canvas"></div>
              </div>
            </div>

            <!-- Card 2: Connected 3-Column Summary Card -->
            <div class="density-summary-card">
              <div class="density-summary-col">
                <span class="density-summary-val">{{ lecturerWorkloadSummary.avgWeeklyHours }}h</span>
                <span class="density-summary-lbl">Avg weekly load</span>
              </div>
              <div class="density-summary-col">
                <span class="density-summary-val">{{ lecturerWorkloadSummary.activeCount }}</span>
                <span class="density-summary-lbl">Active</span>
              </div>
              <div class="density-summary-col">
                <span class="density-summary-val">{{ lecturerWorkloadSummary.inactiveCount }}</span>
                <span class="density-summary-lbl">Unassigned</span>
              </div>
            </div>

            <!-- Active Chart Filter Chips -->
            <div v-if="adminLecturerRangeFilter" class="wl-active-filters">
              <button
                type="button"
                class="wl-active-chip"
                @click="adminLecturerRangeFilter = ''"
              >
                Range: {{ adminLecturerRangeFilter }}h ×
              </button>
            </div>

            <!-- Card 3: Lecturer Workload List (Paginated 10 per page) -->
            <div v-if="!filteredAdminLecturers.length" class="wl-white-card">
              <div class="ui-empty-box">No lecturers match your current search or filter.</div>
            </div>

            <template v-else>
              <div class="wl-page-meta">
                Showing {{ adminLecturerRangeText }} lecturers
              </div>

              <div class="ana-rows">
                <div
                  v-for="lec in paginatedAdminLecturers"
                  :key="lec.id"
                  class="ana-row ana-clash-clickable wl-lec-card"
                  :class="{ expanded: expandedLecturerId === lec.id }"
                  @click="expandedLecturerId = (expandedLecturerId === lec.id ? null : lec.id)"
                >
                  <div class="wl-lec-head">
                    <div class="ana-row-stack">
                      <span class="ana-row-title">{{ lec.name }}</span>
                      <span class="ana-course-sub">
                        {{ lec.sectionsCount }} {{ lec.sectionsCount === 1 ? 'section' : 'sections' }} · {{ lec.coursesCount }} {{ lec.coursesCount === 1 ? 'course' : 'courses' }}
                      </span>
                      <span v-if="lec.consecutiveHours > 0" class="ana-course-sub">
                        Max consecutive: {{ lec.consecutiveHours }}h<template v-if="lec.consecutiveDay"> ({{ lec.consecutiveDay }})</template>
                      </span>
                    </div>
                    <div class="wl-lec-badges">
                      <span class="ven-status-tag" :class="lec.isActive ? (lec.workloadCategory === 'Overloaded' ? 'tag-used' : 'tag-available') : 'tag-past'">
                        {{ lec.isActive ? lec.weeklyHours + ' hrs/wk' : 'Unassigned' }}
                      </span>
                      <svg class="ana-clash-chevron wl-lec-chevron" :class="{ open: expandedLecturerId === lec.id }" viewBox="0 0 12 8" fill="none" aria-hidden="true">
                        <path d="M1.5 1.5L6 6L10.5 1.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
                      </svg>
                    </div>
                  </div>

                  <!-- Expandable Individual Breakdown (US016 Flow 6) -->
                  <div v-if="expandedLecturerId === lec.id" class="density-slot-detail" @click.stop>
                    <template v-if="lec.isActive">
                      <div :id="'lec-mini-chart-' + lec.id" class="wl-lec-mini-chart"></div>

                      <template v-if="lec.assignedCourses && lec.assignedCourses.length">
                        <div class="density-cls-head">
                          <span>Courses</span>
                          <span>Hours</span>
                        </div>
                        <div class="density-cls-list">
                          <div v-for="c in lec.assignedCourses" :key="c.code" class="density-cls-row">
                            <div class="wl-lec-course-left">
                              <span class="density-cls-left">
                                <strong class="density-cls-code">{{ c.code }}</strong>
                                <span v-if="c.sections && c.sections.length" class="density-cls-sec">Sec {{ c.sections.join(', ') }}</span>
                              </span>
                              <span class="wl-lec-course-name-sub">{{ c.name }}</span>
                            </div>
                            <span class="density-cls-count">{{ c.hours }}h</span>
                          </div>
                        </div>
                      </template>
                    </template>
                    <p v-else class="ana-clash-meta density-no-class-text">
                      {{ (lec.sectionsCount > 0 || lec.coursesCount > 0)
                        ? 'Unassigned (0 scheduled Mon–Fri teaching hours; has ' + lec.sectionsCount + ' unscheduled section/course)'
                        : 'Unassigned (0 assigned sections or courses this semester)' }}
                    </p>
                  </div>
                </div>
              </div>

              <!-- Pagination Controls -->
              <div v-if="adminLecturerTotalPages > 1" class="wl-pagination">
                <button
                  type="button"
                  class="wl-page-btn"
                  :disabled="adminLecturerPage <= 1"
                  @click="adminLecturerPage -= 1"
                >
                  Prev
                </button>
                <span class="wl-page-info">
                  Page {{ adminLecturerPage }} of {{ adminLecturerTotalPages }}
                </span>
                <button
                  type="button"
                  class="wl-page-btn"
                  :disabled="adminLecturerPage >= adminLecturerTotalPages"
                  @click="adminLecturerPage += 1"
                >
                  Next
                </button>
              </div>
            </template>
          </template>
        </template>

        <!-- ==================== CLASH DETECTION (ALL ROLES) ==================== -->
        <template v-else-if="activeTab === 'clash'">
          <div class="ana-clash-header">
            <h2 class="ana-section-title">
              {{ currentRole === 'Lecturer' ? 'Teaching Clashes' : 'Detected Clashes' }}
            </h2>

            <!-- Admin Clash Type Dropdown (Student & Time / Lecturer & Time / Space & Time) -->
            <div v-if="currentRole === 'Admin'" class="tt-view-dropdown">
              <button
                type="button"
                class="tt-view-pill"
                aria-haspopup="listbox"
                :aria-expanded="adminClashMenuOpen"
                @click="adminClashMenuOpen = !adminClashMenuOpen"
              >
                <span>{{ adminClashLabel }}</span>
                <svg :class="{ open: adminClashMenuOpen }" viewBox="0 0 12 8" fill="none" aria-hidden="true">
                  <path d="M1.5 1.5L6 6L10.5 1.5" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
                </svg>
              </button>

              <div v-if="adminClashMenuOpen" class="tt-view-menu" role="listbox" aria-label="Clash Category">
                <button
                  v-for="opt in adminClashOptions"
                  :key="opt.value"
                  type="button"
                  role="option"
                  class="tt-view-option"
                  :class="{ active: adminClashType === opt.value }"
                  :aria-selected="adminClashType === opt.value"
                  @click="selectAdminClashType(opt.value)"
                >
                  {{ opt.label }}
                </button>
              </div>
            </div>

            <span v-else class="ven-status-tag" :class="activeClashes.length ? 'tag-used' : 'tag-available'">
              {{ activeClashes.length }} {{ activeClashes.length === 1 ? 'Clash' : 'Clashes' }}
            </span>
          </div>

          <div v-if="(clashLoading && hasClashReportForRole) || clashLastCheckedLabel" class="clash-status-row">
            <p class="clash-status-line">
              <span v-if="clashLoading && hasClashReportForRole">Checking for timetable &amp; venue updates...</span>
              <span v-else-if="clashLastCheckedLabel">{{ clashLastCheckedLabel }}</span>
            </p>
          </div>

          <p v-if="clashError && hasClashReportForRole" class="clash-stale-warning">
            {{ clashError }} Showing last checked result.
          </p>

          <div v-if="clashLoading && !hasClashReportForRole" class="ui-empty-box">
            Detecting timetable and venue clashes...
          </div>

          <div v-else-if="clashError && !hasClashReportForRole" class="ui-error-box">
            <p class="ui-error-text">{{ clashError }}</p>
            <button type="button" class="ui-retry-btn" @click="$emit('refresh-clashes')">
              Try Again
            </button>
          </div>

          <div v-else-if="activeClashes.length" class="ana-clash-list">
            <article
              v-for="item in activeClashes"
              :key="item.id"
              class="ana-clash-card ana-clash-clickable"
              :class="{ expanded: expandedClashId === item.id }"
              @click="toggleClash(item.id)"
            >
              <div class="ana-clash-row">
                <div class="ana-clash-badge" :class="item.level === 'urgent' ? 'alert-urgent' : 'alert-warn'">
                  <span>{{ item.type }}</span>
                </div>
                <div class="ana-clash-body">
                  <h3 class="ana-clash-title">{{ item.courses }}</h3>
                  <p class="ana-clash-meta">{{ item.slot }} | {{ item.venue }}</p>
                  <p class="ana-clash-solution" :class="{ 'no-solution': item.hasSolution === false }">{{ item.solution }}</p>
                </div>
                <svg class="ana-clash-chevron" :class="{ open: expandedClashId === item.id }" viewBox="0 0 12 8" fill="none" aria-hidden="true">
                  <path d="M1.5 1.5L6 6L10.5 1.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
                </svg>
              </div>

              <!-- Expandable Solution Dropdown -->
              <div v-if="expandedClashId === item.id" class="ana-clash-detail" @click.stop>
                <div class="ana-clash-detail-block">
                  <p class="ana-clash-detail-label">
                    {{ currentRole === 'Lecturer' ? 'Current assigned sections:' : 'Current course-section registration:' }}
                  </p>
                  <div class="ana-clash-chips">
                    <span
                      v-for="(sec, idx) in item.currentSections"
                      :key="'cur-' + idx"
                      class="ana-sec-chip"
                      :class="sec.status === 'clash' ? 'chip-clash' : 'chip-normal'"
                    >
                      {{ sec.code }}
                    </span>
                  </div>
                </div>

                <div class="ana-clash-detail-block">
                  <p class="ana-clash-detail-label">Proposed course-section change list:</p>
                  <div v-if="item.proposedSections && item.proposedSections.length" class="ana-clash-chips">
                    <span
                      v-for="(sec, idx) in item.proposedSections"
                      :key="'prop-' + idx"
                      class="ana-sec-chip"
                      :class="sec.status === 'changed' ? 'chip-changed' : 'chip-normal'"
                    >
                      {{ sec.code }}
                    </span>
                  </div>
                  <p v-else class="ana-clash-meta">No solutions available.</p>
                </div>
              </div>
            </article>
          </div>

          <div v-else class="ui-empty-box">
            {{ clashEmptyMessage }}
          </div>
        </template>
      </div>
    </section>
  `
};
