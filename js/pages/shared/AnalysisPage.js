import api from "../../services/api.js";
import auth from "../../services/auth.js";

/**
 * AnalysisPage.js — FRONTEND VIEW (Options API: Timetable, Workload & Clash Analysis)
 * -----------------------------------------------------------------------------
 * Role-specific inner tabs:
 *   - Student  : Personal Workload | Clash
 *   - Lecturer : Personal Workload | Clash
 *   - Admin    : Student | Course | Lecturer | Clash
 * Uses Google Charts API (`corechart`) with clean CSS/SVG fallbacks when offline.
 * Strictly counts Monday-Friday school schedule for workload calculations.
 */
export default {
  name: "AnalysisPage",
  props: {
    currentRole: {
      type: String,
      default: "Student"
    },
    routeParams: {
      type: Object,
      default: () => ({})
    }
  },
  data() {
    return {
      activeTab: "workload",
      chartReady: false,
      secondaryChartReady: false,
      expandedClashId: null,
      adminClashType: "student",
      adminClashMenuOpen: false,
      adminClashOptions: [
        { value: "student", label: "Student & Time" },
        { value: "lecturer", label: "Lecturer & Time" },
        { value: "venue", label: "Space & Time" }
      ],

      // US015: Personal Timetable & Workload Analysis (Student / Lecturer)
      selectedAnalysisDay: "Mon",
      showAssignedSectionsDetail: false,
      personalWorkload: null,
      personalLoading: false,
      personalError: "",

      // US018: Admin Student Density live data, loading/error state, day filter & tapped slot
      adminDensityDay: "ALL",
      selectedDensitySlotKey: null,
      studentDensity: null,
      densityLoading: false,
      densityError: "",

      // US017: Admin Course Enrollment sort & expanded course
      adminCourseSort: "desc",
      expandedCourseCode: null,

      // US016: Admin Faculty-wide Lecturer Workload live data, charts, filters, pagination & expanded lecturer
      adminLecturerSearch: "",
      adminLecturerFilter: "all",
      adminLecturerRangeFilter: "",
      adminLecturerDeptFilter: "",
      adminLecturerSort: "highest",
      adminLecturerPage: 1,
      adminLecturerPageSize: 10,
      expandedLecturerId: null,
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

      studentClashes: [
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
      ],

      lecturerClashes: [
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
      ],

      adminData: {
        totalCourses: 42,
        lowEnrollCount: 3,
        highDemandCount: 5,
        courses: [
          { code: "SECJ1013", name: "Programming Technique I", sections: 8, students: 296, status: "High Demand" },
          { code: "SECI1013", name: "Discrete Structure", sections: 7, students: 264, status: "High Demand" },
          { code: "SECV3104", name: "Application Development", sections: 4, students: 148, status: "Normal" },
          { code: "SECV4213", name: "Virtual Reality", sections: 2, students: 24, status: "Low (<15/sec)" },
          { code: "MCSE1013", name: "Digital Business Domain", sections: 1, students: 11, status: "Low (<15/sec)" }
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
      if (this.currentRole === "Lecturer") return this.lecturerClashes;
      if (this.currentRole === "Admin") {
        if (this.adminClashType === "lecturer") return this.adminLecturerClashes;
        if (this.adminClashType === "venue") return this.adminVenueClashes;
        return this.adminStudentClashes;
      }
      return this.studentClashes;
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

    selectedDayDetail() {
      const wl = this.activePersonalWorkload;
      if (!wl || !Array.isArray(wl.dailyHours) || !wl.dailyHours.length) return null;
      return wl.dailyHours.find((d) => d.day === this.selectedAnalysisDay) || wl.dailyHours[0];
    },

    personalDailyBars() {
      const wl = this.activePersonalWorkload;
      if (!wl || !Array.isArray(wl.dailyHours)) return [];
      const max = Math.max(...wl.dailyHours.map((d) => d.hours), 1);
      return wl.dailyHours.map((d) => {
        let color = "#0077A8";
        let tag = "Normal";
        if (d.hours === 0) {
          color = d.isLightest ? "#2EB8AC" : "#CBD5E1";
          tag = d.isLightest ? "Lightest" : "Free";
        } else if (d.isBusiest) {
          color = "#D97706";
          tag = "Busiest";
        } else if (d.isLightest) {
          color = "#2EB8AC";
          tag = "Lightest";
        }
        return {
          key: d.day,
          label: d.day,
          value: d.hours,
          pct: d.hours > 0 ? Math.round((d.hours / max) * 100) : 0,
          color,
          tag,
          isBusiest: d.isBusiest,
          isLightest: d.isLightest
        };
      });
    },

    // CSS SVG ring fallback gradient for Donut charts (when offline)
    personalDonutStyle() {
      const list = (this.activePersonalWorkload && this.activePersonalWorkload.courseBreakdown) || [];
      return this.buildConicGradientStyle(
        list.map((c) => ({ value: c.hours, color: c.color }))
      );
    },

    adminLecturerDonutSegments() {
      const s = this.lecturerWorkloadSummary || {};
      return [
        { label: "Balanced (1-14h)", value: Number(s.balancedCount || 0), color: "#0077A8" },
        { label: "Overloaded (>14h)", value: Number(s.overloadedCount || 0), color: "#D97706" },
        { label: "Unassigned (0 sec)", value: Number(s.inactiveCount || 0), color: "#94A3B8" }
      ];
    },

    adminLecturerDonutStyle() {
      return this.buildConicGradientStyle(this.adminLecturerDonutSegments);
    },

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

    adminLecturerDeptBars() {
      const map = {};
      this.adminLecturerWorkload.forEach((lec) => {
        if (!lec.isActive) return;
        const dept = String(lec.department || "FSKSM").trim() || "FSKSM";
        if (!map[dept]) {
          map[dept] = { dept, totalHours: 0, count: 0 };
        }
        map[dept].totalHours += Number(lec.weeklyHours) || 0;
        map[dept].count += 1;
      });
      const list = Object.values(map)
        .map((item) => ({
          key: item.dept,
          label: item.dept,
          count: item.count,
          value: Number((item.totalHours / item.count).toFixed(1))
        }))
        .sort((a, b) => b.value - a.value);
      const max = Math.max(...list.map((d) => d.value), 1);
      return list.map((d) => ({
        ...d,
        pct: d.value > 0 ? Math.round((d.value / max) * 100) : 0,
        color: this.adminLecturerDeptFilter === d.key ? "#001540" : "#0077A8"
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
        if (this.adminLecturerDeptFilter && String(lec.department || "FSKSM").trim() !== this.adminLecturerDeptFilter) {
          return false;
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

    topLecturerChartBars() {
      const list = this.filteredAdminLecturers.slice(0, 7);
      const max = Math.max(...list.map((l) => l.weeklyHours), 1);
      return list.map((l) => {
        const shortName = l.name
          .replace(/^(PROF\.?|ASSOC\.?\s*PROF\.?|DR\.?|TS\.?|IR\.?|PM\.?)\s+/i, "")
          .split(" ")
          .slice(0, 2)
          .join(" ");
        const color = !l.isActive ? "#94A3B8" : l.workloadCategory === "Overloaded" ? "#D97706" : "#0077A8";
        return {
          id: l.id,
          label: shortName.slice(0, 14),
          fullName: l.name,
          value: l.weeklyHours,
          pct: l.weeklyHours > 0 ? Math.round((l.weeklyHours / max) * 100) : 0,
          color
        };
      });
    },

    sortedAdminCourses() {
      const list = [...(this.adminData.courses || [])];
      list.sort((a, b) =>
        this.adminCourseSort === "asc" ? a.students - b.students : b.students - a.students
      );
      return list;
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

    fallbackBars() {
      if (this.currentRole !== "Admin" && this.activeTab === "workload") {
        return this.personalDailyBars;
      }
      if (this.currentRole === "Admin" && this.activeTab === "student") {
        const slots = this.activeDensity.slots;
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
      if (this.currentRole === "Admin" && this.activeTab === "course") {
        const max = Math.max(...this.adminData.courses.map((c) => c.students), 1);
        return this.adminData.courses.map((c) => ({
          label: c.code.slice(0, 8),
          value: c.students,
          pct: Math.round((c.students / max) * 100),
          color: c.status.includes("Low") ? "#FEB254" : "#0077A8"
        }));
      }
      return [];
    },

    chartTitle() {
      if (this.currentRole === "Student" && this.activeTab === "workload") return "Weekly Class Hours";
      if (this.currentRole === "Lecturer" && this.activeTab === "workload") return "Weekly Teaching Hours";
      if (this.currentRole === "Admin" && this.activeTab === "student") {
        return this.adminDensityDay === "ALL"
          ? "Weekly Students by Hour"
          : `Students on Campus (${this.adminDensityDay})`;
      }
      if (this.currentRole === "Admin" && this.activeTab === "lecturer") return "Workload Status Distribution";
      if (this.currentRole === "Admin" && this.activeTab === "course") return "Course Enrollment";
      return "";
    }
  },
  watch: {
    routeParams: {
      immediate: true,
      handler(params) {
        if (params && params.tab === "clash") {
          this.activeTab = "clash";
        }
      }
    },
    currentRole() {
      this.activeTab = this.tabs[0].id;
      this.chartReady = false;
      this.secondaryChartReady = false;
      this.showAssignedSectionsDetail = false;
      this.loadAnalysisData();
      this.$nextTick(() => this.drawAllCharts());
    },
    activeTab(newTab) {
      this.chartReady = false;
      this.secondaryChartReady = false;
      if (this.currentRole === "Admin" && newTab === "student" && !this.studentDensity && !this.densityLoading) {
        this.loadStudentDensity();
      }
      if (this.currentRole === "Admin" && newTab === "lecturer" && !this.lecturerWorkloadLoading) {
        this.loadFacultyLecturerWorkload();
      }
      this.$nextTick(() => this.drawAllCharts());
    },
    adminDensityDay() {
      this.filterDensityByDay();
    },
    adminLecturerSearch() {
      this.adminLecturerPage = 1;
    },
    adminLecturerFilter() {
      this.adminLecturerPage = 1;
    },
    adminLecturerRangeFilter() {
      this.adminLecturerPage = 1;
      this.$nextTick(() => this.drawActiveChart());
    },
    adminLecturerDeptFilter() {
      this.adminLecturerPage = 1;
      this.$nextTick(() => this.drawSecondaryChart());
    },
    adminLecturerSort() {
      this.adminLecturerPage = 1;
    }
  },
  mounted() {
    this.activeTab = this.tabs[0].id;
    this.loadAnalysisData();
    this.$nextTick(() => this.drawAllCharts());
    this.onResize = () => this.drawAllCharts();
    window.addEventListener("resize", this.onResize);
  },
  unmounted() {
    if (this.onResize) {
      window.removeEventListener("resize", this.onResize);
    }
  },
  methods: {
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

    ensureGoogleChartsLoaded() {
      if (typeof window.google === "undefined" || !window.google.charts) {
        return Promise.resolve(false);
      }
      if (!window._ttmsGoogleChartsPromise) {
        window._ttmsGoogleChartsPromise = new Promise((resolve) => {
          window.google.charts.load("current", { packages: ["corechart"] });
          window.google.charts.setOnLoadCallback(() => resolve(true));
        });
      }
      return window._ttmsGoogleChartsPromise;
    },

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

    selectPersonalDay(dayLabel) {
      this.selectedAnalysisDay = dayLabel;
    },

    filterDensityByDay() {
      this.selectedDensitySlotKey = null;
      this.chartReady = false;
      this.$nextTick(() => this.drawAllCharts());
    },

    toggleDensitySlot(slotKey) {
      this.selectedDensitySlotKey = this.selectedDensitySlotKey === slotKey ? null : slotKey;
    },

    async loadPersonalWorkload() {
      this.personalLoading = true;
      this.personalError = "";
      this.chartReady = false;
      this.secondaryChartReady = false;

      try {
        const result = await api.getPersonalWorkloadAnalysis(this.currentRole);
        this.personalWorkload = result;
        this.syncSelectedAnalysisDay();
      } catch (err) {
        this.personalWorkload = null;
        this.personalError = "Unable to load workload analysis at the moment, please try again later";
      } finally {
        this.personalLoading = false;
        this.$nextTick(() => this.drawAllCharts());
      }
    },

    syncSelectedAnalysisDay() {
      const wl = this.activePersonalWorkload;
      if (!wl || !Array.isArray(wl.dailyHours) || !wl.dailyHours.length) return;
      const current = wl.dailyHours.find((d) => d.day === this.selectedAnalysisDay);
      if (current && current.hours > 0) return;
      const firstActive = wl.dailyHours.find((d) => d.hours > 0);
      this.selectedAnalysisDay = firstActive ? firstActive.day : wl.dailyHours[0].day;
    },

    async loadFacultyLecturerWorkload(forceRefresh = false) {
      this.lecturerWorkloadLoading = true;
      this.lecturerWorkloadError = "";
      this.chartReady = false;
      this.secondaryChartReady = false;

      try {
        const result = await api.getFacultyLecturerWorkload({ forceRefresh });
        if (result && Array.isArray(result.lecturers)) {
          this.adminLecturerWorkload = result.lecturers;
          this.lecturerWorkloadSummary = result.summary;
        }
      } catch (err) {
        this.lecturerWorkloadError = "Failed to retrieve lecturer workload data, please try again later";
      } finally {
        this.lecturerWorkloadLoading = false;
        this.$nextTick(() => this.drawAllCharts());
      }
    },

    async loadStudentDensity(forceRefresh = false) {
      this.densityLoading = true;
      this.densityError = "";
      this.chartReady = false;
      try {
        const result = await api.getStudentDensityAnalysis({ forceRefresh });
        this.studentDensity = result;
        this.selectedDensitySlotKey = null;
        this.$nextTick(() => this.drawAllCharts());
      } catch (err) {
        console.log("[US018] Failed to load student density:", err);
        this.studentDensity = null;
        this.densityError = "Unable to generate student density analysis, please try again later";
      } finally {
        this.densityLoading = false;
      }
    },

    async loadAnalysisData() {
      if (this.currentRole === "Admin") {
        if (this.activeTab === "lecturer") {
          await this.loadFacultyLecturerWorkload();
        } else {
          await this.loadStudentDensity();
        }
        return;
      }
      await this.loadPersonalWorkload();
    },

    drawAllCharts() {
      this.drawActiveChart();
      this.drawSecondaryChart();
    },

    async drawActiveChart() {
      const el = this.$refs.chartBox;
      if (!el || this.activeTab === "clash") return;

      if (this.currentRole !== "Admin" && this.activeTab === "workload") {
        if (this.personalLoading || this.personalError || !this.activePersonalWorkload.hasClasses) {
          this.chartReady = false;
          return;
        }
      }
      if (this.currentRole === "Admin" && this.activeTab === "student") {
        if (this.densityLoading || this.densityError || !this.activeDensity.hasClasses) {
          this.chartReady = false;
          return;
        }
      }
      if (this.currentRole === "Admin" && this.activeTab === "lecturer") {
        if (this.lecturerWorkloadLoading || this.lecturerWorkloadError || !this.adminLecturerWorkload.length) {
          this.chartReady = false;
          return;
        }
      }

      const loaded = await this.ensureGoogleChartsLoaded();
      if (!loaded) {
        this.chartReady = false;
        return;
      }

      const container = this.$refs.chartBox;
      if (!container || this.activeTab === "clash") return;

      const width = container.clientWidth || 280;
      const height = container.clientHeight || 164;

      // US016 Admin Lecturer Workload Range Histogram (Column Chart)
      if (this.currentRole === "Admin" && this.activeTab === "lecturer") {
        const bars = this.adminLecturerHistogramBars;
        if (!bars.length) {
          this.chartReady = false;
          return;
        }
        const rows = [["Range", "Lecturers", { role: "style" }]];
        bars.forEach((b) => rows.push([b.label, b.value, b.color]));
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
        chart.draw(data, {
          width,
          height,
          backgroundColor: "transparent",
          legend: { position: "none" },
          chartArea: { left: 34, right: 10, top: 12, bottom: 26 },
          hAxis: {
            textStyle: { color: "#004763", fontSize: 10 },
            slantedText: false
          },
          vAxis: {
            minValue: 0,
            textStyle: { color: "#004763", fontSize: 10 },
            gridlines: { color: "#E2EEF6" }
          }
        });
        this.chartReady = true;
        return;
      }

      const bars = this.fallbackBars;
      if (!bars.length) {
        this.chartReady = false;
        return;
      }

      const rows = [["Label", "Hours", { role: "style" }]];
      bars.forEach((b) => rows.push([b.label, b.value, b.color]));
      const data = window.google.visualization.arrayToDataTable(rows);
      const chart = new window.google.visualization.ColumnChart(container);

      const baseOptions = {
        width,
        height,
        backgroundColor: "transparent",
        legend: { position: "none" },
        chartArea: { left: 34, right: 10, top: 12, bottom: 26 },
        hAxis: {
          textStyle: { color: "#004763", fontSize: 10 },
          slantedText: false
        },
        vAxis: {
          minValue: 0,
          textStyle: { color: "#004763", fontSize: 10 },
          gridlines: { color: "#E2EEF6" }
        }
      };

      if (this.currentRole !== "Admin" && this.activeTab === "workload") {
        window.google.visualization.events.addListener(chart, "select", () => {
          const selection = chart.getSelection();
          if (selection && selection.length && selection[0].row !== null) {
            const picked = bars[selection[0].row];
            if (picked && picked.key) {
              this.selectPersonalDay(picked.key);
            }
          }
        });
      } else if (this.currentRole === "Admin" && this.activeTab === "student") {
        window.google.visualization.events.addListener(chart, "select", () => {
          const selection = chart.getSelection();
          if (selection && selection.length && selection[0].row !== null) {
            const picked = bars[selection[0].row];
            if (picked && picked.key) {
              this.toggleDensitySlot(picked.key);
            }
          }
        });
        baseOptions.chartArea = { left: 38, right: 8, top: 12, bottom: 28 };
        baseOptions.hAxis = { textStyle: { color: "#004763", fontSize: 9 }, slantedText: false };
      }

      chart.draw(data, baseOptions);
      this.chartReady = true;
    },

    async drawSecondaryChart() {
      const el = this.$refs.secondaryChartBox;
      if (!el || this.activeTab === "clash") return;

      const loaded = await this.ensureGoogleChartsLoaded();
      if (!loaded) {
        this.secondaryChartReady = false;
        return;
      }

      const container = this.$refs.secondaryChartBox;
      if (!container) return;

      const width = container.clientWidth || 280;
      const height = container.clientHeight || 164;

      // US015 Personal Course Distribution Donut Chart
      if (this.currentRole !== "Admin" && this.activeTab === "workload") {
        const list = (this.activePersonalWorkload && this.activePersonalWorkload.courseBreakdown) || [];
        if (!list.length) {
          this.secondaryChartReady = false;
          return;
        }
        const rows = [["Course", "Hours"]];
        const slices = {};
        list.forEach((c, idx) => {
          rows.push([c.code, c.hours]);
          slices[idx] = { color: c.color };
        });
        const data = window.google.visualization.arrayToDataTable(rows);
        const chart = new window.google.visualization.PieChart(container);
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
        // Append "h" to numeric slice labels (e.g. "4" -> "4h")
        const labels = container.querySelectorAll("svg text");
        for (let i = 0; i < labels.length; i++) {
          const t = (labels[i].textContent || "").trim();
          if (/^\d+(\.\d+)?$/.test(t)) {
            labels[i].textContent = `${t}h`;
          }
        }
        this.secondaryChartReady = true;
        return;
      }

      // US016 Admin Average Teaching Hours by Department (Horizontal Bar Chart)
      if (this.currentRole === "Admin" && this.activeTab === "lecturer") {
        const bars = this.adminLecturerDeptBars;
        if (!bars.length) {
          this.secondaryChartReady = false;
          return;
        }
        const rows = [["Department", "Avg Hours", { role: "style" }]];
        bars.forEach((b) => rows.push([b.label, b.value, b.color]));
        const data = window.google.visualization.arrayToDataTable(rows);
        const chart = new window.google.visualization.BarChart(container);
        window.google.visualization.events.addListener(chart, "select", () => {
          const selection = chart.getSelection();
          if (selection && selection.length && selection[0].row !== null) {
            const picked = bars[selection[0].row];
            if (picked && picked.key) {
              this.adminLecturerDeptFilter = this.adminLecturerDeptFilter === picked.key ? "" : picked.key;
            }
          }
        });
        chart.draw(data, {
          width,
          height,
          backgroundColor: "transparent",
          legend: { position: "none" },
          chartArea: { left: 56, right: 18, top: 8, bottom: 22 },
          hAxis: {
            minValue: 0,
            textStyle: { color: "#004763", fontSize: 10 },
            gridlines: { color: "#E2EEF6" }
          },
          vAxis: {
            textStyle: { color: "#001540", fontSize: 10 }
          }
        });
        this.secondaryChartReady = true;
      }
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

          <div v-if="personalLoading" class="ana-empty-box">
            Loading personal workload analysis...
          </div>

          <div v-else-if="personalError" class="density-error-box">
            <p class="density-error-text">{{ personalError }}</p>
            <button type="button" class="density-retry-btn" @click="loadPersonalWorkload">
              Try Again
            </button>
          </div>

          <div v-else-if="!activePersonalWorkload.hasClasses" class="ana-empty-box">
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
                  <span class="wl-sections-hint">Tap to {{ showAssignedSectionsDetail ? 'hide' : 'view' }} course & section details</span>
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
                      <div class="ana-bar-fill" :style="{ height: bar.pct + '%', backgroundColor: bar.color }"></div>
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
        <template v-else-if="currentRole === 'Admin' && activeTab === 'student'">
          <div class="ana-clash-header">
            <div>
              <h2 class="ana-section-title">Student Density</h2>
              <p v-if="studentDensity && !densityLoading && !densityError" class="density-subtitle">
                {{ studentDensity.sesi }} Sem {{ studentDensity.semester }} · {{ studentDensity.totalStudentRecords }} students
              </p>
            </div>
            <select v-model="adminDensityDay" class="login-input login-select density-day-select" aria-label="Filter density by day">
              <option value="ALL">All Week</option>
              <option value="Mon">Monday</option>
              <option value="Tue">Tuesday</option>
              <option value="Wed">Wednesday</option>
              <option value="Thu">Thursday</option>
              <option value="Fri">Friday</option>
              <option value="Sat">Saturday</option>
              <option value="Sun">Sunday</option>
            </select>
          </div>

          <div v-if="densityLoading" class="ana-empty-box">
            Loading student density analysis...
          </div>

          <div v-else-if="densityError" class="density-error-box">
            <p class="density-error-text">{{ densityError }}</p>
            <button type="button" class="density-retry-btn" @click="loadStudentDensity(true)">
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
            <div class="ana-empty-box">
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

            <div v-if="adminDensityDay === 'ALL' && studentDensity && studentDensity.densityByDay" class="density-day-pills">
              <button
                v-for="d in studentDensity.densityByDay"
                :key="d.day"
                type="button"
                class="density-day-pill"
                :class="{ empty: !d.hasClasses }"
                @click="adminDensityDay = d.day"
              >
                <span class="density-pill-day">{{ d.day }}</span>
                <span class="density-pill-val">{{ d.students }}</span>
              </button>
            </div>

            <div class="ana-chart-panel">
              <div class="density-chart-head">
                <h2 class="ana-section-title">{{ chartTitle }}</h2>
                <span class="density-chart-hint">Tap bar or slot</span>
              </div>
              <div class="ana-chart-wrap">
                <div ref="chartBox" :key="currentRole + '-' + activeTab + '-' + adminDensityDay" class="ana-chart-canvas"></div>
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

            <div class="ana-rows">
              <div
                v-for="h in activeDensity.slots"
                :key="h.key"
                class="ana-row ana-clash-clickable density-slot-card"
                :class="{ active: selectedDensitySlotKey === h.key }"
                @click="toggleDensitySlot(h.key)"
              >
                <div class="density-slot-head">
                  <div class="ana-row-stack">
                    <span class="ana-row-title">{{ h.time24 }} ({{ h.label }})</span>
                    <span class="density-slot-sub">{{ h.classCount }} active {{ h.classCount === 1 ? 'class' : 'classes' }}</span>
                  </div>
                  <div class="density-slot-right">
                    <span class="ana-row-meta">
                      {{ h.students }} {{ adminDensityDay === 'ALL' ? 'total' : 'students' }}
                    </span>
                    <svg class="ana-clash-chevron" :class="{ open: selectedDensitySlotKey === h.key }" viewBox="0 0 12 8" fill="none" aria-hidden="true">
                      <path d="M1.5 1.5L6 6L10.5 1.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
                    </svg>
                  </div>
                </div>

                <div v-if="selectedDensitySlotKey === h.key" class="density-slot-detail" @click.stop>
                  <div v-if="adminDensityDay === 'ALL' && h.dayBreakdown && h.dayBreakdown.length" class="density-breakdown-row">
                    <span v-for="b in h.dayBreakdown" :key="b.day" class="density-breakdown-chip">
                      {{ b.day }}: {{ b.students }}
                    </span>
                  </div>

                  <p class="density-detail-total">
                    {{ adminDensityDay === 'ALL' ? 'Total Weekly Attendance' : 'Total Active Students' }}: {{ h.students }}
                  </p>

                  <div v-if="h.classes && h.classes.length" class="density-class-list">
                    <div v-for="cls in h.classes" :key="cls.subsec" class="density-class-item">
                      <span class="density-class-name">
                        {{ cls.code }}<span v-if="cls.section"> (Sec {{ cls.section }})</span>
                      </span>
                      <span class="density-class-count">{{ cls.students }}</span>
                    </div>
                  </div>
                  <p v-else class="ana-clash-meta density-no-class-text">
                    No active classes during this time slot.
                  </p>
                </div>
              </div>
            </div>
          </template>
        </template>

        <!-- ==================== ADMIN: COURSE POPULARITY (US017) ==================== -->
        <template v-else-if="currentRole === 'Admin' && activeTab === 'course'">
          <div class="ana-clash-header">
            <h2 class="ana-section-title">Course Enrollment</h2>
            <button
              type="button"
              class="lec-filter-pill"
              @click="adminCourseSort = (adminCourseSort === 'desc' ? 'asc' : 'desc')"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="width: calc(14 * var(--u)); height: calc(14 * var(--u));" aria-hidden="true">
                <path v-if="adminCourseSort === 'desc'" d="M12 5v14M5 12l7 7 7-7" />
                <path v-else d="M12 19V5M5 12l7-7 7 7" />
              </svg>
              <span>{{ adminCourseSort === 'desc' ? 'Highest First' : 'Lowest First' }}</span>
            </button>
          </div>

          <div class="ana-rows">
            <div
              v-for="c in sortedAdminCourses"
              :key="c.code"
              class="ana-row ana-clash-clickable"
              style="flex-direction: column; align-items: stretch; gap: calc(6 * var(--u));"
              @click="expandedCourseCode = (expandedCourseCode === c.code ? null : c.code)"
            >
              <div style="display: flex; justify-content: space-between; align-items: center;">
                <span class="ana-row-title">{{ c.code }} {{ c.name }}</span>
                <span class="ana-row-meta">{{ c.students }} students ({{ c.sections }} sec)</span>
              </div>
              <div v-if="expandedCourseCode === c.code" class="ana-clash-meta">
                Sec 01: {{ Math.ceil(c.students / c.sections) }}/{{ Math.ceil(c.students / c.sections) + 5 }},
                Sec 02: {{ Math.floor(c.students / c.sections) }}/{{ Math.floor(c.students / c.sections) + 5 }}
              </div>
            </div>
          </div>
        </template>

        <!-- ==================== ADMIN: LECTURER WORKLOAD (US016) ==================== -->
        <template v-else-if="currentRole === 'Admin' && activeTab === 'lecturer'">
          <div class="ana-clash-header">
            <h2 class="ana-section-title">Faculty Lecturer Workload</h2>
          </div>

          <div v-if="lecturerWorkloadLoading" class="ana-empty-box">
            Loading faculty lecturer workload...
          </div>

          <div v-else-if="lecturerWorkloadError" class="density-error-box">
            <p class="density-error-text">{{ lecturerWorkloadError }}</p>
            <button type="button" class="density-retry-btn" @click="loadFacultyLecturerWorkload(true)">
              Try Again
            </button>
          </div>

          <template v-else>
            <!-- Summary KPI: Only Avg Active Weekly Load -->
            <div class="ana-metric-box">
              <span class="ana-metric-val">{{ lecturerWorkloadSummary.avgWeeklyHours }}h</span>
              <span class="ana-metric-label">Avg Active Weekly Load</span>
            </div>

            <!-- Graph 1: Workload Range Histogram (Tappable to filter) -->
            <div class="ana-chart-panel">
              <div class="density-chart-head">
                <h3 class="ana-section-title">Lecturers by Weekly Hours</h3>
                <span class="density-chart-hint">Tap bar to filter</span>
              </div>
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
                      <div class="ana-bar-fill" :style="{ height: bar.pct + '%', backgroundColor: bar.color }"></div>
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

            <!-- Search, Filter Pills & Sort Controls (US016 Alt Flows 1 & 2) -->
            <div class="lec-search-wrap">
              <input
                v-model="adminLecturerSearch"
                type="search"
                class="lec-search-input"
                placeholder="Search lecturer name or ID ..."
                aria-label="Search lecturer workload"
              />
            </div>

            <div class="wl-filter-bar">
              <div class="wl-filter-pills">
                <button
                  type="button"
                  class="wl-filter-pill"
                  :class="{ active: adminLecturerFilter === 'all' }"
                  @click="adminLecturerFilter = 'all'"
                >
                  All ({{ lecturerWorkloadSummary.totalLecturers }})
                </button>
                <button
                  type="button"
                  class="wl-filter-pill"
                  :class="{ active: adminLecturerFilter === 'active' }"
                  @click="adminLecturerFilter = 'active'"
                >
                  Active ({{ lecturerWorkloadSummary.activeCount }})
                </button>
                <button
                  type="button"
                  class="wl-filter-pill"
                  :class="{ active: adminLecturerFilter === 'inactive' }"
                  @click="adminLecturerFilter = 'inactive'"
                >
                  Unassigned ({{ lecturerWorkloadSummary.inactiveCount }})
                </button>
              </div>

              <select v-model="adminLecturerSort" class="login-input login-select wl-sort-select" aria-label="Sort lecturer workload">
                <option value="highest">Highest Teaching Hours</option>
                <option value="lowest">Lowest Teaching Hours</option>
                <option value="consecutive">Most Consecutive Hours</option>
              </select>
            </div>

            <!-- Lecturer Workload List (Paginated 10 per page) -->
            <div v-if="!filteredAdminLecturers.length" class="ana-empty-box">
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
                      <span class="density-slot-sub">
                        {{ lec.sectionsCount }} sections · {{ lec.coursesCount }} courses · {{ lec.consecutiveHours }}h max consecutive
                      </span>
                    </div>
                    <div class="wl-lec-badges">
                      <span class="ven-status-tag" :class="lec.isActive ? (lec.workloadCategory === 'Overloaded' ? 'tag-used' : 'tag-available') : 'tag-past'">
                        {{ lec.isActive ? lec.weeklyHours + ' hrs/wk' : 'Unassigned' }}
                      </span>
                    </div>
                  </div>

                  <!-- Compact 5-day sparkline dots (Mon - Fri) -->
                  <div class="wl-spark-row">
                    <div v-for="d in lec.dailyHours" :key="lec.id + '-sp-' + d.day" class="wl-spark-item">
                      <div class="wl-spark-track">
                        <div
                          class="wl-spark-fill"
                          :style="{
                            height: d.hours > 0 ? Math.min(100, d.hours * 22) + '%' : '0%',
                            backgroundColor: lec.workloadCategory === 'Overloaded' ? '#D97706' : '#0077A8'
                          }"
                        ></div>
                      </div>
                      <span class="wl-spark-lbl">{{ d.day.charAt(0) }}</span>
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

                      <div v-if="lec.assignedCourses && lec.assignedCourses.length" class="density-class-list">
                        <div v-for="c in lec.assignedCourses" :key="c.code" class="density-class-item">
                          <div class="wl-lec-course-info">
                            <span class="density-class-name">{{ c.code }} {{ c.name }}</span>
                            <span class="density-slot-sub">Sec {{ c.sections.join(', ') }}</span>
                          </div>
                          <span class="density-class-count">{{ c.hours }}h</span>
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

          <div v-if="activeClashes.length" class="ana-clash-list">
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
                  <p class="ana-clash-solution">{{ item.solution }}</p>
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
                  <div class="ana-clash-chips">
                    <span
                      v-for="(sec, idx) in item.proposedSections"
                      :key="'prop-' + idx"
                      class="ana-sec-chip"
                      :class="sec.status === 'changed' ? 'chip-changed' : 'chip-normal'"
                    >
                      {{ sec.code }}
                    </span>
                  </div>
                </div>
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
