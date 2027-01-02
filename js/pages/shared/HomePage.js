import api from "../../services/api.js";
import auth from "../../services/auth.js";
import clashDemoData from "../../services/clashDemoData.js";

/**
 * HomePage.js — FRONTEND VIEW (Options API: Role-Based Analytic Dashboard)
 * -----------------------------------------------------------------------------
 * Matches the refined Figma Home Page design and connects to live TTMS data:
 *  1. Top Navy-Blue Hero Band:
 *     - "Your Next Class" card with section, venue & live countdown hourglass
 *     - "Today's Snapshot" 3-column card (Class count, Gap hours, Clashes)
 *  2. Quick Action Grid (Timetable, Lecturer, Clash, Venue; + Student for Admin)
 *  3. Bottom Section:
 *     - Student & Lecturer: "Upcoming Schedule" vertical time-sequenced timeline
 *     - Admin: "Attention & Alerts" list
 */
export default {
  name: "HomePage",
  props: {
    currentRole: {
      type: String,
      default: "Student"
    },
    clashReport: {
      type: Object,
      default: null
    },
    clashLoading: {
      type: Boolean,
      default: false
    },
    clashDemoMode: {
      type: Boolean,
      default: false
    }
  },
  emits: ["navigate"],
  data() {
    return {
      rawTimetable: null,
      loadingTimetable: false,
      nowTick: Date.now(),
      clockTimer: null,
      adminLowEnrollCount: null,
      adminOverloadedCount: null,

      // Sample schedules (displayed when demo/fallback account has no live TTMS records)
      studentSchedules: [
        {
          id: "stu-thu-1",
          day: "thu",
          startHour: 10,
          durationHours: 3,
          title: "SCSE1224 Computer Organization",
          section: "Section 01",
          venue: "N28 BK3"
        },
        {
          id: "stu-thu-2",
          day: "thu",
          startHour: 10,
          durationHours: 2,
          title: "SCSE2133 System Analysis & Design",
          section: "Section 01",
          venue: "N28 DK1"
        },
        {
          id: "stu-thu-3",
          day: "thu",
          startHour: 14,
          durationHours: 2,
          title: "SCSE2123 Web Programming",
          section: "Section 04",
          venue: "N28a BT2"
        },
        {
          id: "stu-mon-1",
          day: "mon",
          startHour: 8,
          durationHours: 2,
          title: "SCSE2103 Database",
          section: "Section 01",
          venue: "N28 BK2"
        },
        {
          id: "stu-mon-2",
          day: "mon",
          startHour: 8,
          durationHours: 2,
          title: "SECV2113 Human Computer Interaction",
          section: "Section 01",
          venue: "N28a BT1"
        },
        {
          id: "stu-tue-1",
          day: "tue",
          startHour: 14,
          durationHours: 2,
          title: "SCSE2123 Web Programming",
          section: "Section 04",
          venue: "N28a BT2"
        },
        {
          id: "stu-wed-1",
          day: "wed",
          startHour: 9,
          durationHours: 2,
          title: "SCSR2043 Operating Systems",
          section: "Section 05",
          venue: "N28 BK5"
        }
      ],

      lecturerSchedules: [
        {
          id: "lec-thu-1",
          day: "thu",
          startHour: 8,
          durationHours: 2,
          title: "SECI1013 Discrete Structure",
          section: "Section 01",
          venue: "N28 BK3"
        },
        {
          id: "lec-thu-2",
          day: "thu",
          startHour: 11,
          durationHours: 2,
          title: "SECV3104 Application Development",
          section: "Section 01",
          venue: "N28 DK2"
        },
        {
          id: "lec-thu-3",
          day: "thu",
          startHour: 14,
          durationHours: 2,
          title: "SECV3213 Computer Graphics",
          section: "Section 02",
          venue: "N28a BT1"
        },
        {
          id: "lec-mon-1",
          day: "mon",
          startHour: 8,
          durationHours: 2,
          title: "SECI1013 Discrete Structure",
          section: "Section 01",
          venue: "N28 BK3"
        },
        {
          id: "lec-tue-1",
          day: "tue",
          startHour: 14,
          durationHours: 2,
          title: "SECV3104 Application Development",
          section: "Section 01",
          venue: "N28 DK2"
        },
        {
          id: "lec-tue-2",
          day: "tue",
          startHour: 14,
          durationHours: 2,
          title: "SECV2113 Human Computer Interaction",
          section: "Section 03",
          venue: "Hyflex Room"
        },
        {
          id: "lec-wed-1",
          day: "wed",
          startHour: 10,
          durationHours: 2,
          title: "SECV3213 Computer Graphics",
          section: "Section 02",
          venue: "N28a BT1"
        }
      ],

      adminAlerts: [
        {
          id: "alt-1",
          tag: "CLASH",
          level: "urgent",
          title: "Time Clash: SECI1013 Sec 02 & SECR1013 Sec 01",
          detail: "SECVH Year 1",
          meta: "Tue 10:00 – 12:00",
          route: "analysis",
          params: { tab: "clash" }
        },
        {
          id: "alt-2",
          tag: "NO LEC",
          level: "warn",
          title: "Unassigned Lecturer: SECV3213 Section 03",
          detail: "SECVH Year 3",
          meta: "Needs Advisor Action",
          route: "timetable"
        },
        {
          id: "alt-3",
          tag: "ROOM",
          level: "urgent",
          title: "Venue Double-Booked: N28 BK3",
          detail: "SECJH / SECVH",
          meta: "Wed 08:00 – 10:00",
          route: "venues"
        }
      ]
    };
  },
  computed: {
    quickButtons() {
      if (this.currentRole === "Admin" || this.currentRole === "Lecturer") {
        return [
          { id: "timetable", label: "Timetable", route: "timetable", icon: "timetable" },
          { id: "lecturers", label: "Lecturer", route: "lecturers", icon: "lecturers" },
          { id: "clash", label: "Clash", route: "analysis", params: { tab: "clash" }, icon: "clash" },
          { id: "venues", label: "Venue", route: "venues", icon: "venues" },
          { id: "students", label: "Student", route: "students", icon: "students" }
        ];
      }

      return [
        { id: "timetable", label: "Timetable", route: "timetable", icon: "timetable" },
        { id: "lecturers", label: "Lecturer", route: "lecturers", icon: "lecturers" },
        { id: "clash", label: "Clash", route: "analysis", params: { tab: "clash" }, icon: "clash" },
        { id: "venues", label: "Venue", route: "venues", icon: "venues" }
      ];
    },

    // Active timetable blocks:
    //   1. Demo clash mode -> generated TTMS-format schedule from clashDemoData.js
    //   2. Live TTMS data  -> fetched personal timetable when non-empty
    //   3. Fallback        -> sample multi-day schedule so Home is never empty
    timetableBlocks() {
      if (this.clashDemoMode && this.currentRole !== "Admin") {
        const demoCourseNames = {
          SCSE1224: "Computer Organization",
          SCSE2133: "System Analysis & Design",
          SCSE2103: "Database",
          SCSE2123: "Web Programming",
          SCSR2043: "Operating Systems",
          SECV2113: "Human Computer Interaction",
          SECV3104: "Application Development",
          SECI1013: "Discrete Structure",
          SECV3213: "Computer Graphics"
        };
        const sourceCourses = this.currentRole === "Lecturer"
          ? clashDemoData.lecturer.assignedCourses
          : clashDemoData.student.enrolledCourses;
        const blocks = [];
        for (let i = 0; i < sourceCourses.length; i++) {
          const item = sourceCourses[i];
          const slots = clashDemoData.subjectSchedules[item.label] || [];
          const paddedSec = String(item.section).padStart(2, "0");
          const courseName = demoCourseNames[item.code] || item.code;
          const byDay = {};
          for (let j = 0; j < slots.length; j++) {
            const s = slots[j];
            const dKey = api.mapTtmsDayToKey(s.hari);
            const hour = api.mapTtmsSlotToHour(s.masa);
            const venue = (s.ruang && (s.ruang.nama_ruang_singkatan || s.ruang.kod_ruang)) || "TBA";
            if (!byDay[dKey]) byDay[dKey] = [];
            byDay[dKey].push({ hour, venue });
          }
          for (const dKey in byDay) {
            const sorted = byDay[dKey].slice().sort((a, b) => a.hour - b.hour);
            let current = null;
            for (let k = 0; k < sorted.length; k++) {
              const slot = sorted[k];
              if (current && current.startHour + current.durationHours === slot.hour && current.venue === slot.venue) {
                current.durationHours += 1;
              } else {
                if (current) blocks.push(current);
                current = {
                  id: `demo-${item.label}-${dKey}-${slot.hour}`,
                  day: dKey,
                  startHour: slot.hour,
                  durationHours: 1,
                  code: item.code,
                  title: `${item.code} ${courseName}`,
                  section: `Section ${paddedSec}`,
                  venue: slot.venue
                };
              }
            }
            if (current) blocks.push(current);
          }
        }
        return blocks;
      }

      if (Array.isArray(this.rawTimetable) && this.rawTimetable.length > 0) {
        return this.rawTimetable;
      }
      return this.currentRole === "Lecturer" ? this.lecturerSchedules : this.studentSchedules;
    },

    // Finds the next upcoming (or currently ongoing) class with a live countdown label
    nextClass() {
      const blocks = this.timetableBlocks;
      if (!Array.isArray(blocks) || !blocks.length) return null;

      const dayToJs = { mon: 1, tue: 2, wed: 3, thu: 4, fri: 5 };
      const dayLabels = { mon: "Mon", tue: "Tue", wed: "Wed", thu: "Thu", fri: "Fri" };
      const now = api.getNow(this.nowTick);
      const curJsDay = now.getDay(); // 0=Sun .. 6=Sat
      const curMins = now.getHours() * 60 + now.getMinutes();

      const valid = blocks.filter((b) => dayToJs[b.day || b.dayKey]);
      if (!valid.length) return null;

      // 1. Check if a class is currently ongoing right now
      for (const b of valid) {
        const dKey = b.day || b.dayKey;
        const tDay = dayToJs[dKey];
        const startM = (Number(b.startHour) || 8) * 60;
        const endM = startM + (Number(b.durationHours) || 1) * 60 - 10;
        if (tDay === curJsDay && curMins >= startM && curMins < endM) {
          const left = endM - curMins;
          const statusBottom =
            left < 60
              ? `${left} mins`
              : `${Math.floor(left / 60)}h ${left % 60}m`;
          return {
            day: dKey,
            title: b.title || b.code,
            section: b.section || "-",
            venue: b.venue || "TBA",
            statusTop: "Ends in",
            statusBottom
          };
        }
      }

      // 2. Otherwise pick the soonest upcoming class in the weekly cycle
      let best = null;
      let bestDiff = Infinity;

      valid.forEach((b) => {
        const dKey = b.day || b.dayKey;
        const tDay = dayToJs[dKey];
        const startH = Number(b.startHour) || 8;
        const startM = startH * 60;
        const dayDiff = tDay - curJsDay;
        let diff = dayDiff * 1440 + (startM - curMins);
        if (diff <= 0) diff += 7 * 1440;
        if (diff < bestDiff) {
          bestDiff = diff;
          best = { block: b, dKey, tDay, startH, diff };
        }
      });

      if (!best) return null;

      let statusTop = "Starts in";
      let statusBottom = "";
      const sameDayToday = best.tDay === curJsDay && best.diff < 1440;

      if (best.diff < 60) {
        statusTop = "Starts in";
        statusBottom = `${best.diff} mins`;
      } else if (sameDayToday) {
        const hrs = Math.floor(best.diff / 60);
        const mins = best.diff % 60;
        statusTop = "Starts in";
        statusBottom = mins > 0 ? `${hrs}h ${mins}m` : `${hrs} hrs`;
      } else {
        const tomorrowJs = (curJsDay + 1) % 7;
        statusTop = best.tDay === tomorrowJs ? "Tomorrow" : `${dayLabels[best.dKey]}`;
        statusBottom = `${best.startH}:00`;
      }

      return {
        day: best.dKey,
        title: best.block.title || best.block.code,
        section: best.block.section || "-",
        venue: best.block.venue || "TBA",
        statusTop,
        statusBottom
      };
    },

    // Computes Admin Attention & Alerts from proactive clash detection report
    displayedAdminAlerts() {
      if (this.clashReport && this.clashReport.role === "Admin") {
        return this.clashReport.adminAlerts || [];
      }
      return [];
    },

    // Computes Today's Snapshot:
    // - Student & Lecturer: Classes today, Class Hours today, and Clashes
    // - Admin             : Low Enrollment sections (<15), Overloaded Lecturers, and Clashes
    snapshotMetrics() {
      if (this.currentRole === "Admin") {
        return [
          { value: this.adminLowEnrollCount != null ? String(this.adminLowEnrollCount) : "-", label: "Low Enroll" },
          { value: this.adminOverloadedCount != null ? String(this.adminOverloadedCount) : "-", label: "Overloaded" },
          { value: String(this.displayedAdminAlerts.length), label: "Clashes" }
        ];
      }

      const blocks = this.timetableBlocks;
      const now = api.getNow(this.nowTick);
      const jsToKey = [null, "mon", "tue", "wed", "thu", "fri", null];
      const todayKey = jsToKey[now.getDay()];

      // Prefer the pre-detected clash count from clashDetector when available
      let clashCount = 0;
      if (this.clashReport && this.clashReport.role === this.currentRole) {
        clashCount = this.currentRole === "Lecturer"
          ? (this.clashReport.lecturerClashes || []).length
          : (this.clashReport.studentClashes || []).length;
      } else {
        const slotMap = new Map();
        blocks.forEach((b) => {
          const dKey = b.day || b.dayKey;
          if (!dKey) return;
          const start = Number(b.startHour) || 8;
          const dur = Number(b.durationHours) || 1;
          for (let h = start; h < start + dur; h++) {
            const key = `${dKey}_${h}`;
            if (slotMap.has(key)) {
              clashCount += 1;
            } else {
              slotMap.set(key, true);
            }
          }
        });
      }

      const todayBlocks = todayKey
        ? blocks
          .filter((b) => (b.day || b.dayKey) === todayKey)
          .sort((a, b) => (Number(a.startHour) || 0) - (Number(b.startHour) || 0))
        : [];

      const todayHours = todayBlocks.reduce((sum, b) => sum + (Number(b.durationHours) || 1), 0);

      return [
        { value: String(todayBlocks.length), label: "Classes" },
        { value: `${todayHours}h`, label: "Hours" },
        { value: String(clashCount), label: "Clashes" }
      ];
    },

    // Chronological Upcoming Schedule timeline:
    // Shows today's classes if today has classes; otherwise shows the next scheduled day's classes.
    upcomingTimeline() {
      const blocks = this.timetableBlocks;
      if (!Array.isArray(blocks) || !blocks.length) return [];

      const now = api.getNow(this.nowTick);
      const jsToKey = [null, "mon", "tue", "wed", "thu", "fri", null];
      const todayKey = jsToKey[now.getDay()];

      let targetDay = todayKey;
      let dayList = targetDay
        ? blocks.filter((b) => (b.day || b.dayKey) === targetDay)
        : [];

      if (!dayList.length && this.nextClass && this.nextClass.day) {
        targetDay = this.nextClass.day;
        dayList = blocks.filter((b) => (b.day || b.dayKey) === targetDay);
      }

      return [...dayList]
        .sort((a, b) => (Number(a.startHour) || 0) - (Number(b.startHour) || 0))
        .map((item) => ({
          id: item.id,
          time: `${Number(item.startHour) || 8}:00`,
          course: item.title || item.course || item.code,
          section: item.section || "-",
          venue: item.venue || "TBA"
        }));
    }
  },
  watch: {
    currentRole() {
      this.rawTimetable = null;
      this.loadHomeData();
    }
  },
  mounted() {
    this.loadHomeData();
    this.clockTimer = window.setInterval(() => {
      this.nowTick = Date.now();
    }, 30000);
  },
  unmounted() {
    if (this.clockTimer) {
      window.clearInterval(this.clockTimer);
      this.clockTimer = null;
    }
  },
  methods: {
    async loadHomeData() {
      const session = auth.getSession();

      if (this.currentRole === "Admin") {
        api.getAdminAlerts()
          .then((remoteAlerts) => {
            if (remoteAlerts) this.adminAlerts = remoteAlerts;
          })
          .catch(() => null);

        //Load fast Overloaded lecturer metric first, then signal homeLoaded = true
        api.getFacultyLecturerWorkload()
          .then((lecturerWl) => {
            if (lecturerWl && lecturerWl.summary) {
              this.adminOverloadedCount = Number(lecturerWl.summary.overloadedCount) || 0;
            }
          })
          .catch(() => null)
          .finally(() => {
            api.homeLoaded = true;
            console.log("[Home] Overloaded lecturers done -> displayed:", this.adminOverloadedCount, "| homeLoaded = true");
          });

        //Load Low Enrollment (<15) section count (reuses subjek_seksyen cache, 0 extra requests)
        api.getCourseEnrollmentAnalysis()
          .then((result) => {
            const courses = (result && Array.isArray(result.courses)) ? result.courses : [];
            this.adminLowEnrollCount = courses.reduce((sum, c) => sum + (Number(c.lowSectionCount) || 0), 0);
            console.log("[Home] Low enrollment sections done -> displayed:", this.adminLowEnrollCount);
          })
          .catch(() => null);
        return;
      }

      const userId =
        this.currentRole === "Lecturer"
          ? session.staffNo || session.username
          : session.username;
      if (!userId && session.role === this.currentRole) {
        api.homeLoaded = true;
        return;
      }

      this.loadingTimetable = true;
      try {
        const remoteSchedule = await api.getPersonalTimetable(this.currentRole);
        // Adopt live schedule only when actual TTMS records exist; otherwise keep sample fallback
        if (Array.isArray(remoteSchedule) && remoteSchedule.length > 0) {
          this.rawTimetable = remoteSchedule;
        }
      } catch (err) {
        console.warn("[TTMS Home] Failed to fetch live timetable:", err);
      } finally {
        this.loadingTimetable = false;
        api.homeLoaded = true;
        console.log("[Home] Personal timetable done (" + this.currentRole + ") -> displayed | homeLoaded = true");
      }
    },

    go(target) {
      if (!target) return;
      if (typeof target === "object") {
        if (!target.route) return;
        this.$emit("navigate", { name: target.route, params: target.params || {} });
        return;
      }
      this.$emit("navigate", { name: target });
    }
  },
  template: `
    <section class="home-dash-page">
      <!-- Top Hero Band: Your Next Class + Today's Snapshot -->
      <div class="home-hero-area">
        <div class="home-hero-backdrop" :class="{ 'home-hero-admin': currentRole === 'Admin' }" aria-hidden="true"></div>

        <template v-if="currentRole !== 'Admin'">
          <h2 class="home-hero-heading">Your Next Class</h2>

          <article class="home-next-card" role="button" tabindex="0" @click="go('timetable')" @keydown.enter.prevent="go('timetable')">
            <template v-if="nextClass">
              <div class="home-next-main">
                <h3 class="home-next-title">{{ nextClass.title }}</h3>
                <div class="home-next-meta">
                  <span class="home-next-meta-item">
                    <svg class="home-next-icon-people" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                      <path d="M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5s-3 1.34-3 3 1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z" />
                    </svg>
                    <span>{{ nextClass.section }}</span>
                  </span>

                  <span class="home-next-meta-item">
                    <svg class="home-next-icon-pin" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                      <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z" />
                    </svg>
                    <span>{{ nextClass.venue }}</span>
                  </span>
                </div>
              </div>

              <div class="home-next-countdown">
                <div class="home-next-countdown-text">
                  <span>{{ nextClass.statusTop }}</span>
                  <span>{{ nextClass.statusBottom }}</span>
                </div>
                <svg class="home-next-hourglass" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path d="M6 3h12M6 21h12" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" />
                  <path d="M7.5 3v3.8c0 2.1 1.8 3.8 4.5 5.2-2.7 1.4-4.5 3.1-4.5 5.2V21h9v-3.8c0-2.1-1.8-3.8-4.5-5.2 2.7-1.4 4.5-3.1 4.5-5.2V3h-9z" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" />
                  <path d="M8.7 17.6c.4-1.5 1.8-2.6 3.3-3.4 1.5.8 2.9 1.9 3.3 3.4v2.2H8.7v-2.2z" fill="currentColor" />
                </svg>
              </div>
            </template>

            <div v-else class="home-next-main">
              <h3 class="home-next-title">
                {{ loadingTimetable ? 'Loading your timetable...' : 'No upcoming classes scheduled' }}
              </h3>
            </div>
          </article>
        </template>

        <h2 class="home-snapshot-heading">
          {{ currentRole === 'Admin' ? 'Faculty Snapshot' : "Today's Snapshot" }}
        </h2>

        <div class="home-snapshot-card">
          <div v-for="(m, idx) in snapshotMetrics" :key="idx" class="home-snapshot-col">
            <span class="home-snapshot-val">{{ m.value }}</span>
            <span class="home-snapshot-lbl">{{ m.label }}</span>
          </div>
        </div>
      </div>

      <!-- 4 Quick Action Buttons -->
      <section aria-label="Quick Actions">
        <div class="quick-grid home-quick-grid">
          <button
            v-for="btn in quickButtons"
            :key="btn.id"
            type="button"
            class="quick-btn"
            @click="go(btn)"
          >
            <span class="quick-tile" aria-hidden="true">
              <!-- Timetable (Calendar + Clock) -->
              <svg v-if="btn.icon === 'timetable'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                <rect x="3" y="4" width="15" height="14" rx="2" />
                <path d="M7 2v4M14 2v4M3 9h15" />
                <circle cx="17" cy="17" r="4.5" class="home-quick-clock-bg" />
                <path d="M17 15v2.2l1.5 1" />
              </svg>

              <!-- Lecturer (Person + Board) -->
              <svg v-else-if="btn.icon === 'lecturers'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="9" cy="7.5" r="3.2" />
                <path d="M3.5 19.5c0-3.1 2.4-5 5.5-5s5.5 1.9 5.5 5" />
                <rect x="14.5" y="5" width="7" height="8" rx="1.2" />
                <path d="M16.5 8.5h3M16.5 10.8h2" />
              </svg>

              <!-- Clash (Alert Triangle) -->
              <svg v-else-if="btn.icon === 'clash'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                <path d="M10.3 3.9L2.2 18a2 2 0 0 0 1.7 3h16.2a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" />
                <path d="M12 9v4.5M12 17h.01" />
              </svg>

              <!-- Students (Admin Only: Graduation Cap) -->
              <svg v-else-if="btn.icon === 'students'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                <path d="M2 9l10-4.5L22 9l-10 4.5L2 9z" />
                <path d="M6 11v5c0 1.8 2.7 3.2 6 3.2s6-1.4 6-3.2v-5" />
                <path d="M21 10v5" />
              </svg>

              <!-- Venue (Map Pin) -->
              <svg v-else viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 2.5a6.8 6.8 0 0 0-6.8 6.8c0 5.1 6.8 12.2 6.8 12.2s6.8-7.1 6.8-12.2A6.8 6.8 0 0 0 12 2.5zm0 9.4a2.6 2.6 0 1 1 0-5.2 2.6 2.6 0 0 1 0 5.2z" />
              </svg>
            </span>

            <span class="quick-label">{{ btn.label }}</span>
          </button>
        </div>
      </section>

      <!-- Admin: Attention & Alerts List -->
      <section v-if="currentRole === 'Admin'" class="home-admin-alerts" aria-labelledby="home-alerts-heading">
        <h2 id="home-alerts-heading" class="home-upcoming-heading">Attention &amp; Alerts</h2>

        <div v-if="clashLoading && !displayedAdminAlerts.length" class="ui-empty-box home-empty-box">
          Checking faculty-wide timetables and venues for clashes...
        </div>

        <div v-else-if="displayedAdminAlerts.length" class="schedule-list home-admin-list">
          <article
            v-for="alert in displayedAdminAlerts"
            :key="alert.id"
            class="schedule-card alert-card"
            role="button"
            tabindex="0"
            @click="go(alert)"
            @keydown.enter.prevent="go(alert)"
          >
            <div class="alert-badge-col" :class="'alert-' + alert.level">
              <span class="alert-tag-text">{{ alert.tag }}</span>
            </div>

            <div class="schedule-details">
              <h3 class="schedule-course">{{ alert.title }}</h3>
              <div class="schedule-meta">
                <span class="schedule-meta-item">{{ alert.detail }}</span>
                <span class="schedule-meta-item">{{ alert.meta }}</span>
              </div>
            </div>
          </article>
        </div>

        <div v-else class="ui-empty-box home-empty-box">
          No faculty-wide timetable or venue clashes were detected.
        </div>
      </section>

      <!-- Student / Lecturer: Upcoming Schedule Timeline -->
      <section v-else aria-labelledby="home-schedule-heading">
        <h2 id="home-schedule-heading" class="home-upcoming-heading">Upcoming Schedule</h2>

        <div v-if="upcomingTimeline.length" class="home-timeline-list">
          <div v-for="(item, idx) in upcomingTimeline" :key="item.id" class="home-timeline-row">
            <div class="home-time-col">
              <span class="home-time-text">{{ item.time }}</span>
              <span v-if="idx < upcomingTimeline.length - 1" class="home-time-line" aria-hidden="true"></span>
            </div>

            <article
              class="home-sched-card"
              role="button"
              tabindex="0"
              @click="go('timetable')"
              @keydown.enter.prevent="go('timetable')"
            >
              <h3 class="home-sched-title">{{ item.course }}</h3>
              <div class="home-sched-meta">
                <span class="home-sched-meta-item">
                  <svg class="home-sched-icon-people" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5s-3 1.34-3 3 1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z" />
                  </svg>
                  <span>{{ item.section }}</span>
                </span>

                <span class="home-sched-meta-item">
                  <svg class="home-sched-icon-pin" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z" />
                  </svg>
                  <span>{{ item.venue }}</span>
                </span>
              </div>
            </article>
          </div>
        </div>

        <div v-else class="ui-empty-box home-empty-box">
          {{ loadingTimetable ? 'Loading schedule...' : 'No class scheduled for the selected period.' }}
        </div>
      </section>
    </section>
  `
};
