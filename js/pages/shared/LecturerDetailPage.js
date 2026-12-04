/**
 * FILE PURPOSE: Shared Lecturer Weekly Schedule Inner Page (Options API).
 * - Shown when clicking any lecturer card in LecturerListPage.
 * - Displays the lecturer's info summary card and a Mon-Fri Google Calendar-style weekly grid.
 */
(function () {
  const SCHEDULES_BY_LECTURER = {
  L1012: [
    { id: "g1", day: "mon", startHour: 10, durationHours: 2, code: "SECV3104", title: "SECV3104 Application Development", section: "Sec 01", venue: "N28 DK2", color: "#D7E8FF" },
    { id: "g2", day: "tue", startHour: 14, durationHours: 2, code: "SECV3213", title: "SECV3213 Computer Graphics", section: "Sec 02", venue: "N28a BT1", color: "#F6D7FF" },
    { id: "g3", day: "wed", startHour: 9, durationHours: 2, code: "SECV3104", title: "SECV3104 Application Development", section: "Sec 02", venue: "Hyflex Room", color: "#DFF5D8" },
    { id: "g4", day: "thu", startHour: 11, durationHours: 2, code: "SECV3213", title: "SECV3213 Computer Graphics", section: "Sec 01", venue: "N28 BK3", color: "#FFE6C9" }
  ],
  L1024: [
    { id: "a1", day: "mon", startHour: 8, durationHours: 2, code: "SECV3104", title: "SECV3104 Application Development", section: "Sec 03", venue: "N28 BK2", color: "#FFE6C9" },
    { id: "a2", day: "wed", startHour: 14, durationHours: 2, code: "SECV3213", title: "SECV3213 Computer Graphics", section: "Sec 01", venue: "Graphics Studio 1", color: "#D7E8FF" },
    { id: "a3", day: "fri", startHour: 10, durationHours: 2, code: "SECV4213", title: "SECV4213 Virtual Reality", section: "Sec 01", venue: "N28a BT2", color: "#DFF5D8" }
  ],
  L1038: [
    { id: "s1", day: "tue", startHour: 8, durationHours: 2, code: "SECI1013", title: "SECI1013 Discrete Structure", section: "Sec 05", venue: "N28 BK3", color: "#D7E8FF" },
    { id: "s2", day: "tue", startHour: 11, durationHours: 2, code: "SECI1013", title: "SECI1013 Discrete Structure", section: "Sec 02", venue: "N28 BK5", color: "#FFF3C4" },
    { id: "s3", day: "thu", startHour: 15, durationHours: 2, code: "SECV2113", title: "SECV2113 HCI", section: "Sec 01", venue: "Hyflex Room", color: "#F6D7FF" }
  ]
};

const DEFAULT_SCHEDULE = [
  { id: "d1", day: "mon", startHour: 9, durationHours: 2, code: "SECJ1013", title: "SECJ1013 Programming Technique I", section: "Sec 01", venue: "N28a BT2", color: "#DFF5D8" },
  { id: "d2", day: "wed", startHour: 11, durationHours: 2, code: "SECR1013", title: "SECR1013 Digital Logic", section: "Sec 02", venue: "N28 DK1", color: "#D7E8FF" },
  { id: "d3", day: "thu", startHour: 14, durationHours: 2, code: "SECD2523", title: "SECD2523 Database", section: "Sec 01", venue: "N28 BK4", color: "#FFE6C9" }
];

  window.TTMS.pages.shared.LecturerDetailPage = {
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
      // TODO (TEAMMATE): Fallback schedules per lecturer ID — replaced via api.getLecturerSchedule(lecturerId)
      scheduleEvents: DEFAULT_SCHEDULE
    };
  },
  watch: {
    "routeParams.lecturerId": "loadLecturerSchedule"
  },
  mounted() {
    this.loadLecturerSchedule();
  },
  methods: {
    syncFallbackSchedule() {
      const id = this.routeParams.lecturerId;
      this.scheduleEvents = (id && SCHEDULES_BY_LECTURER[id]) ? SCHEDULES_BY_LECTURER[id] : DEFAULT_SCHEDULE;
    },

    async loadLecturerSchedule() {
      this.syncFallbackSchedule();
      this.selectedEvent = null;
      const id = this.routeParams.lecturerId;
      if (!id) return;
      // CURRENT: Loads fallback schedule by lecturer ID, then calls `api.getLecturerSchedule(id)`.
      // WHAT TO CHANGE (SinQi): Implement `api.getLecturerSchedule(id)` in `api.js` using
      // `?entity=pensyarah_subjek&no_pekerja={id}` -> `?entity=jadual_subjek` + `mergeConsecutiveSlots()`.
      // (See working reference in `api.fetchLiveLecturerExample()` / `MoreDemoPage.js`.)
      const remote = await window.TTMS.services.api.getLecturerSchedule(id);
      if (remote && Array.isArray(remote.schedule)) {
        this.scheduleEvents = remote.schedule;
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

        <div v-if="selectedEvent" class="adm-tt-detail-bar">
          <div class="adm-tt-detail-info">
            <p class="adm-tt-detail-title">
              {{ selectedEvent.title }} ({{ selectedEvent.section }})
            </p>
            <p class="adm-tt-detail-sub">
              {{ selectedEvent.venue }} • {{ selectedEvent.startHour }}:00 – {{ selectedEvent.startHour + selectedEvent.durationHours }}:00
            </p>
          </div>
          <button
            type="button"
            class="adm-tt-detail-close"
            aria-label="Close course details"
            @click="selectedEvent = null"
          >
            &times;
          </button>
        </div>
      </div>
    </section>
  `
  };
})();
