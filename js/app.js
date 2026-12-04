/**
 * FILE PURPOSE: Root Vue.js Controller & Page Router (Options API).
 * - Registers all page components & bottom navigation on the root Vue app.
 * - Tracks the active route in `data()` (`route.name`), login state, and demo role.
 * - Handles Back button hierarchy, URL hash syncing (#/home, #/timetable), and role switching.
 */
(function () {
  const auth = window.TTMS.services.auth;
  const sharedPages = window.TTMS.pages.shared;
  const adminPages = window.TTMS.pages.admin;
  const studentPages = window.TTMS.pages.student;
  const BottomNav = window.TTMS.components.BottomNav;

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
    "announcement",
    "timetable",
    "curriculum",
    "curriculum-sections",
    "curriculum-section-detail",
    "lecturers",
    "lecturer-detail",
    "students",
    "venues",
    "events",
    "more",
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

  // Reads the browser URL hash (#/home, #/venues...) and guards login & role access
  function parseHash(isAuthenticated, role) {
    const raw = window.location.hash.replace(/^#\/?/, "");
    const name = raw.split("?")[0];
    if (!isAuthenticated) {
      return "login";
    }
    if (!name || name === "login") {
      return "home";
    }
    if (!VALID_ROUTES.includes(name) || !isAllowedRoute(name, role)) {
      return "home";
    }
    return name;
  }

  const vueApp = Vue.createApp({
    // Register all page components for use as kebab-case tags in index.html
    components: {
      BottomNav,
      // Shared & role-adaptive pages (js/pages/shared/)
      LoginPage: sharedPages.LoginPage,
      HomePage: sharedPages.HomePage,
      AnnouncementPage: sharedPages.AnnouncementPage,
      TimetablePage: sharedPages.TimetablePage,
      CurriculumPage: sharedPages.CurriculumPage,
      CurriculumSectionListPage: sharedPages.CurriculumSectionListPage,
      LecturerListPage: sharedPages.LecturerListPage,
      LecturerDetailPage: sharedPages.LecturerDetailPage,
      VenueListPage: sharedPages.VenueListPage,
      EventsPage: sharedPages.EventsPage,
      MoreDemoPage: sharedPages.MoreDemoPage,
      StarPage: sharedPages.StarPage,
      AnalysisPage: sharedPages.AnalysisPage,
      ProfileSettingPage: sharedPages.ProfileSettingPage,
      // Student-only pages (js/pages/student/)
      CurriculumSectionDetailPage: studentPages.CurriculumSectionDetailPage,
      // Admin-only pages (js/pages/admin/)
      StudentListPage: adminPages.StudentListPage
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
          name: parseHash(isAuthenticated, currentRole),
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

    methods: {
      // Changes the current screen and updates the URL hash
      navigate(target) {
        this.roleMenuOpen = false;
        const requested = VALID_ROUTES.includes(target.name) ? target.name : "home";
        let nextName = !this.isAuthenticated && requested !== "login" ? "login" : requested;
        if (nextName !== "login" && !isAllowedRoute(nextName, this.currentRole)) {
          nextName = "home";
        }
        this.route = { name: nextName, params: target.params || {} };
        const nextHash = `#/${nextName}`;
        if (window.location.hash !== nextHash) {
          window.location.hash = nextHash;
        }
      },

      goBack() {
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
      },

      onHashChange() {
        const nextName = parseHash(this.isAuthenticated, this.currentRole);
        if (this.route.name !== nextName) {
          this.route = { name: nextName, params: this.route.params };
        }
      }
    },

    mounted() {
      window.addEventListener("hashchange", this.onHashChange);
    },

    unmounted() {
      window.removeEventListener("hashchange", this.onHashChange);
    }
  });

  vueApp.mount("#app");
})();
