/**
 * AnalysisPage.js — FRONTEND VIEW (Options API: Timetable, Workload & Clash Analysis)
 * -----------------------------------------------------------------------------
 * Role-specific inner tabs:
 *   - Student  : Timetable | Clash
 *   - Lecturer : Workload  | Timetable | Clash
 *   - Admin    : Student   | Course    | Clash
 * Uses Google Charts API (`corechart`) with an automatic CSS bar/donut fallback
 * when offline. Calls `api.getWorkloadAnalysis(currentRole)` for live TTMS data.
 */
window.TTMS.pages.shared.AnalysisPage = {
  name: "AnalysisPage",
  props: {
    currentRole: {
      type: String,
      default: "Student"
    }
  },
  data() {
    return {
      activeTab: "timetable",
      chartReady: false,

      // CURRENT: Complete role tabs + Google Charts + CSS fallback UI with sample analytics & clash data.
      // WHAT TO CHANGE:
      //   - Nicole: Implement `api.getWorkloadAnalysis(this.currentRole)` in `api.js` using:
      //       • Student : `pelajar_subjek` + `jadual_subjek` (weeklyHours, dailyHours)
      //       • Lecturer: `stat_lecturers_dayhours` or `pensyarah_subjek` + `jadual_subjek` (courseHours, dailyHours)
      //       • Admin   : `stat_students_dayhours` (`api.parseJsonField(row.jsonstr_dtseq)`) + `subjek_seksyen` (courses)
      //   - Vera  : Populate `clashes` array for all 3 roles by comparing `(hari, masa)` overlaps
      //             + suggest non-clashing alternatives via `subjek_seksyen` / `jadual_ruang`.
      studentData: {
        weeklyHours: 16,
        totalCourses: 5,
        busiestDay: "Mon",
        dailyHours: [
          { day: "Sun", hours: 2, gap: 0 },
          { day: "Mon", hours: 4, gap: 1 },
          { day: "Tue", hours: 4, gap: 2 },
          { day: "Wed", hours: 4, gap: 0 },
          { day: "Thu", hours: 2, gap: 1 }
        ],
        clashes: [
          {
            id: "sc-1",
            type: "TIME",
            level: "urgent",
            courses: "SECI1013 Sec 02 & SECR1013 Sec 01",
            slot: "Mon 10:00 - 12:00",
            venue: "N28 BK3 / N28 DK1",
            solution: "Switch SECR1013 to Sec 03 (Wed 10:00)"
          }
        ]
      },

      lecturerData: {
        weeklyWorkingHours: 14,
        totalCoursesAssigned: 4,
        teachingDays: 4,
        peakDay: "Tue (4h)",
        courseHours: [
          { code: "SECV3104", name: "Application Development", sections: 2, hours: 6, color: "#4285F4" },
          { code: "SECI1013", name: "Discrete Structure", sections: 1, hours: 3, color: "#A78BFA" },
          { code: "SECV3213", name: "Computer Graphics", sections: 1, hours: 3, color: "#F6B26B" },
          { code: "SECV2113", name: "Human Computer Interaction", sections: 1, hours: 2, color: "#4EB89B" }
        ],
        dailyHours: [
          { day: "Sun", hours: 0, gap: 0 },
          { day: "Mon", hours: 3, gap: 1 },
          { day: "Tue", hours: 4, gap: 2 },
          { day: "Wed", hours: 3, gap: 1 },
          { day: "Thu", hours: 4, gap: 0 }
        ],
        clashes: [
          {
            id: "lc-1",
            type: "TIME",
            level: "urgent",
            courses: "SECV3104 Sec 01 & SECV2113 Sec 03",
            slot: "Tue 14:00 - 16:00",
            venue: "N28 DK2 / Hyflex Room",
            solution: "Move SECV2113 Sec 03 to Thu 14:00"
          },
          {
            id: "lc-2",
            type: "VENUE",
            level: "warn",
            courses: "SECV3213 Sec 02 & SECD2523 Sec 01",
            slot: "Wed 10:00 - 12:00",
            venue: "N28a BT1",
            solution: "Reassign to N28a BT2 (Available)"
          }
        ]
      },

      adminData: {
        peakHour: "Mon 10:00",
        peakStudents: 640,
        offPeakHour: "Thu 16:00",
        densityByHour: [
          { label: "8am", students: 390 },
          { label: "9am", students: 520 },
          { label: "10am", students: 640 },
          { label: "11am", students: 580 },
          { label: "12pm", students: 310 },
          { label: "2pm", students: 495 },
          { label: "3pm", students: 430 },
          { label: "4pm", students: 210 }
        ],
        densityByDay: [
          { day: "Sun", peakSlot: "10:00", students: 410 },
          { day: "Mon", peakSlot: "10:00", students: 640 },
          { day: "Tue", peakSlot: "11:00", students: 615 },
          { day: "Wed", peakSlot: "09:00", students: 540 },
          { day: "Thu", peakSlot: "10:00", students: 485 }
        ],
        totalCourses: 42,
        lowEnrollCount: 3,
        highDemandCount: 5,
        courses: [
          { code: "SECJ1013", name: "Programming Technique I", sections: 8, students: 296, status: "High Demand" },
          { code: "SECI1013", name: "Discrete Structure", sections: 7, students: 264, status: "High Demand" },
          { code: "SECV3104", name: "Application Development", sections: 4, students: 148, status: "Normal" },
          { code: "SECV4213", name: "Virtual Reality", sections: 2, students: 24, status: "Low (<15/sec)" },
          { code: "MCSE1013", name: "Digital Business Domain", sections: 1, students: 11, status: "Low (<15/sec)" }
        ],
        clashes: [
          {
            id: "ac-1",
            type: "VENUE",
            level: "urgent",
            courses: "SECV3104 Sec 01 & SECJ2013 Sec 02",
            slot: "Mon 10:00 - 12:00",
            venue: "N28 DK2",
            solution: "Move SECJ2013 Sec 02 to N28 BK4"
          },
          {
            id: "ac-2",
            type: "LECTURER",
            level: "urgent",
            courses: "SECR2043 Sec 02 & SECR3104 Sec 01",
            slot: "Tue 14:00 - 16:00",
            venue: "Dr. Ahmad Razali",
            solution: "Shift SECR3104 Sec 01 to Wed 14:00"
          },
          {
            id: "ac-3",
            type: "COHORT",
            level: "warn",
            courses: "SECD2523 Sec 01 & SECV2113 Sec 01",
            slot: "Thu 09:00 - 11:00",
            venue: "SECVH Year 2",
            solution: "Move SECV2113 Sec 01 to Thu 14:00"
          }
        ]
      }
    };
  },
  computed: {
    tabs() {
      if (this.currentRole === "Lecturer") {
        return [
          { id: "workload", label: "Workload" },
          { id: "timetable", label: "Timetable" },
          { id: "clash", label: "Clash" }
        ];
      }
      if (this.currentRole === "Admin") {
        return [
          { id: "student", label: "Student" },
          { id: "course", label: "Course" },
          { id: "clash", label: "Clash" }
        ];
      }
      return [
        { id: "timetable", label: "Timetable" },
        { id: "clash", label: "Clash" }
      ];
    },

    activeClashes() {
      if (this.currentRole === "Lecturer") return this.lecturerData.clashes;
      if (this.currentRole === "Admin") return this.adminData.clashes;
      return this.studentData.clashes;
    },

    fallbackBars() {
      if (this.currentRole === "Student" && this.activeTab === "timetable") {
        const max = Math.max(...this.studentData.dailyHours.map((d) => d.hours), 1);
        return this.studentData.dailyHours.map((d) => ({
          label: d.day,
          value: d.hours,
          pct: Math.round((d.hours / max) * 100),
          color: "#89191C"
        }));
      }
      if (this.currentRole === "Lecturer" && this.activeTab === "timetable") {
        const max = Math.max(...this.lecturerData.dailyHours.map((d) => d.hours), 1);
        return this.lecturerData.dailyHours.map((d) => ({
          label: d.day,
          value: d.hours,
          pct: Math.round((d.hours / max) * 100),
          color: "#89191C"
        }));
      }
      if (this.currentRole === "Lecturer" && this.activeTab === "workload") {
        const max = Math.max(...this.lecturerData.courseHours.map((c) => c.hours), 1);
        return this.lecturerData.courseHours.map((c) => ({
          label: c.code.slice(0, 8),
          value: c.hours,
          pct: Math.round((c.hours / max) * 100),
          color: c.color
        }));
      }
      if (this.currentRole === "Admin" && this.activeTab === "student") {
        const max = Math.max(...this.adminData.densityByHour.map((h) => h.students), 1);
        return this.adminData.densityByHour.map((h) => ({
          label: h.label,
          value: h.students,
          pct: Math.round((h.students / max) * 100),
          color: h.students >= 550 ? "#BC080D" : "#F49C2F"
        }));
      }
      if (this.currentRole === "Admin" && this.activeTab === "course") {
        const max = Math.max(...this.adminData.courses.map((c) => c.students), 1);
        return this.adminData.courses.map((c) => ({
          label: c.code.slice(0, 8),
          value: c.students,
          pct: Math.round((c.students / max) * 100),
          color: c.status.includes("Low") ? "#F49C2F" : "#89191C"
        }));
      }
      return [];
    },

    chartTitle() {
      if (this.currentRole === "Student" && this.activeTab === "timetable") return "Daily Class Hours";
      if (this.currentRole === "Lecturer" && this.activeTab === "workload") return "Weekly Hours by Course";
      if (this.currentRole === "Lecturer" && this.activeTab === "timetable") return "Daily Teaching Hours";
      if (this.currentRole === "Admin" && this.activeTab === "student") return "Students on Campus by Hour";
      if (this.currentRole === "Admin" && this.activeTab === "course") return "Course Enrollment";
      return "";
    }
  },
  watch: {
    currentRole() {
      this.activeTab = this.tabs[0].id;
      this.chartReady = false;
      this.loadAnalysisData();
      this.$nextTick(() => this.drawActiveChart());
    },
    activeTab() {
      this.chartReady = false;
      this.$nextTick(() => this.drawActiveChart());
    }
  },
  mounted() {
    this.activeTab = this.tabs[0].id;
    this.loadAnalysisData();
    this.$nextTick(() => this.drawActiveChart());
    this.onResize = () => this.drawActiveChart();
    window.addEventListener("resize", this.onResize);
  },
  unmounted() {
    if (this.onResize) {
      window.removeEventListener("resize", this.onResize);
    }
  },
  methods: {
    selectTab(tabId) {
      this.activeTab = tabId;
    },

    async loadAnalysisData() {
      const remote = await window.TTMS.services.api.getWorkloadAnalysis(this.currentRole);
      if (!remote) return;
      if (this.currentRole === "Lecturer") {
        this.lecturerData = { ...this.lecturerData, ...remote };
      } else if (this.currentRole === "Admin") {
        this.adminData = { ...this.adminData, ...remote };
      } else {
        this.studentData = { ...this.studentData, ...remote };
      }
      this.$nextTick(() => this.drawActiveChart());
    },

    drawActiveChart() {
      const el = this.$refs.chartBox;
      if (!el || this.activeTab === "clash") return;
      if (typeof window.google === "undefined" || !window.google.charts) {
        this.chartReady = false;
        return;
      }

      window.google.charts.load("current", { packages: ["corechart"] });
      window.google.charts.setOnLoadCallback(() => {
        const container = this.$refs.chartBox;
        if (!container || this.activeTab === "clash") return;

        const width = container.clientWidth || 280;
        const height = container.clientHeight || 154;

        let chart;
        let data;
        const baseOptions = {
          width,
          height,
          backgroundColor: "transparent",
          legend: { position: "none" },
          chartArea: { left: 34, right: 10, top: 12, bottom: 26 },
          hAxis: {
            textStyle: { color: "#6A1517", fontSize: 10 },
            slantedText: false
          },
          vAxis: {
            minValue: 0,
            textStyle: { color: "#6A1517", fontSize: 10 },
            gridlines: { color: "#F1E3C6" }
          }
        };

        if (this.currentRole === "Lecturer" && this.activeTab === "workload") {
          const rows = [["Course", "Hours"]];
          this.lecturerData.courseHours.forEach((c) => rows.push([c.code, c.hours]));
          data = window.google.visualization.arrayToDataTable(rows);
          chart = new window.google.visualization.PieChart(container);
          chart.draw(data, {
            width,
            height,
            pieHole: 0.48,
            backgroundColor: "transparent",
            legend: { position: "none" },
            pieSliceText: "value",
            slices: {
              0: { color: "#4285F4" },
              1: { color: "#A78BFA" },
              2: { color: "#F6B26B" },
              3: { color: "#4EB89B" }
            },
            chartArea: { left: 8, right: 8, top: 8, bottom: 8 }
          });
          this.chartReady = true;
          return;
        }

        if (this.currentRole === "Admin" && this.activeTab === "course") {
          const rows = [["Course", "Students", { role: "style" }]];
          this.adminData.courses.forEach((c) => {
            rows.push([c.code, c.students, c.status.includes("Low") ? "#F49C2F" : "#89191C"]);
          });
          data = window.google.visualization.arrayToDataTable(rows);
          chart = new window.google.visualization.BarChart(container);
          chart.draw(data, {
            ...baseOptions,
            chartArea: { left: 68, right: 14, top: 8, bottom: 22 },
            hAxis: { minValue: 0, textStyle: { color: "#6A1517", fontSize: 10 }, gridlines: { color: "#F1E3C6" } },
            vAxis: { textStyle: { color: "#6A1517", fontSize: 10 } }
          });
          this.chartReady = true;
          return;
        }

        const rows = [["Label", "Value", { role: "style" }]];
        this.fallbackBars.forEach((b) => rows.push([b.label, b.value, b.color]));
        data = window.google.visualization.arrayToDataTable(rows);
        chart = new window.google.visualization.ColumnChart(container);
        chart.draw(data, baseOptions);
        this.chartReady = true;
      });
    }
  },
  template: `
    <section class="ana-page">
      <!-- Role-specific inner tabs -->
      <div class="ana-tabs" role="tablist" aria-label="Analysis Tabs">
        <button
          v-for="tab in tabs"
          :key="tab.id"
          type="button"
          role="tab"
          class="ana-tab"
          :class="{ active: activeTab === tab.id }"
          :aria-selected="activeTab === tab.id"
          @click="selectTab(tab.id)"
        >
          {{ tab.label }}
        </button>
      </div>

      <!-- Main Card -->
      <div class="ana-card">
        <!-- ==================== STUDENT: TIMETABLE ==================== -->
        <template v-if="currentRole === 'Student' && activeTab === 'timetable'">
          <div class="ana-metrics ana-metrics-three">
            <div class="ana-metric-box">
              <span class="ana-metric-val">{{ studentData.weeklyHours }}h</span>
              <span class="ana-metric-label">Weekly Hours</span>
            </div>
            <div class="ana-metric-box">
              <span class="ana-metric-val">{{ studentData.totalCourses }}</span>
              <span class="ana-metric-label">Courses</span>
            </div>
            <div class="ana-metric-box">
              <span class="ana-metric-val">{{ studentData.busiestDay }}</span>
              <span class="ana-metric-label">Peak Day</span>
            </div>
          </div>

          <div class="ana-chart-panel">
            <h2 class="ana-section-title">{{ chartTitle }}</h2>
            <div class="ana-chart-wrap">
              <div ref="chartBox" :key="currentRole + '-' + activeTab" class="ana-chart-canvas"></div>
              <div v-if="!chartReady" class="ana-bars">
                <div v-for="bar in fallbackBars" :key="bar.label" class="ana-bar-col">
                  <span class="ana-bar-val">{{ bar.value }}h</span>
                  <div class="ana-bar-track">
                    <div class="ana-bar-fill" :style="{ height: bar.pct + '%', backgroundColor: bar.color }"></div>
                  </div>
                  <span class="ana-bar-label">{{ bar.label }}</span>
                </div>
              </div>
            </div>
          </div>

          <div class="ana-rows">
            <div v-for="d in studentData.dailyHours" :key="d.day" class="ana-row">
              <span class="ana-row-title">{{ d.day }}</span>
              <span class="ana-row-meta">{{ d.hours }} hrs • {{ d.gap }}h gap</span>
            </div>
          </div>
        </template>

        <!-- ==================== LECTURER: WORKLOAD ==================== -->
        <template v-else-if="currentRole === 'Lecturer' && activeTab === 'workload'">
          <div class="ana-metrics ana-metrics-two">
            <div class="ana-metric-box">
              <span class="ana-metric-val">{{ lecturerData.weeklyWorkingHours }} hrs</span>
              <span class="ana-metric-label">Weekly Working Hour</span>
            </div>
            <div class="ana-metric-box">
              <span class="ana-metric-val">{{ lecturerData.totalCoursesAssigned }}</span>
              <span class="ana-metric-label">Total Course Assigned</span>
            </div>
          </div>

          <div class="ana-chart-panel">
            <h2 class="ana-section-title">{{ chartTitle }}</h2>
            <div class="ana-chart-wrap">
              <div ref="chartBox" :key="currentRole + '-' + activeTab" class="ana-chart-canvas"></div>
              <div v-if="!chartReady" class="ana-bars">
                <div v-for="bar in fallbackBars" :key="bar.label" class="ana-bar-col">
                  <span class="ana-bar-val">{{ bar.value }}h</span>
                  <div class="ana-bar-track">
                    <div class="ana-bar-fill" :style="{ height: bar.pct + '%', backgroundColor: bar.color }"></div>
                  </div>
                  <span class="ana-bar-label">{{ bar.label }}</span>
                </div>
              </div>
            </div>
          </div>

          <div class="ana-rows">
            <div v-for="c in lecturerData.courseHours" :key="c.code" class="ana-row">
              <div class="ana-row-left">
                <span class="ana-dot" :style="{ backgroundColor: c.color }"></span>
                <span class="ana-row-title">{{ c.code }} {{ c.name }}</span>
              </div>
              <span class="ana-row-meta">{{ c.sections }} sec • {{ c.hours }}h</span>
            </div>
          </div>
        </template>

        <!-- ==================== LECTURER: TIMETABLE ==================== -->
        <template v-else-if="currentRole === 'Lecturer' && activeTab === 'timetable'">
          <div class="ana-metrics ana-metrics-three">
            <div class="ana-metric-box">
              <span class="ana-metric-val">{{ lecturerData.weeklyWorkingHours }}h</span>
              <span class="ana-metric-label">Weekly Hours</span>
            </div>
            <div class="ana-metric-box">
              <span class="ana-metric-val">{{ lecturerData.teachingDays }}</span>
              <span class="ana-metric-label">Active Days</span>
            </div>
            <div class="ana-metric-box">
              <span class="ana-metric-val">{{ lecturerData.peakDay }}</span>
              <span class="ana-metric-label">Peak Day</span>
            </div>
          </div>

          <div class="ana-chart-panel">
            <h2 class="ana-section-title">{{ chartTitle }}</h2>
            <div class="ana-chart-wrap">
              <div ref="chartBox" :key="currentRole + '-' + activeTab" class="ana-chart-canvas"></div>
              <div v-if="!chartReady" class="ana-bars">
                <div v-for="bar in fallbackBars" :key="bar.label" class="ana-bar-col">
                  <span class="ana-bar-val">{{ bar.value }}h</span>
                  <div class="ana-bar-track">
                    <div class="ana-bar-fill" :style="{ height: bar.pct + '%', backgroundColor: bar.color }"></div>
                  </div>
                  <span class="ana-bar-label">{{ bar.label }}</span>
                </div>
              </div>
            </div>
          </div>

          <div class="ana-rows">
            <div v-for="d in lecturerData.dailyHours" :key="d.day" class="ana-row">
              <span class="ana-row-title">{{ d.day }}</span>
              <span class="ana-row-meta">{{ d.hours }} hrs • {{ d.gap }}h gap</span>
            </div>
          </div>
        </template>

        <!-- ==================== ADMIN: STUDENT DENSITY ==================== -->
        <template v-else-if="currentRole === 'Admin' && activeTab === 'student'">
          <div class="ana-metrics ana-metrics-three">
            <div class="ana-metric-box">
              <span class="ana-metric-val">{{ adminData.peakHour }}</span>
              <span class="ana-metric-label">Peak Hour</span>
            </div>
            <div class="ana-metric-box">
              <span class="ana-metric-val">{{ adminData.peakStudents }}</span>
              <span class="ana-metric-label">Peak Students</span>
            </div>
            <div class="ana-metric-box">
              <span class="ana-metric-val">{{ adminData.offPeakHour }}</span>
              <span class="ana-metric-label">Off-Peak</span>
            </div>
          </div>

          <div class="ana-chart-panel">
            <h2 class="ana-section-title">{{ chartTitle }}</h2>
            <div class="ana-chart-wrap">
              <div ref="chartBox" :key="currentRole + '-' + activeTab" class="ana-chart-canvas"></div>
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

          <div class="ana-rows">
            <div v-for="d in adminData.densityByDay" :key="d.day" class="ana-row">
              <span class="ana-row-title">{{ d.day }} • Peak {{ d.peakSlot }}</span>
              <span class="ana-row-meta">{{ d.students }} students</span>
            </div>
          </div>
        </template>

        <!-- ==================== ADMIN: COURSE POPULARITY ==================== -->
        <template v-else-if="currentRole === 'Admin' && activeTab === 'course'">
          <div class="ana-metrics ana-metrics-three">
            <div class="ana-metric-box">
              <span class="ana-metric-val">{{ adminData.totalCourses }}</span>
              <span class="ana-metric-label">Courses</span>
            </div>
            <div class="ana-metric-box">
              <span class="ana-metric-val">{{ adminData.highDemandCount }}</span>
              <span class="ana-metric-label">High Demand</span>
            </div>
            <div class="ana-metric-box">
              <span class="ana-metric-val">{{ adminData.lowEnrollCount }}</span>
              <span class="ana-metric-label">Low (&lt;15)</span>
            </div>
          </div>

          <div class="ana-chart-panel">
            <h2 class="ana-section-title">{{ chartTitle }}</h2>
            <div class="ana-chart-wrap">
              <div ref="chartBox" :key="currentRole + '-' + activeTab" class="ana-chart-canvas"></div>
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

          <div class="ana-rows">
            <div v-for="c in adminData.courses" :key="c.code" class="ana-row">
              <div class="ana-row-stack">
                <span class="ana-row-title">{{ c.code }} {{ c.name }}</span>
                <span class="ana-row-meta">{{ c.students }} students • {{ c.sections }} sec</span>
              </div>
              <span
                class="ven-status-tag"
                :class="c.status.includes('Low') ? 'tag-used' : 'tag-available'"
              >
                {{ c.status }}
              </span>
            </div>
          </div>
        </template>

        <!-- ==================== CLASH DETECTION (ALL ROLES) ==================== -->
        <template v-else-if="activeTab === 'clash'">
          <div class="ana-clash-header">
            <h2 class="ana-section-title">Detected Clashes</h2>
            <span class="ven-status-tag" :class="activeClashes.length ? 'tag-used' : 'tag-available'">
              {{ activeClashes.length }} {{ activeClashes.length === 1 ? 'Clash' : 'Clashes' }}
            </span>
          </div>

          <div v-if="activeClashes.length" class="ana-clash-list">
            <article v-for="item in activeClashes" :key="item.id" class="ana-clash-card">
              <div class="ana-clash-badge" :class="item.level === 'urgent' ? 'alert-urgent' : 'alert-warn'">
                <span>{{ item.type }}</span>
              </div>
              <div class="ana-clash-body">
                <h3 class="ana-clash-title">{{ item.courses }}</h3>
                <p class="ana-clash-meta">{{ item.slot }} • {{ item.venue }}</p>
                <p class="ana-clash-solution">{{ item.solution }}</p>
              </div>
            </article>
          </div>

          <div v-else class="ana-empty-box">
            No clashes detected.
          </div>
        </template>
      </div>
    </section>
  `
};
