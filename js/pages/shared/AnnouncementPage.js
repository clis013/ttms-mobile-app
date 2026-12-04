/**
 * FILE PURPOSE: Shared Announcement Page (Options API for Student, Lecturer, and Admin).
 * - Opened from the Home bell icon or the Announcement banner / "What's new" quick button.
 */
window.TTMS.pages.shared.AnnouncementPage = {
  name: "AnnouncementPage",
  data() {
    return {
      // TODO (TEAMMATE): Fallback announcements — replaced via api.getAnnouncements()
      announcements: [
        { id: "a1", status: "Current", title: "Announcement item placeholder" },
        { id: "a2", status: "Past", title: "Announcement item placeholder" }
      ]
    };
  },
  mounted() {
    // CURRENT: Placeholder list displaying fallback `announcements`.
    // WHAT TO CHANGE (Team / Vera): TTMS CGI has no announcement endpoint.
    // Implement `api.getAnnouncements()` using `api.localDbUrl` and style cards in `template` below.
    window.TTMS.services.api.getAnnouncements().then((remote) => {
      if (remote) {
        this.announcements = remote;
      }
    });
  },
  // HTML UI OUTPUT: Lists current and past announcements
  template: `
    <section>
      <h2>Announcement Page</h2>
      <p>Shows all announcements (current and past).</p>
      <ul>
        <li v-for="item in announcements" :key="item.id">
          [{{ item.status }}] {{ item.title }}
        </li>
      </ul>
    </section>
  `
};
