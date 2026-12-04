/**
 * FILE PURPOSE: Browser LocalStorage Helper (Frontend Data Persistence).
 * - Initializes the global `window.TTMS` namespace so all scripts work via file:// and http://.
 * - Saves and reads JSON values in browser localStorage (used for login sessions and cached API data).
 */
window.TTMS = window.TTMS || {};
window.TTMS.services = window.TTMS.services || {};
window.TTMS.components = window.TTMS.components || {};
window.TTMS.pages = window.TTMS.pages || { shared: {}, student: {}, admin: {} };

window.TTMS.services.storage = {
  // Read a saved value from localStorage and convert it from JSON string back to JS object
  get(key, fallback = null) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (error) {
      return fallback;
    }
  },

  // Convert a JS object/value to JSON string and save it in localStorage
  set(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  },

  // Delete a saved key from localStorage (e.g. on logout)
  remove(key) {
    localStorage.removeItem(key);
  }
};
