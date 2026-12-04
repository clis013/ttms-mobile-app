/**
 * CurriculumSectionListPage.js — FRONTEND VIEW (Options API: Course Sections List)
 * -----------------------------------------------------------------------------
 * Inner page opened after tapping a course on CurriculumPage.
 * Lists all sections for that course (section number, student count, venue,
 * and class time). Only the student's own enrolled section can be opened further.
 */
window.TTMS.pages.shared.CurriculumSectionListPage = {
  name: "CurriculumSectionListPage",
  // routeParams carries { courseCode, courseName } from CurriculumPage
  props: {
    routeParams: {
      type: Object,
      default: () => ({})
    }
  },
  emits: ["navigate"],
  data() {
    return {
      // Shows a friendly banner if the user taps a section they aren't enrolled in
      noticeMessage: "",

      // TODO (TEAMMATE): Fallback sample sections — replaced via api.getCourseSections(courseCode) below
      sections: [
        { sectionNo: "1", studentCount: 38, venue: "N28 BK3", time: "Tue 8:00 - 10:00", isOwnSection: true },
        { sectionNo: "2", studentCount: 38, venue: "N28 BK5", time: "Wed 10:00 - 12:00", isOwnSection: false },
        { sectionNo: "3", studentCount: 38, venue: "N28a BT2", time: "Thu 14:00 - 16:00", isOwnSection: false }
      ]
    };
  },
  mounted() {
    this.loadSections();
  },
  methods: {
    async loadSections() {
      const code = this.routeParams.courseCode || "SECI1013";
      // CURRENT: Shows sample sections and only lets users tap `isOwnSection: true`.
      // WHAT TO CHANGE (ZhiHui): Implement `api.getCourseSections(code)` in `api.js` using
      // `?entity=subjek_seksyen` + `?entity=jadual_subjek` (for section venue & time) + `pelajar_subjek` (for `isOwnSection`).
      const remote = await window.TTMS.services.api.getCourseSections(code);
      if (remote) {
        this.sections = remote;
      }
    },

    // Opens the section detail page ONLY if it is the user's enrolled section
    openSection(section) {
      if (!section.isOwnSection) {
        this.noticeMessage = "You can only view details for your own enrolled section (Section 1).";
        return;
      }
      this.noticeMessage = "";
      this.$emit("navigate", {
        name: "curriculum-section-detail",
        params: {
          courseCode: this.routeParams.courseCode || "SECI1013",
          courseName: this.routeParams.courseName || "Discrete Structure",
          sectionNo: section.sectionNo
        }
      });
    }
  },
  /*
   * TEMPLATE — HTML OUTPUT:
   * Notice banner (if restricted) + clickable list of section cards showing
   * section number, student count, venue, and schedule time.
   */
  template: `
    <section class="sec-page">
      <div class="sec-header-row">
        <span class="curr-code-pill curr-code-wide">
          {{ routeParams.courseCode || "SECI1013" }}
        </span>
        <h1 class="sec-course-title">
          {{ routeParams.courseName || "Discrete Structure" }}
        </h1>
      </div>

      <div class="sec-list">
        <button
          v-for="section in sections"
          :key="section.sectionNo"
          type="button"
          class="sec-card"
          :class="section.isOwnSection ? 'sec-card-own' : 'sec-card-locked'"
          @click="openSection(section)"
        >
          <div class="sec-card-top">
            <h2 class="sec-card-title">Section {{ section.sectionNo }}</h2>
            <svg class="sec-card-chevron" viewBox="0 0 9 15" fill="none" aria-hidden="true">
              <path d="M1.5 1.5L7.5 7.5L1.5 13.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
          </div>

          <div class="sec-card-meta">
            <span>Num of Student: {{ section.studentCount }}</span>
            <span>Venue: {{ section.venue }}</span>
            <span>Time: {{ section.time }}</span>
          </div>
        </button>
      </div>

      <p v-if="noticeMessage" class="sec-notice">{{ noticeMessage }}</p>
    </section>
  `
};
