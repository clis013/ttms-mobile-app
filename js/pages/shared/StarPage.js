/**
 * FILE PURPOSE: Star Page — Analytic Home Page UI Prototype (Exact 402x874 Figma Spec).
 * - Matches `assets/UI Design.svg` coordinates, typography, shapes, and spacing.
 * - Reuses HomePage `.quick-btn` / `.quick-tile` / `.quick-label` quick action buttons.
 */
export default {
  name: "StarPage",
  props: {
    currentRole: {
      type: String,
      default: "Student"
    }
  },
  emits: ["navigate"],
  data() {
    return {
      nextClass: {
        title: "SECI1013 Discrete Structure",
        section: "Section 05",
        venue: "N28 BK2"
      },
      metrics: [
        { value: "15", label: "Weekly\nHours" },
        { value: "5", label: "Courses" },
        { value: "0", label: "Clashes" }
      ],
      quickActions: [
        { id: "timetable", label: "Timetable", route: "timetable", icon: "timetable" },
        { id: "lecturers", label: "Lecturer", route: "lecturers", icon: "lecturers" },
        { id: "clash", label: "Clash", route: "analysis", params: { tab: "clash" }, icon: "clash" },
        { id: "venues", label: "Venue", route: "venues", icon: "venues" }
      ],
      upcoming: [
        { id: 1, time: "8:00", title: "SECI1013 Discrete Structure", section: "Section 05", venue: "N28 BK2" },
        { id: 2, time: "9:00", title: "SECI1013 Discrete Structure", section: "Section 05", venue: "N28 BK2" },
        { id: 3, time: "10:00", title: "SECI1013 Discrete Structure", section: "Section 05", venue: "N28 BK2" }
      ]
    };
  },
  methods: {
    go(btn) {
      if (!btn || !btn.route) return;
      this.$emit("navigate", { name: btn.route, params: btn.params || {} });
    }
  },
  template: `
    <section class="star-proto-page">
      <!-- Top Hero Area: Red rounded-bottom rectangle + Next Class + Overlapping Metrics -->
      <div class="star-hero-wrap">
        <div class="star-hero-bg" aria-hidden="true"></div>

        <h2 class="star-hero-title">Your Next Class</h2>

        <article class="star-next-card" @click="go({ route: 'timetable' })">
          <h3 class="star-next-title">{{ nextClass.title }}</h3>
          <div class="star-next-meta">
            <span class="star-next-meta-item">
              <svg class="star-next-icon-people" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5s-3 1.34-3 3 1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z" />
              </svg>
              <span>{{ nextClass.section }}</span>
            </span>

            <span class="star-next-meta-item">
              <svg class="star-next-icon-pin" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z" />
              </svg>
              <span>{{ nextClass.venue }}</span>
            </span>
          </div>
        </article>

        <!-- Overlapping 3-Column Analytic Metrics Card -->
        <div class="star-metrics-card">
          <div v-for="(m, idx) in metrics" :key="idx" class="star-metric-col">
            <span class="star-metric-val">{{ m.value }}</span>
            <span class="star-metric-lbl">{{ m.label }}</span>
          </div>
        </div>
      </div>

      <!-- 4 Quick Action Buttons (Exact HomePage .quick-btn & .quick-tile) -->
      <section aria-label="Quick Actions">
        <div class="quick-grid star-quick-grid">
          <button
            v-for="btn in quickActions"
            :key="btn.id"
            type="button"
            class="quick-btn"
            @click="go(btn)"
          >
            <span class="quick-tile" aria-hidden="true">
              <svg v-if="btn.icon === 'timetable'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                <rect x="3" y="4" width="15" height="14" rx="2" />
                <path d="M7 2v4M14 2v4M3 9h15" />
                <circle cx="17" cy="17" r="4.5" class="star-quick-clock-bg" />
                <path d="M17 15v2.2l1.5 1" />
              </svg>

              <svg v-else-if="btn.icon === 'lecturers'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="9" cy="7.5" r="3.2" />
                <path d="M3.5 19.5c0-3.1 2.4-5 5.5-5s5.5 1.9 5.5 5" />
                <rect x="14.5" y="5" width="7" height="8" rx="1.2" />
                <path d="M16.5 8.5h3M16.5 10.8h2" />
              </svg>

              <svg v-else-if="btn.icon === 'clash'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                <path d="M10.3 3.9L2.2 18a2 2 0 0 0 1.7 3h16.2a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" />
                <path d="M12 9v4.5M12 17h.01" />
              </svg>

              <svg v-else viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 2.5a6.8 6.8 0 0 0-6.8 6.8c0 5.1 6.8 12.2 6.8 12.2s6.8-7.1 6.8-12.2A6.8 6.8 0 0 0 12 2.5zm0 9.4a2.6 2.6 0 1 1 0-5.2 2.6 2.6 0 0 1 0 5.2z" />
              </svg>
            </span>

            <span class="quick-label">{{ btn.label }}</span>
          </button>
        </div>
      </section>

      <!-- Upcoming Schedule Timeline -->
      <section aria-labelledby="star-schedule-heading">
        <h2 id="star-schedule-heading" class="star-sched-heading">Upcoming Schedule</h2>

        <div class="star-timeline-list">
          <div v-for="(item, idx) in upcoming" :key="item.id" class="star-timeline-row">
            <div class="star-time-col">
              <span class="star-time-text">{{ item.time }}</span>
              <div v-if="idx < upcoming.length - 1" class="star-time-connector" aria-hidden="true">
                <span class="star-time-dot"></span>
                <span class="star-time-stem"></span>
                <span class="star-time-dot"></span>
              </div>
            </div>

            <article class="star-sched-card" @click="go({ route: 'timetable' })">
              <h3 class="star-sched-title">{{ item.title }}</h3>
              <div class="star-sched-meta">
                <span class="star-sched-meta-item">
                  <svg class="star-sched-icon-people" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5s-3 1.34-3 3 1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z" />
                  </svg>
                  <span>{{ item.section }}</span>
                </span>

                <span class="star-sched-meta-item">
                  <svg class="star-sched-icon-pin" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z" />
                  </svg>
                  <span>{{ item.venue }}</span>
                </span>
              </div>
            </article>
          </div>
        </div>
      </section>
    </section>
  `
};
