/**
 * FILE PURPOSE: Admin-only Lecturer Workload Modal Card (Options API).
 * - Uses the same `.notif-modal-card` container style as the Timetable detail card.
 * - Reuses the shared `workloadData` calculated by the Analysis page (never recalculates itself).
 *   If not yet calculated in this session, emits `load-workload` so the root app computes it once
 *   and shares it between the Analysis page and Lecturer pages.
 * - Displays the exact same chart and text layout as the Analysis page Lecturer tab.
 */
export default {
  name: "LecturerWorkloadModal",
  props: {
    visible: {
      type: Boolean,
      default: false
    },
    lecturer: {
      type: Object,
      default: null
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
  emits: ["close", "load-workload"],
  computed: {
    workload() {
      if (!this.lecturer) return null;
      const targetId = String(this.lecturer.id || "").trim();
      const targetName = String(this.lecturer.name || "").trim().toUpperCase();
      const list = this.workloadData && Array.isArray(this.workloadData.lecturers)
        ? this.workloadData.lecturers
        : null;

      if (!list) return null;

      let match = list.find((l) => targetId && String(l.id || "").trim() === targetId);
      if (!match && targetName) {
        match = list.find((l) => String(l.name || "").trim().toUpperCase() === targetName);
      }

      if (match) return match;

      return {
        id: targetId,
        name: this.lecturer.name || "Lecturer",
        weeklyHours: 0,
        sectionsCount: Number(this.lecturer.sectionsCount || 0),
        coursesCount: Number(this.lecturer.subjectsCount || 0),
        consecutiveHours: 0,
        isActive: false,
        workloadCategory: "Unassigned",
        dailyHours: [
          { day: "Mon", hours: 0 },
          { day: "Tue", hours: 0 },
          { day: "Wed", hours: 0 },
          { day: "Thu", hours: 0 },
          { day: "Fri", hours: 0 }
        ],
        assignedCourses: []
      };
    }
  },
  watch: {
    visible(isOpen) {
      if (isOpen && !this.workloadData && !this.workloadLoading) {
        this.$emit("load-workload", false);
      }
    }
  },
  template: `
    <div v-if="visible" class="notif-modal-backdrop" @click.self="$emit('close')">
      <div class="notif-modal-card wl-modal-card" role="dialog" aria-modal="true" aria-label="Lecturer Workload Details">
        <div class="notif-modal-head wl-modal-head">
          <div class="ana-row-stack wl-modal-head-info">
            <h2 class="notif-modal-title wl-modal-title">{{ (workload && workload.name) || (lecturer && lecturer.name) || 'Workload' }}</h2>
            <span v-if="workload" class="density-slot-sub">
              {{ workload.sectionsCount }} sections &middot; {{ workload.coursesCount }} courses &middot; {{ workload.consecutiveHours }}h max consecutive
            </span>
          </div>
          <div class="wl-modal-head-actions">
            <span
              v-if="workload"
              class="ven-status-tag"
              :class="workload.isActive ? (workload.workloadCategory === 'Overloaded' ? 'tag-used' : 'tag-available') : 'tag-past'"
            >
              {{ workload.isActive ? workload.weeklyHours + ' hrs/wk' : 'Unassigned' }}
            </span>
            <button type="button" class="notif-close-btn" aria-label="Close workload details" @click="$emit('close')">
              &times;
            </button>
          </div>
        </div>

        <p v-if="workloadLoading && !workload" class="adm-tt-status">Loading workload data...</p>
        <p v-else-if="workloadError && !workload" class="login-error">{{ workloadError }}</p>

        <template v-else-if="workload">
          <!-- Same compact 5-day sparkline & breakdown style as Analysis page Lecturer tab -->
          <div v-if="workload.isActive" class="wl-spark-row">
            <div v-for="d in workload.dailyHours" :key="'sp-' + d.day" class="wl-spark-item">
              <div class="wl-spark-track">
                <div
                  class="wl-spark-fill"
                  :style="{
                    height: d.hours > 0 ? Math.min(100, d.hours * 22) + '%' : '0%',
                    backgroundColor: workload.workloadCategory === 'Overloaded' ? '#D97706' : '#0077A8'
                  }"
                ></div>
              </div>
              <span class="wl-spark-lbl">{{ d.day.charAt(0) }}</span>
            </div>
          </div>

          <div class="density-slot-detail">
            <template v-if="workload.isActive">
              <div class="wl-mini-days">
                <div v-for="d in workload.dailyHours" :key="'bar-' + d.day" class="wl-mini-day-col">
                  <span class="wl-mini-day-val">{{ d.hours }}h</span>
                  <div class="wl-mini-day-track">
                    <div class="wl-mini-day-fill" :style="{ height: Math.min(100, d.hours * 16) + '%' }"></div>
                  </div>
                  <span class="wl-mini-day-lbl">{{ d.day }}</span>
                </div>
              </div>

              <div v-if="workload.assignedCourses && workload.assignedCourses.length" class="density-class-list">
                <div v-for="c in workload.assignedCourses" :key="c.code" class="density-class-item">
                  <div class="wl-lec-course-info">
                    <span class="density-class-name">{{ c.code }} {{ c.name }}</span>
                    <span class="density-slot-sub">Sec {{ c.sections.join(', ') }}</span>
                  </div>
                  <span class="density-class-count">{{ c.hours }}h</span>
                </div>
              </div>
            </template>
            <p v-else class="ana-clash-meta density-no-class-text">
              {{ (workload.sectionsCount > 0 || workload.coursesCount > 0)
                ? 'Unassigned (0 scheduled Mon\u2013Fri teaching hours; has ' + workload.sectionsCount + ' unscheduled section/course)'
                : 'Unassigned (0 assigned sections or courses this semester)' }}
            </p>
          </div>
        </template>
      </div>
    </div>
  `
};

