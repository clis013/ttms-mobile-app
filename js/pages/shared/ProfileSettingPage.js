import api from "../../services/api.js";
import auth from "../../services/auth.js";

/**
 * ProfileSettingPage.js — FRONTEND VIEW (Options API: Role-Based Profile & Settings)
 * -----------------------------------------------------------------------------
 * Displays the signed-in user's profile card + role-specific summary + settings menu:
 *  - Student : Programme name & Compulsory/Elective/Total course progress pills
 *  - Lecturer: Teaching hour distribution donut chart (via Google Charts API)
 *  - Admin   : Faculty heading + General & Support settings + Logout
 */
export default {
  name: "ProfileSettingPage",
  props: {
    currentRole: {
      type: String,
      default: "Student"
    }
  },
  emits: ["navigate", "logout"],
  data() {
    return {
      // Feedback message for menu options that aren't implemented as pages yet
      noticeMessage: "",
      // Tracks whether Google Charts finished loading (shows SVG fallback if offline)
      chartReady: false,

      // TODO (TEAMMATE): Fallback profile data — replaced via api.getProfile(role, userId)
      profilesByRole: {
        Student: {
          name: "VERA SAM",
          avatar: "assets/avatar-profile.jpg",
          metaLines: [
            "Session: 2026/2027",
            "Semester: 1",
            "Lecture: —",
            "Academic Advisor: Dr. Ahmad Razali"
          ],
          programCode: "SECVH",
          programName: "Bachelor of Computer Science (Graphics and Multimedia Software) with Honours",
          coursesSummary: {
            compulsory: 32,
            elective: 6,
            total: 38
          }
        },
        Lecturer: {
          name: "Dr. Siti Aminah",
          avatar: "assets/avatar-profile.jpg",
          metaLines: [
            "Session: 2026/2027",
            "Semester: 1",
            "Email: siti.aminah@utm.my",
            "Phone No.: +607-553-2410"
          ],
          faculty: "Faculty of Computing",
          avgTeachingHours: 9,
          teachingDistribution: [
            { course: "Programming Technique", hours: 5.2 },
            { course: "Digital Logic", hours: 2.4 },
            { course: "Geometric Modeling", hours: 1.4 }
          ]
        },
        Admin: {
          name: "VERA SAM",
          avatar: "assets/avatar-profile.jpg",
          metaLines: [
            "Department: Academic Office",
            "Staff ID: ADM01",
            "Phone no.: +607-553-2001",
            "Email: vera.admin@utm.my"
          ],
          faculty: "Faculty of Computing"
        }
      },

      generalItems: [
        { id: "language", label: "Language", route: null },
        { id: "calendars", label: "Calendars", route: "timetable" },
        { id: "safety", label: "Safety settings", route: null },
        { id: "settings", label: "Settings", route: null }
      ],

      supportItems: [
        { id: "help", label: "Help Centre", route: null },
        { id: "guides", label: "User Guides", route: null },
        { id: "policies", label: "System Policies", route: null }
      ]
    };
  },
  computed: {
    // Picks the right profile dataset whenever `currentRole` changes (Student/Lecturer/Admin)
    activeProfile() {
      return this.profilesByRole[this.currentRole] || this.profilesByRole.Student;
    }
  },
  watch: {
    currentRole() {
      this.noticeMessage = "";
      this.chartReady = false;
      this.loadProfile();
      this.$nextTick(() => this.drawTeachingChart());
    }
  },
  mounted() {
    this.loadProfile();
    this.$nextTick(() => this.drawTeachingChart());
    this.onResize = () => this.drawTeachingChart();
    window.addEventListener("resize", this.onResize);
  },
  unmounted() {
    if (this.onResize) {
      window.removeEventListener("resize", this.onResize);
    }
  },
  methods: {
    // Loads user profile details from the API service and redraws the chart if Lecturer
    async loadProfile() {
      const session = auth.getSession();
      const userId = this.currentRole === "Lecturer" ? (session.staffNo || session.username) : session.username;
      // CURRENT: Displays demo `profilesByRole` + Google Charts Lecturer teaching donut chart.
      // WHAT TO CHANGE (Nicole): Implement `api.getProfile(role, userId)` in `api.js` using:
      //   - Base user info from `auth.getSession()` (`fullName`, `username`, `staffNo`) + `getActiveSessionSemester()`
      //   - Student : `pelajar_subjek` + `kurikulum_subjek` for Compulsory / Elective / Total counts
      //   - Lecturer: `pensyarah_subjek` + `?entity=stat_lecturers_dayhours` for live teaching donut data
      const remote = await api.getProfile(this.currentRole, userId);
      if (remote) {
        this.profilesByRole[this.currentRole] = remote;
        if (this.currentRole === "Lecturer") {
          this.$nextTick(() => this.drawTeachingChart());
        }
      }
    },

    // Uses Google Charts API (`PieChart` with `pieHole`) to render the Lecturer's
    // average weekly teaching hours breakdown
    drawTeachingChart() {
      const container = this.$refs.chartContainer;
      if (this.currentRole !== "Lecturer" || !container) return;
      if (typeof window.google === "undefined" || !window.google.charts) {
        this.chartReady = false;
        return;
      }

      window.google.charts.load("current", { packages: ["corechart"] });
      window.google.charts.setOnLoadCallback(() => {
        const el = this.$refs.chartContainer;
        if (!el || this.currentRole !== "Lecturer") return;

        const rows = [["Course", "Hours"]];
        this.profilesByRole.Lecturer.teachingDistribution.forEach((item) => {
          rows.push([item.course, item.hours]);
        });

        const data = window.google.visualization.arrayToDataTable(rows);
        const width = el.clientWidth || 300;
        const height = el.clientHeight || 200;
        const options = {
          width,
          height,
          pieHole: 0.48,
          backgroundColor: "transparent",
          legend: "none",
          pieSliceText: "none",
          pieStartAngle: 0,
          slices: {
            0: { color: "#4285F4" },
            1: { color: "#A78BFA" },
            2: { color: "#F6B26B" }
          },
          chartArea: { left: 10, right: 10, top: 10, bottom: 10 },
          tooltip: { text: "percentage" }
        };

        const chart = new window.google.visualization.PieChart(el);
        chart.draw(data, options);
        this.chartReady = true;
      });
    },

    // Navigates to sub-pages like "timetable", or shows a friendly notice if placeholder
    handleMenuClick(item) {
      if (item.route) {
        this.noticeMessage = "";
        this.$emit("navigate", { name: item.route });
        return;
      }
      this.noticeMessage = `${item.label} page is not built yet.`;
    },

    // Shortcut from Student's programme badge to the full Curriculum page
    openCurriculum() {
      this.$emit("navigate", { name: "curriculum" });
    },

    // Tells the root app (app.js) to clear session and return to LoginPage
    logout() {
      this.$emit("logout");
    }
  },
  /*
   * TEMPLATE — HTML OUTPUT:
   * 1. Maroon gradient hero banner + floating profile summary card
   * 2. Role-specific middle section (Student course pills / Lecturer Google Chart / Admin faculty)
   * 3. General & Support settings lists + Sign Out button
   */
  template: `
    <section class="prof-page">
      <div class="prof-hero-band" aria-hidden="true"></div>

      <!-- Profile Summary Card -->
      <article class="prof-card">
        <img
          :src="activeProfile.avatar"
          :alt="activeProfile.name"
          class="prof-avatar"
        />

        <div class="prof-info">
          <h1 class="prof-name">{{ activeProfile.name }}</h1>
          <div class="prof-meta-list">
            <span v-for="(line, idx) in activeProfile.metaLines" :key="idx">
              {{ line }}
            </span>
          </div>
        </div>
      </article>

      <div class="prof-body">
        <!-- STUDENT ONLY: Curriculum + Total Courses -->
        <template v-if="currentRole === 'Student'">
          <section>
            <h2 class="prof-section-heading">Curriculum</h2>
            <button type="button" class="prof-curr-block" @click="openCurriculum">
              <span class="prof-curr-code">{{ activeProfile.programCode }}</span>
              <span class="prof-curr-name">{{ activeProfile.programName }}</span>
            </button>
          </section>

          <section>
            <h2 class="prof-section-heading">Total Courses</h2>
            <div class="prof-courses-box">
              <div class="prof-stat">
                <span class="prof-stat-circle stat-blue">
                  {{ activeProfile.coursesSummary.compulsory }}
                </span>
                <span class="prof-stat-label">Compulsory</span>
              </div>

              <div class="prof-stat">
                <span class="prof-stat-circle stat-orange">
                  {{ activeProfile.coursesSummary.elective }}
                </span>
                <span class="prof-stat-label">Elective</span>
              </div>

              <div class="prof-stat">
                <span class="prof-stat-circle stat-pink">
                  {{ activeProfile.coursesSummary.total }}
                </span>
                <span class="prof-stat-label">Total</span>
              </div>
            </div>
          </section>
        </template>

        <!-- LECTURER ONLY: Faculty + Average Teaching Hour Donut Chart -->
        <template v-else-if="currentRole === 'Lecturer'">
          <h2 class="prof-faculty-heading">{{ activeProfile.faculty }}</h2>

          <section class="prof-chart-section" aria-label="Average teaching hours per week">
            <div class="prof-chart-wrap">
              <div ref="chartContainer" class="prof-chart-canvas"></div>

              <!-- Offline SVG Donut Fallback when Google Charts script isn't loaded -->
              <div v-if="!chartReady" class="prof-chart-fallback" aria-hidden="true">
                <svg viewBox="0 0 260 190" width="250" height="184">
                  <g transform="translate(130, 95)">
                    <circle r="54" fill="none" stroke="#4285F4" stroke-width="34" stroke-dasharray="196.4 339.3" transform="rotate(-90)" />
                    <circle r="54" fill="none" stroke="#A78BFA" stroke-width="34" stroke-dasharray="89.2 339.3" transform="rotate(118.4)" />
                    <circle r="54" fill="none" stroke="#F6B26B" stroke-width="34" stroke-dasharray="53.7 339.3" transform="rotate(213.1)" />
                  </g>
                  <text x="200" y="102" font-size="8" fill="#561928">Programming Technique</text>
                  <text x="200" y="112" font-size="8" fill="#561928">57.9%</text>
                  <text x="12" y="94" font-size="8" fill="#561928">Digital Logic</text>
                  <text x="12" y="104" font-size="8" fill="#561928">26.3%</text>
                  <text x="52" y="18" font-size="8" fill="#561928">Geometric Modeling</text>
                  <text x="72" y="28" font-size="8" fill="#561928">15.8%</text>
                </svg>
              </div>

              <span class="prof-chart-center">{{ activeProfile.avgTeachingHours }}</span>
            </div>

            <p class="prof-chart-caption">Average teaching hour/week</p>
          </section>
        </template>

        <!-- ADMIN ONLY: Faculty of Computing -->
        <template v-else>
          <h2 class="prof-faculty-heading">{{ activeProfile.faculty }}</h2>
        </template>

        <!-- General Settings -->
        <section>
          <h2 class="prof-section-heading">General</h2>
          <div class="prof-menu-list">
            <button
              v-for="item in generalItems"
              :key="item.id"
              type="button"
              class="prof-menu-item"
              @click="handleMenuClick(item)"
            >
              <span>{{ item.label }}</span>
              <svg class="prof-menu-chevron" viewBox="0 0 9 15" fill="none" aria-hidden="true">
                <path d="M1.5 1.5L7.5 7.5L1.5 13.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
              </svg>
            </button>
          </div>
        </section>

        <!-- Support -->
        <section>
          <h2 class="prof-section-heading">Support</h2>
          <div class="prof-menu-list">
            <button
              v-for="item in supportItems"
              :key="item.id"
              type="button"
              class="prof-menu-item"
              @click="handleMenuClick(item)"
            >
              <span>{{ item.label }}</span>
              <svg class="prof-menu-chevron" viewBox="0 0 9 15" fill="none" aria-hidden="true">
                <path d="M1.5 1.5L7.5 7.5L1.5 13.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
              </svg>
            </button>
          </div>
        </section>

        <p v-if="noticeMessage" class="prof-notice">{{ noticeMessage }}</p>

        <button type="button" class="prof-logout-btn" @click="logout">
          Log Out
        </button>
      </div>
    </section>
  `
};
