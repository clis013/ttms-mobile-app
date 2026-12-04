/**
 * FILE PURPOSE: Shared Venue List Page (Options API for Student, Lecturer, and Admin).
 * - Opened from the "Venues" quick button on the Home page.
 * - Lets users search rooms, filter by Block (N28 / N28a), and check live Available / Used tags.
 */
window.TTMS.pages.shared.VenueListPage = {
  name: "VenueListPage",
  data() {
    return {
      searchQuery: "",
      selectedBlock: "ALL",
      filterMenuOpen: false,
      blockOptions: [
        { value: "ALL", label: "All Blocks" },
        { value: "N28", label: "Block N28" },
        { value: "N28a", label: "Block N28a" }
      ],
      // TODO (TEAMMATE): Fallback venue list — replaced via api.getVenues() (fetched fresh for live availability)
      venues: [
        { id: "V01", name: "Hyflex Room", floor: "First floor", block: "N28", available: true },
        { id: "V02", name: "N28 BK2", floor: "Second floor", block: "N28", available: false },
        { id: "V03", name: "N28 BK3", floor: "Second floor", block: "N28", available: true },
        { id: "V04", name: "Active Learning Lab", floor: "Ground floor", block: "N28a", available: true },
        { id: "V05", name: "N28a BT2", floor: "First floor", block: "N28a", available: false },
        { id: "V06", name: "Graphics Studio 1", floor: "Third floor", block: "N28a", available: false }
      ]
    };
  },
  computed: {
    selectedBlockLabel() {
      const match = this.blockOptions.find((opt) => opt.value === this.selectedBlock);
      return match ? match.label : "All Blocks";
    },

    // Automatically filters venues in real time by both the selected Block and the search bar text
    filteredVenues() {
      const q = this.searchQuery.trim().toLowerCase();
      return this.venues.filter((venue) => {
        const matchesBlock =
          this.selectedBlock === "ALL" || venue.block === this.selectedBlock;
        if (!matchesBlock) return false;
        if (!q) return true;
        const statusText = venue.available ? "available" : "used";
        return (
          venue.name.toLowerCase().includes(q) ||
          venue.floor.toLowerCase().includes(q) ||
          venue.block.toLowerCase().includes(q) ||
          statusText.includes(q)
        );
      });
    }
  },
  mounted() {
    // CURRENT: Displays sample `venues` with working search, block filter, and Available/Used status tags.
    // WHAT TO CHANGE (ZhiHui):
    //   1. Implement `api.getVenues()` using `?entity=ruang&kod_fakulti=FSKSM` + fresh `?entity=jadual_ruang`
    //      (any `(hari 1..5, masa 2..11)` missing from `jadual_ruang` = Available).
    //   2. Optionally open a room schedule modal/page when tapping a venue card to display free vs used slots.
    window.TTMS.services.api.getVenues().then((remote) => {
      if (remote) {
        this.venues = remote;
      }
    });
  },
  methods: {
    selectBlock(value) {
      this.selectedBlock = value;
      this.filterMenuOpen = false;
    },

    resetFilters() {
      this.searchQuery = "";
      this.selectedBlock = "ALL";
      this.filterMenuOpen = false;
    }
  },
  // HTML UI OUTPUT: Search bar, Block dropdown pill, and venue cards with Available/Used status pills
  template: `
    <section class="lec-page">
      <!-- Search Bar -->
      <div class="lec-search-wrap">
        <input
          v-model="searchQuery"
          type="search"
          class="lec-search-input"
          placeholder="Search here ..."
          aria-label="Search venue by name, floor, or block"
        />
        <button
          type="button"
          class="lec-search-icon-btn"
          :aria-label="searchQuery ? 'Clear search' : 'Search'"
          @click="searchQuery ? (searchQuery = '') : null"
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

      <!-- Block Filter Dropdown & Count -->
      <div class="lec-filter-row">
        <div class="lec-filter-wrap">
          <button
            type="button"
            class="lec-filter-pill"
            aria-haspopup="listbox"
            :aria-expanded="filterMenuOpen"
            @click="filterMenuOpen = !filterMenuOpen"
          >
            <span>{{ selectedBlockLabel }}</span>
            <svg :class="{ open: filterMenuOpen }" viewBox="0 0 12 8" fill="none" aria-hidden="true">
              <path d="M1.5 1.5L6 6L10.5 1.5" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
          </button>

          <div v-if="filterMenuOpen" class="lec-filter-menu" role="listbox" aria-label="Filter by block">
            <button
              v-for="opt in blockOptions"
              :key="opt.value"
              type="button"
              role="option"
              class="tt-view-option"
              :class="{ active: selectedBlock === opt.value }"
              :aria-selected="selectedBlock === opt.value"
              @click="selectBlock(opt.value)"
            >
              {{ opt.label }}
            </button>
          </div>
        </div>

        <span class="lec-count">
          {{ filteredVenues.length }} {{ filteredVenues.length === 1 ? 'venue' : 'venues' }}
        </span>
      </div>

      <!-- Venue Cards -->
      <div v-if="filteredVenues.length" class="ven-list">
        <article v-for="venue in filteredVenues" :key="venue.id" class="ven-card">
          <h2 class="ven-name">{{ venue.name }}</h2>
          <div class="ven-bottom-row">
            <span class="ven-location">
              Location: {{ venue.floor }}, {{ venue.block }}
            </span>
            <span
              class="ven-status-tag"
              :class="venue.available ? 'tag-available' : 'tag-used'"
            >
              {{ venue.available ? 'Available' : 'Used' }}
            </span>
          </div>
        </article>
      </div>

      <!-- Empty State -->
      <div v-else class="lec-empty">
        <p>No venue found matching your search or block filter.</p>
        <button type="button" class="lec-reset-btn" @click="resetFilters">
          Show All Venues
        </button>
      </div>
    </section>
  `
};
