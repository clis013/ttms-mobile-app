/**
 * HomePage.js — FRONTEND VIEW (Options API: Role-Based Dashboard / Home Screen)
 * -----------------------------------------------------------------------------
 * Displays:
 *  1. Announcement Carousel (clickable banner leading to AnnouncementPage)
 *  2. Quick Action Grid (buttons change based on Student/Lecturer vs Admin)
 *  3. Right/Bottom Panel:
 *     - Student & Lecturer: Upcoming Schedule cards for today
 *     - Admin: Attention/Alert list (clashes, unassigned sections, full capacity)
 */
window.TTMS.pages.shared.HomePage = {
  name: "HomePage",
  props: {
    currentRole: {
      type: String,
      default: "Student"
    }
  },
  emits: ["navigate"],
  data() {
    return {
      // Index of the currently visible slide in the announcement banner carousel
      activeSlide: 0,

      // TODO (TEAMMATE): Fallback sample data — replaced via api.getAnnouncements() in loadHomeData()
      announcements: [
        {
          id: "ann-1",
          image: "assets/announcement-banner.png",
          badge: "SEMESTER I, 2026/2027",
          headline: "Important Dates for Course Registration",
          subtext: "Full-Time Bachelor's Degree Programme",
          caption: "Course Registration is open now !"
        },
        {
          id: "ann-2",
          image: null,
          badge: "ACADEMIC NOTICE",
          headline: "Final Examination Slip Available",
          subtext: "Check your exam timetable and venue before week 15",
          caption: "View updated examination schedule now"
        }
      ],

      // TODO (TEAMMATE): Fallback sample schedules — replaced via api.getTimetable() in loadHomeData()
      studentSchedules: [
        {
          id: "sch-1",
          startTime: "8:00",
          endTime: "8:50",
          course: "SECI1013 Discrete Structure",
          section: "Section 05",
          venue: "N28 BK2"
        },
        {
          id: "sch-2",
          startTime: "9:00",
          endTime: "9:50",
          course: "SECJ1043 Programming Technique",
          section: "Section 02",
          venue: "N28a BT2"
        },
        {
          id: "sch-3",
          startTime: "9:00",
          endTime: "9:50",
          course: "SECJ1043 Programming Technique",
          section: "Section 02",
          venue: "N28a BT2"
        },
        {
          id: "sch-4",
          startTime: "9:00",
          endTime: "9:50",
          course: "SECJ1043 Programming Technique",
          section: "Section 02",
          venue: "N28a BT2"
        },
        {
          id: "sch-5",
          startTime: "14:00",
          endTime: "14:50",
          course: "SECR1013 Digital Logic",
          section: "Section 03",
          venue: "N28 DK1"
        },
        {
          id: "sch-6",
          startTime: "15:00",
          endTime: "15:50",
          course: "SECP1513 Technology & Information System",
          section: "Section 01",
          venue: "N28 BK4"
        }
      ],

      lecturerSchedules: [
        {
          id: "lec-sch-1",
          startTime: "8:00",
          endTime: "9:50",
          course: "SECV3104 Application Development",
          section: "Section 01",
          venue: "N28 DK2"
        },
        {
          id: "lec-sch-2",
          startTime: "10:00",
          endTime: "11:50",
          course: "SECI1013 Discrete Structure",
          section: "Section 05",
          venue: "N28 BK3"
        },
        {
          id: "lec-sch-3",
          startTime: "14:00",
          endTime: "15:50",
          course: "SECV3213 Computer Graphics",
          section: "Section 02",
          venue: "N28a BT1"
        },
        {
          id: "lec-sch-4",
          startTime: "16:00",
          endTime: "16:50",
          course: "SECV2113 Human Computer Interaction",
          section: "Section 03",
          venue: "Hyflex Room"
        }
      ],

      // TODO (TEAMMATE): Fallback Admin alerts — replaced via api.getAdminAlerts() in loadHomeData()
      adminAlerts: [
        {
          id: "alt-1",
          tag: "CLASH",
          level: "urgent",
          title: "Time Clash: SECI1013 Sec 02 & SECR1013 Sec 01",
          detail: "SECVH Year 1",
          meta: "Tue 10:00 – 12:00",
          route: "timetable"
        },
        {
          id: "alt-2",
          tag: "NO LEC",
          level: "warn",
          title: "Unassigned Lecturer: SECV3213 Section 03",
          detail: "SECVH Year 3",
          meta: "Needs Advisor Action",
          route: "curriculum"
        },
        {
          id: "alt-3",
          tag: "ROOM",
          level: "urgent",
          title: "Venue Double-Booked: N28 BK3",
          detail: "SECJH / SECVH",
          meta: "Wed 08:00 – 10:00",
          route: "venues"
        },
        {
          id: "alt-4",
          tag: "FULL",
          level: "warn",
          title: "Section Capacity Reached: SECJ2013 Sec 01",
          detail: "40 / 40 Students",
          meta: "Review Quota",
          route: "curriculum"
        }
      ]
    };
  },
  computed: {
    quickButtons() {
      if (this.currentRole === "Admin") {
        return [
          { id: "whats-new", label: "What's new", route: "announcement", icon: "megaphone" },
          { id: "timetable", label: "Timetable", route: "timetable", icon: "timetable" },
          { id: "curriculum", label: "Curriculum", route: "curriculum", icon: "curriculum" },
          { id: "clash", label: "Clash", route: null, icon: "clash" },
          { id: "lecturers", label: "Lecturers", route: "lecturers", icon: "lecturers" },
          { id: "students", label: "Students", route: "students", icon: "students" },
          { id: "venues", label: "Venues", route: "venues", icon: "venues" },
          { id: "events", label: "Events", route: "events", icon: "events" }
        ];
      }

      return [
        { id: "whats-new", label: "What's new", route: "announcement", icon: "megaphone" },
        { id: "timetable", label: "Timetable", route: "timetable", icon: "timetable" },
        { id: "curriculum", label: "Curriculum", route: "curriculum", icon: "curriculum" },
        { id: "clash", label: "Clash", route: null, icon: "clash" },
        { id: "lecturers", label: "Lecturers", route: "lecturers", icon: "lecturers" },
        { id: "venues", label: "Venues", route: "venues", icon: "venues" },
        { id: "events", label: "Events", route: "events", icon: "events" },
        { id: "more", label: "More", route: "more", icon: "more" }
      ];
    },

    // Currently visible announcement object
    currentAnnouncement() {
      return this.announcements[this.activeSlide];
    },

    // Chooses Lecturer or Student upcoming classes (Admin sees alerts instead)
    activeSchedules() {
      return this.currentRole === "Lecturer" ? this.lecturerSchedules : this.studentSchedules;
    }
  },
  watch: {
    // Reload dashboard data whenever the demo role switcher changes
    currentRole: "loadHomeData"
  },
  mounted() {
    this.loadHomeData();
  },
  methods: {
    // Loads announcements, Admin alerts, and today's class schedule from api.js
    async loadHomeData() {
      const api = window.TTMS.services.api;
      const session = window.TTMS.services.auth.getSession();

      // CURRENT: Calls `api.getAnnouncements()`, `api.getAdminAlerts()`, and `api.getTimetable()`,
      //          falling back to sample arrays while `api.js` stubs return `null`.
      // WHAT TO CHANGE:
      //   - SinQi: Implement `api.getTimetable()` (using `pelajar_subjek` / `pensyarah_subjek` + `jadual_subjek`)
      //            and filter/sort by today's `hari` so Upcoming Schedule shows today's real classes.
      //   - Vera : Implement `api.getAdminAlerts()` (calculate Venue/Lecturer/Cohort clashes across TTMS)
      //            and wire the "Clash" quick button (`route: "analysis"`) to jump to Clash Detection.
      //   - Team : Implement `api.getAnnouncements()` using `api.localDbUrl` (TTMS has no announcement API).
      const userId = this.currentRole === "Lecturer" ? (session.staffNo || session.username) : session.username;
      const [remoteAnn, remoteAlerts, remoteSchedule] = await Promise.all([
        api.getAnnouncements(),
        this.currentRole === "Admin" ? api.getAdminAlerts() : Promise.resolve(null),
        this.currentRole !== "Admin" ? api.getTimetable(this.currentRole, userId) : Promise.resolve(null)
      ]);
      if (remoteAnn) this.announcements = remoteAnn;
      if (remoteAlerts) this.adminAlerts = remoteAlerts;
      if (remoteSchedule) {
        // Map weekly timetable slots -> today's upcoming card shape: { id, startTime, endTime, course, section, venue }
        const mapped = remoteSchedule.map((item) => ({
          id: item.id,
          startTime: `${item.startHour}:00`,
          endTime: `${item.startHour + item.durationHours - 1}:50`,
          course: item.title,
          section: item.section,
          venue: item.venue
        }));
        if (this.currentRole === "Lecturer") this.lecturerSchedules = mapped;
        else this.studentSchedules = mapped;
      }
    },

    // Carousel navigation + quick-button page navigation helpers
    prevSlide() {
      this.activeSlide = (this.activeSlide - 1 + this.announcements.length) % this.announcements.length;
    },

    nextSlide() {
      this.activeSlide = (this.activeSlide + 1) % this.announcements.length;
    },

    go(route) {
      if (!route) return;
      this.$emit("navigate", { name: route });
    }
  },
  /*
   * TEMPLATE — HTML OUTPUT:
   * Left/top column renders the Announcement carousel + Quick Action buttons;
   * right/bottom column renders Today's Upcoming Schedule (Student/Lecturer) or
   * the Attention Alert List (Admin).
   */
  template: `
    <div class="home-layout">
      <!-- Primary Section: Announcement + Quick Actions -->
      <div class="home-primary-col">
        <!-- Announcement Section -->
        <section aria-labelledby="home-announcement-heading">
          <h2 id="home-announcement-heading" class="home-section-title">Announcement</h2>

          <article class="announcement-card">
            <div
              class="announcement-banner"
              role="button"
              tabindex="0"
              @click="go('announcement')"
              @keydown.enter.prevent="go('announcement')"
            >
              <template v-if="currentAnnouncement.image">
                <img
                  :src="currentAnnouncement.image"
                  :alt="currentAnnouncement.caption"
                  class="announcement-banner-img"
                />
                <div class="announcement-banner-scrim"></div>
              </template>

              <div v-else class="announcement-banner-fallback">
                <span class="announcement-badge">{{ currentAnnouncement.badge }}</span>
                <h3 class="announcement-headline">{{ currentAnnouncement.headline }}</h3>
                <p class="announcement-subtext">{{ currentAnnouncement.subtext }}</p>
              </div>

              <button
                type="button"
                class="announcement-arrow arrow-prev"
                aria-label="Previous announcement"
                @click.stop="prevSlide"
              >
                <svg viewBox="29 183 10 20" fill="none" aria-hidden="true">
                  <path d="M36.7832 200.616L31.5332 192.866L36.7832 185.116" stroke="white" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />
                </svg>
              </button>

              <button
                type="button"
                class="announcement-arrow arrow-next"
                aria-label="Next announcement"
                @click.stop="nextSlide"
              >
                <svg viewBox="363 183 10 20" fill="none" aria-hidden="true">
                  <path d="M365.217 200.616L370.467 192.866L365.217 185.116" stroke="white" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />
                </svg>
              </button>
            </div>

            <button
              type="button"
              class="announcement-caption"
              @click="go('announcement')"
            >
              {{ currentAnnouncement.caption }}
            </button>
          </article>
        </section>

        <!-- Quick Buttons Section -->
        <section aria-label="Quick Actions">
          <div class="quick-grid">
            <button
              v-for="btn in quickButtons"
              :key="btn.id"
              type="button"
              class="quick-btn"
              :class="{ 'quick-inactive': !btn.route }"
              :aria-disabled="!btn.route ? 'true' : null"
              @click="go(btn.route)"
            >
              <span class="quick-tile" aria-hidden="true">
                <!-- What's new (Megaphone) -->
                <svg v-if="btn.icon === 'megaphone'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1z" />
                  <path d="M11 8.5l7-3v13l-7-3" />
                  <path d="M19.5 9.5a3 3 0 0 1 0 5" />
                </svg>

                <!-- Timetable (Calendar + Clock) -->
                <svg v-else-if="btn.icon === 'timetable'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                  <rect x="3" y="4" width="15" height="14" rx="2" />
                  <path d="M7 2v4M14 2v4M3 9h15" />
                  <circle cx="17" cy="17" r="4.5" fill="#A41015" />
                  <path d="M17 15v2.2l1.5 1" />
                </svg>

                <!-- Curriculum (Open Book) -->
                <svg v-else-if="btn.icon === 'curriculum'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M2 5.5A2.5 2.5 0 0 1 4.5 3H11v17H4.5A2.5 2.5 0 0 0 2 22V5.5z" />
                  <path d="M22 5.5A2.5 2.5 0 0 0 19.5 3H13v17h6.5a2.5 2.5 0 0 1 2.5 2V5.5z" />
                </svg>

                <!-- Clash (Conflict / Alert) -->
                <svg v-else-if="btn.icon === 'clash'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M10.3 3.9L2.2 18a2 2 0 0 0 1.7 3h16.2a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" />
                  <path d="M12 9v4.5M12 17h.01" />
                </svg>

                <!-- Lecturers (Person + Board) -->
                <svg v-else-if="btn.icon === 'lecturers'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                  <circle cx="9" cy="7.5" r="3.2" />
                  <path d="M3.5 19.5c0-3.1 2.4-5 5.5-5s5.5 1.9 5.5 5" />
                  <rect x="14.5" y="5" width="7" height="8" rx="1.2" />
                  <path d="M16.5 8.5h3M16.5 10.8h2" />
                </svg>

                <!-- Students (Graduation Cap + Group) -->
                <svg v-else-if="btn.icon === 'students'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M2 9l10-4.5L22 9l-10 4.5L2 9z" />
                  <path d="M6 11v5c0 1.8 2.7 3.2 6 3.2s6-1.4 6-3.2v-5" />
                  <path d="M21 10v5" />
                </svg>

                <!-- Venues (Map Pin) -->
                <svg v-else-if="btn.icon === 'venues'" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M12 2.5a6.8 6.8 0 0 0-6.8 6.8c0 5.1 6.8 12.2 6.8 12.2s6.8-7.1 6.8-12.2A6.8 6.8 0 0 0 12 2.5zm0 9.4a2.6 2.6 0 1 1 0-5.2 2.6 2.6 0 0 1 0 5.2z" />
                </svg>

                <!-- Events (Calendar Star) -->
                <svg v-else-if="btn.icon === 'events'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                  <rect x="3" y="4" width="18" height="17" rx="2.5" />
                  <path d="M8 2v4M16 2v4M3 9h18" />
                  <polygon points="12 11.8 13.1 14.1 15.6 14.5 13.8 16.2 14.2 18.7 12 17.5 9.8 18.7 10.2 16.2 8.4 14.5 10.9 14.1 12 11.8" />
                </svg>

                <!-- More (4-square grid) -->
                <svg v-else viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                  <rect x="4" y="4" width="6.5" height="6.5" rx="1.5" />
                  <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" />
                  <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" />
                  <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5" />
                </svg>
              </span>

              <span class="quick-label">{{ btn.label }}</span>
            </button>
          </div>
        </section>
      </div>

      <!-- Admin: Attention & Alerts List -->
      <section v-if="currentRole === 'Admin'" aria-labelledby="home-alerts-heading">
        <h2 id="home-alerts-heading" class="home-section-title schedule-heading">Attention &amp; Alerts</h2>

        <div v-if="adminAlerts.length" class="schedule-list">
          <article
            v-for="alert in adminAlerts"
            :key="alert.id"
            class="schedule-card alert-card"
            role="button"
            tabindex="0"
            @click="go(alert.route)"
            @keydown.enter.prevent="go(alert.route)"
          >
            <div class="alert-badge-col" :class="'alert-' + alert.level">
              <span class="alert-tag-text">{{ alert.tag }}</span>
            </div>

            <div class="schedule-details">
              <h3 class="schedule-course">{{ alert.title }}</h3>
              <div class="schedule-meta">
                <span class="schedule-meta-item">{{ alert.detail }}</span>
                <span class="schedule-meta-item">{{ alert.meta }}</span>
              </div>
            </div>
          </article>
        </div>

        <div v-else class="empty-state-box">
          No timetable clashes or unassigned sections detected.
        </div>
      </section>

      <!-- Student / Lecturer: Upcoming Schedule Section -->
      <section v-else aria-labelledby="home-schedule-heading">
        <h2 id="home-schedule-heading" class="home-section-title schedule-heading">
          {{ currentRole === 'Lecturer' ? 'My Teaching Schedule' : 'Upcoming Schedule' }}
        </h2>

        <div v-if="activeSchedules.length" class="schedule-list">
          <article
            v-for="item in activeSchedules"
            :key="item.id"
            class="schedule-card"
            role="button"
            tabindex="0"
            @click="go('timetable')"
            @keydown.enter.prevent="go('timetable')"
          >
            <div class="schedule-time-pill">
              <span>{{ item.startTime }}</span>
              <span class="schedule-time-divider" aria-hidden="true"></span>
              <span>{{ item.endTime }}</span>
            </div>

            <div class="schedule-details">
              <h3 class="schedule-course">{{ item.course }}</h3>
              <div class="schedule-meta">
                <span class="schedule-meta-item">
                  <svg class="schedule-meta-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5s-3 1.34-3 3 1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z" />
                  </svg>
                  <span>{{ item.section }}</span>
                </span>

                <span class="schedule-meta-item">
                  <svg class="schedule-meta-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z" />
                  </svg>
                  <span>{{ item.venue }}</span>
                </span>
              </div>
            </div>
          </article>
        </div>

        <div v-else class="empty-state-box">
          No upcoming classes scheduled today.
        </div>
      </section>
    </div>
  `
};
