/**
 * FILE PURPOSE: Shared Events Page (Options API for Student, Lecturer, and Admin).
 * - Opened from the "Events" quick button on the Home page.
 * - Includes real-time search filtering and event cards with banner, title, time, venue, and description.
 */
window.TTMS.pages.shared.EventsPage = {
  name: "EventsPage",
  data() {
    return {
      searchQuery: "",
      // TODO (TEAMMATE): Fallback event list — replaced via api.getEvents()
      events: [
        {
          id: "E01",
          title: "Robotic Speech",
          time: "12 Dec 2026 • 2:00 PM – 4:30 PM",
          venue: "N28 Main Auditorium (DK1)",
          description: "Guest sharing on autonomous robotics, computer vision, and student hardware projects at Faculty of Computing.",
          theme: "robotics"
        },
        {
          id: "E02",
          title: "Bubble Run 2026",
          time: "19 Dec 2026 • 7:30 AM – 11:00 AM",
          venue: "UTM Stadium & Dataran Ilmu",
          description: "Annual 5km campus fun run with foam stations, student club booths, and morning warm-up session.",
          theme: "run"
        },
        {
          id: "E03",
          title: "Computing Career & Tech Talk",
          time: "24 Dec 2026 • 10:00 AM – 1:00 PM",
          venue: "Hyflex Room, First floor, N28",
          description: "Industry panel session covering software engineering internships, AI product teams, and portfolio reviews.",
          theme: "tech"
        }
      ]
    };
  },
  computed: {
    // Automatically filters the event cards whenever the user types in the search bar
    filteredEvents() {
      const q = this.searchQuery.trim().toLowerCase();
      if (!q) return this.events;
      return this.events.filter((evt) => {
        return (
          evt.title.toLowerCase().includes(q) ||
          evt.time.toLowerCase().includes(q) ||
          evt.venue.toLowerCase().includes(q) ||
          evt.description.toLowerCase().includes(q)
        );
      });
    }
  },
  mounted() {
    // CURRENT: Displays sample `events` with working real-time search filtering.
    // WHAT TO CHANGE (SinQi): TTMS CGI has no `faculty_events` endpoint.
    // Implement `api.getEvents()` using `api.localDbUrl` (MySQL / Firebase / Supabase).
    window.TTMS.services.api.getEvents().then((remote) => {
      if (remote) {
        this.events = remote;
      }
    });
  },
  methods: {
    clearSearch() {
      this.searchQuery = "";
    }
  },
  // HTML UI OUTPUT: Top search bar + scrollable list of event banner cards (or empty-state message)
  template: `
    <section class="lec-page">
      <!-- Search Bar -->
      <div class="lec-search-wrap">
        <input
          v-model="searchQuery"
          type="search"
          class="lec-search-input"
          placeholder="Search here ..."
          aria-label="Search events by title, time, or venue"
        />
        <button
          type="button"
          class="lec-search-icon-btn"
          :aria-label="searchQuery ? 'Clear search' : 'Search'"
          @click="searchQuery ? clearSearch() : null"
        >
          <svg v-if="!searchQuery" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="M20 20l-3.8-3.8" />
          </svg>
          <svg v-else viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true">
            <path d="M18 6L6 18M6 6l12 12" />
          </svg>
        </button>
      </div>

      <!-- Event Cards -->
      <div v-if="filteredEvents.length" class="evt-list">
        <article v-for="evt in filteredEvents" :key="evt.id" class="evt-card">
          <div class="evt-banner-box" aria-hidden="true">
            <!-- Robotic Speech Theme -->
            <svg v-if="evt.theme === 'robotics'" class="evt-banner-svg" viewBox="0 0 354 148" preserveAspectRatio="xMidYMid slice">
              <defs>
                <linearGradient id="evtRobBg" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stop-color="#1E2B48" />
                  <stop offset="65%" stop-color="#2D4A7C" />
                  <stop offset="100%" stop-color="#121826" />
                </linearGradient>
              </defs>
              <rect width="354" height="148" fill="url(#evtRobBg)" />
              <circle cx="290" cy="40" r="55" fill="#5D8BF4" opacity="0.22" />
              <circle cx="70" cy="130" r="65" fill="#F4A261" opacity="0.16" />
              <!-- Stage & Audience Silhouettes -->
              <rect x="24" y="106" width="306" height="42" rx="6" fill="#0F172A" opacity="0.6" />
              <circle cx="65" cy="96" r="14" fill="#3B4F7A" />
              <circle cx="105" cy="92" r="16" fill="#4A6294" />
              <circle cx="148" cy="98" r="14" fill="#33466E" />
              <circle cx="192" cy="94" r="15" fill="#4A6294" />
              <!-- Robot / Speaker Podium -->
              <rect x="248" y="42" width="54" height="50" rx="10" fill="#D7E8FF" />
              <circle cx="265" cy="63" r="6" fill="#1E2B48" />
              <circle cx="285" cy="63" r="6" fill="#1E2B48" />
              <rect x="262" y="77" width="26" height="5" rx="2.5" fill="#89191C" />
              <path d="M275 28V42" stroke="#FFC459" stroke-width="3" stroke-linecap="round" />
              <circle cx="275" cy="24" r="5" fill="#FFC459" />
            </svg>

            <!-- Bubble Run Theme -->
            <svg v-else-if="evt.theme === 'run'" class="evt-banner-svg" viewBox="0 0 354 148" preserveAspectRatio="xMidYMid slice">
              <defs>
                <linearGradient id="evtRunBg" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stop-color="#3B82A6" />
                  <stop offset="55%" stop-color="#6DB7C9" />
                  <stop offset="100%" stop-color="#2D6A4F" />
                </linearGradient>
              </defs>
              <rect width="354" height="148" fill="url(#evtRunBg)" />
              <rect x="0" y="106" width="354" height="42" fill="#374151" opacity="0.55" />
              <!-- Foam Bubbles -->
              <circle cx="52" cy="48" r="24" fill="#FFFFFF" opacity="0.32" />
              <circle cx="96" cy="34" r="14" fill="#FFFFFF" opacity="0.45" />
              <circle cx="152" cy="54" r="20" fill="#FFFFFF" opacity="0.28" />
              <circle cx="230" cy="42" r="28" fill="#FFFFFF" opacity="0.34" />
              <circle cx="295" cy="58" r="18" fill="#FFFFFF" opacity="0.4" />
              <circle cx="318" cy="30" r="12" fill="#FFE098" opacity="0.55" />
              <!-- Runners -->
              <circle cx="136" cy="72" r="11" fill="#FFF7E6" />
              <path d="M124 114L134 86L150 96L146 116" stroke="#FFFFFF" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" fill="none" />
              <circle cx="188" cy="68" r="12" fill="#FFE28D" />
              <path d="M174 114L186 82L204 94L200 116" stroke="#FFC459" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" fill="none" />
            </svg>

            <!-- Tech Talk Theme -->
            <svg v-else class="evt-banner-svg" viewBox="0 0 354 148" preserveAspectRatio="xMidYMid slice">
              <defs>
                <linearGradient id="evtTechBg" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stop-color="#561928" />
                  <stop offset="60%" stop-color="#89191C" />
                  <stop offset="100%" stop-color="#3B0D11" />
                </linearGradient>
              </defs>
              <rect width="354" height="148" fill="url(#evtTechBg)" />
              <circle cx="292" cy="36" r="52" fill="#FEB254" opacity="0.18" />
              <rect x="34" y="30" width="160" height="88" rx="10" fill="#FFFBEF" opacity="0.14" stroke="#FEB254" stroke-width="1.5" />
              <path d="M52 58H160M52 76H136M52 94H148" stroke="#FFE28D" stroke-width="3" stroke-linecap="round" />
              <circle cx="268" cy="84" r="24" fill="#FEB254" opacity="0.88" />
              <path d="M258 84L265 91L279 77" stroke="#6A1517" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" fill="none" />
            </svg>
          </div>

          <h2 class="evt-title">{{ evt.title }}</h2>

          <div class="evt-meta-row">
            <span class="evt-meta-item">
              <svg class="evt-meta-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="9" />
                <polyline points="12 7 12 12 15.5 14" />
              </svg>
              <span>{{ evt.time }}</span>
            </span>

            <span class="evt-meta-item">
              <svg class="evt-meta-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z" />
              </svg>
              <span>{{ evt.venue }}</span>
            </span>
          </div>

          <p class="evt-desc">{{ evt.description }}</p>
        </article>
      </div>

      <!-- Empty State -->
      <div v-else class="lec-empty">
        <p>No event found matching your search.</p>
        <button type="button" class="lec-reset-btn" @click="clearSearch">
          Show All Events
        </button>
      </div>
    </section>
  `
};
