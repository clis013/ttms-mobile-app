import api from "../../services/api.js";
import clashDetector from "../../services/clashDetector.js";
import StudentDensityPanel from "../../components/analysis/StudentDensityPanel.js";
import CourseEnrollmentPanel from "../../components/analysis/CourseEnrollmentPanel.js";

/**
 * AnalysisPage.js — FRONTEND VIEW (Options API: Timetable, Workload & Clash Analysis)
 * -----------------------------------------------------------------------------
 * Role-specific inner tabs:
 *   - Student  : Workload | Clash
 *   - Lecturer : Workload | Clash
 *   - Admin    : Student (StudentDensityPanel) | Course (CourseEnrollmentPanel) | Lecturer | Clash
 * Clash tab is strictly read-only: it displays clashes and suggested solutions
 * that were already detected in advance by clashDetector.js in js/app.js.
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
      default: () => ({})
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

      // US015: Personal Timetable & Workload Analysis (Student / Lecturer)
      selectedAnalysisDay: "Mon",
      showAssignedSectionsDetail: false,
      personalWorkload: null,
      personalLoading: false,
      personalError: "",

      // US016: Admin Faculty-wide Lecturer Workload live data, histogram, filters, pagination & expanded lecturer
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
      adminLecturerWorkload: [],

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
            courses: "SCSE1224-1 & SCSE2133-1",
            slot: "Thu 10:00 AM - 1:00 PM",
            venue: "N28 BK3 / N28 DK1",
            solution: "Switch SCSE1224-1 to SCSE1224-2",
            currentSections: [
              { code: "SCSE1224-1", status: "clash" },
              { code: "SCSE2103-1", status: "normal" },
              { code: "SCSE2123-4", status: "normal" },
              { code: "SCSE2133-1", status: "clash" },
              { code: "SCSR2043-5", status: "normal" }
            ],
            proposedSections: [
              { code: "SCSE1224-2", status: "changed" },
              { code: "SCSE2103-1", status: "normal" },
              { code: "SCSE2123-4", status: "normal" },
              { code: "SCSE2133-1", status: "normal" },
              { code: "SCSR2043-5", status: "normal" }
            ]
          }
        ]
      },

      lecturerData: {
        weeklyWorkingHours: 14,
        totalCoursesAssigned: 4,
        teachingDays: 4,
        peakDay: "Tue (4h)",
        courseHours: [
          { code: "SECV3104", name: "Application Development", sections: 2, hours: 6, color: "#0077A8" },
          { code: "SECI1013", name: "Discrete Structure", sections: 1, hours: 3, color: "#001540" },
          { code: "SECV3213", name: "Computer Graphics", sections: 1, hours: 3, color: "#FEB254" },
          { code: "SECV2113", name: "Human Computer Interaction", sections: 1, hours: 2, color: "#2EB8AC" }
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
            courses: "SECV3104-1 & SECV2113-3",
            slot: "Tue 2:00 PM - 4:00 PM",
            venue: "N28 DK2 / Hyflex Room",
            solution: "Move SECV2113-3 to Thu 2:00 PM - 4:00 PM",
            currentSections: [
              { code: "SECV3104-1", status: "clash" },
              { code: "SECI1013-1", status: "normal" },
              { code: "SECV3213-1", status: "normal" },
              { code: "SECV2113-3", status: "clash" }
            ],
            proposedSections: [
              { code: "SECV3104-1", status: "normal" },
              { code: "SECI1013-1", status: "normal" },
              { code: "SECV3213-1", status: "normal" },
              { code: "SECV2113-3 (Thu 2PM)", status: "changed" }
            ]
          },
          {
            id: "lc-2",
            type: "VENUE",
            level: "warn",
            courses: "SECV3213-2 & SECD2523-1",
            slot: "Wed 10:00 AM - 12:00 PM",
            venue: "N28a BT1",
            solution: "Reassign SECD2523-1 to N28a BT2 (Available)",
            currentSections: [
              { code: "SECV3213-2 (N28a BT1)", status: "clash" },
              { code: "SECD2523-1 (N28a BT1)", status: "clash" }
            ],
            proposedSections: [
              { code: "SECV3213-2 (N28a BT1)", status: "normal" },
              { code: "SECD2523-1 (N28a BT2)", status: "changed" }
            ]
          }
        ]
      },

      adminData: {
        totalCourses: 42,
        lowEnrollCount: 0,
        highDemandCount: 0,
        courses: [],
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

    activeClashes() {
      if (!this.hasClashReportForRole) return [];
      if (this.currentRole === "Lecturer") {
        return this.clashReport.lecturerClashes || [];
      }
      if (this.currentRole === "Admin") {
        if (this.adminClashType === "lecturer") {
          return this.clashReport.lecturerClashes || [];
        }
        if (this.adminClashType === "venue") {
          return this.clashReport.venueClashes || [];
        }
        return this.clashReport.studentClashes || [];
      }
      return this.clashReport.studentClashes || [];
    },

    clashEmptyMessage() {
      if (this.currentRole === "Admin") {
        return "No faculty-wide timetable or venue clashes were detected.";
      }
      return "No timetable clashes were detected.";
    },

    adminClashLabel() {
      const match = this.adminClashOptions.find((o) => o.value === this.adminClashType);
      return match ? match.label : "Student & Time";
    },

    // US015: Active personal workload view model (Mon-Fri, live TTMS only)
    activePersonalWorkload() {
      if (this.personalWorkload) return this.personalWorkload;
      return api.calculatePersonalWorkload([], this.currentRole, { source: "live" });
    },

    personalDailyBars() {
      const wl = this.activePersonalWorkload;
      if (!wl || !Array.isArray(wl.dailyHours)) return [];
      const max = Math.max(...wl.dailyHours.map((d) => d.hours), 1);
      return wl.dailyHours.map((d) => {
        let color = "#0077A8";
        if (d.hours === 0) {
          color = "transparent";
        } else if (d.isBusiest) {
          color = "#D97706";
        } else if (d.isLightest) {
          color = "#2EB8AC";
        }
        return {
          key: d.day,
          label: d.day,
          value: d.hours,
          pct: d.hours > 0 ? Math.round((d.hours / max) * 100) : 0,
          color
        };
      });
    },

    personalDonutStyle() {
      const list = (this.activePersonalWorkload && this.activePersonalWorkload.courseBreakdown) || [];
      return this.buildConicGradientStyle(list.map((c) => ({ value: c.hours, color: c.color })));
    },

    // US016: Admin Lecturer Workload histogram & paginated list
    adminLecturerHistogramBars() {
      const buckets = [
        { key: "0", label: "0h", min: 0, max: 0, count: 0, color: "#94A3B8" },
        { key: "1-4", label: "1-4h", min: 1, max: 4, count: 0, color: "#0077A8" },
        { key: "5-8", label: "5-8h", min: 5, max: 8, count: 0, color: "#0077A8" },
        { key: "9-12", label: "9-12h", min: 9, max: 12, count: 0, color: "#0077A8" },
        { key: "13-14", label: "13-14h", min: 13, max: 14, count: 0, color: "#0077A8" },
        { key: "15+", label: "15+h", min: 15, max: 999, count: 0, color: "#D97706" }
      ];
      this.adminLecturerWorkload.forEach((lec) => {
        const hrs = Number(lec.weeklyHours) || 0;
        const hit = buckets.find((b) => hrs >= b.min && hrs <= b.max);
        if (hit) hit.count += 1;
      });
      const max = Math.max(...buckets.map((b) => b.count), 1);
      return buckets.map((b) => ({
        key: b.key,
        label: b.label,
        value: b.count,
        pct: b.count > 0 ? Math.round((b.count / max) * 100) : 0,
        color: this.adminLecturerRangeFilter === b.key ? "#001540" : b.color
      }));
    },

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

      let list = this.adminLecturerWorkload.filter((lec) => {
        const matchesQuery =
          !q ||
          lec.name.toLowerCase().includes(q) ||
          String(lec.id || "").toLowerCase().includes(q);
        if (!matchesQuery) return false;
        if (this.adminLecturerFilter === "active" && !lec.isActive) return false;
        if (this.adminLecturerFilter === "inactive" && lec.isActive) return false;
        if (this.adminLecturerFilter === "overloaded" && lec.workloadCategory !== "Overloaded") return false;
        if (activeRange) {
          const hrs = Number(lec.weeklyHours) || 0;
          if (hrs < activeRange[0] || hrs > activeRange[1]) return false;
        }
        return true;
      });

      list = [...list];
      if (this.adminLecturerSort === "highest") {
        list.sort((a, b) => b.weeklyHours - a.weeklyHours || b.sectionsCount - a.sectionsCount);
      } else if (this.adminLecturerSort === "lowest") {
        list.sort((a, b) => a.weeklyHours - b.weeklyHours || a.sectionsCount - b.sectionsCount);
      } else if (this.adminLecturerSort === "consecutive") {
        list.sort((a, b) => b.consecutiveHours - a.consecutiveHours || b.weeklyHours - a.weeklyHours);
      }
      return list;
    },

    hasActiveLecturerFilter() {
      return (
        this.adminLecturerFilter !== "all" ||
        this.adminLecturerSort !== "highest" ||
        Boolean(this.adminLecturerRangeFilter)
      );
    },

    adminLecturerTotalPages() {
      return Math.max(1, Math.ceil(this.filteredAdminLecturers.length / this.adminLecturerPageSize));
    },

    paginatedAdminLecturers() {
      const start = (this.adminLecturerPage - 1) * this.adminLecturerPageSize;
      return this.filteredAdminLecturers.slice(start, start + this.adminLecturerPageSize);
    },

    adminLecturerRangeText() {
      const total = this.filteredAdminLecturers.length;
      if (!total) return "0";
      const start = (this.adminLecturerPage - 1) * this.adminLecturerPageSize + 1;
      const end = Math.min(start + this.adminLecturerPageSize - 1, total);
      return `${start}-${end} of ${total}`;
    },

    adminStudentClashes() {
      return [
        {
          id: "ac-s1",
          type: "STUDENT",
          level: "urgent",
          courses: "ABDULRHMAN ALI RAMADAN (1 SCSEH)",
          slot: "SCSE1224-1 : SCSE2133-1 (Thu 10am-1pm)",
          venue: "FSKSM, 5 Courses",
          solution: "1 solution available",
          currentSections: [
            { code: "SCSE1224-1", status: "clash" },
            { code: "SCSE2103-1", status: "normal" },
            { code: "SCSE2123-4", status: "normal" },
            { code: "SCSE2133-1", status: "clash" },
            { code: "SCSR2043-5", status: "clash" }
          ],
          proposedSections: [
            { code: "SCSE1224-2", status: "changed" },
            { code: "SCSE2103-1", status: "normal" },
            { code: "SCSE2123-4", status: "normal" },
            { code: "SCSE2133-1", status: "normal" },
            { code: "SCSR2043-5", status: "normal" }
          ]
        },
        {
          id: "ac-s2",
          type: "STUDENT",
          level: "warn",
          courses: "AHMED ALI ABDALLA MUSA (3 SECJH)",
          slot: "ULRS1032-4 : SECJ3203-1 (Mon 11am-1pm)",
          venue: "FSKSM, 6 Courses",
          solution: "1 solution available",
          currentSections: [
            { code: "ULRS1032-4", status: "clash" },
            { code: "SECJ3203-1", status: "clash" },
            { code: "SECJ3104-2", status: "normal" }
          ],
          proposedSections: [
            { code: "ULRS1032-5", status: "changed" },
            { code: "SECJ3203-1", status: "normal" },
            { code: "SECJ3104-2", status: "normal" }
          ]
        }
      ];
    },

    adminLecturerClashes() {
      return [
        {
          id: "ac-l1",
          type: "LECTURER",
          level: "urgent",
          courses: "DR. NORAZIRA BINTI AHMAD",
          slot: "SECV3104-1 : SECV2113-3 (Tue 2pm-4pm)",
          venue: "FSKSM, 4 Courses",
          solution: "Move SECV2113-3 to Thu 2pm-4pm",
          currentSections: [
            { code: "SECV3104-1", status: "clash" },
            { code: "SECV2113-3", status: "clash" }
          ],
          proposedSections: [
            { code: "SECV3104-1", status: "normal" },
            { code: "SECV2113-3 (Thu 2PM)", status: "changed" }
          ]
        }
      ];
    },

    adminVenueClashes() {
      return [
        {
          id: "ac-v1",
          type: "SPACE",
          level: "warn",
          courses: "N28a BT1 (First floor, N28a)",
          slot: "SECV3213-2 : SECD2523-1 (Wed 10am-12pm)",
          venue: "FSKSM, Lab",
          solution: "Reassign SECD2523-1 to N28a BT2",
          currentSections: [
            { code: "SECV3213-2 (N28a BT1)", status: "clash" },
            { code: "SECD2523-1 (N28a BT1)", status: "clash" }
          ],
          proposedSections: [
            { code: "SECV3213-2 (N28a BT1)", status: "normal" },
            { code: "SECD2523-1 (N28a BT2)", status: "changed" }
          ]
        }
      ];
    },

    fallbackBars() {
      if (this.currentRole === "Student" && this.activeTab === "timetable") {
        const max = Math.max(...this.studentData.dailyHours.map((d) => d.hours), 1);
        return this.studentData.dailyHours.map((d) => ({
          label: d.day,
          value: d.hours,
          pct: Math.round((d.hours / max) * 100),
          color: "#0077A8"
        }));
      }
      if (this.currentRole === "Lecturer" && this.activeTab === "timetable") {
        const max = Math.max(...this.lecturerData.dailyHours.map((d) => d.hours), 1);
        return this.lecturerData.dailyHours.map((d) => ({
          label: d.day,
          value: d.hours,
          pct: Math.round((d.hours / max) * 100),
          color: "#0077A8"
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
      return [];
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
          if (params.clashType && ["student", "lecturer", "venue"].includes(params.clashType)) {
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
      if (this.currentRole === "Admin" && newTab === "lecturer" && !this.lecturerWorkloadLoading && !this.adminLecturerWorkload.length) {
        this.loadFacultyLecturerWorkload();
      }
      this.$nextTick(() => this.drawActiveChart());
    },
    adminLecturerSearch() { this.adminLecturerPage = 1; },
    adminLecturerFilter() { this.adminLecturerPage = 1; },
    adminLecturerRangeFilter() { this.adminLecturerPage = 1; this.$nextTick(() => this.drawActiveChart()); },
    adminLecturerSort() { this.adminLecturerPage = 1; }
  },
  mounted() {
    const requestedTab = this.routeParams && this.routeParams.tab;
    this.activeTab = (requestedTab && this.tabs.some((t) => t.id === requestedTab))
      ? requestedTab
      : this.tabs[0].id;
    this.loadAnalysisData();
    this.$nextTick(() => {
      this.applyPendingLecturerTarget();
      this.drawActiveChart();
    });
    this.onResize = () => this.drawActiveChart();
    window.addEventListener("resize", this.onResize);
  },
  unmounted() {
    if (this.onResize) {
      window.removeEventListener("resize", this.onResize);
    }
  },
  methods: {
    toggleClash(id) {
      this.expandedClashId = this.expandedClashId === id ? null : id;
    },

    selectAdminClashType(val) {
      this.adminClashType = val;
      this.adminClashMenuOpen = false;
      this.expandedClashId = null;
    },
    selectTab(tabId) {
      this.activeTab = tabId;
    },

    applyPendingLecturerTarget() {
      if (!this.pendingLecturerTarget || !this.adminLecturerWorkload.length) return;
      const list = this.filteredAdminLecturers;
      if (!list.length) return;
      const targetId = this.pendingLecturerTarget.id;
      const targetName = this.pendingLecturerTarget.name.toLowerCase();
      const match =
        (targetId && list.find((lec) => String(lec.id) === targetId)) ||
        (targetName && list.find((lec) => String(lec.name || "").trim().toLowerCase() === targetName)) ||
        list[0];
      if (match) {
        this.expandedLecturerId = match.id;
        this.pendingLecturerTarget = null;
      }
    },

    async loadAnalysisData() {
      if (this.currentRole === "Admin") {
        if (this.activeTab === "lecturer") {
          await this.loadFacultyLecturerWorkload();
        }
        return;
      }
      await this.loadPersonalWorkload();
    },

    buildConicGradientStyle(segments) {
      const total = segments.reduce((sum, item) => sum + (Number(item.value) || 0), 0);
      if (!total) {
        return { background: "conic-gradient(#E2EEF6 0deg 360deg)" };
      }
      let cursor = 0;
      const stops = [];
      segments.forEach((seg) => {
        const val = Number(seg.value) || 0;
        if (val <= 0) return;
        const start = cursor;
        cursor += (val / total) * 360;
        stops.push(`${seg.color} ${start.toFixed(1)}deg ${cursor.toFixed(1)}deg`);
      });
      return { background: `conic-gradient(${stops.join(", ")})` };
    },

    async loadPersonalWorkload() {
      this.personalLoading = true;
      this.personalError = "";
      this.chartReady = false;
      this.secondaryChartReady = false;
      try {
        const result = await api.getPersonalWorkloadAnalysis(this.currentRole);
        this.personalWorkload = result;
      } catch (err) {
        this.personalWorkload = null;
        this.personalError = "Unable to load workload analysis at the moment, please try again later";
      } finally {
        this.personalLoading = false;
        this.$nextTick(() => {
          this.drawActiveChart();
          this.drawSecondaryChart();
        });
      }
    },

    async loadFacultyLecturerWorkload(forceRefresh = false) {
      if (!forceRefresh && this.adminLecturerWorkload.length) {
        this.$nextTick(() => {
          this.applyPendingLecturerTarget();
          this.drawActiveChart();
        });
        return;
      }
      this.lecturerWorkloadLoading = true;
      this.lecturerWorkloadError = "";
      this.chartReady = false;
      try {
        const result = await api.getFacultyLecturerWorkload({ forceRefresh });
        if (result && Array.isArray(result.lecturers)) {
          this.adminLecturerWorkload = result.lecturers;
          this.lecturerWorkloadSummary = result.summary || this.lecturerWorkloadSummary;
        }
      } catch (err) {
        this.lecturerWorkloadError = "Failed to retrieve lecturer workload data, please try again later";
      } finally {
        this.lecturerWorkloadLoading = false;
        this.$nextTick(() => {
          this.applyPendingLecturerTarget();
          this.drawActiveChart();
        });
      }
    },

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
        list.forEach((c, idx) => {
          rows.push([c.code, c.hours]);
          slices[idx] = { color: c.color };
        });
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

        let chart;
        let data;

        if (this.currentRole === "Admin" && this.activeTab === "lecturer") {
          const bars = this.adminLecturerHistogramBars;
          const rows = [["Range", "Lecturers", { role: "style" }]];
          bars.forEach((b) => rows.push([b.label, b.value, b.color]));
          data = window.google.visualization.arrayToDataTable(rows);
          chart = new window.google.visualization.ColumnChart(container);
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
          bars.forEach((b) => rows.push([b.label, b.value, b.color]));
          data = window.google.visualization.arrayToDataTable(rows);
          chart = new window.google.visualization.ColumnChart(container);
          chart.draw(data, baseOptions);
          this.chartReady = true;
          this.drawSecondaryChart();
          return;
        }

        const rows = [["Label", "Value", { role: "style" }, { role: "annotation" }]];
        const bars = this.fallbackBars;
        if (!bars.length) return;
        bars.forEach((b) => rows.push([b.label, b.value, b.color, String(b.value)]));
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
      <div class="ana-card">
        <!-- ==================== STUDENT & LECTURER: PERSONAL WORKLOAD (US015) ==================== -->
        <template v-if="currentRole !== 'Admin' && activeTab === 'workload'">
          <div class="ana-clash-header">
            <div>
              <h2 class="ana-section-title">
                {{ currentRole === 'Lecturer' ? 'Teaching Workload' : 'Study Workload' }}
              </h2>
              <p v-if="activePersonalWorkload.sesi" class="density-subtitle">
                {{ activePersonalWorkload.sesi }} Sem {{ activePersonalWorkload.semester }}
              </p>
            </div>
          </div>

          <div v-if="personalLoading" class="ui-empty-box">
            Loading personal workload analysis...
          </div>

          <div v-else-if="personalError" class="ui-error-box">
            <p class="ui-error-text">{{ personalError }}</p>
            <button type="button" class="ui-retry-btn" @click="loadPersonalWorkload">
              Try Again
            </button>
          </div>

          <div v-else-if="!activePersonalWorkload.hasClasses" class="ui-empty-box">
            No timetable records found for workload analysis.
          </div>

          <template v-else>
            <!-- Student KPI Grid -->
            <template v-if="currentRole === 'Student'">
              <div class="ana-metrics ana-metrics-two">
                <div class="ana-metric-box">
                  <span class="ana-metric-val">{{ activePersonalWorkload.weeklyHours }}h</span>
                  <span class="ana-metric-label">Total Weekly Class Hours</span>
                </div>
                <div class="ana-metric-box">
                  <span class="ana-metric-val">{{ activePersonalWorkload.averageDailyHours }}h</span>
                  <span class="ana-metric-label">Average Daily Class Hours</span>
                </div>
              </div>

              <div class="wl-submetric-box wl-consecutive-card">
                <span class="wl-submetric-val">{{ activePersonalWorkload.longestConsecutiveHours }}h</span>
                <div class="wl-consecutive-info">
                  <span class="wl-submetric-label">Longest Consecutive Class Hours</span>
                  <span v-if="activePersonalWorkload.longestConsecutiveRange" class="wl-consecutive-detail">
                    {{ activePersonalWorkload.longestConsecutiveDay }}, {{ activePersonalWorkload.longestConsecutiveRange }}
                  </span>
                </div>
              </div>
            </template>

            <!-- Lecturer KPI Grid -->
            <template v-else>
              <div class="ana-metrics ana-metrics-two">
                <div class="ana-metric-box">
                  <span class="ana-metric-val">{{ activePersonalWorkload.weeklyHours }}h</span>
                  <span class="ana-metric-label">Total Weekly Teaching Hours</span>
                </div>
                <div class="ana-metric-box">
                  <span class="ana-metric-val">{{ activePersonalWorkload.averageDailyHours }}h</span>
                  <span class="ana-metric-label">Average Daily Teaching Hours</span>
                </div>
              </div>

              <button
                type="button"
                class="wl-submetric-box wl-sections-toggle"
                :class="{ open: showAssignedSectionsDetail }"
                :aria-expanded="showAssignedSectionsDetail"
                @click="showAssignedSectionsDetail = !showAssignedSectionsDetail"
              >
                <span class="wl-submetric-val">{{ activePersonalWorkload.totalSections }}</span>
                <div class="wl-consecutive-info">
                  <span class="wl-submetric-label">Number of Assigned Sections</span>
                </div>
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

              <div class="wl-submetric-box wl-consecutive-card">
                <span class="wl-submetric-val">{{ activePersonalWorkload.longestConsecutiveHours }}h</span>
                <div class="wl-consecutive-info">
                  <span class="wl-submetric-label">Longest Consecutive Teaching Hours</span>
                  <span v-if="activePersonalWorkload.longestConsecutiveRange" class="wl-consecutive-detail">
                    {{ activePersonalWorkload.longestConsecutiveDay }}, {{ activePersonalWorkload.longestConsecutiveRange }}
                  </span>
                </div>
              </div>
            </template>

            <!-- Graph 1: Weekly Class / Teaching Hours Bar Chart (Mon - Fri) -->
            <div class="ana-chart-panel">
              <h3 class="ana-section-title">{{ chartTitle }}</h3>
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

            <!-- Graph 2: Course Workload Breakdown Donut Chart + Legend -->
            <div class="ana-chart-panel">
              <h3 class="ana-section-title">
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
          <div class="ana-clash-header">
            <h2 class="ana-section-title">Faculty Lecturer Workload</h2>
          </div>

          <div v-if="lecturerWorkloadLoading" class="ui-empty-box">
            Loading faculty lecturer workload...
          </div>

          <div v-else-if="lecturerWorkloadError" class="ui-error-box">
            <p class="ui-error-text">{{ lecturerWorkloadError }}</p>
            <button type="button" class="ui-retry-btn" @click="loadFacultyLecturerWorkload(true)">
              Try Again
            </button>
          </div>

          <template v-else>
            <!-- Summary KPI: Only Avg Active Weekly Load -->
            <div class="ana-metric-box">
              <span class="ana-metric-val">{{ lecturerWorkloadSummary.avgWeeklyHours }}h</span>
              <span class="ana-metric-label">Avg Active Weekly Load</span>
            </div>

            <!-- Graph 1: Workload Range Histogram -->
            <div class="ana-chart-panel">
              <h3 class="ana-section-title">Lecturers by Weekly Hours</h3>
              <div class="ana-chart-wrap">
                <div ref="chartBox" :key="'adm-lec-hist'" class="ana-chart-canvas"></div>
                <div v-if="!chartReady" class="ana-bars">
                  <button
                    v-for="bar in adminLecturerHistogramBars"
                    :key="bar.key"
                    type="button"
                    class="ana-bar-col density-bar-btn"
                    @click="adminLecturerRangeFilter = (adminLecturerRangeFilter === bar.key ? '' : bar.key)"
                  >
                    <span class="ana-bar-val">{{ bar.value }}</span>
                    <div class="ana-bar-track">
                      <div class="ana-bar-fill" :class="{ 'is-zero': bar.value === 0 }" :style="{ height: bar.pct + '%', backgroundColor: bar.color }"></div>
                    </div>
                    <span class="ana-bar-label">{{ bar.label }}</span>
                  </button>
                </div>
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

            <!-- Search Bar + Filter Icon -->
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

            <!-- Lecturer Workload List (Paginated 10 per page) -->
            <div v-if="!filteredAdminLecturers.length" class="ui-empty-box">
              No lecturers match your current search or filter.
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
                  @click="expandedLecturerId = (expandedLecturerId === lec.id ? null : lec.id)"
                >
                  <div class="wl-lec-head">
                    <div class="ana-row-stack">
                      <span class="ana-row-title">{{ lec.name }}</span>
                      <div class="wl-lec-meta-row">
                        <span class="wl-lec-meta-pill">{{ lec.sectionsCount }} sec</span>
                        <span class="wl-lec-meta-pill">{{ lec.coursesCount }} courses</span>
                        <span class="wl-lec-meta-pill">{{ lec.consecutiveHours }}h max streak</span>
                      </div>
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
                      <div class="wl-mini-days">
                        <div v-for="d in lec.dailyHours" :key="lec.id + '-' + d.day" class="wl-mini-day-col">
                          <span class="wl-mini-day-val">{{ d.hours }}h</span>
                          <div class="wl-mini-day-track">
                            <div class="wl-mini-day-fill" :style="{ height: Math.min(100, d.hours * 16) + '%' }"></div>
                          </div>
                          <span class="wl-mini-day-lbl">{{ d.day }}</span>
                        </div>
                      </div>

                      <div v-if="lec.assignedCourses && lec.assignedCourses.length" class="wl-lec-course-list">
                        <div v-for="c in lec.assignedCourses" :key="c.code" class="wl-lec-course-item">
                          <div class="wl-lec-course-info">
                            <span class="wl-lec-course-title">
                              <strong class="wl-lec-course-code">{{ c.code }}</strong>
                              <span class="wl-lec-course-name">{{ c.name }}</span>
                            </span>
                            <span class="wl-lec-course-sec">Sec {{ c.sections.join(', ') }}</span>
                          </div>
                          <span class="wl-lec-course-hrs">{{ c.hours }}h</span>
                        </div>
                      </div>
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

          <div class="clash-status-row">
            <p class="clash-status-line">
              <span v-if="clashLoading && hasClashReportForRole">Checking for timetable &amp; venue updates...</span>
              <span v-else-if="clashLastCheckedLabel">{{ clashLastCheckedLabel }}</span>
            </p>
            <button
              type="button"
              class="clash-demo-btn"
              :class="{ active: clashDemoMode }"
              @click="$emit('toggle-clash-demo')"
            >
              {{ clashDemoMode ? 'Back to Live Data' : 'Preview Clash Demo' }}
            </button>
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
