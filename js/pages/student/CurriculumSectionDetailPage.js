/**
 * CurriculumSectionDetailPage.js — FRONTEND VIEW (Options API: Section Namelist & Info)
 * -----------------------------------------------------------------------------
 * Deepest inner page in Curriculum: displays details and the enrolled student
 * namelist for the student's own course section.
 */
window.TTMS.pages.student.CurriculumSectionDetailPage = {
  name: "CurriculumSectionDetailPage",
  // routeParams receives { courseCode, sectionNo } from CurriculumSectionListPage
  props: {
    routeParams: {
      type: Object,
      default: () => ({})
    }
  },
  data() {
    return {
      // TODO (TEAMMATE): Fallback section detail — replaced via api.getSectionDetail(courseCode, sectionNo)
      sectionDetail: {
        info: "(placeholder text)",
        namelist: []
      }
    };
  },
  mounted() {
    this.loadSectionDetail();
  },
  methods: {
    // Requests section info & namelist from the API service on mount
    async loadSectionDetail() {
      const code = this.routeParams.courseCode || "SECI1013";
      const sec = this.routeParams.sectionNo || "1";
      // CURRENT: Placeholder skeleton showing Course Code & Section No. from routeParams.
      // WHAT TO CHANGE (ZhiHui):
      //   1. Implement `api.getSectionDetail(code, sec)` using protected `?entity=subjek_pelajar&session_id={adminSessionId}`.
      //   2. Replace the placeholder `<p>` tags in `template` below with a styled section card & student namelist (`v-for`).
      const remote = await window.TTMS.services.api.getSectionDetail(code, sec);
      if (remote) {
        this.sectionDetail = remote;
      }
    }
  },
  /*
   * TEMPLATE — HTML OUTPUT:
   * Simple detail view showing Course Code, Section No., Info, and Namelist.
   */
  template: `
    <section>
      <h2>Curriculum - Section Namelist &amp; Info (Inner Page)</h2>
      <p>
        Course: {{ routeParams.courseCode || "Selected Course" }} |
        Section: {{ routeParams.sectionNo || "01" }}
      </p>
      <p>Section Info: {{ sectionDetail.info }}</p>
      <p>Namelist: {{ sectionDetail.namelist.length ? sectionDetail.namelist.length + ' students' : '(placeholder text)' }}</p>
    </section>
  `
};
