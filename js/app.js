/*Root Vue.js Controller & Page Router (Options API + ES Modules).
Imports and registers all page components & bottom navigation on the root Vue app.
Tracks the active route in `data()` (`route.name`), login state, and demo role.
Handles Back button and role switching using Vue state.
*/
//import authentication, api fetching and clash detection service
import auth from "./services/auth.js";
import api from "./services/api.js";
import clashDetector from "./services/clashDetector.js";
import BottomNav from "./components/BottomNav.js";        //import bottom navigation bar

//import page components
import LoginPage from "./pages/shared/LoginPage.js";
import HomePage from "./pages/shared/HomePage.js";
import TimetablePage from "./pages/shared/TimetablePage.js";
import LecturerListPage from "./pages/shared/LecturerListPage.js";
import LecturerDetailPage from "./pages/shared/LecturerDetailPage.js";
import VenueListPage from "./pages/shared/VenueListPage.js";
import AnalysisPage from "./pages/shared/AnalysisPage.js";
import StudentListPage from "./pages/admin/StudentListPage.js";

//role labels for the floating button
const DEMO_ROLES = ["Student", "Lecturer", "Admin"];
const ROLE_CODES = {
  Student: "STU",
  Lecturer: "LEC",
  Admin: "ADM"
};

//valid routes name
const VALID_ROUTES = [
  "login",
  "home",
  "timetable",
  "lecturers",
  "lecturer-detail",
  "students",
  "venues",
  "analysis"
];

//Role-restricted routes (student page is accessible by Admin and Lecturer)
const ROLE_ONLY_ROUTES = {
  students: ["Admin", "Lecturer"]
};

//back button mapping, which page the inner pages return back to when pressing "<"
const PARENT_ROUTE = {
  timetable: "home",
  lecturers: "home",
  "lecturer-detail": "lecturers",
  students: "home",
  venues: "home"
};

function isAllowedRoute(routeName, role) {  //check if the route is allowed for the current role
  const allowed = ROLE_ONLY_ROUTES[routeName];
  return !allowed || allowed.includes(role);
}

const vueApp = Vue.createApp({  //create vue application
  // Register all page components to be used in index.html
  components: {
    BottomNav,
    LoginPage,
    HomePage,
    TimetablePage,
    LecturerListPage,
    LecturerDetailPage,
    VenueListPage,
    AnalysisPage,
    StudentListPage
  },

  data() {
    const initialSession = auth.getSession(); //retrieve precious saved session information
    const isAuthenticated = Boolean(initialSession.authenticated);  //check if the user is logged in
    const currentRole = initialSession.role || "Student"; //student as default role if there is no role

    //check if the current role is admin or student or lecturer to decide retrieve which saved clash detection report
    const initialUserId = currentRole === "Admin"
      ? "faculty"
      : (currentRole === "Lecturer" ? (initialSession.staffNo || initialSession.username) : initialSession.username);
    const savedClashReport = isAuthenticated  //retrieve the previous saved clash reports
      ? clashDetector.getSavedReport(currentRole, initialUserId, "", "")
      : null;

    return { //return the vue state to index.html
      isAuthenticated,                              //track login status
      currentRole,                                  //track active user role
      demoRoles: DEMO_ROLES,
      roleMenuOpen: false,                          //control floating role menu
      profileModalOpen: false,                      //control header profile modal
      profileData: null,                            //loaded profile details for modal
      clashReport: savedClashReport,                //store clash detection results
      clashLoading: false,                          //track if scanning is in progress
      clashError: "",                               //stores error message
      clashDemoMode: false,                         //control demo mode
      clashPollTimer: null,
      clashUpdateTimer: null,
      route: {                                      //track the current page
        name: isAuthenticated ? "home" : "login",
        params: {}
      }
    };
  },

  computed: { //calculate the value based on reactive data above
    //check if current page has a parent route, then back button should appear in index.html
    canGoBack() {
      return Boolean(PARENT_ROUTE[this.route.name]);
    },

    //convert the current role into shortform 
    roleShortCode() {
      return ROLE_CODES[this.currentRole] || "STU";
    },

    //normalized profile data displayed inside the header Profile Modal
    activeProfileModal() {
      const session = auth.getSession();
      const avatarByRole = {
        Student: "assets/avatar-1.svg",
        Lecturer: "assets/avatar-2.svg",
        Admin: "assets/avatar-3.svg"
      };
      const loaded = this.profileData;
      const name = (loaded && loaded.name) || session.fullName || session.username || this.currentRole;
      const avatar = (loaded && loaded.avatar) || avatarByRole[this.currentRole] || "assets/avatar-1.svg";

      const rows = [];
      if (loaded && Array.isArray(loaded.metaLines)) {
        loaded.metaLines.forEach((line) => {
          const idx = String(line).indexOf(":");
          if (idx > 0) {
            rows.push({
              label: line.slice(0, idx).trim(),
              value: line.slice(idx + 1).trim()
            });
          } else if (line) {
            rows.push({ label: "Year", value: line });
          }
        });
      } else {
        const idLabel = this.currentRole === "Student" ? "Matric ID" : "Staff ID";
        const idVal = this.currentRole === "Lecturer"
          ? (session.staffNo || session.username || "-")
          : (session.username || "-");
        rows.push({ label: idLabel, value: idVal });
      }

      if (this.currentRole === "Student" && loaded && loaded.programCode) {
        rows.push({
          label: "Programme",
          value: loaded.programName ? `${loaded.programCode} — ${loaded.programName}` : loaded.programCode
        });
      } else if (this.currentRole !== "Student") {
        rows.push({
          label: "Faculty",
          value: (loaded && loaded.faculty) || "Faculty of Computing"
        });
      }

      return { name, avatar, rows };
    }
  },

  mounted() {
    this.onBackdropWheel = (e) => { //handle scrolling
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

    //listen for timetable/venue data updates so clash detection re-runs automatically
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

    //initial clash detection, when user has an active session when the application opens
    if (this.isAuthenticated) {
      this.runClashScan(false);
    }

    //periodic check TTMS data (every 5 min) for updated schedules or venues
    if (typeof window.setInterval === "function") {
      this.clashPollTimer = window.setInterval(() => {
        if (this.isAuthenticated && !this.clashLoading && !this.clashDemoMode) {
          this.runClashScan(true);
        }
      }, 5 * 60 * 1000);
    }
  },

  unmounted() { //clean the background processes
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
    //changes the current screen in Vue state
    navigate(target) {  //switch between pages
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

    goBack() {  //back navigation
      if (
        this.route.name === "timetable" &&
        this.currentRole === "Admin" &&
        this.$refs.timetablePage &&
        this.$refs.timetablePage.selectedAdminCurriculum
      ) {
        this.$refs.timetablePage.backToCurriculumSelect();
        return;
      }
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

    //open top-right header profile modal and load live user profile & active session
    async openProfileModal() {
      this.roleMenuOpen = false;
      this.profileModalOpen = true;
      const session = auth.getSession();
      const userId = this.currentRole === "Lecturer" ? (session.staffNo || session.username) : session.username;
      try {
        const remote = await api.getProfile(this.currentRole, userId);
        if (remote) {
          this.profileData = remote;
        }
      } catch (err) {
        console.warn("[ProfileModal] Failed to load profile:", err);
      }
    },

    closeProfileModal() {
      this.profileModalOpen = false;
    },

    //switches active role using the floating button
    switchRole(nextRole) {
      this.currentRole = nextRole;
      this.roleMenuOpen = false;
      this.profileData = null;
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

    //toggle preview of generated clashing TTMS schedules for all 3 roles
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
      this.navigate({ name: "home" });
      this.runClashScan(true);
    },

    // Called when ProfileSettingPage emits "logout" -> clears session and returns to Login
    handleLogout() {
      this.isAuthenticated = false;
      this.roleMenuOpen = false;
      this.profileModalOpen = false;
      this.profileData = null;
      this.clashReport = null;
      this.clashLoading = false;
      this.clashError = "";
      this.clashDemoMode = false;
      clashDetector.clearCache();
      auth.clearSession();
      this.navigate({ name: "login" });
    }
  }
});

vueApp.mount("#app");
