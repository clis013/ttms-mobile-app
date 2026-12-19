import api from "../../services/api.js";
import LecturerWorkloadModal from "../../components/LecturerWorkloadModal.js";

/**
 * FILE PURPOSE: Shared Lecturer Information & Weekly Schedule Page (Options API — US006).
 * - Shown when tapping any lecturer card in `LecturerListPage`.
 * - Top card displays:
 *     1. Lecturer profile illustration + Name + total subjects/sections/students summary
 *     2. Each Subject & Section taught in the active semester with enrolled Student count
 *        (fetched live from `api.getLecturerSubjects(id)` -> `?entity=pensyarah_subjek`)
 * - Bottom section displays:
 *     • Refined 5-white-strip Mon–Fri Weekly Teaching Schedule (`api.getTimetable("Lecturer", id)`)
 *     • Clickable pastel class blocks opening a centered Class Detail modal
 */
export default {
  name: "LecturerDetailPage",
  components: {
    LecturerWorkloadModal
  },
  props: {
    currentRole: {
      type: String,
      default: "Student"
    },
    routeParams: {
      type: Object,
      default: () => ({})
    },
    workloadData: {
      type: Object,
      default: null
    },
    workloadLoading: {
      type: Boolean,
      default: false
    },
    workloadError: {
      type: String,
      default: ""
    }
  },
  emits: ["load-workload"],
  data() {
    return {
      selectedEvent: null,
      workloadModalOpen: false,
      loading: false,
      hours: [
        "8:00", "9:00", "10:00", "11:00", "12:00", "13:00",
        "14:00", "15:00", "16:00", "17:00", "18:00", "19:00"
      ],
      weekDays: api.getCurrentWeekDays(),
      taughtSubjects: [],
      scheduleEvents: []
    };
  },
  computed: {
    summaryStats() {
      if (this.taughtSubjects.length) {
        const uniqueCodes = new Set(this.taughtSubjects.map((s) => s.code).filter(Boolean));
        const totalStudents = this.taughtSubjects.reduce(
          (sum, s) => sum + (Number(s.studentsCount) || 0),
          0
        );
        return {
          subjects: uniqueCodes.size,
          sections: this.taughtSubjects.length,
          students: totalStudents
        };
      }
      return {
        subjects: Number(this.routeParams.subjectsCount ?? 0),
        sections: Number(this.routeParams.sectionsCount ?? 0),
        students: Number(this.routeParams.studentsCount ?? 0)
      };
    },

    workloadLecturerTarget() {
      return {
        id: this.routeParams.lecturerId || "",
        name: this.routeParams.lecturerName || "Lecturer",
        subjectsCount: this.summaryStats.subjects,
        sectionsCount: this.summaryStats.sections
      };
    }
  },
  watch: {
    "routeParams.lecturerId": "loadLecturerData",
    currentRole(role) {
      if (role !== "Admin") {
        this.workloadModalOpen = false;
      }
    }
  },
  mounted() {
    this.weekDays = api.getCurrentWeekDays();
    this.loadLecturerData();
  },
  methods: {
    async loadLecturerData() {
      this.taughtSubjects = [];
      this.scheduleEvents = [];
      this.selectedEvent = null;
      const id = this.routeParams.lecturerId;
      if (!id) return;

      this.loading = true;
      try {
        const [subjects, schedule] = await Promise.all([
          api.getLecturerSubjects(id),
          api.getTimetable("Lecturer", id)
        ]);
        if (Array.isArray(subjects)) {
          this.taughtSubjects = subjects.slice().sort((a, b) => {
            const codeCmp = String(a.code || "").localeCompare(String(b.code || ""));
            if (codeCmp !== 0) return codeCmp;
            return (Number(a.section) || 0) - (Number(b.section) || 0);
          });
        }
        if (Array.isArray(schedule)) {
          this.scheduleEvents = schedule;
        }
      } finally {
        this.loading = false;
      }
    },

    layoutDayLanes(rawList) {
      const list = rawList.slice().sort((a, b) => a.startHour - b.startHour);
      const positioned = [];
      let cluster = [];
      let clusterEnd = -1;

      function flushCluster() {
        if (!cluster.length) return;
        const total = cluster.length;
        cluster.forEach((ev, idx) => {
          positioned.push({
            ...ev,
            laneIndex: idx,
            totalLanes: total
          });
        });
        cluster = [];
      }

      list.forEach((ev) => {
        const evEnd = ev.startHour + ev.durationHours;
        if (cluster.length && ev.startHour >= clusterEnd) {
          flushCluster();
        }
        cluster.push(ev);
        clusterEnd = Math.max(clusterEnd, evEnd);
      });
      flushCluster();
      return positioned;
    },

    eventsForDay(dayKey) {
      return this.layoutDayLanes(
        this.scheduleEvents.filter((item) => item.day === dayKey)
      );
    },

    displayCourseName(item) {
      if (item.courseName && item.courseName !== item.code) {
        return item.courseName;
      }
      const raw = String(item.title || item.code || "").trim();
      if (item.code && raw.toUpperCase().startsWith(String(item.code).toUpperCase())) {
        const stripped = raw.slice(String(item.code).length).trim();
        if (stripped) return stripped;
      }
      return raw;
    },

    displayShortSection(item) {
      const raw = String(item.section || "").trim();
      if (!raw) return "";
      return raw.replace(/^Section\s+/i, "Sec ").replace(/\s*\(.*\)$/, "");
    },

    courseTitleClampStyle(item) {
      const dur = Number(item.durationHours) || 1;
      const maxLines = dur >= 3 ? 4 : dur >= 2 ? 3 : 1;
      return {
        WebkitLineClamp: String(maxLines),
        lineClamp: String(maxLines)
      };
    },

    stripBlockStyle(item) {
      const slotH = 49.8;
      const topUnits = 3.5 + (item.startHour - 8) * slotH;
      const heightUnits = item.durationHours * slotH - 5;
      const base = {
        top: `calc(${topUnits} * var(--u))`,
        height: `calc(${heightUnits} * var(--u))`,
        backgroundColor: item.color || "#D7E8FF"
      };
      const total = item.totalLanes || 1;
      const lane = item.laneIndex || 0;
      if (total <= 1) return base;
      const pct = 100 / total;
      return {
        ...base,
        left: `calc(${lane * pct}% + 1 * var(--u))`,
        right: "auto",
        width: `calc(${pct}% - 2 * var(--u))`
      };
    }
  },
  template: `
    <section class="lec-detail-view">
      <!-- Top Lecturer Profile + Subjects & Sections Card -->
      <article class="lec-detail-card">
        <div class="lec-detail-header">
         

          <div class="lec-detail-head-info">
            <div class="lec-detail-title-row">
              <h1 class="lec-detail-title">{{ routeParams.lecturerName || "Lecturer" }}</h1>
              <button
                v-if="currentRole === 'Admin'"
                type="button"
                class="lec-workload-btn"
                @click="workloadModalOpen = true"
              >
                Workload
              </button>
            </div>
            <p class="lec-detail-sub">
              {{ summaryStats.subjects }} {{ summaryStats.subjects === 1 ? 'Subject' : 'Subjects' }}
              &bull;
              {{ summaryStats.sections }} {{ summaryStats.sections === 1 ? 'Section' : 'Sections' }}
              &bull;
              {{ summaryStats.students }} {{ summaryStats.students === 1 ? 'Student' : 'Students' }}
            </p>
          </div>
        </div>

        <!-- Taught Subjects & Sections List -->
        <div class="lec-taught-box">

          <div v-if="loading && !taughtSubjects.length" class="lec-taught-empty">
            Loading assigned subjects...
          </div>

          <div v-else-if="taughtSubjects.length" class="lec-taught-list">
            <div v-for="sub in taughtSubjects" :key="sub.id" class="lec-taught-row">
              <div class="lec-taught-course">
                <span class="lec-taught-dot" :style="{ backgroundColor: sub.color }" aria-hidden="true"></span>
                <div class="lec-taught-names">
                  <span class="lec-taught-code">{{ sub.code }}</span>
                  <span class="lec-taught-title">{{ sub.name }}</span>
                </div>
              </div>

              <div class="lec-taught-badges">
                <span class="lec-sec-badge">Sec {{ sub.section }}</span>
                <span class="lec-stu-badge" title="Enrolled students">
                  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5s-3 1.34-3 3 1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z" />
                  </svg>
                  <span>{{ sub.studentsCount }}</span>
                </span>
              </div>
            </div>
          </div>

          <div v-else class="lec-taught-empty">
            No teaching sections assigned for this semester.
          </div>
        </div>
      </article>

      <!-- Weekly Teaching Schedule (5-Strip Style) -->
      
      <div class="tt-strip-head-row">
        <div class="tt-strip-head-spacer" aria-hidden="true"></div>
        <div class="tt-strip-days-grid">
          <div v-for="day in weekDays" :key="day.key" class="tt-strip-day-label">
            <span class="tt-strip-day-num">{{ day.dateNum }}</span>
            <span class="tt-strip-day-name">{{ day.short }}</span>
          </div>
        </div>
      </div>

      <div class="tt-strip-grid">
        <div class="tt-strip-time-col" aria-hidden="true">
          <div v-for="hour in hours" :key="hour" class="tt-strip-time-slot">
            {{ hour }}
          </div>
        </div>

        <div class="tt-strip-cols-grid">
          <div v-for="day in weekDays" :key="day.key" class="tt-strip-col">
            <button
              v-for="item in eventsForDay(day.key)"
              :key="item.id"
              type="button"
              class="tt-strip-block"
              :class="{ 'tt-strip-block-split': item.totalLanes > 1 }"
              :style="stripBlockStyle(item)"
              :title="item.title + ' • ' + item.section + ' • ' + item.venue"
              @click="selectedEvent = item"
            >
              <span class="tt-strip-block-title" :style="courseTitleClampStyle(item)">
                {{ displayCourseName(item) }}
              </span>
              <span class="tt-strip-block-sub">{{ displayShortSection(item) }}</span>
              <span class="tt-strip-block-sub">{{ item.venue }}</span>
            </button>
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
            <p class="ven-name">{{ displayCourseName(selectedEvent) }}</p>
            <p class="ven-location">Section: {{ selectedEvent.section }}</p>
            <p v-if="selectedEvent.studentsCount !== null && selectedEvent.studentsCount !== undefined" class="ven-location">
              Students: {{ selectedEvent.studentsCount }}
            </p>
            <p class="ven-location">Lecturer: {{ routeParams.lecturerName || selectedEvent.lecturer || 'Faculty Lecturer' }}</p>
            <p class="ven-location">Time: {{ selectedEvent.startHour }}:00 - {{ selectedEvent.startHour + selectedEvent.durationHours }}:00</p>
            <p class="ven-location">Venue: {{ selectedEvent.venue }}</p>
          </div>
        </div>
      </div>

      <!-- Admin-only Lecturer Workload Modal Card -->
      <lecturer-workload-modal
        :visible="workloadModalOpen"
        :lecturer="workloadLecturerTarget"
        :workload-data="workloadData"
        :workload-loading="workloadLoading"
        :workload-error="workloadError"
        @load-workload="$emit('load-workload', $event)"
        @close="workloadModalOpen = false"
      ></lecturer-workload-modal>
    </section>
  `
};
