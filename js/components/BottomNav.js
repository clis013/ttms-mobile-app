/**
 * FILE PURPOSE: Reusable Bottom Navigation Bar Component (Options API).
 * - Renders the 4 main tabs at the bottom of the screen: Home, Timetable, Analysis, Profile Setting.
 * - Highlights whichever tab matches the current page (including subpages opened from Home).
 */
// Any of these subpages will keep the "Home" icon highlighted in the bottom bar
const HOME_ROUTES = [
  "home",
  "lecturers",
  "lecturer-detail",
  "students",
  "venues"
];

export default {
  name: "BottomNav",
  props: {
    currentRoute: {
      type: String,
      required: true
    }
  },
  emits: ["navigate"],
  data() {
    return {
      items: [
        { label: "Home", route: "home" },
        { label: "Timetable", route: "timetable" },
        { label: "Analysis", route: "analysis" },
        { label: "Profile Setting", route: "profile" }
      ]
    };
  },
  methods: {
    // Returns true if the given tab should show its active highlight state
    isActive(targetRoute) {
      if (targetRoute === "home") {
        return HOME_ROUTES.includes(this.currentRoute);
      }
      return this.currentRoute === targetRoute;
    },

    // Returns the active (filled) or inactive (outline) icon image for each tab
    getIconSrc(route) {
      if (route === "home") {
        return this.isActive("home") ? "assets/homeHover.png" : "assets/home.png";
      }
      if (route === "analysis") {
        return "assets/analysis.png";
      }
      if (route === "profile") {
        return this.isActive("profile") ? "assets/profileHover.png" : "assets/profile.png";
      }
      return null;
    },

    // Tells parent app.js to switch to the clicked tab's page
    go(route) {
      this.$emit("navigate", { name: route });
    }
  },
  // HTML UI OUTPUT: Renders the 4 bottom navigation buttons (Home, Timetable, Analysis, Profile)
  template: `
    <nav class="bottom-nav" aria-label="Bottom Navigation">
      <a
        v-for="item in items"
        :key="item.route"
        :href="'#/' + item.route"
        class="bottom-nav-item"
        :class="{ active: isActive(item.route) }"
        :aria-label="item.label"
        :title="item.label"
        @click.prevent="go(item.route)"
      >
        <img
          v-if="getIconSrc(item.route)"
          :src="getIconSrc(item.route)"
          :alt="item.label"
          class="bottom-nav-icon"
          :class="{
            'nav-analysis-icon': item.route === 'analysis',
            'nav-profile-icon': item.route === 'profile'
          }"
        />

        <svg
          v-else-if="item.route === 'timetable'"
          class="bottom-nav-icon nav-timetable-svg"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <template v-if="isActive('timetable')">
            <rect x="3" y="4" width="18" height="17" rx="2.5" fill="#FEB254" />
            <path d="M8 2v3.5M16 2v3.5" stroke="#FEB254" stroke-width="2.1" stroke-linecap="round" />
            <line x1="3" y1="9" x2="21" y2="9" stroke="#001540" stroke-width="1.8" />
            <rect x="6.5" y="11.5" width="3" height="2.6" rx="0.6" fill="#001540" />
            <rect x="10.5" y="11.5" width="3" height="2.6" rx="0.6" fill="#001540" />
            <rect x="14.5" y="11.5" width="3" height="2.6" rx="0.6" fill="#001540" />
            <rect x="6.5" y="15.5" width="3" height="2.6" rx="0.6" fill="#001540" />
            <rect x="10.5" y="15.5" width="3" height="2.6" rx="0.6" fill="#001540" />
          </template>
          <template v-else>
            <rect x="3.5" y="4.5" width="17" height="16" rx="2.3" stroke="#FEB254" stroke-width="1.9" />
            <path d="M8 2.2v3.6M16 2.2v3.6M3.5 9.2h17" stroke="#FEB254" stroke-width="1.9" stroke-linecap="round" />
            <circle cx="8" cy="13" r="1" fill="#FEB254" />
            <circle cx="12" cy="13" r="1" fill="#FEB254" />
            <circle cx="16" cy="13" r="1" fill="#FEB254" />
            <circle cx="8" cy="16.8" r="1" fill="#FEB254" />
            <circle cx="12" cy="16.8" r="1" fill="#FEB254" />
          </template>
        </svg>

        <span v-else class="bottom-nav-avatar" aria-hidden="true">
          <img
            src="assets/avatar-profile.jpg"
            alt=""
            class="bottom-nav-avatar-img"
          />
        </span>

        <span class="sr-only">{{ item.label }}</span>
      </a>
    </nav>
  `
};
