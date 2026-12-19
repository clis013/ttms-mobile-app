/**
 * FILE PURPOSE: Root Vue.js Controller & Page Router (Options API + ES Modules).
 * - Imports and registers all page components & bottom navigation on the root Vue app.
 * - Tracks the active route in `data()` (`route.name`), login state, and demo role.
 * - Handles Back button hierarchy and role switching using Vue state.
 */
import auth from "./services/auth.js";
import api from "./services/api.js";
import clashDetector from "./services/clashDetector.js";
import BottomNav from "./components/BottomNav.js";

import LoginPage from "./pages/shared/LoginPage.js";
import HomePage from "./pages/shared/HomePage.js";
import TimetablePage from "./pages/shared/TimetablePage.js";
import LecturerListPage from "./pages/shared/LecturerListPage.js";
import LecturerDetailPage from "./pages/shared/LecturerDetailPage.js";
import VenueListPage from "./pages/shared/VenueListPage.js";
import AnalysisPage from "./pages/shared/AnalysisPage.js";
import ProfileSettingPage from "./pages/shared/ProfileSettingPage.js";
import StudentListPage from "./pages/admin/StudentListPage.js";

  // Short labels shown inside the floating role-switcher circle button
  const DEMO_ROLES = ["Student", "Lecturer", "Admin"];
  const ROLE_CODES = {
    Student: "STU",
    Lecturer: "LEC",
    Admin: "ADM"
  };

  // Valid route names recognized by our hash router
  const VALID_ROUTES = [
    "login",
    "home",
    "timetable",
    "lecturers",
    "lecturer-detail",
    "students",
    "venues",
    "analysis",
    "profile"
  ];

  // Role-restricted routes (shared routes are open to all 3 roles)
  const ROLE_ONLY_ROUTES = {
    students: ["Admin"]
  };

  // BACK BUTTON MAP: Defines which page each inner page returns to when pressing "<"
  const PARENT_ROUTE = {
    lecturers: "home",
    "lecturer-detail": "lecturers",
    students: "home",
    venues: "home"
  };

  function isAllowedRoute(routeName, role) {
    const allowed = ROLE_ONLY_ROUTES[routeName];
    return !allowed || allowed.includes(role);
  }

  const vueApp = Vue.createApp({
    // Register all page components for use as kebab-case tags in index.html
    components: {
      BottomNav,
      LoginPage,
      HomePage,
      TimetablePage,
      LecturerListPage,
      LecturerDetailPage,
      VenueListPage,
      AnalysisPage,
      ProfileSettingPage,
      StudentListPage
    },

    data() {
      const initialSession = auth.getSession();
      const isAuthenticated = Boolean(initialSession.authenticated);
      const currentRole = initialSession.role || "Student";
      const initialUserId = currentRole === "Admin"
        ? "faculty"
        : (currentRole === "Lecturer" ? (initialSession.staffNo || initialSession.username) : initialSession.username);
      const savedClashReport = isAuthenticated
        ? clashDetector.getSavedReport(currentRole, initialUserId, "", "")
        : null;

      return {
        isAuthenticated,
        currentRole,
        demoRoles: DEMO_ROLES,
        roleMenuOpen: false,
        clashReport: savedClashReport,
        clashLoading: false,
        clashError: "",
        clashDemoMode: false,
        clashPollTimer: null,
        clashUpdateTimer: null,
        lecturerWorkloadData: null,
        lecturerWorkloadLoading: false,
        lecturerWorkloadError: "",
        route: {
          name: isAuthenticated ? "home" : "login",
          params: {}
        }
      };
    },

    computed: {
      // Shows the "<" back button in the top header only when the current page has a parent route
      canGoBack() {
        return Boolean(PARENT_ROUTE[this.route.name]);
      },

      // Short 3-letter badge text displayed inside the floating role-switcher circle
      roleShortCode() {
        return ROLE_CODES[this.currentRole] || "STU";
      }
    },

    mounted() {
      this.onBackdropWheel = (e) => {
        if (e.target === document.body || e.target === document.documentElement) {
          const scroller = document.querySelector(".page-content");
          if (scroller) {
            scroller.scrollTop += e.deltaY;
          }
        }
      };
      if (typeof window.addEventListener === "function") {
        window.addEventListener("wheel", this.onBackdropWheel, { passive: true });
      }

      // Listen for timetable/venue data updates so clash detection re-runs automatically
      this.onTtmsDataUpdated = () => {
        if (!this.isAuthenticated || this.clashLoading || this.clashDemoMode) return;
        if (this.clashUpdateTimer) {
          window.clearTimeout(this.clashUpdateTimer);
        }
        this.clashUpdateTimer = window.setTimeout(() => {
          this.clashUpdateTimer = null;
          if (this.isAuthenticated && !this.clashLoading && !this.clashDemoMode) {
            this.runClashScan(false);
          }
        }, 800);
      };
      api.onDataUpdated(this.onTtmsDataUpdated);

      // Proactively detect clashes in advance when app opens with an active session
      if (this.isAuthenticated) {
        this.runClashScan(false);
      }

      // Periodically re-check TTMS data (every 5 min) for updated schedules or venues
      if (typeof window.setInterval === "function") {
        this.clashPollTimer = window.setInterval(() => {
          if (this.isAuthenticated && !this.clashLoading && !this.clashDemoMode) {
            this.runClashScan(true);
          }
        }, 5 * 60 * 1000);
      }
    },

    unmounted() {
      if (this.onBackdropWheel && typeof window.removeEventListener === "function") {
        window.removeEventListener("wheel", this.onBackdropWheel);
      }
      if (this.onTtmsDataUpdated) {
        api.offDataUpdated(this.onTtmsDataUpdated);
      }
      if (this.clashPollTimer && typeof window.clearInterval === "function") {
        window.clearInterval(this.clashPollTimer);
        this.clashPollTimer = null;
      }
      if (this.clashUpdateTimer && typeof window.clearTimeout === "function") {
        window.clearTimeout(this.clashUpdateTimer);
        this.clashUpdateTimer = null;
      }
    },

    methods: {
      // Changes the current screen in Vue state
      navigate(target) {
        this.roleMenuOpen = false;
        const requested = VALID_ROUTES.includes(target.name) ? target.name : "home";
        let nextName = !this.isAuthenticated && requested !== "login" ? "login" : requested;
        if (nextName !== "login" && !isAllowedRoute(nextName, this.currentRole)) {
          nextName = "home";
        }
        this.route = { name: nextName, params: target.params || {} };
        this.$nextTick(() => {
          const scroller = typeof document !== "undefined" && document.querySelector(".page-content");
          if (scroller) scroller.scrollTop = 0;
          if (typeof window.scrollTo === "function") window.scrollTo(0, 0);
        });
      },

      goBack() {
        if (
          this.route.name === "venues" &&
          this.$refs.venueListPage &&
          this.$refs.venueListPage.selectedVenue
        ) {
          this.$refs.venueListPage.closeVenueSchedule();
          return;
        }
        if (
          this.route.name === "students" &&
          this.$refs.studentListPage &&
          this.$refs.studentListPage.selectedStudent
        ) {
          this.$refs.studentListPage.closeStudentTimetable();
          return;
        }
        if (
          this.route.name === "curriculum" &&
          this.$refs.curriculumPage &&
          this.$refs.curriculumPage.requiresCurriculumSelect &&
          this.$refs.curriculumPage.selectedCurriculum
        ) {
          this.$refs.curriculumPage.backToCurriculumSelect();
          return;
        }
        const parent = PARENT_ROUTE[this.route.name] || "home";
        this.navigate({ name: parent, params: this.route.params });
      },

      // Demo helper: switches active role immediately via the bottom-right floating circle button
      switchRole(nextRole) {
        this.currentRole = nextRole;
        this.roleMenuOpen = false;
        const session = auth.getSession();
        auth.setSession({
          ...session,
          authenticated: this.isAuthenticated,
          role: nextRole
        });
        if (this.clashDemoMode) {
          this.clashReport = clashDetector.runDemoDetection(nextRole);
          this.clashError = "";
        } else {
          const nextUserId = nextRole === "Admin"
            ? "faculty"
            : (nextRole === "Lecturer" ? (session.staffNo || session.username) : session.username);
          this.clashReport = clashDetector.getSavedReport(nextRole, nextUserId, "", "");
          this.clashError = "";
          if (this.isAuthenticated) {
            this.runClashScan(false);
          }
        }
        if (!isAllowedRoute(this.route.name, nextRole)) {
          this.navigate({ name: "home" });
        }
      },

      // Toggle preview of generated clashing TTMS schedules for all 3 roles
      toggleClashDemo() {
        const nextMode = !this.clashDemoMode;
        this.clashError = "";
        if (nextMode) {
          try {
            const demoReport = clashDetector.runDemoDetection(this.currentRole);
            this.clashDemoMode = true;
            this.clashLoading = false;
            this.clashReport = demoReport;
          } catch (err) {
            console.error("[ClashDetector] Failed to generate demo clashes:", err);
            this.clashDemoMode = false;
            this.clashError = "Failed to load demo clash preview.";
          }
        } else {
          this.clashDemoMode = false;
          const session = auth.getSession();
          const role = this.currentRole || session.role || "Student";
          const userId = role === "Admin"
            ? "faculty"
            : (role === "Lecturer" ? (session.staffNo || session.username) : session.username);
          this.clashReport = clashDetector.getSavedReport(role, userId, "", "");
          this.runClashScan(false);
        }
      },

      // Proactively detects timetable & venue clashes in the background before user views Clash tab
      async runClashScan(forceRefresh = false) {
        if (!this.isAuthenticated || this.clashDemoMode) return;
        const session = auth.getSession();
        const role = this.currentRole || session.role || "Student";
        const userId = role === "Admin"
          ? "faculty"
          : (role === "Lecturer" ? (session.staffNo || session.username) : session.username);

        // Immediately display previously saved report while checking for updates
        const cached = clashDetector.getSavedReport(role, userId, "", "");
        if (cached && (!this.clashReport || this.clashReport.role !== role)) {
          this.clashReport = cached;
        }

        this.clashLoading = true;
        if (!this.clashReport || this.clashReport.role !== role) {
          this.clashError = "";
        }
        try {
          const report = await clashDetector.runDetection(role, { forceRefresh });
          // Ignore stale result if the user switched roles or logged out while scanning
          if (this.isAuthenticated && this.currentRole === role) {
            this.clashReport = report;
            this.clashError = "";
          }
        } catch (err) {
          console.warn("[ClashDetector] Background scan failed:", err);
          if (this.isAuthenticated && this.currentRole === role) {
            this.clashError = (err && err.message) || "Fail to connect to the data service. Please try again later.";
          }
        } finally {
          this.clashLoading = false;
        }
      },

      // Shared Faculty-Wide Lecturer Workload calculation (used by AnalysisPage & Lecturer Workload modal)
      async loadLecturerWorkload(forceRefresh = false) {
        if (this.lecturerWorkloadLoading) return;
        if (!forceRefresh && this.lecturerWorkloadData && Array.isArray(this.lecturerWorkloadData.lecturers)) {
          return;
        }
        this.lecturerWorkloadLoading = true;
        this.lecturerWorkloadError = "";
        try {
          const result = await api.getFacultyLecturerWorkload({ forceRefresh });
          if (result && Array.isArray(result.lecturers)) {
            this.lecturerWorkloadData = result;
          }
        } catch (err) {
          this.lecturerWorkloadError = "Failed to retrieve lecturer workload data, please try again later";
        } finally {
          this.lecturerWorkloadLoading = false;
        }
      },

      // Called when LoginPage emits "login-success" -> saves full TTMS session (including adminSessionId) and opens Home
      handleLoginSuccess(payload) {
        this.isAuthenticated = true;
        this.currentRole = payload.role || "Student";
        auth.setSession({
          authenticated: true,
          role: this.currentRole,
          username: payload.username || "",
          fullName: payload.fullName || "",
          staffNo: payload.staffNo || "",
          sessionId: payload.sessionId || "",
          adminSessionId: payload.adminSessionId || ""
        });
        this.clashReport = null;
        this.clashError = "";
        this.clashDemoMode = false;
        this.lecturerWorkloadData = null;
        this.lecturerWorkloadLoading = false;
        this.lecturerWorkloadError = "";
        this.navigate({ name: "home" });
        this.runClashScan(true);
      },

      // Called when ProfileSettingPage emits "logout" -> clears session and returns to Login
      handleLogout() {
        this.isAuthenticated = false;
        this.roleMenuOpen = false;
        this.clashReport = null;
        this.clashLoading = false;
        this.clashError = "";
        this.clashDemoMode = false;
        this.lecturerWorkloadData = null;
        this.lecturerWorkloadLoading = false;
        this.lecturerWorkloadError = "";
        clashDetector.clearCache();
        auth.clearSession();
        this.navigate({ name: "login" });
      }
    }
  });

  vueApp.mount("#app");
