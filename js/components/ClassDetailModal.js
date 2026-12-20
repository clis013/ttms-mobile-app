/**
 * ClassDetailModal.js — Reusable Centered Modal Component (Options API)
 * -----------------------------------------------------------------------------
 * Shared across TimetablePage, LecturerDetailPage, StudentListPage, and VenueListPage
 * to display class/slot details with a consistent backdrop, header, and close button.
 */
export default {
  name: "ClassDetailModal",
  props: {
    visible: {
      type: Boolean,
      default: false
    },
    title: {
      type: String,
      default: ""
    },
    badge: {
      type: String,
      default: ""
    },
    ariaLabel: {
      type: String,
      default: "Class Details"
    }
  },
  emits: ["close"],
  template: `
    <div v-if="visible" class="ui-modal-backdrop" @click.self="$emit('close')">
      <div class="ui-modal-card" role="dialog" aria-modal="true" :aria-label="ariaLabel">
        <div class="ui-modal-head">
          <div class="ui-modal-title-wrap">
            <h2 class="ui-modal-title">{{ title }}</h2>
            <span v-if="badge" class="adm-elective-tag">{{ badge }}</span>
          </div>
          <button type="button" class="ui-modal-close-btn" :aria-label="'Close ' + ariaLabel" @click="$emit('close')">
            &times;
          </button>
        </div>
        <div class="ui-modal-body">
          <slot></slot>
        </div>
      </div>
    </div>
  `
};
