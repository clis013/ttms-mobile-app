/**
 * Centralized AJAX (JSON) Data Service for UTM TTMS + Local DB.
 *
 * CURRENT STATE:
 *   - `getActiveSessionSemester()` and `fetchLiveLecturerExample()` are ALREADY WORKING live!
 *   - All other `get*` methods below currently return `null` so pages display fallback sample UI.
 *
 * WHAT YOU SHOULD CHANGE TO CONNECT YOUR MODULE:
 *   1. Set `baseUrl` below to `"http://web.fc.utm.my/ttms/web_man_webservice_json.cgi"`
 *      (or set `localDbUrl` for Exam Timetable / Announcements / Faculty Events).
 *   2. Inside ONLY the `get*` method assigned to you in README.md, remove `return null;`
 *      and implement it using `this.getActiveSessionSemester()`, `this.getJson()`,
 *      `this.cachedFetch()` (or `this.postJson()` for Local DB), and `this.parseJsonField()`.
 *   3. Protected entities (`pensyarah`, `pelajar`, `subjek_pelajar`) must include
 *      `session_id: auth.getSession().adminSessionId`.
 */
import storage from "./storage.js";
import auth from "./auth.js";

const api = {
  // TODO (TEAMMATE): Set TTMS CGI URL (or your backend proxy URL) when connecting live data:
  // Example: "http://web.fc.utm.my/ttms/web_man_webservice_json.cgi"
  baseUrl: "http://web.fc.utm.my/ttms/web_man_webservice_json.cgi",

  // Real UTM TTMS CGI URL used by the working reference example (MoreDemoPage.js).
  // Once `baseUrl` above is filled in, your other pages will also use live data.
  liveDemoUrl: "http://web.fc.utm.my/ttms/web_man_webservice_json.cgi",

  // TODO (TEAMMATE): Set Admin elevation endpoint for protected entities (pensyarah, pelajar, subjek_pelajar):
  // Example: "http://web.fc.utm.my/ttms/auth-admin.php"
  adminAuthUrl: "",

  // Real UTM TTMS Admin elevation URL used by auth.login() Step 2
  liveAdminAuthUrl: "http://web.fc.utm.my/ttms/auth-admin.php",

  // TODO (TEAMMATE): Set your Local DB API URL for Exam Timetable, Events, and Announcements:
  localDbUrl: "",

  // In-memory cache + in-flight request deduplication for fetch-once data
  _cache: {},
  _pending: {},
  _dataListeners: [],

  // Subscribe to timetable/venue updates so proactive clash detection re-runs automatically
  onDataUpdated(listener) {
    if (typeof listener === "function" && !this._dataListeners.includes(listener)) {
      this._dataListeners.push(listener);
    }
  },

  offDataUpdated(listener) {
    this._dataListeners = this._dataListeners.filter((fn) => fn !== listener);
  },

  emitDataUpdated(source) {
    for (let i = 0; i < this._dataListeners.length; i++) {
      try {
        this._dataListeners[i](source);
      } catch (err) {
        console.warn("[TTMS API] Data update listener error:", err);
      }
    }
  },

  // TEMPORARY TEST DATE OVERRIDE ("YYYY-MM-DD"): set to null to use real system date
  testDateOverride: "2026-12-17",

  /**
   * Returns the current Date for the app. When `testDateOverride` is set (e.g. "2026-12-17"),
   * pins the calendar date to 17 Dec 2026 (Thursday) while preserving live local clock time.
   */
  getNow(referenceTick = Date.now()) {
    const live = new Date(referenceTick);
    if (!this.testDateOverride) return live;
    const [y, m, d] = this.testDateOverride.split("-").map(Number);
    return new Date(
      y,
      m - 1,
      d,
      live.getHours(),
      live.getMinutes(),
      live.getSeconds(),
      live.getMilliseconds()
    );
  },

  /**
   * Returns the Mon-Fri week array containing `getNow()`:
   * [{ key, short, dateNum, fullLabel, isToday }, ...]
   */
  getCurrentWeekDays(referenceTick = Date.now()) {
    const now = this.getNow(referenceTick);
    const jsDay = now.getDay(); // 0=Sun .. 6=Sat
    const diffToMon = jsDay === 0 ? 1 : 1 - jsDay;
    const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() + diffToMon);
    const keys = ["mon", "tue", "wed", "thu", "fri"];
    const shorts = ["Mon", "Tue", "Wed", "Thu", "Fri"];
    const fullDays = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
    const months = [
      "January", "February", "March", "April", "May", "June",
      "July", "August", "September", "October", "November", "December"
    ];

    return keys.map((key, idx) => {
      const dt = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + idx);
      const dateNum = String(dt.getDate()).padStart(2, "0");
      const isToday =
        dt.getFullYear() === now.getFullYear() &&
        dt.getMonth() === now.getMonth() &&
        dt.getDate() === now.getDate();
      return {
        key,
        short: shorts[idx],
        dateNum,
        fullLabel: `${fullDays[idx]}, ${dateNum} ${months[dt.getMonth()]}`,
        isToday
      };
    });
  },

  getTodayWeekdayIndex(referenceTick = Date.now()) {
    const jsDay = this.getNow(referenceTick).getDay();
    return jsDay >= 1 && jsDay <= 5 ? jsDay - 1 : 0;
  },

  async getJson(endpoint = "", params = {}, overrideBaseUrl = null) {
    const root = overrideBaseUrl !== null ? overrideBaseUrl : this.baseUrl;
    const query = new URLSearchParams(params).toString();
    const separator = endpoint.includes("?") ? "&" : "?";
    const url = query ? `${root}${endpoint}${separator}${query}` : `${root}${endpoint}`;
    console.log("[TTMS API] GET:", url);
    const response = await fetch(url, {
      method: "GET",
      headers: { Accept: "application/json, text/plain" }
    });
    if (!response.ok) {
      throw new Error(`TTMS request failed (${response.status})`);
    }
    const rawText = (await response.text()).trim();
    if (!rawText) {
      console.warn("[TTMS API] Empty response for", params.entity || endpoint, "(session may have expired)");
      return null;
    }
    let json;
    try {
      json = JSON.parse(rawText);
    } catch (err) {
      console.warn("[TTMS API] Non-JSON response for", params.entity || endpoint, rawText.slice(0, 120));
      return null;
    }
    console.log("[TTMS API] Response for", params.entity || endpoint, "-> count:", Array.isArray(json) ? json.length : typeof json, Array.isArray(json) ? json[0] : json);
    return json;
  },

  /**
   * Standard AJAX POST helper (Topic 7 / Topic 8 pattern) for local PHP/DB endpoints
   * (e.g., Announcements, Exam Timetable, Faculty Events).
   */
  postJson(endpoint = "", params = {}, overrideBaseUrl = null) {
    const root = overrideBaseUrl !== null ? overrideBaseUrl : this.localDbUrl;
    const url = `${root}${endpoint}`;
    console.log("[TTMS API] POST:", url, params);
    return fetch(url, {
      method: "POST",
      body: JSON.stringify(params)
    })
      .then((res) => {
        if (!res.ok) {
          throw new Error(`POST request failed (${res.status})`);
        }
        return res.json();
      });
  },

  /**
   * Step 2 Auth Elevation:
   * Calls `auth-admin.php?session_id={normalSessionId}` and returns the elevated
   * `adminSessionId` string (handles JSON array, JSON object, or plain-text responses).
   */
  async getAdminSession(normalSessionId) {
    const adminUrl = this.adminAuthUrl || this.liveAdminAuthUrl;
    if (!adminUrl || !normalSessionId) return "";
    const query = new URLSearchParams({ session_id: normalSessionId }).toString();
    const url = `${adminUrl}?${query}`;
    console.log("[TTMS Auth] Step 2 Elevate GET:", url);
    const response = await fetch(url, {
      method: "GET",
      headers: { Accept: "application/json, text/plain" }
    });
    if (!response.ok) {
      throw new Error(`Admin elevation failed (${response.status})`);
    }
    const rawText = (await response.text()).trim();
    console.log("[TTMS Auth] Step 2 auth-admin.php raw response:", rawText);
    try {
      const parsed = JSON.parse(rawText);
      const row = Array.isArray(parsed) ? parsed[0] : parsed;
      const elevated = row && (row.session_id || row.admin_session_id || row.sessionId);
      if (elevated) return String(elevated).trim();
    } catch (e) {
      // Response may be a plain-text session_id string
    }
    return rawText;
  },

  /**
   * Ensures a valid elevated `adminSessionId` exists for protected TTMS entities
   * (`pensyarah`, `pelajar`, `subjek_pelajar`). If the stored `adminSessionId` expired
   * on the TTMS server (causing an empty response), automatically re-authenticates via
   * the TTMS service account and updates `localStorage` seamlessly.
   */
  async refreshAdminSession() {
    const rootUrl = this.baseUrl || this.liveDemoUrl;
    if (!rootUrl) return "";
    const current = auth.getSession();
    try {
      const adminRows = await this.getJson(
        "",
        { entity: "authentication", login: "12085", password: "S808323" },
        rootUrl
      );
      const adminUser = Array.isArray(adminRows) ? adminRows[0] : adminRows;
      if (adminUser && adminUser.session_id) {
        const freshAdminId = await this.getAdminSession(String(adminUser.session_id));
        if (freshAdminId) {
          auth.setSession({
            ...current,
            adminSessionId: freshAdminId
          });
          console.log("[TTMS Auth] Refreshed expired adminSessionId ->", freshAdminId);
          return freshAdminId;
        }
      }
    } catch (err) {
      console.warn("[TTMS Auth] Failed to auto-refresh adminSessionId:", err);
    }
    return "";
  },

  /**
   * REUSABLE FETCH-ONCE HELPER FOR TEAMMATES:
   * Fetch once & cache in memory (and optionally localStorage via storage.js).
   * Also deduplicates concurrent calls with the same `cacheKey` so `fetch()`
   * only runs once even if multiple components ask at the exact same time.
   */
  async cachedFetch(cacheKey, fetcher, { persist = false, forceRefresh = false } = {}) {
    if (!forceRefresh && this._cache[cacheKey] !== undefined) {
      console.log("[TTMS Cache] HIT (memory):", cacheKey);
      return this._cache[cacheKey];
    }
    if (!forceRefresh && persist) {
      const stored = storage.get(`ttms_cache_${cacheKey}`, null);
      if (stored !== null && stored !== undefined) {
        console.log("[TTMS Cache] HIT (localStorage):", cacheKey);
        this._cache[cacheKey] = stored;
        return stored;
      }
    }
    if (!forceRefresh && this._pending[cacheKey]) {
      console.log("[TTMS Cache] JOIN in-flight request:", cacheKey);
      return this._pending[cacheKey];
    }

    console.log("[TTMS Cache] MISS -> fetching once:", cacheKey);
    const promise = (async () => {
      try {
        const data = await fetcher();
        if (data !== null && data !== undefined) {
          this._cache[cacheKey] = data;
          if (persist) {
            storage.set(`ttms_cache_${cacheKey}`, data);
          }
        }
        return data;
      } finally {
        delete this._pending[cacheKey];
      }
    })();

    this._pending[cacheKey] = promise;
    return promise;
  },

  clearCache() {
    this._cache = {};
    this._pending = {};
  },

  /**
   * REUSABLE JSON HELPER FOR TEAMMATES (Topic 8):
   * Safely parses raw JSON strings returned by TTMS (such as `jsonstr_dtseq`
   * inside `stat_students_dayhours` and `stat_lecturers_dayhours`).
   */
  parseJsonField(rawText, fallback = []) {
    if (!rawText) return fallback;
    if (typeof rawText !== "string") return rawText;
    try {
      return JSON.parse(rawText);
    } catch (err) {
      console.log("[TTMS JSON] Failed to parse JSON string:", err);
      return fallback;
    }
  },

  /**
   * REUSABLE HELPER FOR TEAMMATES:
   * Convert TTMS `masa` number (1=7am, 2=8am, ..., 12=6pm) to 24-hour number (7..18).
   */
  mapTtmsSlotToHour(masa) {
    const num = Number(masa);
    return Number.isFinite(num) ? num + 6 : 8;
  },

  /**
   * REUSABLE HELPER FOR TEAMMATES:
   * Convert TTMS `hari` number (from AGENTS.md: 1=Sun, 2=Mon, 3=Tue, 4=Wed, 5=Thu, 6=Fri, 7=Sat)
   * into the lowercase day key used by our timetable grid components.
   */
  mapTtmsDayToKey(hari) {
    const map = {
      1: "sun",
      2: "mon",
      3: "tue",
      4: "wed",
      5: "thu",
      6: "fri",
      7: "sat"
    };
    return map[Number(hari)] || "mon";
  },

  /**
   * REUSABLE HELPER FOR TEAMMATES:
   * TTMS `jadual_subjek` returns one row per 1-hour slot.
   * This helper merges consecutive hours of the same class (same day, code, section, venue)
   * into a single taller timetable block (e.g., 8:00-10:00 -> durationHours: 2).
   */
  mergeConsecutiveSlots(slots) {
    if (!Array.isArray(slots)) return [];
    const dayOrder = { sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 };
    const sorted = slots.filter(Boolean).slice().sort((a, b) => {
      const da = dayOrder[a.day] !== undefined ? dayOrder[a.day] : 9;
      const db = dayOrder[b.day] !== undefined ? dayOrder[b.day] : 9;
      if (da !== db) return da - db;
      if (a.startHour !== b.startHour) return a.startHour - b.startHour;
      const codeA = String(a.code || "");
      const codeB = String(b.code || "");
      return codeA.localeCompare(codeB);
    });

    const merged = [];
    for (const slot of sorted) {
      const prev = merged[merged.length - 1];
      const isSameClassNextHour =
        prev &&
        prev.day === slot.day &&
        prev.code === slot.code &&
        prev.section === slot.section &&
        prev.venue === slot.venue &&
        prev.startHour + prev.durationHours === slot.startHour;

      if (isSameClassNextHour) {
        prev.durationHours += slot.durationHours;
      } else {
        merged.push({ ...slot });
      }
    }
    return merged;
  },

  // =========================================================================
  // 1. SHARED / FETCH-ONCE DATA (Cached & Reused Across Multiple Pages)
  // =========================================================================

  /**
   * Active semester info -> ?entity=sesisemester (FETCHED ONCE & CACHED IN MEMORY + LOCALSTORAGE)
   * Reused across pages/searches so `sesisemester` is never fetched repeatedly.
   * Returns: { sesi: "2026/2027", semester: "1", tarikh_mula, tarikh_tamat }
   */
  async getActiveSessionSemester(options = {}) {
    const allowLive = Boolean(options.allowLiveDemo);
    if (!this.baseUrl && !allowLive) return null;
    const rootUrl = this.baseUrl || this.liveDemoUrl;

    return this.cachedFetch("sesisemester", async () => {
      const semList = await this.getJson("", { entity: "sesisemester" }, rootUrl);
      console.log("[TTMS API] Step 1 sesisemester raw (first 3):", Array.isArray(semList) ? semList.slice(0, 3) : semList);
      let activeSem = Array.isArray(semList) && semList.length ? semList[0] : semList;
      if (Array.isArray(semList) && semList.length > 1) {
        const now = this.getNow();
        const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
        const currentByDate = semList.find(
          (s) => s && s.tarikh_mula && s.tarikh_tamat && s.tarikh_mula <= today && today <= s.tarikh_tamat
        );
        if (currentByDate) {
          activeSem = currentByDate;
        } else {
          const sortedSems = semList.slice().sort((a, b) => {
            const keyA = a ? `${String(a.sesi || "").trim()}-${String(a.semester || "").trim()}` : "";
            const keyB = b ? `${String(b.sesi || "").trim()}-${String(b.semester || "").trim()}` : "";
            return keyB.localeCompare(keyA);
          });
          activeSem = sortedSems[0];
        }
      }
      if (!activeSem || !activeSem.sesi) {
        throw new Error("Could not read active semester from ?entity=sesisemester.");
      }
      return {
        ...activeSem,
        sesi: String(activeSem.sesi).trim(),
        semester: String(activeSem.semester).trim()
      };
    }, { persist: true, ...options });
  },

  /**
   * Curriculum / Programme (`kod_kursus`) list:
   *  - When `cohort` is provided -> calls `?entity=kurikulum&cohort=yyyy/yyyy` directly.
   *  - When `cohort` is omitted  -> builds the active faculty `kod_kursus` list from
   *    `?entity=stat_students_dayhours` enriched with `?entity=kurikulum&cohort=2017/2018`
   *    so Admin Timetable (US005) shows real active programmes with student counts and years.
   *    (Note: `?entity=kurikulum` without `cohort` only returns `[{ sesi_masuk }]` on TTMS.)
   * Returned shape: [{ code, name, id_kurikulum, studentCount, years, intake, source }]
   */
  _programmeMetaMap: {
    SECBH: {
      kod_kurikulum: "SCSB",
      id_kurikulum: 26,
      name: "Bachelor of Computer Science (Bioinformatics) with Honours"
    },
    SECJH: {
      kod_kurikulum: "SCSJ",
      id_kurikulum: 27,
      name: "Bachelor of Computer Science (Software Engineering) with Honours"
    },
    SECRH: {
      kod_kurikulum: "SCSR",
      id_kurikulum: 28,
      name: "Bachelor of Computer Science (Computer Network and Security) with Honours"
    },
    SECVH: {
      kod_kurikulum: "SCSV",
      id_kurikulum: 29,
      name: "Bachelor of Computer Science (Graphics and Multimedia Software) with Honours"
    },
    SECPH: {
      kod_kurikulum: "SCSD",
      id_kurikulum: 30,
      name: "Bachelor of Computer Science (Data Engineering) with Honours"
    },
    SCSEH: {
      kod_kurikulum: "",
      id_kurikulum: null,
      name: "Bachelor in Software Engineering with Honours"
    },
    SCSSH: {
      kod_kurikulum: "",
      id_kurikulum: null,
      name: "Bachelor in Data Science (Intelligent Analytics) with Honours"
    },
    SCSTH: {
      kod_kurikulum: "",
      id_kurikulum: null,
      name: "Bachelor in Computer Science (Data Engineering) with Honours"
    }
  },

  _normalizeCourseCode(code) {
    const clean = String(code || "").trim().toUpperCase();
    if (clean.startsWith("SCS")) {
      return "SEC" + clean.slice(3);
    }
    return clean;
  },

  async getCurriculums(cohort = "", options = {}) {
    if (!this.baseUrl) return null;

    if (cohort) {
      return this.cachedFetch(`kurikulum_${cohort}`, async () => {
        const rows = await this.getJson("", { entity: "kurikulum", cohort });
        if (!Array.isArray(rows)) return [];
        const seen = new Set();
        return rows
          .filter((r) => r.kod_kurikulum && !seen.has(r.kod_kurikulum) && seen.add(r.kod_kurikulum))
          .map((r) => ({
            id_kurikulum: r.id_kurikulum,
            code: r.kod_kurikulum,
            name: r.nama_kurikulum || r.kod_kurikulum,
            intake: r.sesi_masuk || ""
          }));
      });
    }

    const sem = await this.getActiveSessionSemester();
    return this.cachedFetch(`kod_kursus_list_${sem.sesi}_${sem.semester}`, async () => {
      const [statsRows, legacyCurrs] = await Promise.all([
        this.cachedFetch(`stat_students_dayhours_${sem.sesi}_${sem.semester}`, () =>
          this.getJson("", {
            entity: "stat_students_dayhours",
            sesi: sem.sesi,
            semester: sem.semester
          })
        ),
        this.cachedFetch("kurikulum_2017/2018", () =>
          this.getJson("", { entity: "kurikulum", cohort: "2017/2018" }).catch(() => [])
        )
      ]);

      const legacyByCode = {};
      if (Array.isArray(legacyCurrs)) {
        legacyCurrs.forEach((c) => {
          if (c && c.kod_kurikulum) {
            legacyByCode[String(c.kod_kurikulum).trim().toUpperCase()] = c;
          }
        });
      }

      const grouped = {};
      if (Array.isArray(statsRows)) {
        statsRows.forEach((row) => {
          if (!row) return;
          const code = String(row.kod_kursus || "").trim().toUpperCase();
          if (!code || code === "-") return;
          if (!grouped[code]) {
            grouped[code] = {
              code,
              studentCount: 0,
              activeYears: new Set()
            };
          }
          grouped[code].studentCount += 1;
          const yr = Number(row.tahun_kursus);
          if (Number.isFinite(yr) && yr >= 1 && yr <= 6) {
            grouped[code].activeYears.add(yr);
          }
        });
      }

      const entries = Object.values(grouped);
      const filtered = entries.filter((e) => e.studentCount >= 5);
      const finalEntries = filtered.length ? filtered : entries;

      return finalEntries
        .sort((a, b) => a.code.localeCompare(b.code))
        .map((entry) => {
          const meta = this._programmeMetaMap[entry.code] || null;
          const legacy = meta && meta.kod_kurikulum ? legacyByCode[meta.kod_kurikulum] : null;
          const yearSet = new Set([1, 2, 3, 4]);
          entry.activeYears.forEach((y) => yearSet.add(y));
          const years = Array.from(yearSet).sort((a, b) => a - b);

          return {
            code: entry.code,
            name: (meta && meta.name) || (legacy && legacy.nama_kurikulum) || entry.code,
            id_kurikulum: (legacy && legacy.id_kurikulum) || (meta && meta.id_kurikulum) || null,
            studentCount: entry.studentCount,
            years,
            activeYears: Array.from(entry.activeYears).sort((a, b) => a - b),
            intake: (legacy && legacy.sesi_masuk) || "",
            source: (legacy || (meta && meta.id_kurikulum)) ? "curriculum" : "enrollment"
          };
        });
    });
  },

  /**
   * Builds a normalized course -> { year, semester, isElective, nama_subjek } lookup
   * from `?entity=kurikulum_subjek` and `?entity=kurikulum_subjek_elektif`.
   */
  async _getCurriculumCourseMap(idKurikulum) {
    if (!idKurikulum) return {};
    return this.cachedFetch(`kurikulum_map_${idKurikulum}`, async () => {
      const rows = await this.getJson("", {
        entity: "kurikulum_subjek",
        id_kurikulum: idKurikulum
      });
      if (!Array.isArray(rows) || !rows.length) return {};

      const courseMap = {};
      const electivePlaceholders = [];

      const registerCode = (rawCode, info) => {
        const clean = String(rawCode || "").trim().toUpperCase();
        if (!clean || clean.indexOf("X") !== -1) return;
        const norm = this._normalizeCourseCode(clean);
        // Prefer normalized SEC* code so SCS* legacy duplicates (e.g. SCSR1013) don't double-match
        if (!courseMap[norm]) {
          courseMap[norm] = info;
        }
      };

      rows.forEach((r) => {
        if (!r || !r.kod_subjek) return;
        const code = String(r.kod_subjek).trim().toUpperCase();
        const year = Number(r.tahun_ambil) || 1;
        const semester = Number(r.semester_ambil) || 1;
        const isElective = Boolean(r.mod_elektif) || code.indexOf("X") !== -1;

        if (isElective && r.id_kurikulum_subjek && (code.startsWith("SCS") || code.startsWith("SEC"))) {
          electivePlaceholders.push({
            id: r.id_kurikulum_subjek,
            year,
            semester
          });
        } else {
          registerCode(code, {
            year,
            semester,
            isElective,
            nama_subjek: r.nama_subjek || code
          });
        }
      });

      // Resolve faculty elective placeholders (e.g. SCSX3xx3 -> SECV3113, SECV3213, SECJ3553)
      if (electivePlaceholders.length) {
        const electiveLists = await Promise.all(
          electivePlaceholders.map((ph) =>
            this.getJson("", {
              entity: "kurikulum_subjek_elektif",
              id_kurikulum_subjek: ph.id
            })
              .then((list) => ({ ph, list: Array.isArray(list) ? list : [] }))
              .catch(() => ({ ph, list: [] }))
          )
        );

        electiveLists.forEach(({ ph, list }) => {
          list.forEach((el) => {
            const code = el && (el["se.kod_subjek"] || el.kod_subjek);
            const name = el && (el["s.nama_subjek"] || el.nama_subjek);
            if (!code) return;
            registerCode(code, {
              year: ph.year,
              semester: ph.semester,
              isElective: true,
              nama_subjek: name || code
            });
          });
        });
      }

      return courseMap;
    });
  },

  /**
   * Fetches the weekly timetable for a specific `kod_kursus` and student `year` (default Year 1).
   *  - For programmes linked to TTMS `kurikulum`, matches each active course in `subjek_seksyen`
   *    against `kurikulum_subjek` + `kurikulum_subjek_elektif` to know which year and semester
   *    takes the course, keeping only the current active semester's courses.
   *  - For newer 2024+ programmes without a legacy `kurikulum` entry (SCSEH, SCSSH, SCSTH),
   *    matches active courses from `stat_students_dayhours` for `(kod_kursus, year)`.
   */
  async getCurriculumWeeklyTimetable(kodKursus, yearOrSem = 1) {
    if (!this.baseUrl || !kodKursus) return null;
    const codeKey = String(kodKursus).trim().toUpperCase();
    const sem = await this.getActiveSessionSemester();
    const activeSemNum = Number(sem.semester) || 1;

    // Parse year (supports 1, "1", "Year 1"; defaults to 1 if omitted or legacy semKey passed)
    let selectedYear = 1;
    if (typeof yearOrSem === "number" && Number.isFinite(yearOrSem)) {
      selectedYear = yearOrSem;
    } else if (typeof yearOrSem === "string") {
      const m = yearOrSem.match(/^\s*(?:Year\s*)?(\d+)\s*$/i);
      if (m) selectedYear = Number(m[1]);
    }

    const cacheKey = `faculty_tt_${codeKey}_y${selectedYear}_${sem.sesi}_${sem.semester}`;
    return this.cachedFetch(cacheKey, async () => {
      const [activeSeksyen, statsRows] = await Promise.all([
        this.cachedFetch(`subjek_seksyen_${sem.sesi}_${sem.semester}`, () =>
          this.getJson("", { entity: "subjek_seksyen", sesi: sem.sesi, semester: sem.semester })
        ),
        this.cachedFetch(`stat_students_dayhours_${sem.sesi}_${sem.semester}`, () =>
          this.getJson("", {
            entity: "stat_students_dayhours",
            sesi: sem.sesi,
            semester: sem.semester
          })
        ).catch(() => [])
      ]);
      if (!Array.isArray(activeSeksyen)) return [];

      const meta = this._programmeMetaMap[codeKey] || null;
      const idKurikulum = meta && meta.id_kurikulum ? meta.id_kurikulum : null;
      const matchedSubjects = [];

      if (idKurikulum) {
        // Match active subjects against TTMS curriculum (kurikulum_subjek + electives)
        const currCourseMap = await this._getCurriculumCourseMap(idKurikulum);
        activeSeksyen.forEach((sub) => {
          const subCode = String(sub.kod_subjek || "").trim().toUpperCase();
          if (!subCode) return;
          // Match normalized SEC* curriculum codes directly (avoid pulling legacy SCS* duplicates)
          const info = currCourseMap[subCode];
          if (!info) return;
          // Keep courses matching the requested student year and current active semester
          if (info.year !== selectedYear) return;
          if (activeSemNum <= 2 && info.semester !== activeSemNum) return;
          matchedSubjects.push({
            sub,
            year: `Year ${info.year}`,
            semester: info.semester,
            isElective: Boolean(info.isElective),
            matchSource: "curriculum"
          });
        });
      } else if (Array.isArray(statsRows)) {
        // Newer 2024+ programmes (SCSEH, SCSSH, SCSTH): determine courses from active cohort enrollment
        const cohortRows = statsRows.filter(
          (r) =>
            r &&
            String(r.kod_kursus || "").trim().toUpperCase() === codeKey &&
            Number(r.tahun_kursus) === selectedYear
        );
        if (cohortRows.length) {
          const subCounts = {};
          cohortRows.forEach((r) => {
            const seq = this.parseJsonField(r.jsonstr_dtseq, []);
            const seen = new Set();
            seq.forEach((slot) => {
              if (!slot || !slot.subsec) return;
              const subCode = String(slot.subsec).split("-")[0].trim().toUpperCase();
              if (!subCode || seen.has(subCode)) return;
              seen.add(subCode);
              subCounts[subCode] = (subCounts[subCode] || 0) + 1;
            });
          });
          const threshold = cohortRows.length <= 2 ? 1 : Math.max(2, Math.floor(cohortRows.length * 0.1));
          activeSeksyen.forEach((sub) => {
            const subCode = String(sub.kod_subjek || "").trim().toUpperCase();
            if (!subCode || (subCounts[subCode] || 0) < threshold) return;
            matchedSubjects.push({
              sub,
              year: `Year ${selectedYear}`,
              semester: activeSemNum,
              isElective: false,
              matchSource: "enrollment"
            });
          });
        }
      }

      if (!matchedSubjects.length) return [];

      // Sort subjects deterministically so course colors stay consistent
      matchedSubjects.sort((a, b) =>
        String(a.sub.kod_subjek || "").localeCompare(String(b.sub.kod_subjek || ""))
      );

      const palette = ["#D7E8FF", "#F6D7FF", "#DFF5D8", "#FFE8C2", "#FFD9DB", "#D9F0F0"];
      const colorByCode = {};
      const pairs = [];

      const seenPairs = new Set();
      matchedSubjects.forEach((entry, sIdx) => {
        const sub = entry.sub;
        const subCode = String(sub.kod_subjek || "").trim().toUpperCase();
        colorByCode[subCode] = palette[sIdx % palette.length];
        const list = Array.isArray(sub.seksyen_list) ? sub.seksyen_list : [];
        list.forEach((sec) => {
          const sekStr = String(sec.seksyen || "").trim();
          const pairKey = `${subCode}|${sekStr}`;
          if (seenPairs.has(pairKey)) return;
          seenPairs.add(pairKey);
          pairs.push({
            kod_subjek: subCode,
            nama_subjek: sub.nama_subjek || subCode,
            seksyen: sekStr,
            lecturer: sec.pensyarah || "TBA",
            studentsCount: Number(sec.bil_pelajar ?? 0),
            year: entry.year,
            semester: entry.semester,
            isElective: entry.isElective,
            matchSource: entry.matchSource,
            color: colorByCode[subCode]
          });
        });
      });

      // Fetch jadual_subjek in small batches with per-section caching to stay fast across programmes
      const rawSlots = [];
      const batchSize = 10;
      for (let i = 0; i < pairs.length; i += batchSize) {
        const batch = pairs.slice(i, i + batchSize);
        const batchResults = await Promise.all(
          batch.map(async (p) => {
            const slotCacheKey = `jadual_subjek_${sem.sesi}_${sem.semester}_${p.kod_subjek}_${p.seksyen}`;
            const slots = await this.cachedFetch(slotCacheKey, () =>
              this.getJson("", {
                entity: "jadual_subjek",
                sesi: sem.sesi,
                semester: sem.semester,
                kod_subjek: p.kod_subjek,
                seksyen: p.seksyen
              })
            ).catch(() => []);
            if (!Array.isArray(slots)) return [];
            return slots
              .filter((slot) => {
                if (!slot) return false;
                const h = Number(slot.hari);
                const m = Number(slot.masa);
                return (
                  slot.hari !== null &&
                  slot.hari !== undefined &&
                  slot.masa !== null &&
                  slot.masa !== undefined &&
                  Number.isFinite(h) &&
                  Number.isFinite(m) &&
                  h >= 2 &&
                  h <= 6 &&
                  m >= 2 &&
                  m <= 13
                );
              })
              .map((slot) => ({
                day: this.mapTtmsDayToKey(slot.hari),
                startHour: Number(slot.masa) + 6,
                code: p.kod_subjek,
                courseName: p.nama_subjek,
                title: `${p.kod_subjek} ${p.nama_subjek}`,
                seksyen: p.seksyen,
                lecturer: p.lecturer,
                studentsCount: p.studentsCount,
                year: p.year,
                semester: p.semester,
                isElective: p.isElective,
                matchSource: p.matchSource,
                venue: (slot.ruang && (slot.ruang.nama_ruang_singkatan || slot.ruang.kod_ruang)) || "TBA",
                color: p.color
              }));
          })
        );
        batchResults.forEach((arr) => {
          arr.forEach((s) => rawSlots.push(s));
        });
      }

      // Smart merge #1: combine same course at the same (day, startHour) across sections
      const mergedMap = {};
      rawSlots.forEach((s) => {
        const key = `${s.code}|${s.day}|${s.startHour}`;
        if (!mergedMap[key]) {
          mergedMap[key] = {
            id: key,
            day: s.day,
            startHour: s.startHour,
            durationHours: 1,
            code: s.code,
            courseName: s.courseName,
            title: s.title,
            sections: [s.seksyen],
            venues: [s.venue],
            sectionDetails: [
              {
                section: s.seksyen,
                lecturer: s.lecturer,
                venue: s.venue,
                studentsCount: s.studentsCount
              }
            ],
            lecturer: s.lecturer,
            studentsCount: s.studentsCount,
            year: s.year,
            semester: s.semester,
            isElective: s.isElective,
            matchSource: s.matchSource,
            color: s.color
          };
        } else {
          if (!mergedMap[key].sections.includes(s.seksyen)) {
            mergedMap[key].sections.push(s.seksyen);
            mergedMap[key].studentsCount += s.studentsCount;
            mergedMap[key].sectionDetails.push({
              section: s.seksyen,
              lecturer: s.lecturer,
              venue: s.venue,
              studentsCount: s.studentsCount
            });
          }
          if (!mergedMap[key].venues.includes(s.venue)) {
            mergedMap[key].venues.push(s.venue);
          }
        }
      });

      const formatSectionsLabel = (sectionArr) => {
        const nums = sectionArr.map(Number).filter((n) => !Number.isNaN(n)).sort((a, b) => a - b);
        if (nums.length === sectionArr.length && nums.length > 2) {
          const ranges = [];
          let start = nums[0];
          let end = nums[0];
          for (let i = 1; i < nums.length; i++) {
            if (nums[i] === end + 1) {
              end = nums[i];
            } else {
              ranges.push(start === end ? `${start}` : `${start}-${end}`);
              start = nums[i];
              end = nums[i];
            }
          }
          ranges.push(start === end ? `${start}` : `${start}-${end}`);
          return `Sec ${ranges.join(", ")}`;
        }
        const sortedStr = nums.length === sectionArr.length ? nums.map(String) : sectionArr.slice().sort();
        return `Sec ${sortedStr.join(" & ")}`;
      };

      const hourlyBlocks = Object.values(mergedMap).map((m) => {
        const sortedDetails = m.sectionDetails.slice().sort((a, b) => {
          const na = Number(a.section);
          const nb = Number(b.section);
          if (!Number.isNaN(na) && !Number.isNaN(nb)) return na - nb;
          return String(a.section).localeCompare(String(b.section));
        });
        const uniqueLecturers = Array.from(
          new Set(sortedDetails.map((d) => d.lecturer).filter((l) => l && l !== "TBA"))
        );
        return {
          ...m,
          section: formatSectionsLabel(m.sections),
          venue: m.venues.join(" / "),
          sectionDetails: sortedDetails,
          lecturer: uniqueLecturers.length ? uniqueLecturers.join(", ") : "TBA"
        };
      });

      // Smart merge #2: merge consecutive hours of the same merged course block into taller blocks
      const dayOrder = { sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 };
      hourlyBlocks.sort((a, b) => {
        const da = dayOrder[a.day] !== undefined ? dayOrder[a.day] : 9;
        const db = dayOrder[b.day] !== undefined ? dayOrder[b.day] : 9;
        if (da !== db) return da - db;
        if (a.code !== b.code) return a.code.localeCompare(b.code);
        return a.startHour - b.startHour;
      });

      const finalBlocks = [];
      hourlyBlocks.forEach((blk) => {
        const prev = finalBlocks[finalBlocks.length - 1];
        const canMerge =
          prev &&
          prev.day === blk.day &&
          prev.code === blk.code &&
          prev.section === blk.section &&
          prev.venue === blk.venue &&
          prev.startHour + prev.durationHours === blk.startHour;

        if (canMerge) {
          prev.durationHours += 1;
        } else {
          finalBlocks.push({ ...blk });
        }
      });

      return finalBlocks;
    });
  },

  /**
   * Subjects in a curriculum -> ?entity=kurikulum_subjek&id_kurikulum={id}
   * Optional electives -> ?entity=kurikulum_subjek_elektif&id_kurikulum_subjek={id}
   * Returned TTMS fields: id_kurikulum_subjek, kod_subjek, nama_subjek, kredit, tahun_ambil, semester_ambil, mod_elektif
   * Expected UI shape: { compulsory: [{ code, name, enrolled }], elective: [{ code, name, enrolled }] }
   */
  async getCoursesByCurriculum(curriculumCode, year, options = {}) {
    if (!this.baseUrl) return null;
    // TODO (TEAMMATE):
    // 1. Resolve `id_kurikulum` from `getCurriculums()` matching `curriculumCode`
    // 2. Fetch `?entity=kurikulum_subjek&id_kurikulum=${idKurikulum}`
    // 3. Filter by `tahun_ambil` matching `year` (e.g. 1..4) and split by `mod_elektif` into { compulsory, elective }
    return null;
  },

  /**
   * All lecturers -> ?entity=pensyarah&session_id={adminSessionId}&sesi={sesi}&semester={sem}
   * (Protected: requires elevated adminSessionId from auth.js Step 2)
   * Returned TTMS fields: no_pekerja, nama, bil_subjek, bil_seksyen, bil_pelajar
   * Expected UI shape: [{ id, name, curriculum, role, office, email, courses }]
   */
  async getLecturers(options = {}) {
    if (!this.baseUrl) return null;
    const session = auth.getSession();
    let adminSid = session.adminSessionId || (await this.refreshAdminSession());
    if (!adminSid) return null;
    const sem = await this.getActiveSessionSemester();
    const tints = ["#1C7CE8", "#2E6F9E", "#4F6D8A", "#3B6E8C", "#367399", "#296999", "#436B94"];
    const suits = ["#6B7278", "#8E7F72", "#2C2E35", "#4A5A6A", "#5C4338", "#4C5E44", "#6A323A"];
    const hairs = ["#1F1D1C", "#2C221E", "#3D2B24", "#241E1C", "#3A2821", "#1E1C1A", "#2C2220"];
    return this.cachedFetch(`lecturers_${sem.sesi}_${sem.semester}`, async () => {
      let rows = await this.getJson("", {
        entity: "pensyarah",
        session_id: adminSid,
        sesi: sem.sesi,
        semester: sem.semester
      });
      if (!Array.isArray(rows) || !rows.length) {
        adminSid = await this.refreshAdminSession();
        if (adminSid) {
          rows = await this.getJson("", {
            entity: "pensyarah",
            session_id: adminSid,
            sesi: sem.sesi,
            semester: sem.semester
          });
        }
      }
      if (!Array.isArray(rows) || !rows.length) return null;
      return rows.map((r, i) => ({
        id: String(r.no_pekerja || ""),
        name: r.nama || "Lecturer",
        department: r.kod_jabatan || "FSKSM",
        curriculum: r.kod_jabatan || "FSKSM",
        courses: `${r.bil_subjek || 0} subjects, ${r.bil_seksyen || 0} sections`,
        subjectsCount: Number(r.bil_subjek ?? 0),
        sectionsCount: Number(r.bil_seksyen ?? 0),
        studentsCount: Number(r.bil_pelajar ?? 0),
        bgTint: tints[i % tints.length],
        suitColor: suits[i % suits.length],
        shirtColor: suits[i % suits.length],
        hairColor: hairs[i % hairs.length]
      }));
    });
  },

  /**
   * All students (Admin Only) -> ?entity=pelajar&session_id={adminSessionId}&sesi={sesi}&semester={sem}&limit=1000&offset=0
   * (Protected: requires elevated adminSessionId from auth.js Step 2)
   * Returned TTMS fields: no_matrik, nama, kod_kursus, tahun_kursus, kod_fakulti, bil_subjek
   * Expected UI shape: [{ id, name, curriculum, year, semester, advisor, email }]
   */
  async getStudents(options = {}) {
    if (!this.baseUrl) return null;
    const session = auth.getSession();
    let adminSid = session.adminSessionId || (await this.refreshAdminSession());
    if (!adminSid) return null;
    const sem = await this.getActiveSessionSemester();
    const tints = ["#E3EFF6", "#E8F0F7", "#FFF4DB", "#E6F4F1", "#EAEFF5", "#E0F2FE"];
    const shirts = ["#001540", "#005B82", "#0077A8", "#1E3A5F", "#2B6CB0", "#475569"];
    return this.cachedFetch(`students_${sem.sesi}_${sem.semester}`, async () => {
      const allRows = [];
      let offset = 0;
      const pageSize = 1000;
      let retriedAuth = false;
      while (true) {
        let rows = await this.getJson("", {
          entity: "pelajar",
          session_id: adminSid,
          sesi: sem.sesi,
          semester: sem.semester,
          limit: pageSize,
          offset
        });
        if ((!Array.isArray(rows) || !rows.length) && offset === 0 && !retriedAuth) {
          retriedAuth = true;
          adminSid = await this.refreshAdminSession();
          if (adminSid) {
            rows = await this.getJson("", {
              entity: "pelajar",
              session_id: adminSid,
              sesi: sem.sesi,
              semester: sem.semester,
              limit: pageSize,
              offset
            });
          }
        }
        if (!Array.isArray(rows) || !rows.length) break;
        allRows.push(...rows);
        if (rows.length < pageSize) break;
        offset += pageSize;
      }
      if (!allRows.length) return null;
      return allRows.map((r, i) => ({
        id: String(r.no_matrik || ""),
        name: r.nama || "Student",
        curriculum: r.kod_kursus || "SECVH",
        year: `Year ${r.tahun_kursus || 1}`,
        semester: `Sem ${sem.semester}`,
        advisor: r.kod_fakulti || "FSKSM",
        bgTint: tints[i % tints.length],
        shirtColor: shirts[i % shirts.length],
        hairColor: "#2B2220"
      }));
    });
  },

  /**
   * Logged-in Profile & Workload Summary:
   *   - Base info from `auth.getSession()` (fullName, username, staffNo) + `getActiveSessionSemester()`
   *   - Student : `pelajar_subjek` (kod_kursus, tahun_kursus) + `kurikulum_subjek` for Compulsory/Elective/Total counts
   *   - Lecturer: `pensyarah_subjek` + `?entity=stat_lecturers_dayhours&sesi=...&semester=...` for Google Charts donut
   */
  async getProfile(role, userId, options = {}) {
    if (!this.baseUrl) return null;
    // TODO (TEAMMATE): Fetch & assemble role-specific profile summary object for ProfileSettingPage.js
    return null;
  },

  // =========================================================================
  // 2. ON-DEMAND / CHAINED DATA BY PARAMETER
  // =========================================================================

  /**
   * Sections for a course -> ?entity=subjek_seksyen&sesi={sesi}&semester={sem}
   * Returned TTMS fields: kod_subjek, nama_subjek, bil_seksyen, bil_pelajar, seksyen_list [{ seksyen, bil_pelajar, pensyarah }]
   * Chain with `?entity=jadual_subjek` per section if you want venue/time on each section card.
   * Expected UI shape: [{ sectionNo, studentCount, venue, time, isOwnSection }]
   */
  async getCourseSections(courseCode) {
    if (!this.baseUrl) return null;
    // TODO (TEAMMATE): Fetch subjek_seksyen for active semester, find `courseCode`, and map `seksyen_list`.
    // Compare against student's `pelajar_subjek` to set `isOwnSection: true` only for student's own section.
    return null;
  },

  /**
   * Student namelist for a section (Protected) ->
   *   ?entity=subjek_pelajar&session_id={adminSessionId}&sesi={sesi}&semester={sem}&kod_subjek={kod_subjek}&seksyen={seksyen}
   * Expected UI shape: { info: "...", namelist: [...] }
   */
  async getSectionDetail(courseCode, sectionNo) {
    if (!this.baseUrl) return null;
    // TODO (TEAMMATE): Call `subjek_pelajar` with `adminSessionId` and return { info, namelist }.
    return null;
  },

  /**
   * Lecturer's taught subjects & sections for the active semester ->
   *   ?entity=pensyarah_subjek&no_pekerja={lecturerId}
   * Returns: [{ id, code, name, section, faculty, studentsCount, color }]
   */
  async getLecturerSubjects(lecturerId) {
    if (!this.baseUrl || !lecturerId) return null;
    const sem = await this.getActiveSessionSemester();
    const sesi = sem.sesi;
    const semester = sem.semester;
    const cacheKey = `lecturer_subjects_${lecturerId}_${sesi}_${semester}`;

    return this.cachedFetch(cacheKey, async () => {
      const rawSubjects = await this.getJson("", {
        entity: "pensyarah_subjek",
        no_pekerja: lecturerId
      });
      if (!Array.isArray(rawSubjects) || !rawSubjects.length) return [];

      const activeSubjects = rawSubjects.filter(
        (s) =>
          s &&
          s.kod_subjek &&
          s.seksyen !== undefined &&
          s.seksyen !== null &&
          (!s.sesi || s.sesi === sesi) &&
          (!s.semester || String(s.semester) === String(semester))
      );

      const palette = ["#D7E8FF", "#F6D7FF", "#DFF5D8", "#FFE8C2", "#FFD9DB"];
      return activeSubjects.map((s, idx) => ({
        id: `${s.kod_subjek}-${s.seksyen}-${idx}`,
        code: String(s.kod_subjek || "").trim(),
        name: String(s.nama_subjek || s.kod_subjek || "").trim(),
        section: String(s.seksyen || "").trim().padStart(2, "0"),
        faculty: String(s.kod_fakulti || "FSKSM").trim(),
        studentsCount: Number(s.bil_pelajar ?? 0),
        color: palette[idx % palette.length]
      }));
    });
  },

  /**
   * Lecturer's weekly schedule (Chained):
   *   1. ?entity=pensyarah_subjek&no_pekerja={no_pekerja}
   *   2. Filter by active sesi & semester, then for each subject+section call:
   *      ?entity=jadual_subjek&sesi={sesi}&semester={sem}&kod_subjek={kod_subjek}&seksyen={seksyen}
   * Expected UI shape: { schedule: [{ id, day, startHour, durationHours, code, title, section, venue, color }] }
   */
  async getLecturerSchedule(lecturerId) {
    if (!this.baseUrl) return null;
    // TODO (TEAMMATE): Chain `pensyarah_subjek` + `jadual_subjek` and map (hari, masa) slots into { schedule }.
    return null;
  },

  // =========================================================================
  // 3. LIVE / TIME-SENSITIVE & LOCAL DB DATA
  // =========================================================================

  /**
   * Personal Timetable (Chained):
   *   - Student : 1) ?entity=pelajar_subjek&no_matrik={no_matrik} -> 2) ?entity=jadual_subjek per subject+section
   *   - Lecturer: 1) ?entity=pensyarah_subjek&no_pekerja={no_pekerja} -> 2) ?entity=jadual_subjek per subject+section
   * Expected UI shape:
   *   - For TimetablePage.js: [{ id, day, startHour, durationHours, code, title, section, venue, color }]
   *   - For HomePage.js     : [{ id, startTime, endTime, course, section, venue }]
   */
  async getTimetable(role, userId) {
    if (!this.baseUrl || role === "Admin") return null;
    const session = auth.getSession();
    const sem = await this.getActiveSessionSemester();
    const sesi = sem.sesi;
    const semester = sem.semester;

    const isLecturer = role === "Lecturer";
    const id = userId || (isLecturer ? (session.staffNo || session.username) : session.username);
    if (!id) return null;

    const cacheKey = `timetable_${role}_${id}_${sesi}_${semester}`;
    return this.cachedFetch(cacheKey, async () => {
      const subjectParams = isLecturer
        ? { entity: "pensyarah_subjek", no_pekerja: id }
        : { entity: "pelajar_subjek", no_matrik: id };

      const rawSubjects = await this.getJson("", subjectParams);
      if (!Array.isArray(rawSubjects) || !rawSubjects.length) return [];

      const activeSubjects = rawSubjects.filter(
        (s) =>
          s &&
          s.kod_subjek &&
          s.seksyen !== undefined &&
          s.seksyen !== null &&
          (!s.sesi || s.sesi === sesi) &&
          (!s.semester || String(s.semester) === String(semester))
      );
      if (!activeSubjects.length) return [];

      const dayMap = { 1: "sun", 2: "mon", 3: "tue", 4: "wed", 5: "thu", 6: "fri" };
      const palette = ["#D7E8FF", "#F6D7FF", "#DFF5D8", "#FFE8C2", "#FFD9DB"];

      const scheduleLists = await Promise.all(
        activeSubjects.map(async (sub, idx) => {
          const slots = await this.getJson("", {
            entity: "jadual_subjek",
            sesi,
            semester,
            kod_subjek: sub.kod_subjek,
            seksyen: sub.seksyen
          });
          if (!Array.isArray(slots)) return [];

          // Group consecutive hours on the same day
          const byDay = {};
          slots.forEach((slot) => {
            const dayKey = this.mapTtmsDayToKey(slot.hari);
            const hour = Number(slot.masa) + 6; // masa 2 => 8:00
            const venue = (slot.ruang && (slot.ruang.nama_ruang_singkatan || slot.ruang.kod_ruang)) || "TBA";
            if (!byDay[dayKey]) byDay[dayKey] = [];
            byDay[dayKey].push({ hour, venue });
          });

          const blocks = [];
          Object.keys(byDay).forEach((dayKey) => {
            const sorted = byDay[dayKey].sort((a, b) => a.hour - b.hour);
            let current = null;
            sorted.forEach((item) => {
              if (current && current.startHour + current.durationHours === item.hour && current.venue === item.venue) {
                current.durationHours += 1;
              } else {
                if (current) blocks.push(current);
                current = {
                  id: `${sub.kod_subjek}-${sub.seksyen}-${dayKey}-${item.hour}`,
                  day: dayKey,
                  startHour: item.hour,
                  durationHours: 1,
                  code: sub.kod_subjek,
                  title: `${sub.kod_subjek} ${sub.nama_subjek || ""}`.trim(),
                  courseName: sub.nama_subjek || sub.kod_subjek,
                  section: `Section ${String(sub.seksyen).padStart(2, "0")}`,
                  studentsCount: sub.bil_pelajar !== undefined ? Number(sub.bil_pelajar) : null,
                  lecturer: sub.pensyarah || (isLecturer ? (session.fullName || id) : "Faculty Lecturer"),
                  venue: item.venue,
                  color: palette[idx % palette.length]
                };
              }
            });
            if (current) blocks.push(current);
          });
          return blocks;
        })
      );

      const result = scheduleLists.flat();
      console.log("[TTMS Timetable]", { sesi, semester, id, count: result.length, result });
      this.emitDataUpdated("timetable");
      return result;
    });
  },

  /**
   * Exam Timetable -> LOCAL DATABASE ONLY (TTMS JSON does NOT have an exam_timetable endpoint!)
   */
  async getExamTimetable(role, userId) {
    if (!this.localDbUrl) return null;
    // TODO (TEAMMATE): Fetch exam timetable from your local DB (MySQL / Firebase / Supabase).
    return null;
  },

  /**
   * Venues & Live Availability:
   *   1. ?entity=ruang&kod_fakulti=FSKSM (returns kod_ruang, nama_ruang, nama_ruang_singkatan, jenis, kapasiti)
   *   2. ?entity=jadual_ruang&sesi={sesi}&semester={sem}&kod_ruang={kod_ruang}
   *      Check current (hari, masa) in grid Days(1..5) x Slots(2..11, 8am-5pm):
   *      If current (hari, masa) is NOT present in jadual_ruang -> available = true ("Available"), else false ("Used").
   * Expected UI shape: [{ id, name, floor, block, available }]
   */
  async getVenues() {
    if (!this.baseUrl) return null;
    return this.cachedFetch("venues_FSKSM", async () => {
      const rows = await this.getJson("", {
        entity: "ruang",
        kod_fakulti: "FSKSM"
      });
      if (!Array.isArray(rows)) return [];
      const mappedVenues = rows.map((r) => {
        const code = String(r.kod_ruang || "");
        const isN28a = code.toUpperCase().includes("N28A");
        return {
          id: code,
          name: r.nama_ruang || r.nama_ruang_singkatan || code,
          shortName: r.nama_ruang_singkatan || "",
          fullName: r.nama_ruang || code,
          department: r.kod_jabatan && r.kod_jabatan !== "-" ? r.kod_jabatan : "FSKSM",
          type: r.jenis && r.jenis !== "-" ? r.jenis : "Room",
          floor: r.jenis || "Room",
          block: isN28a ? "N28a" : "N28",
          capacity: r.kapasiti || 0,
          available: true
        };
      });
      this.emitDataUpdated("venues");
      return mappedVenues;
    });
  },

  async getVenueSchedule(kodRuang) {
    if (!this.baseUrl || !kodRuang) return null;
    const sem = await this.getActiveSessionSemester();
    return this.cachedFetch(`venue_schedule_${kodRuang}_${sem.sesi}_${sem.semester}`, async () => {
      const [slots, subjects] = await Promise.all([
        this.getJson("", {
          entity: "jadual_ruang",
          sesi: sem.sesi,
          semester: sem.semester,
          kod_ruang: kodRuang
        }),
        this.cachedFetch(`subjek_map_${sem.sesi}_${sem.semester}`, async () => {
          const rows = await this.getJson("", {
            entity: "subjek",
            sesi: sem.sesi,
            semester: sem.semester
          });
          const map = {};
          if (Array.isArray(rows)) {
            rows.forEach((s) => {
              if (s.kod_subjek) map[s.kod_subjek] = s.nama_subjek || s.kod_subjek;
            });
          }
          return map;
        })
      ]);
      if (!Array.isArray(slots)) return [];
      const dayMap = { 1: "sun", 2: "mon", 3: "tue", 4: "wed", 5: "thu", 6: "fri", 7: "sat" };
      const byDay = {};
      slots.forEach((slot) => {
        const dayNum = Number(slot.hari || slot.Hari);
        const dayKey = dayMap[dayNum];
        if (!dayKey) return;
        const hour = Number(slot.masa) + 6;
        if (!Number.isFinite(hour)) return;
        const sub = slot.subjek || {};
        const rawSubjectCode = String(sub.kod_subjek || slot.kod_subjek || "").trim();
        const hasSubject = Boolean(rawSubjectCode && rawSubjectCode.toUpperCase() !== "CLASS");
        const matter = String(slot.kod_perkara || "").trim();
        const remarks = String(slot.catatan || "").trim();
        if (!hasSubject && !matter && !remarks) return;

        const isExam = !hasSubject && /\b(exam|peperiksaan|test)\b/i.test(`${remarks} ${matter}`);
        const bookingType = hasSubject ? "class" : isExam ? "exam" : "event";
        const code = hasSubject ? rawSubjectCode : isExam ? "EXAM" : "EVENT";
        const courseName = hasSubject
          ? String(sub.nama_subjek || slot.nama_subjek || (subjects && subjects[rawSubjectCode]) || rawSubjectCode).trim()
          : remarks || matter;
        const sec = hasSubject ? String(sub.seksyen ?? slot.seksyen ?? "-").trim() : "-";
        const lecturer = hasSubject
          ? String(remarks || sub.pensyarah || "Faculty Lecturer").trim()
          : remarks || matter || "-";
        if (!byDay[dayKey]) byDay[dayKey] = [];
        const dup = byDay[dayKey].some(
          (x) =>
            x.hour === hour &&
            x.bookingType === bookingType &&
            x.code === code &&
            x.sec === sec &&
            x.courseName === courseName
        );
        if (!dup) {
          byDay[dayKey].push({
            hour,
            bookingType,
            code,
            courseName,
            sec,
            lecturer,
            kodPerkara: matter,
            catatan: remarks
          });
        }
      });

      const blocks = [];
      Object.keys(byDay).forEach((dayKey) => {
        const sorted = byDay[dayKey].sort(
          (a, b) => a.hour - b.hour || a.code.localeCompare(b.code) || a.sec.localeCompare(b.sec)
        );
        let current = null;
        sorted.forEach((item) => {
          if (
            current &&
            current.startHour + current.durationHours === item.hour &&
            current.type === item.bookingType &&
            current.code === item.code &&
            current.rawSec === item.sec &&
            current.courseName === item.courseName
          ) {
            current.durationHours += 1;
            if (current.lecturer === "Faculty Lecturer" && item.lecturer !== "Faculty Lecturer") {
              current.lecturer = item.lecturer;
            }
          } else {
            if (current) blocks.push(current);
            const paddedSec = /^\d+$/.test(item.sec) ? item.sec.padStart(2, "0") : item.sec;
            current = {
              id: `${kodRuang}-${dayKey}-${item.hour}-${item.bookingType}-${item.code}-${item.sec}`,
              day: dayKey,
              startHour: item.hour,
              durationHours: 1,
              type: item.bookingType,
              code: item.code,
              courseName: item.courseName,
              title: item.courseName,
              rawSec: item.sec,
              section: item.bookingType === "class" ? `Section ${paddedSec}` : "",
              lecturer: item.lecturer,
              kodPerkara: item.kodPerkara,
              catatan: item.catatan,
              venue: kodRuang
            };
          }
        });
        if (current) blocks.push(current);
      });
      this.emitDataUpdated("venue_schedule");
      return blocks;
    });
  },

  /**
   * Admin Clash & Attention Alerts:
   *   No TTMS clash endpoint exists — calculate collisions across `subjek_seksyen`, `pensyarah_subjek`, `jadual_ruang`:
   *     1. Venue Clash   : 2 classes in same kod_ruang at same (hari, masa)
   *     2. Lecturer Clash: 1 no_pekerja scheduled for 2 classes at same (hari, masa)
   *     3. Cohort Clash  : Core courses for same kod_kursus + tahun_kursus at same (hari, masa)
   * Expected UI shape: [{ id, tag, level: "urgent"|"warn", title, detail, meta, route }]
   */
  async getAdminAlerts() {
    if (!this.baseUrl && !this.localDbUrl) return null;
    // TODO (TEAMMATE): Run clash detection on TTMS schedule data + merge local DB notifications.
    return null;
  },

  /**
   * Announcements -> LOCAL DATABASE ONLY (TTMS JSON does NOT have an announcements endpoint!)
   */
  async getAnnouncements() {
    if (!this.localDbUrl) return null;
    // TODO (TEAMMATE): Fetch current & past announcements from your local DB.
    return null;
  },

  /**
   * Faculty Events -> LOCAL DATABASE ONLY (TTMS JSON does NOT have a faculty_events endpoint!)
   */
  async getEvents() {
    if (!this.localDbUrl) return null;
    // TODO (TEAMMATE): Fetch faculty/campus events from your local DB.
    return null;
  },

  /**
   * Workload & Density Analytics (Google Charts API in AnalysisPage.js):
   *   - Lecturer hours: ?entity=stat_lecturers_dayhours&sesi={sesi}&semester={sem}
   *   - Student density: ?entity=stat_students_dayhours&sesi={sesi}&semester={sem}
   *   - Enrollment stats: ?entity=subjek_seksyen&sesi={sesi}&semester={sem}
   */
  async getWorkloadAnalysis(role) {
    if (!this.baseUrl) return null;
    if (role === "Admin") {
      return this.getStudentDensityAnalysis();
    }
    if (role === "Student" || role === "Lecturer") {
      return this.getPersonalWorkloadAnalysis(role);
    }
    return null;
  },

  /**
   * US015 helper: Computes all personal timetable & workload metrics from
   * schedule blocks strictly across Monday-Friday (school schedule rule).
   */
  calculatePersonalWorkload(blocks, role = "Student", meta = {}) {
    const schoolDays = [
      { key: "mon", day: "Mon", fullDay: "Monday" },
      { key: "tue", day: "Tue", fullDay: "Tuesday" },
      { key: "wed", day: "Wed", fullDay: "Wednesday" },
      { key: "thu", day: "Thu", fullDay: "Thursday" },
      { key: "fri", day: "Fri", fullDay: "Friday" }
    ];
    const allowedKeys = new Set(schoolDays.map((d) => d.key));
    const chartPalette = ["#0077A8", "#001540", "#FEB254", "#2EB8AC", "#7C3AED", "#E11D48"];

    const list = Array.isArray(blocks)
      ? blocks.filter((b) => b && allowedKeys.has(String(b.day || b.dayKey || "").toLowerCase()))
      : [];

    const courseMap = {};
    const sectionKeys = new Set();
    const dayBucket = {};
    schoolDays.forEach((d) => {
      dayBucket[d.key] = {
        sessions: [],
        occupiedMap: {}
      };
    });

    let minGridHour = 8;
    let maxGridHour = 17;

    list.forEach((b, idx) => {
      const dKey = String(b.day || b.dayKey || "").toLowerCase();
      const startHour = Number(b.startHour) || 8;
      const durationHours = Math.max(1, Number(b.durationHours) || 1);
      const endHour = startHour + durationHours;
      const code = String(b.code || "COURSE").trim();
      const courseName = String(b.courseName || b.title || code).replace(new RegExp(`^${code}\\s*`, "i"), "").trim() || code;
      const section = String(b.section || "Section 01").trim();
      const venue = String(b.venue || "TBA").trim();

      if (startHour < minGridHour) minGridHour = startHour;
      if (endHour - 1 > maxGridHour) maxGridHour = endHour - 1;

      sectionKeys.add(`${code}::${section}`);

      if (!courseMap[code]) {
        courseMap[code] = {
          code,
          name: courseName,
          sectionsSet: new Set(),
          hours: 0,
          sessions: 0
        };
      }
      courseMap[code].sectionsSet.add(section);
      courseMap[code].hours += durationHours;
      courseMap[code].sessions += 1;

      const sessionItem = {
        id: b.id || `${code}-${dKey}-${startHour}-${idx}`,
        code,
        courseName,
        section,
        startHour,
        endHour,
        durationHours,
        timeRange: `${this.formatHour24(startHour)} - ${this.formatHour24(endHour)}`,
        venue,
        studentsCount: b.studentsCount !== undefined && b.studentsCount !== null ? Number(b.studentsCount) : null
      };
      dayBucket[dKey].sessions.push(sessionItem);

      for (let h = startHour; h < endHour; h++) {
        if (!dayBucket[dKey].occupiedMap[h]) {
          dayBucket[dKey].occupiedMap[h] = [];
        }
        dayBucket[dKey].occupiedMap[h].push(sessionItem);
      }
    });

    // Cap grid bounds to a readable school day span
    if (minGridHour < 7) minGridHour = 7;
    if (maxGridHour > 20) maxGridHour = 20;

    let weeklyHours = 0;
    let totalGapHours = 0;
    let totalSessions = 0;
    let longestConsecutiveHours = 0;
    let longestConsecutiveDay = "-";
    let longestConsecutiveRange = "";

    const dailyHours = schoolDays.map((d) => {
      const bucket = dayBucket[d.key];
      const sessions = bucket.sessions.slice().sort((a, b) => a.startHour - b.startHour || a.code.localeCompare(b.code));
      const occupiedHours = Object.keys(bucket.occupiedMap)
        .map((h) => Number(h))
        .sort((a, b) => a - b);

      const hours = occupiedHours.length;
      weeklyHours += hours;
      totalSessions += sessions.length;

      // Consecutive unbroken hours on this day
      let dayBestStreak = 0;
      let dayBestStart = null;
      let curStreak = 0;
      let curStart = null;
      for (let i = 0; i < occupiedHours.length; i++) {
        const h = occupiedHours[i];
        if (i === 0 || h !== occupiedHours[i - 1] + 1) {
          curStreak = 1;
          curStart = h;
        } else {
          curStreak += 1;
        }
        if (curStreak > dayBestStreak) {
          dayBestStreak = curStreak;
          dayBestStart = curStart;
        }
      }

      const dayConsecutiveRange =
        dayBestStreak > 0 && dayBestStart !== null
          ? `${this.formatHour24(dayBestStart)} - ${this.formatHour24(dayBestStart + dayBestStreak)}`
          : "";

      if (dayBestStreak > longestConsecutiveHours) {
        longestConsecutiveHours = dayBestStreak;
        longestConsecutiveDay = d.day;
        longestConsecutiveRange = dayConsecutiveRange;
      }

      // Free gap hours strictly between the first and last class of the day
      const freeSlots = [];
      let gap = 0;
      if (occupiedHours.length > 1) {
        const firstH = occupiedHours[0];
        const lastH = occupiedHours[occupiedHours.length - 1];
        let gapStart = null;
        for (let h = firstH; h <= lastH; h++) {
          if (!bucket.occupiedMap[h]) {
            gap += 1;
            if (gapStart === null) gapStart = h;
          } else if (gapStart !== null) {
            freeSlots.push({
              startHour: gapStart,
              endHour: h,
              hours: h - gapStart,
              label: `${this.formatHour24(gapStart)} - ${this.formatHour24(h)}`
            });
            gapStart = null;
          }
        }
        if (gapStart !== null) {
          freeSlots.push({
            startHour: gapStart,
            endHour: lastH + 1,
            hours: lastH + 1 - gapStart,
            label: `${this.formatHour24(gapStart)} - ${this.formatHour24(lastH + 1)}`
          });
        }
      }
      totalGapHours += gap;

      // Hourly visual cells for the Weekly Schedule & Free-Gap Matrix
      const firstOccupied = occupiedHours.length ? occupiedHours[0] : -1;
      const lastOccupied = occupiedHours.length ? occupiedHours[occupiedHours.length - 1] : -1;
      const timelineCells = [];
      for (let h = minGridHour; h <= maxGridHour; h++) {
        const slotSessions = bucket.occupiedMap[h] || [];
        let status = "free";
        if (slotSessions.length > 1) status = "clash";
        else if (slotSessions.length === 1) status = "class";
        else if (firstOccupied !== -1 && h > firstOccupied && h < lastOccupied) status = "gap";

        timelineCells.push({
          hour: h,
          label: this.formatHourLabel(h),
          status,
          code: slotSessions[0] ? slotSessions[0].code : ""
        });
      }

      return {
        key: d.key,
        day: d.day,
        fullDay: d.fullDay,
        hours,
        gap,
        freeSlots,
        consecutiveHours: dayBestStreak,
        consecutiveRange: dayConsecutiveRange,
        sessionCount: sessions.length,
        sessions,
        timelineCells,
        isBusiest: false,
        isLightest: false
      };
    });

    // Busiest and Lightest Day across Mon-Fri
    const hourVals = dailyHours.map((d) => d.hours);
    const maxHours = Math.max(...hourVals, 0);
    const minHours = Math.min(...hourVals);

    const busiestDays = [];
    const lightestDays = [];
    dailyHours.forEach((d) => {
      if (maxHours > 0 && d.hours === maxHours) {
        d.isBusiest = true;
        busiestDays.push(d.day);
      }
      if (maxHours > 0 && minHours < maxHours && d.hours === minHours) {
        d.isLightest = true;
        lightestDays.push(d.day);
      }
    });

    const formatDaySummary = (daysArr, hrs) => {
      if (!daysArr.length) return "-";
      if (daysArr.length <= 2) return `${daysArr.join(" & ")} (${hrs}h)`;
      return `${daysArr[0]} +${daysArr.length - 1} (${hrs}h)`;
    };

    const courseBreakdown = Object.values(courseMap)
      .sort((a, b) => b.hours - a.hours || a.code.localeCompare(b.code))
      .map((c, idx) => ({
        code: c.code,
        name: c.name,
        sections: c.sectionsSet.size,
        sectionList: Array.from(c.sectionsSet),
        hours: c.hours,
        sessions: c.sessions,
        pct: weeklyHours > 0 ? Math.round((c.hours / weeklyHours) * 100) : 0,
        color: chartPalette[idx % chartPalette.length]
      }));

    // Attach course color back to daily sessions and timeline cells
    const colorByCode = {};
    courseBreakdown.forEach((c) => {
      colorByCode[c.code] = c.color;
    });
    dailyHours.forEach((d) => {
      d.sessions.forEach((s) => {
        s.color = colorByCode[s.code] || "#0077A8";
      });
      d.timelineCells.forEach((cell) => {
        if (cell.code && colorByCode[cell.code]) {
          cell.color = colorByCode[cell.code];
        }
      });
    });

    const gridHours = [];
    for (let h = minGridHour; h <= maxGridHour; h++) {
      gridHours.push({ hour: h, label: this.formatHourLabel(h) });
    }

    const teachingDays = dailyHours.filter((d) => d.hours > 0).length;

    return {
      role,
      sesi: meta.sesi || "",
      semester: meta.semester || "",
      source: meta.source || "live",
      userId: meta.userId || "",
      hasClasses: list.length > 0 && weeklyHours > 0,
      weeklyHours,
      averageDailyHours: Number((weeklyHours / 5).toFixed(1)),
      totalCourses: courseBreakdown.length,
      totalSections: sectionKeys.size,
      totalSessions,
      teachingDays,
      totalGapHours,
      longestConsecutiveHours,
      longestConsecutiveDay,
      longestConsecutiveRange,
      busiestDay: busiestDays.length ? busiestDays[0] : "-",
      busiestDayLabel: formatDaySummary(busiestDays, maxHours),
      busiestHours: maxHours,
      lightestDay: lightestDays.length ? lightestDays[0] : "-",
      lightestDayLabel: formatDaySummary(lightestDays, minHours),
      lightestHours: minHours,
      dailyHours,
      courseBreakdown,
      gridHours
    };
  },

  /**
   * US015: Personal Timetable & Workload Analysis (Student / Lecturer)
   * Always fetches live TTMS data via `getTimetable()`.
   * If previewing with a Demo/Admin account (no personal classes in TTMS),
   * resolves a real active Student/Lecturer ID directly from live TTMS instead of hardcoded data.
   */
  async getPersonalWorkloadAnalysis(role) {
    if (!this.baseUrl) {
      throw new Error("Unable to load workload analysis at the moment, please try again later");
    }
    const session = auth.getSession();
    const isLecturer = role === "Lecturer";
    const userId = String((isLecturer ? session.staffNo || session.username : session.username) || "").trim();
    const demoIds = ["A23CS0001", "L1024", "ADM01", "ADMIN123"];
    const looksWrongRoleId = isLecturer ? !/^\d+$/.test(userId) : /^\d+$/.test(userId);
    const isPreviewAccount =
      !userId ||
      demoIds.includes(userId) ||
      (session.role && session.role !== role) ||
      looksWrongRoleId;

    try {
      const sem = await this.getActiveSessionSemester();
      if (!sem || !sem.sesi) {
        throw new Error("Missing active semester");
      }

      let blocks = [];
      let resolvedId = userId;
      let isLivePreview = false;

      if (userId && !demoIds.includes(userId) && !looksWrongRoleId) {
        blocks = await this.getTimetable(role, userId);
        if (!Array.isArray(blocks)) blocks = [];
      }

      // If using Demo/Admin/role-switched account (or `pensyarah_subjek` returned no rows for a lecturer),
      // derive real Mon-Fri blocks directly from live TTMS (`stat_lecturers_dayhours` + `subjek` for Lecturer,
      // `pelajar` + `getTimetable` for Student). Zero hardcoded data.
      if (!blocks.length && (isPreviewAccount || isLecturer)) {
        if (isLecturer) {
          const [stats, subjekRows] = await Promise.all([
            this.cachedFetch(
              `preview_stat_lecturers_${sem.sesi}_${sem.semester}`,
              () => this.getJson("", { entity: "stat_lecturers_dayhours", sesi: sem.sesi, semester: sem.semester })
            ),
            this.cachedFetch(
              `subjek_map_${sem.sesi}_${sem.semester}`,
              async () => {
                const rows = await this.getJson("", { entity: "subjek", sesi: sem.sesi, semester: sem.semester });
                const map = {};
                if (Array.isArray(rows)) {
                  rows.forEach((s) => {
                    if (s && s.kod_subjek) map[String(s.kod_subjek).trim()] = String(s.nama_subjek || s.kod_subjek).trim();
                  });
                }
                return map;
              }
            ).catch(() => ({}))
          ]);

          if (Array.isArray(stats) && stats.length) {
            const matchesRow = (r) =>
              r && String(r.no_pekerja || r.id || "").trim() === userId;
            const hasWeekdayHours = (r) => {
              if (!r || !(r.no_pekerja || r.id)) return false;
              const sum =
                Number(r.mon || 0) +
                Number(r.tue || 0) +
                Number(r.wed || 0) +
                Number(r.thu || 0) +
                Number(r.fri || 0);
              if (sum > 0) return true;
              const slots = r.jsonstr_dtseq ? this.parseJsonField(r.jsonstr_dtseq, []) : [];
              return Array.isArray(slots) && slots.some((s) => s && Number(s.day) >= 2 && Number(s.day) <= 6);
            };

            let targetRow = (!isPreviewAccount || !looksWrongRoleId) ? stats.find(matchesRow) : null;
            if ((!targetRow || !hasWeekdayHours(targetRow)) && isPreviewAccount) {
              targetRow = stats.find(hasWeekdayHours);
              if (targetRow) isLivePreview = true;
            }

            if (targetRow) {
              resolvedId = String(targetRow.no_pekerja || targetRow.id || resolvedId).trim();
              const rawSlots = targetRow.jsonstr_dtseq ? this.parseJsonField(targetRow.jsonstr_dtseq, []) : [];
              const dayMap = { 2: "mon", 3: "tue", 4: "wed", 5: "thu", 6: "fri" };
              const slotBlocks = [];
              if (Array.isArray(rawSlots)) {
                rawSlots.forEach((slot, idx) => {
                  if (!slot) return;
                  const dayKey = dayMap[Number(slot.day)];
                  if (!dayKey) return;
                  const startHour = this.mapTtmsSlotToHour(slot.time);
                  const subsec = String(slot.subsec || "").trim();
                  const dashIdx = subsec.indexOf("-");
                  const code = dashIdx >= 0 ? subsec.slice(0, dashIdx).trim() : subsec || "COURSE";
                  const secRaw = dashIdx >= 0 ? subsec.slice(dashIdx + 1).trim() : "01";
                  const secPad = /^\d+$/.test(secRaw) ? secRaw.padStart(2, "0") : secRaw;
                  const courseName = (subjekRows && subjekRows[code]) || code;
                  slotBlocks.push({
                    id: `${code}-${secPad}-${dayKey}-${startHour}-${idx}`,
                    day: dayKey,
                    startHour,
                    durationHours: 1,
                    code,
                    title: `${code} ${courseName}`.trim(),
                    courseName,
                    section: `Section ${secPad}`,
                    venue: "TBA"
                  });
                });
              }
              blocks = this.mergeConsecutiveSlots(slotBlocks);
            }
          }
        } else {
          let adminSid = session.adminSessionId || (await this.refreshAdminSession());
          if (adminSid) {
            const students = await this.cachedFetch(
              `preview_students_${sem.sesi}_${sem.semester}`,
              () =>
                this.getJson("", {
                  entity: "pelajar",
                  session_id: adminSid,
                  sesi: sem.sesi,
                  semester: sem.semester,
                  limit: 25,
                  offset: 0
                })
            );
            if (Array.isArray(students)) {
              const candidates = students.filter((s) => s && s.no_matrik && Number(s.bil_subjek || 0) > 0);
              for (let i = 0; i < Math.min(candidates.length, 5); i++) {
                const candId = String(candidates[i].no_matrik).trim();
                const candBlocks = (await this.getTimetable("Student", candId)) || [];
                if (candBlocks.length > 0) {
                  resolvedId = candId;
                  blocks = candBlocks;
                  isLivePreview = true;
                  break;
                }
              }
            }
          }
        }
      }

      return this.calculatePersonalWorkload(blocks, role, {
        sesi: sem.sesi,
        semester: sem.semester,
        source: isLivePreview ? "live-preview" : "live",
        userId: resolvedId
      });
    } catch (err) {
      console.warn("[US015] Personal workload fetch failed:", err);
      throw new Error("Unable to load workload analysis at the moment, please try again later");
    }
  },

  /**
   * US016: Faculty-Wide Lecturer Workload Analysis (Admin)
   * Combines `stat_lecturers_dayhours` + `subjek_seksyen` + `pensyarah` (when adminSessionId is present).
   * Counts Mon-Fri teaching workload only; Active vs Inactive is determined by assigned sections/courses.
   */
  async getFacultyLecturerWorkload(options = {}) {
    if (!this.baseUrl) {
      throw new Error("Failed to retrieve lecturer workload data, please try again later");
    }
    try {
      const sem = await this.getActiveSessionSemester();
      const sesi = sem.sesi;
      const semester = sem.semester;
      const cacheKey = `faculty_lecturer_workload_${sesi}_${semester}`;

      return await this.cachedFetch(cacheKey, async () => {
        const [statsRows, seksyenRows, lecturerRows] = await Promise.all([
          this.getJson("", { entity: "stat_lecturers_dayhours", sesi, semester }),
          this.getJson("", { entity: "subjek_seksyen", sesi, semester }).catch(() => []),
          this.getLecturers().catch(() => [])
        ]);

        if (!Array.isArray(statsRows)) {
          throw new Error("Invalid lecturer workload data");
        }

        // Build course & section metadata lookups from subjek_seksyen
        const courseNameMap = {};
        const sectionMetaMap = {};
        if (Array.isArray(seksyenRows)) {
          seksyenRows.forEach((course) => {
            if (!course || !course.kod_subjek) return;
            const code = String(course.kod_subjek).trim();
            courseNameMap[code] = String(course.nama_subjek || code).trim();
            const secList = Array.isArray(course.seksyen_list) ? course.seksyen_list : [];
            secList.forEach((sec) => {
              if (!sec) return;
              const secNo = String(sec.seksyen ?? "").trim();
              const rawName = typeof sec.pensyarah === "string"
                ? sec.pensyarah
                : (sec.pensyarah && (sec.pensyarah.nama || sec.pensyarah.pensyarah)) || "";
              const key = `${code}-${secNo}`;
              sectionMetaMap[key] = {
                lecturerName: String(rawName || "").trim(),
                studentsCount: Number(sec.bil_pelajar || 0)
              };
            });
          });
        }

        // Build master directory lookup from protected pensyarah endpoint (includes inactive/unassigned)
        const dirById = {};
        const dirByNormId = {};
        const dirByNormName = {};
        if (Array.isArray(lecturerRows)) {
          lecturerRows.forEach((l) => {
            if (!l || !l.id) return;
            const idStr = String(l.id).trim();
            dirById[idStr] = l;
            const normId = idStr.replace(/^0+/, "");
            if (normId) dirByNormId[normId] = l;
            const normName = String(l.name || "").trim().toLowerCase();
            if (normName && !dirByNormName[normName]) dirByNormName[normName] = l;
          });
        }

        const statsById = {};
        statsRows.forEach((row) => {
          if (!row) return;
          let id = String(row.no_pekerja || row.id || "").trim();
          if (!id) return;
          if (!dirById[id]) {
            const normId = id.replace(/^0+/, "");
            const statName = String(row.nama || row.name || "").trim().toLowerCase();
            const matchedDir =
              (normId && dirByNormId[normId]) ||
              (statName && dirByNormName[statName]) ||
              null;
            if (matchedDir && matchedDir.id) {
              id = String(matchedDir.id).trim();
            }
          }
          statsById[id] = row;
        });

        const allIds = Array.from(new Set([...Object.keys(dirById), ...Object.keys(statsById)]));
        const dayMap = { 2: "Mon", 3: "Tue", 4: "Wed", 5: "Thu", 6: "Fri" };
        const dayOrder = ["Mon", "Tue", "Wed", "Thu", "Fri"];

        const lecturers = allIds.map((id) => {
          const dir = dirById[id] || null;
          const stat = statsById[id] || null;
          const slots = stat && stat.jsonstr_dtseq ? this.parseJsonField(stat.jsonstr_dtseq, []) : [];

          const dayHoursMap = { Mon: new Set(), Tue: new Set(), Wed: new Set(), Thu: new Set(), Fri: new Set() };
          const subsecSet = new Set();
          const courseMap = {};
          let fallbackNameFromSection = "";

          if (Array.isArray(slots)) {
            slots.forEach((slot) => {
              if (!slot) return;
              const dayKey = dayMap[Number(slot.day)];
              if (!dayKey) return; // Mon-Fri school schedule only (exclude Sun=1, Sat=7)

              const hour = this.mapTtmsSlotToHour(slot.time);
              if (hour >= 7 && hour <= 22) {
                dayHoursMap[dayKey].add(hour);
              }

              const subsec = String(slot.subsec || "").trim();
              if (subsec) {
                subsecSet.add(subsec);
                const dashIdx = subsec.indexOf("-");
                const code = dashIdx >= 0 ? subsec.slice(0, dashIdx).trim() : subsec;
                const sec = dashIdx >= 0 ? subsec.slice(dashIdx + 1).trim() : "";
                const secMeta = sectionMetaMap[subsec] || sectionMetaMap[`${code}-${sec.replace(/^0+/, "")}`];

                if (!fallbackNameFromSection && secMeta && secMeta.lecturerName) {
                  fallbackNameFromSection = secMeta.lecturerName;
                }

                if (!courseMap[code]) {
                  courseMap[code] = {
                    code,
                    name: courseNameMap[code] || code,
                    sectionsSet: new Set(),
                    hours: 0,
                    studentsCount: 0
                  };
                }
                if (sec) courseMap[code].sectionsSet.add(sec.padStart(2, "0"));
                courseMap[code].hours += 1;
              }
            });
          }

          // Compute Mon-Fri daily hours & max consecutive hours
          let weeklyHours = 0;
          let maxConsecutive = 0;
          const dailyHours = dayOrder.map((day) => {
            const hrsArr = Array.from(dayHoursMap[day]).sort((a, b) => a - b);
            const hrs = hrsArr.length;
            weeklyHours += hrs;

            let streak = 0;
            for (let i = 0; i < hrsArr.length; i++) {
              streak = i > 0 && hrsArr[i] === hrsArr[i - 1] + 1 ? streak + 1 : 1;
              if (streak > maxConsecutive) maxConsecutive = streak;
            }
            return { day, hours: hrs };
          });

          const assignedCourses = Object.values(courseMap)
            .sort((a, b) => b.hours - a.hours || a.code.localeCompare(b.code))
            .map((c) => {
              const sections = Array.from(c.sectionsSet).sort();
              let students = 0;
              sections.forEach((sec) => {
                const m = sectionMetaMap[`${c.code}-${sec}`] || sectionMetaMap[`${c.code}-${sec.replace(/^0+/, "")}`];
                if (m) students += m.studentsCount;
              });
              return {
                code: c.code,
                name: c.name,
                sections,
                hours: c.hours,
                studentsCount: students,
                label: sections.length ? `${c.code} (Sec ${sections.join(", ")})` : c.code
              };
            });

          const sectionsCount = subsecSet.size || Number((dir && dir.sectionsCount) || 0);
          const coursesCount = assignedCourses.length || Number((dir && dir.subjectsCount) || 0);
          const isActive = weeklyHours > 0;

          const name =
            (dir && dir.name) ||
            (stat && (stat.nama || stat.name)) ||
            fallbackNameFromSection ||
            `Staff #${id}`;
          const department =
            (dir && dir.department) ||
            (stat && stat.kod_jabatan && stat.kod_jabatan !== "-" ? stat.kod_jabatan : "FSKSM");

          const workloadCategory = !isActive
            ? "Unassigned"
            : weeklyHours > 14
            ? "Overloaded"
            : "Balanced";

          return {
            id,
            name,
            department,
            weeklyHours,
            sectionsCount,
            coursesCount,
            consecutiveHours: maxConsecutive,
            isActive,
            status: isActive ? "Active" : "Inactive",
            workloadCategory,
            dailyHours,
            assignedCourses,
            courses: assignedCourses.map((c) => c.label)
          };
        });

        // Deduplicate lecturers with the same name (e.g., when stat_lecturers_dayhours uses a different ID than pensyarah)
        // Prefer the active/higher-workload entry and drop the unassigned duplicate.
        const dedupedByName = new Map();
        lecturers.forEach((lec) => {
          const normName = String(lec.name || "").trim().toLowerCase();
          if (!normName) {
            dedupedByName.set(`__id_${lec.id}`, lec);
            return;
          }
          const existing = dedupedByName.get(normName);
          if (!existing) {
            dedupedByName.set(normName, lec);
            return;
          }
          const existingScore = (existing.isActive ? 1000 : 0) + (existing.weeklyHours || 0);
          const nextScore = (lec.isActive ? 1000 : 0) + (lec.weeklyHours || 0);
          if (nextScore > existingScore) {
            dedupedByName.set(normName, lec);
          }
        });
        const uniqueLecturers = Array.from(dedupedByName.values());

        uniqueLecturers.sort((a, b) => b.weeklyHours - a.weeklyHours || a.name.localeCompare(b.name));

        const activeLecturers = uniqueLecturers.filter((l) => l.isActive);
        const inactiveLecturers = uniqueLecturers.filter((l) => !l.isActive);
        const overloadedLecturers = uniqueLecturers.filter((l) => l.workloadCategory === "Overloaded");
        const balancedLecturers = uniqueLecturers.filter((l) => l.workloadCategory === "Balanced");
        const totalWeeklyHours = activeLecturers.reduce((sum, l) => sum + l.weeklyHours, 0);
        const avgWeeklyHours = activeLecturers.length
          ? Number((totalWeeklyHours / activeLecturers.length).toFixed(1))
          : 0;
        const maxWeeklyHours = uniqueLecturers.length ? Math.max(...uniqueLecturers.map((l) => l.weeklyHours)) : 0;

        return {
          sesi,
          semester,
          lecturers: uniqueLecturers,
          summary: {
            totalLecturers: uniqueLecturers.length,
            activeCount: activeLecturers.length,
            inactiveCount: inactiveLecturers.length,
            overloadedCount: overloadedLecturers.length,
            balancedCount: balancedLecturers.length,
            avgWeeklyHours,
            maxWeeklyHours,
            totalWeeklyHours
          }
        };
      }, options);
    } catch (err) {
      console.warn("[US016] Failed to load lecturer workload:", err);
      throw new Error("Failed to retrieve lecturer workload data, please try again later");
    }
  },

  /**
   * US017: Analyse Course Enrollment (Admin Only)
   * Endpoint: ?entity=subjek_seksyen&sesi={sesi}&semester={sem}
   * Aggregates total enrolled students, section count, and per-section
   * breakdown for every active subject, grouped by student year level
   * (Year 1 - Year 4 derived from the first digit of the 4-digit course code).
   */
  async getCourseEnrollmentAnalysis(options = {}) {
    if (!this.baseUrl) {
      throw new Error("Unable to load course enrollment data, please try again later");
    }
    const sem = await this.getActiveSessionSemester();
    const sesi = sem.sesi;
    const semester = sem.semester;
    const cacheKey = `course_enrollment_${sesi}_${semester}`;

    return this.cachedFetch(cacheKey, async () => {
      const rows = await this.getJson("", {
        entity: "subjek_seksyen",
        sesi,
        semester
      });
      if (!Array.isArray(rows)) {
        throw new Error("Invalid course enrollment data received.");
      }

      const courses = [];
      for (let i = 0; i < rows.length; i++) {
        const item = rows[i];
        if (!item || !item.kod_subjek) continue;

        const code = String(item.kod_subjek).trim();
        const name = String(item.nama_subjek || code).trim();
        const rawSections = Array.isArray(item.seksyen_list) ? item.seksyen_list : [];

        // Extract student year from first digit of the 4-digit code (e.g. SECV3104 -> Year 3)
        const digitMatch = code.match(/\d/);
        const yrDigit = digitMatch ? Number(digitMatch[0]) : 0;
        const year = yrDigit >= 1 && yrDigit <= 4 ? `Year ${yrDigit}` : "Other";

        const sectionList = rawSections
          .filter((s) => s && s.seksyen !== undefined && s.seksyen !== null)
          .map((s) => {
            const rawSec = String(s.seksyen).trim();
            const numSec = Number(rawSec);
            const padded = Number.isFinite(numSec) && numSec < 10 ? `0${numSec}` : rawSec;
            const count = Number(s.bil_pelajar) || 0;
            return {
              sectionNo: padded,
              rawSection: rawSec,
              students: count,
              lecturer: String(s.pensyarah || "TBA").trim() || "TBA",
              isLow: count < 15
            };
          })
          .sort((a, b) => {
            const na = Number(a.rawSection);
            const nb = Number(b.rawSection);
            if (Number.isFinite(na) && Number.isFinite(nb)) return na - nb;
            return a.rawSection.localeCompare(b.rawSection);
          });

        const sections = sectionList.length || Number(item.bil_seksyen) || 0;
        const sectionSum = sectionList.reduce((sum, s) => sum + s.students, 0);
        const students = Number(item.bil_pelajar) || sectionSum;
        const avgPerSection = sections > 0 ? Math.round(students / sections) : 0;

        let minSectionStudents = 0;
        let maxSectionStudents = 0;
        if (sectionList.length) {
          minSectionStudents = Math.min(...sectionList.map((s) => s.students));
          maxSectionStudents = Math.max(...sectionList.map((s) => s.students));
        }

        const lowSectionCount = sectionList.filter((s) => s.isLow).length;
        const hasLowSection = lowSectionCount > 0;
        const status = hasLowSection ? "Low Section" : "Normal";

        courses.push({
          code,
          name,
          year,
          students,
          sections,
          avgPerSection,
          minSectionStudents,
          maxSectionStudents,
          lowSectionCount,
          hasLowSection,
          status,
          sectionList
        });
      }

      return {
        sesi,
        semester,
        courses
      };
    }, options);
  },

  /**
   * US018 helper: Format 24-hour number (8..18) to short label ("8am", "12pm", "2pm").
   */
  formatHourLabel(hour) {
    const h = Number(hour);
    if (h === 0) return "12am";
    if (h < 12) return `${h}am`;
    if (h === 12) return "12pm";
    return `${h - 12}pm`;
  },

  /**
   * US018 helper: Format 24-hour number (8..18) to 24-hour clock string ("08:00", "14:00").
   */
  formatHour24(hour) {
    const h = Number(hour);
    return h < 10 ? `0${h}:00` : `${h}:00`;
  },

  /**
   * US018: Analyse Student Density (Admin Only)
   * Endpoint: ?entity=stat_students_dayhours&sesi={sesi}&semester={sem}
   * Parses `jsonstr_dtseq` for every student row and calculates unique student
   * attendance plus active class counts for every (day, hour) slot.
   */
  async getStudentDensityAnalysis(options = {}) {
    if (!this.baseUrl) {
      throw new Error("Unable to generate student density analysis, please try again later");
    }
    const sem = await this.getActiveSessionSemester();
    const sesi = sem.sesi;
    const semester = sem.semester;
    const cacheKey = `student_density_${sesi}_${semester}`;

    return this.cachedFetch(cacheKey, async () => {
      const rows = await this.getJson("", {
        entity: "stat_students_dayhours",
        sesi,
        semester
      });
      if (!Array.isArray(rows)) {
        throw new Error("Invalid student density data received.");
      }
      this._cache[`raw_stat_students_${sesi}_${semester}`] = rows;
      const density = this.calculateStudentDensity(rows, sesi, semester);
      this.emitDataUpdated("student_density");
      return density;
    }, options);
  },

  /**
   * US018 helper: Compute daily and weekly student density metrics and active
   * class lists from raw `stat_students_dayhours` JSON rows.
   */
  calculateStudentDensity(rows, sesi, semester) {
    const dayNames = {
      1: "Sun",
      2: "Mon",
      3: "Tue",
      4: "Wed",
      5: "Thu",
      6: "Fri",
      7: "Sat"
    };
    const dayOrder = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    const dayBuckets = {};

    for (let i = 0; i < dayOrder.length; i++) {
      dayBuckets[dayOrder[i]] = {};
    }

    let minHour = 8;
    let maxHour = 18;
    let foundAnySlot = false;

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      if (!row || !row.jsonstr_dtseq) continue;

      const slots = this.parseJsonField(row.jsonstr_dtseq, []);
      if (!Array.isArray(slots)) continue;

      // Track counted (day, hour) slots per student so clashes do not double-count headcount
      const seenSlots = {};

      for (let j = 0; j < slots.length; j++) {
        const slot = slots[j];
        if (!slot) continue;

        const dayKey = dayNames[Number(slot.day)];
        const hour = this.mapTtmsSlotToHour(slot.time);
        const subsec = String(slot.subsec || "").trim();

        if (!dayKey || hour < 7 || hour > 22) continue;

        if (!foundAnySlot) {
          minHour = hour;
          maxHour = hour;
          foundAnySlot = true;
        } else {
          if (hour < minHour) minHour = hour;
          if (hour > maxHour) maxHour = hour;
        }

        if (!dayBuckets[dayKey][hour]) {
          dayBuckets[dayKey][hour] = {
            hour,
            students: 0,
            classCounts: {}
          };
        }

        const uniqueKey = `${dayKey}_${hour}`;
        if (!seenSlots[uniqueKey]) {
          seenSlots[uniqueKey] = true;
          dayBuckets[dayKey][hour].students += 1;
        }

        if (subsec) {
          dayBuckets[dayKey][hour].classCounts[subsec] =
            (dayBuckets[dayKey][hour].classCounts[subsec] || 0) + 1;
        }
      }
    }

    if (minHour > 8) minHour = 8;
    if (maxHour < 17) maxHour = 17;

    const toClassList = (classCounts) => {
      const list = [];
      for (const subsec in classCounts) {
        const dashIndex = subsec.indexOf("-");
        const code = dashIndex >= 0 ? subsec.substring(0, dashIndex) : subsec;
        const section = dashIndex >= 0 ? subsec.substring(dashIndex + 1) : "";
        list.push({
          subsec,
          code,
          section,
          students: classCounts[subsec]
        });
      }
      list.sort((a, b) => b.students - a.students);
      return list;
    };

    const byDay = {};
    const densityByDay = [];
    const weekHourTotals = {};

    let weekPeakHour = "-";
    let weekPeakStudents = 0;
    let weekOffPeakHour = "-";
    let weekOffPeakStudents = null;
    let totalWeeklyAttendances = 0;

    for (let d = 0; d < dayOrder.length; d++) {
      const dayKey = dayOrder[d];
      const buckets = dayBuckets[dayKey];
      const daySlots = [];
      let dayTotalStudents = 0;
      let dayPeakHour = "-";
      let dayPeakStudents = 0;
      let dayOffPeakHour = "-";
      let dayOffPeakStudents = null;

      for (let h = minHour; h <= maxHour; h++) {
        const b = buckets[h];
        const students = b ? b.students : 0;
        const classes = b ? toClassList(b.classCounts) : [];
        const label = this.formatHourLabel(h);
        const time24 = this.formatHour24(h);

        daySlots.push({
          key: `${dayKey}-${h}`,
          day: dayKey,
          hour: h,
          label,
          time24,
          students,
          classCount: classes.length,
          classes
        });

        dayTotalStudents += students;
        totalWeeklyAttendances += students;

        if (students > dayPeakStudents) {
          dayPeakStudents = students;
          dayPeakHour = time24;
        }
        if (students > 0 && (dayOffPeakStudents === null || students < dayOffPeakStudents)) {
          dayOffPeakStudents = students;
          dayOffPeakHour = time24;
        }

        if (students > weekPeakStudents) {
          weekPeakStudents = students;
          weekPeakHour = `${dayKey} ${time24}`;
        }
        if (students > 0 && (weekOffPeakStudents === null || students < weekOffPeakStudents)) {
          weekOffPeakStudents = students;
          weekOffPeakHour = `${dayKey} ${time24}`;
        }

        if (!weekHourTotals[h]) {
          weekHourTotals[h] = {
            hour: h,
            students: 0,
            dayBreakdown: [],
            classCounts: {}
          };
        }
        weekHourTotals[h].students += students;
        if (students > 0) {
          weekHourTotals[h].dayBreakdown.push({
            day: dayKey,
            students
          });
        }
        if (b) {
          for (const subsec in b.classCounts) {
            weekHourTotals[h].classCounts[subsec] =
              (weekHourTotals[h].classCounts[subsec] || 0) + b.classCounts[subsec];
          }
        }
      }

      byDay[dayKey] = {
        day: dayKey,
        hasClasses: dayTotalStudents > 0,
        totalAttendances: dayTotalStudents,
        peakHour: dayPeakHour,
        peakStudents: dayPeakStudents,
        offPeakHour: dayOffPeakHour,
        offPeakStudents: dayOffPeakStudents === null ? 0 : dayOffPeakStudents,
        slots: daySlots
      };

      densityByDay.push({
        day: dayKey,
        peakSlot: dayPeakHour,
        students: dayPeakStudents,
        hasClasses: dayTotalStudents > 0
      });
    }

    const densityByHour = [];
    for (let h = minHour; h <= maxHour; h++) {
      const agg = weekHourTotals[h];
      const classes = toClassList(agg.classCounts);
      densityByHour.push({
        key: `ALL-${h}`,
        day: "ALL",
        hour: h,
        label: this.formatHourLabel(h),
        time24: this.formatHour24(h),
        students: agg.students,
        dayBreakdown: agg.dayBreakdown,
        classCount: classes.length,
        classes
      });
    }

    return {
      sesi,
      semester,
      totalStudentRecords: rows.length,
      totalWeeklyAttendances,
      hasAnyClasses: foundAnySlot,
      peakHour: weekPeakHour,
      peakStudents: weekPeakStudents,
      offPeakHour: weekOffPeakHour,
      offPeakStudents: weekOffPeakStudents === null ? 0 : weekOffPeakStudents,
      densityByHour,
      densityByDay,
      byDay
    };
  },

  // =========================================================================
  // 4. COMPLETE WORKING EXAMPLE FOR TEAMMATES (Called by MoreDemoPage.js)
  // =========================================================================

  /**
   * REFERENCE IMPLEMENTATION — Fetch ONE lecturer's info + weekly timetable
   * using real UTM TTMS AJAX/JSON calls (Supports searching by Lecturer Name OR Staff ID).
   *
   * HOW THE FLOW WORKS:
   *   Step 1 -> ?entity=sesisemester
   *             Gets active { sesi, semester } (index 0).
   *   Step 2 -> Resolve `no_pekerja` from search input (Name or Staff ID):
   *             - Blank input : ?entity=stat_lecturers_dayhours (auto-pick active lecturer)
   *             - Numeric ID  : use directly as `no_pekerja`
   *             - Name search :
   *                 (a) If logged in with `adminSessionId` -> search `?entity=pensyarah` (cached)
   *                 (b) Otherwise (public) -> search `?entity=subjek_seksyen` (cached)
   *                     by `pensyarah` name, then fetch `no_pekerja` via `?entity=subjek_pensyarah`
   *   Step 3 -> ?entity=pensyarah_subjek&no_pekerja={no_pekerja}
   *             Gets all subjects assigned to that lecturer and filters to active semester.
   *   Step 4 -> ?entity=jadual_subjek&sesi=...&semester=...&kod_subjek=...&seksyen=...
   *             Loops active subjects in parallel (`Promise.all`) to build the weekly timetable.
   *
   * WHAT TEAMMATES CAN COPY/REUSE FROM THIS METHOD:
   *   - `this.cachedFetch(...)` around `pensyarah` / `subjek_seksyen` so name search only fetches once
   *   - Public name-to-ID resolution (`subjek_seksyen` -> `subjek_pensyarah`)
   *   - Chaining subjects -> `Promise.all(...jadual_subjek)` + `mergeConsecutiveSlots(...)`
   */
  async fetchLiveLecturerExample(queryInput = "") {
    const rootUrl = this.baseUrl || this.liveDemoUrl;
    const session = auth.getSession();
    const palette = ["#D7E8FF", "#DFF5D8", "#FFE6C9", "#F6D7FF", "#FFF3C4"];

    // STEP 1: Reuse cached active session & semester (fetched ONLY ONCE across whole app)
    const activeSem = await this.getActiveSessionSemester({ allowLiveDemo: true });
    const sesi = activeSem.sesi;
    const semester = activeSem.semester;
    console.log("[MoreDemo] Step 1 active semester (reused from cache when available):", { sesi, semester });

    // STEP 2: Resolve lecturer subjects + profile from Name search, Staff ID, or Auto-pick
    const rawInput = String(queryInput || "").trim();
    const qLower = rawInput.toLowerCase();
    let noPekerja = "";
    let resolvedName = "";
    let matchedLecturers = [];
    let statRow = null;
    let publicSubjectsFromSeksyen = null;
    console.log("[MoreDemo] Step 2 search input:", rawInput || "(blank -> auto-pick)");

    if (!rawInput) {
      // Case A: Blank input -> auto-pick an active lecturer from cached public stats endpoint
      const stats = await this.cachedFetch(
        `demo_stats_lecturers_${sesi}_${semester}`,
        () => this.getJson("", { entity: "stat_lecturers_dayhours", sesi, semester }, rootUrl)
      );
      if (Array.isArray(stats) && stats.length) {
        statRow = stats.find((row) => (Number(row.sun) + Number(row.mon) + Number(row.tue) + Number(row.wed) + Number(row.thu)) > 0) || stats[0];
        noPekerja = String(statRow.no_pekerja || statRow.id || "").trim();
        console.log("[MoreDemo] Step 2A auto-picked stat row:", statRow);
      }
    } else if (/^\d+$/.test(rawInput)) {
      // Case B: Numeric Staff ID typed directly (e.g. "10234")
      noPekerja = rawInput;
      console.log("[MoreDemo] Step 2B numeric Staff ID:", noPekerja);
    } else {
      // Case C: Name (or alphanumeric ID) searched
      // C1. Protected `pensyarah` lookup if elevated adminSessionId exists
      if (session && session.adminSessionId) {
        console.log("[MoreDemo] Step 2C1 adminSessionId detected -> querying protected ?entity=pensyarah");
        try {
          const allLecs = await this.cachedFetch(
            `demo_pensyarah_${sesi}_${semester}`,
            () => this.getJson(
              "",
              { entity: "pensyarah", session_id: session.adminSessionId, sesi, semester },
              rootUrl
            )
          );
          if (Array.isArray(allLecs)) {
            const hits = allLecs.filter((l) =>
              String(l.nama || "").toLowerCase().includes(qLower) ||
              String(l.no_pekerja || "").toLowerCase() === qLower
            );
            matchedLecturers = hits.slice(0, 8).map((l) => ({
              noPekerja: String(l.no_pekerja).trim(),
              name: l.nama
            }));
            console.log("[MoreDemo] Step 2C1 pensyarah matches:", matchedLecturers);
            if (matchedLecturers.length) {
              noPekerja = matchedLecturers[0].noPekerja;
              resolvedName = matchedLecturers[0].name;
            }
          }
        } catch (e) {
          console.warn("[MoreDemo] Step 2C1 pensyarah lookup failed, falling back to public subjek_seksyen:", e);
        }
      }

      // C2. Public lookup via cached `?entity=subjek_seksyen`:
      //     TTMS `subjek_seksyen` already gives every lecturer's name (`sec.pensyarah`)
      //     AND all their assigned subjects/sections (`kod_subjek`, `nama_subjek`, `seksyen`, `bil_pelajar`),
      //     so we don't even need `no_pekerja` when searching publicly by name!
      if (!noPekerja) {
        const secCourses = await this.cachedFetch(
          `demo_subjek_seksyen_${sesi}_${semester}`,
          () => this.getJson("", { entity: "subjek_seksyen", sesi, semester }, rootUrl)
        );
        console.log("[MoreDemo] Step 2C2 subjek_seksyen total courses:", Array.isArray(secCourses) ? secCourses.length : secCourses);

        const byLecturerName = {};
        if (Array.isArray(secCourses)) {
          for (const course of secCourses) {
            const secList = Array.isArray(course.seksyen_list) ? course.seksyen_list : [];
            for (const sec of secList) {
              const lecText = typeof sec.pensyarah === "string"
                ? sec.pensyarah.trim()
                : String((sec.pensyarah && (sec.pensyarah.nama || sec.pensyarah.pensyarah)) || "").trim();
              if (!lecText || !lecText.toLowerCase().includes(qLower)) continue;

              if (!byLecturerName[lecText]) {
                byLecturerName[lecText] = [];
                console.log("[MoreDemo] Step 2C2 sample matched course/section:", {
                  kod_subjek: course.kod_subjek,
                  nama_subjek: course.nama_subjek,
                  sec
                });
              }
              byLecturerName[lecText].push({
                kod_subjek: course.kod_subjek,
                nama_subjek: course.nama_subjek,
                seksyen: sec.seksyen,
                sesi,
                semester,
                bil_pelajar: sec.bil_pelajar || 0
              });
            }
          }
        }

        const matchedNames = Object.keys(byLecturerName);
        matchedLecturers = matchedNames.slice(0, 8).map((name) => ({
          noPekerja: "",
          name
        }));
        console.log("[MoreDemo] Step 2C2 public matched lecturers:", matchedLecturers);

        if (matchedNames.length) {
          resolvedName = matchedNames[0];
          publicSubjectsFromSeksyen = byLecturerName[resolvedName];
          console.log("[MoreDemo] Step 2C2 selected lecturer subjects from subjek_seksyen:", {
            resolvedName,
            subjects: publicSubjectsFromSeksyen
          });
        }
      }
    }

    if (!noPekerja && !publicSubjectsFromSeksyen) {
      throw new Error(`No lecturer found matching "${rawInput || "active semester"}".`);
    }

    // STEP 3A: Get assigned subjects (either from `pensyarah_subjek` by ID or directly from `subjek_seksyen` by name)
    let targetSubjects = [];
    if (publicSubjectsFromSeksyen) {
      targetSubjects = publicSubjectsFromSeksyen;
    } else {
      const allAssigned = await this.cachedFetch(
        `demo_pensyarah_subjek_${noPekerja}`,
        () => this.getJson("", { entity: "pensyarah_subjek", no_pekerja: noPekerja }, rootUrl)
      );
      const subjectRows = Array.isArray(allAssigned) ? allAssigned : [];
      const activeSubjects = subjectRows.filter(
        (item) => String(item.sesi || "").trim() === sesi && String(item.semester || "").trim() === semester
      );
      targetSubjects = activeSubjects;
      if (!targetSubjects.length && subjectRows.length) {
        const latestRow = subjectRows.slice().sort((a, b) => {
          const keyA = a ? `${String(a.sesi || "").trim()}-${String(a.semester || "").trim()}` : "";
          const keyB = b ? `${String(b.sesi || "").trim()}-${String(b.semester || "").trim()}` : "";
          return keyB.localeCompare(keyA);
        })[0];
        targetSubjects = subjectRows.filter(
          (item) =>
            String(item.sesi || "").trim() === String(latestRow.sesi || "").trim() &&
            String(item.semester || "").trim() === String(latestRow.semester || "").trim()
        );
      }
      console.log("[MoreDemo] Step 3A pensyarah_subjek:", {
        noPekerja,
        totalRows: subjectRows.length,
        activeMatches: activeSubjects.length,
        targetSubjects
      });
    }

    // STEP 3B: Fetch lecturer's name & profile summary (if not already resolved)
    let lecturerName = resolvedName || `Staff #${noPekerja}`;
    let department = statRow && statRow.kod_jabatan ? statRow.kod_jabatan : "Faculty of Computing";

    // Optional protected lookup if user already logged in with elevated adminSessionId
    if (noPekerja && !resolvedName && session && session.adminSessionId) {
      try {
        const lecList = await this.getJson(
          "",
          { entity: "pensyarah", session_id: session.adminSessionId, sesi, semester },
          rootUrl
        );
        const found = Array.isArray(lecList)
          ? lecList.find((l) => String(l.no_pekerja) === String(noPekerja))
          : null;
        if (found && found.nama) lecturerName = found.nama;
      } catch (e) {
        // Ignore if session_id is demo-only; fall through to public lookup below
      }
    }

    // Public fallback lookup via ?entity=subjek_pensyarah if name wasn't obtained above
    if (lecturerName.startsWith("Staff #") && targetSubjects.length) {
      try {
        const firstSub = targetSubjects[0];
        const subLecRows = await this.getJson(
          "",
          {
            entity: "subjek_pensyarah",
            kod_subjek: firstSub.kod_subjek,
            sesi: firstSub.sesi || sesi,
            semester: firstSub.semester || semester,
            seksyen: firstSub.seksyen
          },
          rootUrl
        );
        const match = Array.isArray(subLecRows)
          ? subLecRows.find((r) => String(r.no_pekerja) === String(noPekerja)) || subLecRows[0]
          : subLecRows;
        if (match && (match.nama || match.nama_pensyarah)) {
          lecturerName = match.nama || match.nama_pensyarah;
        }
      } catch (e) {
        // Keep Staff #ID fallback if subjek_pensyarah didn't return a name
      }
    }

    // STEP 4: Chain ?entity=jadual_subjek for every assigned subject+section in parallel (cached per subject+section)
    const rawSlots = [];
    const slotRequests = targetSubjects.map(async (sub, idx) => {
      if (!sub) return;
      const subSesi = String(sub.sesi || sesi).trim();
      const subSem = String(sub.semester || semester).trim();
      const subCode = String(sub.kod_subjek || sub.code || "").trim();
      const subSec = String(sub.seksyen || "").trim();
      if (!subCode) return;
      const slots = await this.cachedFetch(
        `demo_jadual_subjek_${subSesi}_${subSem}_${subCode}_${subSec}`,
        () => this.getJson(
          "",
          {
            entity: "jadual_subjek",
            sesi: subSesi,
            semester: subSem,
            kod_subjek: subCode,
            seksyen: subSec
          },
          rootUrl
        )
      );
      console.log("[MoreDemo] Step 4 jadual_subjek slots for", subCode, subSec, "->", slots);
      if (!Array.isArray(slots)) return;

      const color = palette[idx % palette.length];
      slots.forEach((slot, slotIdx) => {
        if (!slot) return;
        const roomName = slot.ruang
          ? (slot.ruang.nama_ruang_singkatan || slot.ruang.kod_ruang || "TBA")
          : "TBA";
        const slotCode = String(subCode || slot.kod_subjek || "").trim() || "SUB";
        rawSlots.push({
          id: `${slotCode}-${subSec}-${slot.hari}-${slot.masa}-${slotIdx}`,
          day: this.mapTtmsDayToKey(slot.hari),
          startHour: this.mapTtmsSlotToHour(slot.masa),
          durationHours: 1,
          code: slotCode,
          title: `${slotCode} ${sub.nama_subjek || slot.nama_subjek || ""}`.trim(),
          section: `Sec ${subSec}`,
          venue: roomName,
          color
        });
      });
    });

    await Promise.all(slotRequests);

    const schedule = this.mergeConsecutiveSlots(rawSlots);
    console.log("[MoreDemo] Final merged schedule:", schedule);
    const totalStudents = targetSubjects.reduce((sum, s) => sum + (Number(s.bil_pelajar) || 0), 0);

    return {
      source: "live",
      usedAdminSession: Boolean(session && session.adminSessionId),
      sesi,
      semester,
      lecturer: {
        noPekerja: noPekerja || "Lecturer",
        name: lecturerName,
        department,
        subjectCount: targetSubjects.length,
        totalStudents,
        subjects: targetSubjects.map((s) => ({
          code: s.kod_subjek,
          name: s.nama_subjek,
          section: s.seksyen,
          students: s.bil_pelajar || 0
        }))
      },
      matches: matchedLecturers,
      schedule
    };
  }
};

export default api;
