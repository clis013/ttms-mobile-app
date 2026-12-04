/**
 * FILE PURPOSE: Reusable Bottom Navigation Bar Component (Options API).
 * - Renders the 4 main tabs at the bottom of the screen: Home, Star, Analysis, Profile Setting.
 * - Highlights whichever tab matches the current page (including subpages opened from Home).
 */
(function () {
  // Any of these subpages will keep the "Home" icon highlighted in the bottom bar
  const HOME_ROUTES = [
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
    "more"
  ];

  window.TTMS.components.BottomNav = {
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
        { label: "Star", route: "star" },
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
      if (route === "star") {
        return this.isActive("star") ? "assets/starHover.png" : "assets/star.png";
      }
      if (route === "analysis") {
        return "assets/analysis.png";
      }
      return null;
    },

    // Tells parent app.js to switch to the clicked tab's page
    go(route) {
      this.$emit("navigate", { name: route });
    }
  },
  // HTML UI OUTPUT: Renders the 4 bottom navigation buttons (3 PNG icons + Profile photo circle)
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
          :class="{ 'nav-analysis-icon': item.route === 'analysis' }"
        />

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
})();
