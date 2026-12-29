import api from "../../services/api.js";
import ClassDetailModal from "../../components/ClassDetailModal.js";

/**
 * FILE PURPOSE: Shared Venue List Page
 * - Opened from the "Venues" quick button on the Home page.
 * - Lets users search rooms, filter by Block (N28 / N28a), and check live Available / Used tags.
 */

export default {
  name: "VenueListPage",
  components: { ClassDetailModal },
  data() {
    return {
      activeTab: "list",
      searchQuery: "",
      selectedBlock: "ALL",
      filterMenuOpen: false,
      // Check Availability tab state
      availWeekType: "lecture",
      availCustomStart: "",
      availCustomEnd: "",
      availDay: ["sun", "mon", "tue", "wed", "thu", "fri", "sat"][api.getNow().getDay()] || "thu",
      availSelectedSlots: [2, 3], //default ticked time slot
      availChecked: false, //True once user clicks "Check Available Venues" (resets to false if filters change)
      availLoading: false,
      availFormOpen: true,
      liveAvailableVenues: [],
      availDayOptions: [//dropdown option for selecting a day
        { key: "mon", label: "Monday" },
        { key: "tue", label: "Tuesday" },
        { key: "wed", label: "Wednesday" },
        { key: "thu", label: "Thursday" },
        { key: "fri", label: "Friday" },
        { key: "sat", label: "Saturday" },
        { key: "sun", label: "Sunday" }
      ],
      timeSlots: [
        { no: 1, hour: 7, label: "07:00 AM - 07:50 AM" },
        { no: 2, hour: 8, label: "08:00 AM - 08:50 AM" },
        { no: 3, hour: 9, label: "09:00 AM - 09:50 AM" },
        { no: 4, hour: 10, label: "10:00 AM - 10:50 AM" },
        { no: 5, hour: 11, label: "11:00 AM - 11:50 AM" },
        { no: 6, hour: 12, label: "12:00 PM - 12:50 PM" },
        { no: 7, hour: 13, label: "01:00 PM - 01:50 PM" },
        { no: 8, hour: 14, label: "02:00 PM - 02:50 PM" },
        { no: 9, hour: 15, label: "03:00 PM - 03:50 PM" },
        { no: 10, hour: 16, label: "04:00 PM - 04:50 PM" },
        { no: 11, hour: 17, label: "05:00 PM - 05:50 PM" },
        { no: 12, hour: 18, label: "06:00 PM - 06:50 PM" },
        { no: 13, hour: 19, label: "07:00 PM - 07:50 PM" },
        { no: 14, hour: 20, label: "08:00 PM - 08:50 PM" },
        { no: 15, hour: 21, label: "09:00 PM - 09:50 PM" },
        { no: 16, hour: 22, label: "10:00 PM - 10:50 PM" }
      ],
      blockOptions: [
        { value: "ALL", label: "All Blocks" },
        { value: "N28", label: "Block N28" },
        { value: "N28a", label: "Block N28a" }
      ],
      // Venue schedule detail state (when a venue card is clicked)
      selectedVenue: null,
      selectedVenueEvent: null,
      liveVenueSchedule: null,
      scheduleViewMode: "weekly",
      scheduleMenuOpen: false,
      selectedDayIndex: api.getTodayWeekdayIndex(),
      hours: [
        "8:00", "9:00", "10:00", "11:00", "12:00", "13:00",
        "14:00", "15:00", "16:00", "17:00", "18:00", "19:00",
        "20:00", "21:00", "22:00", "23:00"
      ],
      venues: []
    };
  },
  computed: {
    selectedBlockLabel() {
      const match = this.blockOptions.find((opt) => opt.value === this.selectedBlock);
      return match ? match.label : "All Blocks";
    },

    selectedDay() { //Returns the currently selected day object from weekDays
      return this.weekDays[this.selectedDayIndex] || this.weekDays[0];
    },

    currentWeekRange() { //formats current week range (YYYY-MM-DD ↔ YYYY-MM-DD)
      const now = api.getNow();
      const sunday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay());
      const saturday = new Date(sunday.getFullYear(), sunday.getMonth(), sunday.getDate() + 6);
      const fmt = (dt) => {
        const y = dt.getFullYear();
        const m = String(dt.getMonth() + 1).padStart(2, "0");
        const d = String(dt.getDate()).padStart(2, "0");
        return `${y}-${m}-${d}`;
      };
      return `${fmt(sunday)} \u2194 ${fmt(saturday)}`;
    },

    weekDays() {//build 5 weekday objects (MON-FRI)
      const now = api.getNow();
      const jsDay = now.getDay(); // 0=Sun .. 6=Sat
      const diffToMon = jsDay === 0 ? 1 : 1 - jsDay;
      const monday = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() + diffToMon
      );
      const keys = ["mon", "tue", "wed", "thu", "fri"];
      const shorts = ["MON", "TUE", "WED", "THU", "FRI"];
      return keys.map((key, idx) => {
        const dt = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + idx);
        const isToday =
          dt.getFullYear() === now.getFullYear() &&
          dt.getMonth() === now.getMonth() &&
          dt.getDate() === now.getDate();
        return {
          key,
          short: shorts[idx],
          isToday
        };
      });
    },

    selectedVenueEvents() {
      if (!this.selectedVenue || !Array.isArray(this.liveVenueSchedule)) return [];
      const validClasses = this.liveVenueSchedule.filter((item) => {
        if (!item || item.type !== "class") return false;
        const code = String(item.code || "").trim().toUpperCase();
        return Boolean(code) && code !== "EVENT" && code !== "EXAM";
      });

      // Group by day + courseCode + section so interleaved classes never block merging
      const groups = {};
      validClasses.forEach((item) => {
        const day = String(item.day || "").trim().toLowerCase();
        const courseCode = String(item.code || "").trim().toUpperCase();
        const sectionKey = String(item.section || item.rawSec || "").trim().toUpperCase();
        const key = `${day}|${courseCode}|${sectionKey}`;
        if (!groups[key]) groups[key] = [];
        groups[key].push(item);
      });

      const merged = [];
      Object.keys(groups).forEach((key) => {
        const sorted = groups[key]
          .slice()
          .sort((a, b) => Number(a.startHour) - Number(b.startHour));

        let current = null;
        sorted.forEach((item) => {
          const itemStart = Number(item.startHour);
          const itemDur = Number(item.durationHours) || 1;
          if (!Number.isFinite(itemStart)) return;

          if (current && itemStart === current.startHour + current.durationHours) {
            // Contiguous slot for same day, courseCode, and section -> merge into one spanning block
            current.durationHours += itemDur;
            if (
              (!current.lecturer || current.lecturer === "Faculty Lecturer") &&
              item.lecturer &&
              item.lecturer !== "Faculty Lecturer"
            ) {
              current.lecturer = item.lecturer;
            }
          } else {
            if (current) merged.push(current);
            current = {
              ...item,
              startHour: itemStart,
              durationHours: itemDur
            };
          }
        });

        if (current) merged.push(current);
      });

      return merged
        .map((block) => ({
          ...block,
          id: `${block.venue || this.selectedVenue.id}-${block.day}-${block.startHour}-${block.startHour + block.durationHours}-${block.code}-${block.rawSec || block.section || ""}`
        }))
        .sort(
          (a, b) =>
            a.startHour - b.startHour ||
            String(a.code || "").localeCompare(String(b.code || "")) ||
            String(a.section || "").localeCompare(String(b.section || ""))
        );
    },

    dailyVenueEvents() {
      const dayKey = this.selectedDay.key;
      return this.selectedVenueEvents.filter((item) => item.day === dayKey);
    },

    availableVenuesForSelection() {//show availability results
      if (!this.availChecked || !this.availSelectedSlots.length) return [];
      return this.liveAvailableVenues;
    },

    // Automatically filters venues in real time 
    filteredVenues() {
      const q = this.searchQuery.trim().toLowerCase();
      return this.venues.filter((venue) => {
        const matchesBlock =
          this.selectedBlock === "ALL" || venue.block === this.selectedBlock;
        if (!matchesBlock) return false;
        if (!q) return true;
        const statusText = venue.available ? "available" : "used";
        return (
          (venue.name || "").toLowerCase().includes(q) ||
          (venue.shortName || "").toLowerCase().includes(q) ||
          (venue.id || "").toLowerCase().includes(q) ||
          (venue.floor || "").toLowerCase().includes(q) ||
          (venue.block || "").toLowerCase().includes(q) ||
          statusText.includes(q)
        );
      });
    }
  },
  mounted() {
    // Initialize custom date range to current Mon-Fri week
    const now = api.getNow();
    const diffToMon = now.getDay() === 0 ? 1 : 1 - now.getDay();
    const mon = new Date(now.getFullYear(), now.getMonth(), now.getDate() + diffToMon);
    const fri = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + 4);
    const fmt = (dt) =>
      `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
    this.availCustomStart = fmt(mon);
    this.availCustomEnd = fmt(fri);

    api.getVenues().then((remote) => {//fetch full list of venues from backend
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
    },

    toggleAvailSlot(slotNo) {
      const idx = this.availSelectedSlots.indexOf(slotNo);
      if (idx >= 0) {
        this.availSelectedSlots.splice(idx, 1);
      } else {
        this.availSelectedSlots.push(slotNo);
        this.availSelectedSlots.sort((a, b) => a - b);
      }
      this.availChecked = false;
    },

    async checkVenueAvailability() {// Checks all venues to find rooms free for all selected slots
      if (!this.availSelectedSlots.length) return;
      this.availFormOpen = false;
      this.availLoading = true;
      this.availChecked = true;
      const selectedHours = this.availSelectedSlots
        .map((no) => {
          const slot = this.timeSlots.find((s) => s.no === no);
          return slot ? slot.hour : null;
        })
        .filter((h) => h !== null);

      try {
        const results = await Promise.all(
          this.venues.map(async (venue) => {
            const remote = await api.getVenueSchedule(venue.id);
            const events = Array.isArray(remote) ? remote : [];
            const hasConflict = events.some((evt) => {
              if (evt.day !== this.availDay) return false;
              const evtStart = evt.startHour;
              const evtEnd = evt.startHour + evt.durationHours;
              return selectedHours.some((h) => h >= evtStart && h < evtEnd);
            });
            return hasConflict ? null : venue;
          })
        );
        this.liveAvailableVenues = results.filter(Boolean);
      } catch (err) {
        this.liveAvailableVenues = [];
      } finally {
        this.availLoading = false;
      }
    },

    async openVenueSchedule(venue) {
      this.selectedVenue = venue;
      this.selectedVenueEvent = null;
      this.liveVenueSchedule = null;
      this.scheduleViewMode = "weekly";
      this.scheduleMenuOpen = false;
      try {
        const remote = await api.getVenueSchedule(venue.id);
        if (Array.isArray(remote)) {
          this.liveVenueSchedule = remote;
        }
      } catch (err) {
        // Keep fallback schedule if offline
      }
    },

    closeVenueSchedule() {
      this.selectedVenue = null;
      this.selectedVenueEvent = null;
      this.liveVenueSchedule = null;
      this.scheduleMenuOpen = false;
    },

    selectScheduleViewMode(mode) {
      this.scheduleViewMode = mode;
      this.scheduleMenuOpen = false;
    },

    prevDay() {
      this.selectedDayIndex =
        (this.selectedDayIndex - 1 + this.weekDays.length) % this.weekDays.length;
    },

    nextDay() {
      this.selectedDayIndex = (this.selectedDayIndex + 1) % this.weekDays.length;
    },

    openDayFromWeekly(index) {
      this.selectedDayIndex = index;
      this.scheduleViewMode = "daily";
    },

    eventsForDay(dayKey) {
      return this.selectedVenueEvents.filter((item) => item.day === dayKey);
    },

    typeLabel(type) {
      if (type === "event") return "Event";
      if (type === "exam") return "Exam";
      return "Class";
    },

    eventBlockStyle(item) { // Calculate top position, height, and color for each timetable block
      const top = 9 + (item.startHour - 8) * 49.5;
      const height = item.durationHours * 49.5 - 2;
      const colors = {
        class: "#D7E8FF",
        event: "#FFE8C2",
        exam: "#FFD9DB"
      };
      return {
        top: `calc(${top} * var(--u))`,
        height: `calc(${height} * var(--u))`,
        backgroundColor: colors[item.type] || "#DFF5D8"
      };
    }
  },

  // HTML UI OUTPUT: Search bar, Block dropdown pill, and venue cards with Available/Used status pills
  template: `
    <section class="ven-full-page">
      <!-- Venue List & Check Availability Full-Width Tabs -->
      <template v-if="!selectedVenue">
        <div class="ui-tabs" role="tablist" aria-label="Venue sections">
          <button
            type="button"
            role="tab"
            class="ui-tab"
            :class="{ active: activeTab === 'list' }"
            :aria-selected="activeTab === 'list'"
            @click="activeTab = 'list'"
          >
            Venues
          </button>
          <button
            type="button"
            role="tab"
            class="ui-tab"
            :class="{ active: activeTab === 'availability' }"
            :aria-selected="activeTab === 'availability'"
            @click="activeTab = 'availability'"
          >
            Check Availability
          </button>
        </div>

        <div class="ven-body-pad">
        <template v-if="activeTab === 'list'">
          <!-- Search Bar + Filter Icon -->
          <div class="ui-search-row">
            <div class="ui-search-wrap">
              <input
                v-model="searchQuery"
                type="search"
                class="ui-search-input"
                placeholder="Search venue name, code, or block..."
                aria-label="Search venue by name, floor, or block"
              />
              <button
                type="button"
                class="ui-search-icon-btn"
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

            <div class="ui-filter-wrap">
              <button
                type="button"
                class="ui-filter-icon-btn"
                :class="{ active: filterMenuOpen || selectedBlock !== 'ALL' }"
                :aria-expanded="filterMenuOpen"
                aria-label="Filter venues by block"
                @click="filterMenuOpen = !filterMenuOpen"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
                </svg>
                <span v-if="selectedBlock !== 'ALL'" class="ui-filter-badge-txt">{{ selectedBlockLabel }}</span>
                <span v-if="selectedBlock !== 'ALL'" class="ui-filter-dot" aria-hidden="true"></span>
              </button>

              <div v-if="filterMenuOpen" class="ui-filter-popover" role="dialog" aria-label="Filter venues by block">
                <div class="ui-filter-group">
                  <span class="ui-filter-group-label">Block</span>
                  <div class="ui-filter-pills">
                    <button
                      v-for="opt in blockOptions"
                      :key="opt.value"
                      type="button"
                      class="ui-filter-pill"
                      :class="{ active: selectedBlock === opt.value }"
                      @click="selectBlock(opt.value)"
                    >
                      {{ opt.label }}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- Result Count -->
          <div class="ui-filter-row" style="justify-content: flex-end;">
            <span class="lec-count">
              {{ filteredVenues.length }} {{ filteredVenues.length === 1 ? 'venue' : 'venues' }}
            </span>
          </div>

      <!-- Venue Cards -->
      <div v-if="filteredVenues.length" class="ven-list">
        <article
          v-for="venue in filteredVenues"
          :key="venue.id"
          class="ven-card ven-card-clickable"
          role="button"
          tabindex="0"
          @click="openVenueSchedule(venue)"
          @keydown.enter="openVenueSchedule(venue)"
        >
          <h2 class="ven-name">{{ venue.shortName ? (venue.shortName + ' - ' + venue.name) : venue.name }}</h2>
          <div class="ven-meta-list">
            <span class="ven-location">Department: {{ venue.department || 'FSKSM' }}</span>
            <span class="ven-location">Type: {{ venue.type || venue.floor || 'Room' }}</span>
            <div class="ven-bottom-row">
              <span class="ven-location">Capacity: {{ venue.capacity || '-' }}</span>
              <span class="ven-code-tag">{{ venue.id }}</span>
            </div>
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
        </template>

        <!-- Check Availability Tab -->
        <div v-else class="ven-avail-wrap">
          <div class="ven-avail-card">
            <button
              type="button"
              class="ven-avail-toggle-btn"
              :aria-expanded="availFormOpen"
              @click="availFormOpen = !availFormOpen"
            >
              <div class="ven-avail-toggle-info">
                <span class="ven-avail-toggle-title">Availability Filter</span>
                <span class="ven-avail-toggle-sub">
                  {{ (availDayOptions.find((d) => d.key === availDay) || {}).label || availDay }} &bull; {{ availSelectedSlots.length }} {{ availSelectedSlots.length === 1 ? 'slot' : 'slots' }}
                </span>
              </div>
              <svg
                class="ana-course-chevron"
                :class="{ open: availFormOpen }"
                viewBox="0 0 12 8"
                fill="none"
                aria-hidden="true"
              >
                <path d="M1.5 1.5L6 6L10.5 1.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
              </svg>
            </button>

            <div v-if="availFormOpen" class="ven-avail-body">
            <!-- Weeks Selection -->
            <div class="ven-avail-section">
              <h2 class="ven-avail-heading">1. Weeks Selection</h2>
              <div class="ven-week-options">
                <label class="ven-week-option" :class="{ active: availWeekType === 'lecture' }">
                  <input type="radio" v-model="availWeekType" value="lecture" @change="availChecked = false" />
                  <div>
                    <span class="ven-week-title">Lecture Weeks</span>
                    <span class="ven-week-sub">2026-10-11 &harr; 2027-01-23</span>
                  </div>
                </label>

                <label class="ven-week-option" :class="{ active: availWeekType === 'current' }">
                  <input type="radio" v-model="availWeekType" value="current" @change="availChecked = false" />
                  <div>
                    <span class="ven-week-title">Current Week</span>
                    <span class="ven-week-sub">{{ currentWeekRange }}</span>
                  </div>
                </label>

                <label class="ven-week-option" :class="{ active: availWeekType === 'custom' }">
                  <input type="radio" v-model="availWeekType" value="custom" @change="availChecked = false" />
                  <div>
                    <span class="ven-week-title">User Input</span>
                    <span class="ven-week-sub">Select custom date range</span>
                  </div>
                </label>
              </div>

              <div v-if="availWeekType === 'custom'" class="ven-custom-dates">
                <input
                  v-model="availCustomStart"
                  type="date"
                  class="ven-date-input"
                  aria-label="Start date"
                  @change="availChecked = false"
                />
                <span class="ven-date-sep">&harr;</span>
                <input
                  v-model="availCustomEnd"
                  type="date"
                  class="ven-date-input"
                  aria-label="End date"
                  @change="availChecked = false"
                />
              </div>
            </div>

            <!-- Day Selection -->
            <div class="ven-avail-section">
              <label for="ven-avail-day" class="ven-avail-heading">2. Day</label>
              <select
                id="ven-avail-day"
                v-model="availDay"
                class="login-input login-select"
                @change="availChecked = false"
              >
                <option v-for="d in availDayOptions" :key="d.key" :value="d.key">
                  {{ d.label }}
                </option>
              </select>
            </div>

            <!-- Time Slot Selection (Checkboxes) -->
            <div class="ven-avail-section">
              <div class="ven-avail-head-row">
                <h2 class="ven-avail-heading">3. Time Slots</h2>
                <button
                  v-if="availSelectedSlots.length"
                  type="button"
                  class="ven-clear-slots"
                  @click="availSelectedSlots = []; availChecked = false"
                >
                  Clear ({{ availSelectedSlots.length }})
                </button>
              </div>
              <div class="ven-slot-grid">
                <label
                  v-for="slot in timeSlots"
                  :key="slot.no"
                  class="ven-slot-check"
                  :class="{ active: availSelectedSlots.includes(slot.no) }"
                >
                  <input
                    type="checkbox"
                    :value="slot.no"
                    v-model="availSelectedSlots"
                    @change="availChecked = false"
                  />
                  <span class="ven-slot-time">{{ slot.label }}</span>
                </label>
              </div>
            </div>

            <button
              type="button"
              class="login-submit-btn"
              :disabled="!availSelectedSlots.length"
              @click="checkVenueAvailability"
            >
              Check Available Venues
            </button>
            </div>
          </div>

          <!-- Availability Results -->
          <div v-if="availChecked" class="ven-avail-results">
            <div class="ven-avail-res-head">
              <h3>Available Venues</h3>
              <span class="lec-count">
                {{ availableVenuesForSelection.length }} {{ availableVenuesForSelection.length === 1 ? 'venue' : 'venues' }}
              </span>
            </div>

            <div v-if="availLoading" class="lec-empty">
              <p>Checking live venue availability...</p>
            </div>

            <div v-else-if="availableVenuesForSelection.length" class="ven-list">
              <article
                v-for="venue in availableVenuesForSelection"
                :key="venue.id"
                class="ven-card ven-card-clickable"
                role="button"
                tabindex="0"
                @click="openVenueSchedule(venue)"
                @keydown.enter="openVenueSchedule(venue)"
              >
                <h2 class="ven-name">{{ venue.shortName ? (venue.shortName + ' - ' + venue.name) : venue.name }}</h2>
                <div class="ven-meta-list">
                  <span class="ven-location">Department: {{ venue.department || 'FSKSM' }}</span>
                  <span class="ven-location">Type: {{ venue.type || venue.floor || 'Room' }}</span>
                  <div class="ven-bottom-row">
                    <span class="ven-location">Capacity: {{ venue.capacity || '-' }}</span>
                    <span class="ven-code-tag">{{ venue.id }}</span>
                  </div>
                </div>
              </article>
            </div>

            <div v-else class="ui-empty-box">
              No venues are free for all selected time slots on this day.
            </div>
          </div>
        </div>
        </div>
      </template>

      <!-- Venue Schedule View (Week View Only) -->
      <template v-else>
        <div class="ven-body-pad">
        <div class="ven-sched-info ven-sched-card">
          <h2 class="ven-sched-name">{{ selectedVenue.shortName ? (selectedVenue.shortName + ' - ' + selectedVenue.name) : selectedVenue.name }}</h2>
          <div class="ven-meta-list">
            <span class="ven-location">Department: {{ selectedVenue.department || 'FSKSM' }}</span>
            <span class="ven-location">Type: {{ selectedVenue.type || selectedVenue.floor || 'Room' }}</span>
            <div class="ven-bottom-row">
              <span class="ven-location">Capacity: {{ selectedVenue.capacity || '-' }}</span>
              <span class="ven-code-tag">{{ selectedVenue.id }}</span>
            </div>
          </div>
        </div>

        <div class="tt-card">
          <header class="tt-card-header">
            <div
              class="tt-weekly-days-row"
              style="grid-template-columns: calc(51.68 * var(--u)) repeat(5, minmax(0, 1fr)); position: relative;"
            >
              <div aria-hidden="true"></div>
              <div
                v-for="day in weekDays"
                :key="day.key"
                class="tt-week-day-btn"
                :class="{ active: day.isToday }"
                style="padding: calc(6 * var(--u)) calc(1 * var(--u));"
              >
                <span style="font-size: calc(11 * var(--u));">{{ day.short }}</span>
              </div>
            </div>
          </header>

          <div class="tt-grid-body">
            <div class="tt-time-col" aria-hidden="true">
              <div v-for="hour in hours" :key="hour" class="tt-time-slot">
                {{ hour }}
              </div>
            </div>

            <div class="tt-events-area">
              <div class="tt-hour-lines" aria-hidden="true">
                <div v-for="hour in hours" :key="hour" class="tt-hour-line"></div>
              </div>

              <!-- Weekly View Columns -->
              <div class="tt-weekly-cols" style="grid-template-columns: repeat(5, minmax(0, 1fr));">
                <div v-for="day in weekDays" :key="day.key" class="tt-weekly-col">
                  <button
                    v-for="item in eventsForDay(day.key)"
                    :key="item.id"
                    type="button"
                    class="tt-week-event"
                    :style="eventBlockStyle(item)"
                    :title="item.code + ' ' + (item.courseName || item.title) + (item.section ? ' • ' + item.section : '') + ' (' + item.startHour + ':00 - ' + (item.startHour + item.durationHours) + ':00)'"
                    @click="selectedVenueEvent = item"
                  >
                    <span class="tt-week-event-code">{{ item.code }}</span>
                    <span class="tt-week-event-meta">{{ item.type === 'class' ? (item.section || 'Class') : (item.courseName || item.title) }}</span>
                    <span v-if="item.type === 'class' && item.lecturer && item.lecturer !== 'Faculty Lecturer'" class="tt-week-event-meta">{{ item.lecturer }}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Class Detail Modal -->
        <class-detail-modal
          :visible="Boolean(selectedVenueEvent)"
          :title="selectedVenueEvent ? selectedVenueEvent.code : ''"
          aria-label="Class Details"
          @close="selectedVenueEvent = null"
        >
          <template v-if="selectedVenueEvent">
            <p class="ven-name">{{ selectedVenueEvent.courseName || selectedVenueEvent.title }}</p>
            <p v-if="selectedVenueEvent.type === 'class'" class="ven-location">Section: {{ selectedVenueEvent.section || '-' }}</p>
            <p v-if="selectedVenueEvent.type === 'class'" class="ven-location">Lecturer: {{ selectedVenueEvent.lecturer || '-' }}</p>
            <p v-else-if="selectedVenueEvent.kodPerkara && selectedVenueEvent.catatan && selectedVenueEvent.kodPerkara !== selectedVenueEvent.catatan" class="ven-location">Remarks: {{ selectedVenueEvent.kodPerkara }}</p>
            <p class="ven-location">Time: {{ selectedVenueEvent.startHour }}:00 - {{ selectedVenueEvent.startHour + selectedVenueEvent.durationHours }}:00</p>
            <p class="ven-location">Room: {{ selectedVenue.id }}</p>
          </template>
        </class-detail-modal>
        </div>
      </template>
    </section>
  `
};
