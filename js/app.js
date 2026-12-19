/**
 * FILE PURPOSE: Root Vue.js Controller & Page Router (Options API + ES Modules).
 * - Imports and registers all page components & bottom navigation on the root Vue app.
 * - Tracks the active route in `data()` (`route.name`), login state, and demo role.
 * - Handles Back button hierarchy and role switching using Vue state.
 */
import auth from "./services/auth.js";
import BottomNav from "./components/BottomNav.js";

import LoginPage from "./pages/shared/LoginPage.js";
import HomePage from "./pages/shared/HomePage.js";
import TimetablePage from "./pages/shared/TimetablePage.js";
import LecturerListPage from "./pages/shared/LecturerListPage.js";
import LecturerDetailPage from "./pages/shared/LecturerDetailPage.js";
import VenueListPage from "./pages/shared/VenueListPage.js";
import StarPage from "./pages/shared/StarPage.js";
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
    "star",
    "analysis",
    "profile"
  ];

  // Role-restricted routes (shared routes are open to all 3 roles)
  const ROLE_ONLY_ROUTES = {
    students: ["Admin"]
  };

  // BACK BUTTON MAP: Defines which page each inner page returns to when pressing "<"
  const PARENT_ROUTE = {
    announcement: "home",
    timetable: "home",
    curriculum: "home",
    "curriculum-sections": "curriculum",
    "curriculum-section-detail": "curriculum-sections",
    lecturers: "home",
    "lecturer-detail": "lecturers",
    students: "home",
    venues: "home",
    events: "home",
    more: "home"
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
      StarPage,
      AnalysisPage,
      ProfileSettingPage,
      StudentListPage
    },

    data() {
      const initialSession = auth.getSession();
      const isAuthenticated = Boolean(initialSession.authenticated);
      const currentRole = initialSession.role || "Student";

      return {
        isAuthenticated,
        currentRole,
        demoRoles: DEMO_ROLES,
        roleMenuOpen: false,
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
    },

    unmounted() {
      if (this.onBackdropWheel && typeof window.removeEventListener === "function") {
        window.removeEventListener("wheel", this.onBackdropWheel);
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
        if (!isAllowedRoute(this.route.name, nextRole)) {
          this.navigate({ name: "home" });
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
        this.navigate({ name: "home" });
      },

      // Called when ProfileSettingPage emits "logout" -> clears session and returns to Login
      handleLogout() {
        this.isAuthenticated = false;
        this.roleMenuOpen = false;
        auth.clearSession();
        this.navigate({ name: "login" });
      }
    }
  });

  vueApp.mount("#app");
