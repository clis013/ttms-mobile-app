/**
Responsible for saving, retrieving and deleting data in the browser's localStorage
for login sessions and cache API data
*/

const storage = {
  //retrieve data method: read a saved value from localStorage and convert it from JSON string back to JS object
  get(key, fallback = null) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (error) {
      return fallback;
    }
  },

  //save data method: convert a JS object/value to JSON string and save it in localStorage
  set(key, value) {
    localStorage.setItem(key, JSON.stringify(value)); //save the string in the browser
  },

  //delete data method: delete a saved key from localStorage (e.g. on logout)
  remove(key) {
    localStorage.removeItem(key);
  }
};

export default storage;
