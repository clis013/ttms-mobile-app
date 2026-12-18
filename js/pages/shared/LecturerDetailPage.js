import api from "../../services/api.js";

/**
 * FILE PURPOSE: Shared Lecturer Weekly Schedule Inner Page (Options API).
 * - Shown when clicking any lecturer card in LecturerListPage.
 * - Displays the lecturer's info summary card and a Mon-Fri weekly grid.
 */
export default {
  name: "LecturerDetailPage",
  props: {
    routeParams: {
      type: Object,
      default: () => ({})
    }
  },
  data() {
    return {
      selectedEvent: null,
      hours: [
        "8:00", "9:00", "10:00", "11:00", "12:00", "13:00",
        "14:00", "15:00", "16:00", "17:00", "18:00", "19:00"
      ],
      weekDays: [
        { key: "mon", short: "Mon", dateNum: "07" },
        { key: "tue", short: "Tue", dateNum: "08" },
        { key: "wed", short: "Wed", dateNum: "09" },
        { key: "thu", short: "Thu", dateNum: "10" },
        { key: "fri", short: "Fri", dateNum: "11" }
      ],
      scheduleEvents: []
    };
  },
  watch: {
    "routeParams.lecturerId": "loadLecturerSchedule"
  },
  mounted() {
    this.loadLecturerSchedule();
  },
  methods: {
    async loadLecturerSchedule() {
      this.scheduleEvents = [];
      this.selectedEvent = null;
      const id = this.routeParams.lecturerId;
      if (!id) return;
      // CURRENT: Loads fallback schedule by lecturer ID, then calls `api.getLecturerSchedule(id)`.
      // WHAT TO CHANGE (SinQi): Implement `api.getLecturerSchedule(id)` in `api.js` using
      // `?entity=pensyarah_subjek&no_pekerja={id}` -> `?entity=jadual_subjek` + `mergeConsecutiveSlots()`.
      // (See working reference in `api.fetchLiveLecturerExample()` / `MoreDemoPage.js`.)
      const remote = await api.getTimetable("Lecturer", id);
      if (Array.isArray(remote)) {
        this.scheduleEvents = remote;
      }
    },

    eventsForDay(dayKey) {
      return this.scheduleEvents.filter((item) => item.day === dayKey);
    },

    // Calculates vertical position (top) and height of each class block based on its startHour & duration
    eventBlockStyle(item) {
      const topUnits = 9 + (item.startHour - 8) * 49.5;
      const heightUnits = item.durationHours * 49.5 - 2;
      return {
        top: `calc(${topUnits} * var(--u))`,
        height: `calc(${heightUnits} * var(--u))`,
        backgroundColor: item.color
      };
    }
  },
  // HTML UI OUTPUT: Lecturer summary card + Mon-Fri weekly timetable grid + tapped class detail bar
  template: `
    <section class="lec-detail-page">
      <!-- Lecturer Summary Header Card -->
      <article class="lec-detail-summary">
        <div class="lec-card-header-row">
          <h1 class="lec-name">{{ routeParams.lecturerName || "Dr. Goh Eg Su" }}</h1>
          <span class="lec-curr-pill">{{ routeParams.curriculum || "SECVH" }}</span>
        </div>

        <div class="lec-meta-lines">
          <span class="lec-meta-line">{{ routeParams.role || "Senior Lecturer" }}</span>
          <span class="lec-meta-line">Room: {{ routeParams.office || "N28-312" }} • {{ routeParams.email || "gohegsu@utm.my" }}</span>
        </div>
      </article>

      <!-- Lecturer Weekly Timetable View -->
      <div class="tt-card">
        <header class="tt-card-header">
          <div class="tt-weekly-days-row">
            <div></div>
            <div
              v-for="day in weekDays"
              :key="day.key"
              class="tt-week-day-btn"
              style="cursor: default;"
            >
              <span>{{ day.short }}</span>
              <span class="tt-week-day-num">{{ day.dateNum }}</span>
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

            <div class="tt-weekly-cols">
              <div v-for="day in weekDays" :key="day.key" class="tt-weekly-col">
                <button
                  v-for="item in eventsForDay(day.key)"
                  :key="item.id"
                  type="button"
                  class="tt-week-event"
                  :style="eventBlockStyle(item)"
                  :title="item.title + ' • ' + item.section + ' • ' + item.venue"
                  @click="selectedEvent = item"
                >
                  <span class="tt-week-event-code">{{ item.code }}</span>
                  <span class="tt-week-event-meta">{{ item.section }}</span>
                  <span class="tt-week-event-meta">{{ item.venue }}</span>
                </button>
              </div>
            </div>
          </div>
        </div>

      <!-- Class Detail Modal -->
      <div v-if="selectedEvent" class="notif-modal-backdrop" @click.self="selectedEvent = null">
        <div class="notif-modal-card" role="dialog" aria-modal="true" aria-label="Class Details">
          <div class="notif-modal-head">
            <h2 class="notif-modal-title">{{ selectedEvent.code }}</h2>
            <button type="button" class="notif-close-btn" aria-label="Close class details" @click="selectedEvent = null">
              &times;
            </button>
          </div>
          <div class="ven-list" style="gap: calc(6 * var(--u));">
            <p class="ven-name">{{ selectedEvent.courseName || selectedEvent.title }}</p>
            <p class="ven-location">Section: {{ selectedEvent.section }}</p>
            <p class="ven-location">Lecturer: {{ routeParams.lecturerName || selectedEvent.lecturer || 'Faculty Lecturer' }}</p>
            <p class="ven-location">Time: {{ selectedEvent.startHour }}:00 - {{ selectedEvent.startHour + selectedEvent.durationHours }}:00</p>
            <p class="ven-location">Venue: {{ selectedEvent.venue }}</p>
          </div>
        </div>
      </div>
    </section>
  `
  };