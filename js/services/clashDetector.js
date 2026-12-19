/**
 * clashDetector.js - Proactive Timetable & Venue Clash Detection Service
 * -----------------------------------------------------------------------------
 * Detects timetable and venue clashes IN ADVANCE (before the user clicks to
 * view the Clash tab) and computes resolution suggestions for all 3 roles:
 *   - Student  : Personal timetable clashes + conflict-free alternative sections
 *   - Lecturer : Personal teaching clashes + alternative time/venue slots,
 *                and room double-bookings for the lecturer's assigned venues
 *   - Admin    : Faculty-wide Student & Time, Lecturer & Time, and Space & Time
 *                clashes + recommended solutions + HomePage Attention & Alerts
 *
 * Results are saved in LocalStorage via storage.js so users can view clashes
 * immediately (read-only). Whenever TTMS timetable or venue data changes
 * (detected via a lightweight signature fingerprint), detection re-runs.
 */
import api from "./api.js";
import auth from "./auth.js";
import storage from "./storage.js";
import clashDemoData from "./clashDemoData.js";

const DAY_LABELS = {
  1: "Sun",
  2: "Mon",
  3: "Tue",
  4: "Wed",
  5: "Thu",
  6: "Fri",
  7: "Sat"
};

const REPORT_PREFIX = "ttms_clash_report_";
const MAX_ADMIN_DEEP_SOLUTIONS = 25;
const VENUE_SCAN_BATCH_SIZE = 6;
const WORKING_DAYS = [2, 3, 4, 5, 6]; // Mon - Fri
const WORKING_HOURS_PREFERRED = [8, 9, 10, 11, 12, 14, 15, 16, 17];
const WORKING_HOURS_FALLBACK = [13, 18];

function formatHourShort(hour) {
  const h = Number(hour);
  if (h === 0) return "12am";
  if (h < 12) return h + "am";
  if (h === 12) return "12pm";
  return (h - 12) + "pm";
}

function formatHourRange(startHour, endHour) {
  return formatHourShort(startHour) + "-" + formatHourShort(endHour);
}

function parseSubsec(subsec) {
  const clean = String(subsec || "").trim();
  const dashIndex = clean.indexOf("-");
  if (dashIndex === -1) {
    return { code: clean, section: "", label: clean };
  }
  const code = clean.substring(0, dashIndex).trim();
  const section = clean.substring(dashIndex + 1).trim();
  return { code, section, label: code + "-" + section };
}

/**
 * Safely normalizes TTMS `jsonstr_dtseq` entries.
 * Handles both `{ day, time, subsec }` objects and `[day, time, subsec]` arrays.
 */
function parseDtseq(raw) {
  const rows = api.parseJsonField(raw, []);
  if (!Array.isArray(rows)) return [];
  const slots = [];
  for (let i = 0; i < rows.length; i++) {
    const entry = rows[i];
    if (!entry) continue;
    let dayNum = 0;
    let timeSlot = 0;
    let subsec = "";
    if (Array.isArray(entry)) {
      dayNum = Number(entry[0]);
      timeSlot = Number(entry[1]);
      subsec = String(entry[2] || "").trim();
    } else if (typeof entry === "object") {
      dayNum = Number(entry.day || entry.hari || entry.Hari);
      timeSlot = Number(entry.time || entry.masa);
      subsec = String(entry.subsec || entry.kod_subjek || "").trim();
    }
    const hour = api.mapTtmsSlotToHour(timeSlot);
    if (!dayNum || !DAY_LABELS[dayNum] || !subsec || hour < 7 || hour > 22) {
      continue;
    }
    const parsed = parseSubsec(subsec);
    slots.push({
      dayNum,
      dayLabel: DAY_LABELS[dayNum],
      hour,
      subsec: parsed.label,
      label: parsed.label,
      code: parsed.code,
      section: parsed.section
    });
  }
  return slots;
}

/**
 * Groups consecutive overlapping hours for the same clash pair on the same day
 * into readable labels such as "Thu 10am-1pm".
 */
function groupOverlapRanges(overlaps) {
  if (!overlaps.length) {
    return { text: "-", firstDayNum: 2, firstHour: 8, durationHours: 1, hoursList: [] };
  }
  const sorted = overlaps.slice().sort(function (a, b) {
    if (a.dayNum !== b.dayNum) return a.dayNum - b.dayNum;
    return a.hour - b.hour;
  });
  const ranges = [];
  for (let i = 0; i < sorted.length; i++) {
    const item = sorted[i];
    const prev = ranges[ranges.length - 1];
    if (prev && prev.dayNum === item.dayNum && prev.endHour === item.hour) {
      prev.endHour = item.hour + 1;
    } else {
      ranges.push({
        dayNum: item.dayNum,
        dayLabel: DAY_LABELS[item.dayNum] || "Day",
        startHour: item.hour,
        endHour: item.hour + 1
      });
    }
  }
  const parts = [];
  for (let i = 0; i < ranges.length; i++) {
    const r = ranges[i];
    parts.push(r.dayLabel + " " + formatHourRange(r.startHour, r.endHour));
  }
  return {
    text: parts.join(", "),
    firstDayNum: ranges[0].dayNum,
    firstHour: ranges[0].startHour,
    durationHours: ranges[0].endHour - ranges[0].startHour,
    hoursList: sorted
  };
}

function isSameSection(secA, secB) {
  const a = String(secA || "").trim();
  const b = String(secB || "").trim();
  if (a === b) return true;
  if (/^\d+$/.test(a) && /^\d+$/.test(b)) {
    return Number(a) === Number(b);
  }
  return false;
}

function buildHash(text) {
  let hash = 0;
  const str = String(text || "");
  for (let i = 0; i < str.length; i++) {
    hash = ((hash * 31) + str.charCodeAt(i)) % 2147483647;
  }
  return String(hash);
}

function buildSignature(parts) {
  return parts.join("|");
}

function formatUpdatedTime(isoString) {
  if (!isoString) return "";
  const dt = new Date(isoString);
  if (isNaN(dt.getTime())) return "";
  let hours = dt.getHours();
  const mins = String(dt.getMinutes()).padStart(2, "0");
  const suffix = hours >= 12 ? "PM" : "AM";
  hours = hours % 12;
  if (hours === 0) hours = 12;
  return hours + ":" + mins + " " + suffix;
}

function hasSlotOverlap(slotsA, slotsB) {
  const occupied = {};
  for (let i = 0; i < slotsA.length; i++) {
    occupied[slotsA[i].dayNum + "_" + slotsA[i].hour] = true;
  }
  for (let j = 0; j < slotsB.length; j++) {
    if (occupied[slotsB[j].dayNum + "_" + slotsB[j].hour]) {
      return true;
    }
  }
  return false;
}

function normalizeVenueShort(slot) {
  if (slot && slot.ruang) {
    return String(slot.ruang.nama_ruang_singkatan || slot.ruang.kod_ruang || "TBA").trim();
  }
  return "TBA";
}

function normalizeVenueCode(slot) {
  if (slot && slot.ruang) {
    return String(slot.ruang.kod_ruang || slot.ruang.nama_ruang_singkatan || "").trim();
  }
  return "";
}

function buildAdminAlerts(studentClashes, lecturerClashes, venueClashes) {
  const alerts = [];
  const seenKeys = {};

  const pushUnique = function (items, maxCount, tag) {
    let added = 0;
    for (let i = 0; i < items.length && added < maxCount; i++) {
      const c = items[i];
      const dedupeKey = tag + "|" + (c.alertKey || c.alertTitle || c.courses);
      if (seenKeys[dedupeKey]) continue;
      seenKeys[dedupeKey] = true;
      alerts.push({
        id: "alert-" + c.id,
        tag: tag,
        level: c.level,
        title: c.alertTitle || c.courses,
        detail: c.alertDetail || c.venue,
        meta: c.alertMeta || c.slot,
        route: "analysis",
        params: {
          tab: "clash",
          clashType: tag === "LECTURER" ? "lecturer" : (tag === "SPACE" ? "venue" : "student")
        }
      });
      added += 1;
    }
  };

  // Balanced, non-repetitive preview: up to 2 Lecturer, 2 Space, 2 Student alerts
  pushUnique(lecturerClashes, 2, "LECTURER");
  pushUnique(venueClashes, 2, "SPACE");
  pushUnique(studentClashes, 2, "STUDENT");
  return alerts;
}

function getStorageKey(role, userId, sesi, semester) {
  return REPORT_PREFIX + role + "_" + (userId || "faculty") + "_" + (sesi || "active") + "_" + (semester || "0");
}

const clashDetector = {
  _memoryReports: {},
  _inFlight: {},

  /**
   * Read the last precomputed clash report for the given role & user from memory/localStorage.
   */
  getSavedReport(role, userId, sesi, semester) {
    const key = getStorageKey(role, userId, sesi, semester);
    if (this._memoryReports[key]) {
      return this._memoryReports[key];
    }
    const stored = storage.get(key, null);
    if (stored) {
      this._memoryReports[key] = stored;
      return stored;
    }
    // Fallback: look for the most recent saved report for this role & user
    const latestKey = REPORT_PREFIX + "latest_" + role + "_" + (userId || "faculty");
    const latest = storage.get(latestKey, null);
    if (latest) {
      this._memoryReports[key] = latest;
      return latest;
    }
    return null;
  },

  saveReport(report) {
    const key = getStorageKey(report.role, report.userId, report.sesi, report.semester);
    const latestKey = REPORT_PREFIX + "latest_" + report.role + "_" + (report.userId || "faculty");
    this._memoryReports[key] = report;
    storage.set(key, report);
    storage.set(latestKey, report);
  },

  clearCache() {
    this._memoryReports = {};
    this._inFlight = {};
    try {
      const toRemove = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.indexOf(REPORT_PREFIX) === 0) {
          toRemove.push(k);
        }
      }
      for (let i = 0; i < toRemove.length; i++) {
        localStorage.removeItem(toRemove[i]);
      }
    } catch (err) {
      console.log("[ClashDetector] Could not clear localStorage reports:", err);
    }
  },

  formatTimestamp(isoString) {
    return formatUpdatedTime(isoString);
  },

  async fetchSubjectSectionSlots(sesi, semester, kodSubjek, seksyen, forceRefresh) {
    const code = String(kodSubjek || "").trim();
    const sec = String(seksyen || "").trim();
    if (!code || sec === "") return [];
    const cacheKey = "clash_jadual_subjek_" + sesi + "_" + semester + "_" + code + "_" + sec;
    const rows = await api.cachedFetch(cacheKey, function () {
      return api.getJson("", {
        entity: "jadual_subjek",
        sesi: sesi,
        semester: semester,
        kod_subjek: code,
        seksyen: sec
      });
    }, { forceRefresh: Boolean(forceRefresh) });
    if (!Array.isArray(rows)) return [];
    const slots = [];
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      if (!r) continue;
      const dayNum = Number(r.hari || r.Hari);
      const hour = api.mapTtmsSlotToHour(r.masa);
      if (!dayNum || !DAY_LABELS[dayNum] || hour < 7 || hour > 22) continue;
      slots.push({
        dayNum: dayNum,
        dayLabel: DAY_LABELS[dayNum],
        hour: hour,
        venueCode: normalizeVenueCode(r),
        venueShort: normalizeVenueShort(r)
      });
    }
    return slots;
  },

  async fetchAllSubjectSectionsMap(sesi, semester, forceRefresh) {
    const cacheKey = "subjek_seksyen_" + sesi + "_" + semester;
    const rows = await api.cachedFetch(cacheKey, function () {
      return api.getJson("", {
        entity: "subjek_seksyen",
        sesi: sesi,
        semester: semester
      });
    }, { forceRefresh: Boolean(forceRefresh) });
    const map = {};
    if (Array.isArray(rows)) {
      for (let i = 0; i < rows.length; i++) {
        const sub = rows[i];
        if (!sub || !sub.kod_subjek) continue;
        const code = String(sub.kod_subjek).trim();
        map[code] = Array.isArray(sub.seksyen_list) ? sub.seksyen_list : [];
      }
    }
    return map;
  },

  async fetchRoomSlotsRaw(sesi, semester, kodRuang, forceRefresh) {
    const room = String(kodRuang || "").trim();
    if (!room) return [];
    const cacheKey = "clash_jadual_ruang_" + sesi + "_" + semester + "_" + room;
    const rows = await api.cachedFetch(cacheKey, function () {
      return api.getJson("", {
        entity: "jadual_ruang",
        sesi: sesi,
        semester: semester,
        kod_ruang: room
      });
    }, { forceRefresh: Boolean(forceRefresh) });
    if (!Array.isArray(rows)) return [];
    const slots = [];
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      if (!r) continue;
      const dayNum = Number(r.hari || r.Hari);
      const hour = api.mapTtmsSlotToHour(r.masa);
      if (!dayNum || !DAY_LABELS[dayNum] || hour < 7 || hour > 22) continue;
      const sub = r.subjek || {};
      const code = String(sub.kod_subjek || r.kod_subjek || "").trim();
      const section = String(sub.seksyen !== undefined ? sub.seksyen : (r.seksyen !== undefined ? r.seksyen : "")).trim();
      if (!code) continue;
      slots.push({
        dayNum: dayNum,
        dayLabel: DAY_LABELS[dayNum],
        hour: hour,
        code: code,
        section: section,
        label: section ? code + "-" + section : code
      });
    }
    return slots;
  },

  /**
   * Finds conflict-free alternative sections for either clashing course of a student.
   */
  async findAlternativeSections(sesi, semester, clashPair, enrolledCourses, courseSlotsMap, subjectSectionsMap) {
    const solutions = [];
    const candidates = [clashPair.a, clashPair.b];

    for (let c = 0; c < candidates.length; c++) {
      const target = candidates[c];
      const secList = subjectSectionsMap[target.code] || [];
      if (secList.length <= 1) continue;

      // Collect all (dayNum, hour) slots occupied by every OTHER enrolled course
      const otherSlots = [];
      for (let e = 0; e < enrolledCourses.length; e++) {
        const enrolled = enrolledCourses[e];
        if (enrolled.code === target.code && enrolled.section === target.section) {
          continue;
        }
        const slots = courseSlotsMap[enrolled.label] || [];
        for (let s = 0; s < slots.length; s++) {
          otherSlots.push(slots[s]);
        }
      }

      for (let s = 0; s < secList.length; s++) {
        const altSec = String(secList[s].seksyen || "").trim();
        if (!altSec || isSameSection(altSec, target.section)) continue;
        const altSlots = await this.fetchSubjectSectionSlots(sesi, semester, target.code, altSec, false);
        if (!altSlots.length) continue;
        if (!hasSlotOverlap(altSlots, otherSlots)) {
          solutions.push({
            replaceLabel: target.label,
            withLabel: target.code + "-" + altSec,
            text: "Switch " + target.label + " to " + target.code + "-" + altSec
          });
        }
      }
    }

    return solutions;
  },

  /**
   * Finds the earliest conflict-free alternative weekday time slot for a lecturer.
   */
  findAlternativeTimeSlot(busySet, durationHours, targetLabel, freeRoomLookup) {
    const needed = Math.max(1, Number(durationHours) || 1);
    const hourPools = [WORKING_HOURS_PREFERRED, WORKING_HOURS_FALLBACK];

    for (let p = 0; p < hourPools.length; p++) {
      const pool = hourPools[p];
      for (let d = 0; d < WORKING_DAYS.length; d++) {
        const dayNum = WORKING_DAYS[d];
        for (let h = 0; h < pool.length; h++) {
          const startHour = pool[h];
          let allFree = true;
          const slotHours = [];
          for (let offset = 0; offset < needed; offset++) {
            const checkHour = startHour + offset;
            if (checkHour > 18 || busySet[dayNum + "_" + checkHour]) {
              allFree = false;
              break;
            }
            slotHours.push({ dayNum: dayNum, hour: checkHour });
          }
          if (!allFree) continue;

          let roomName = "";
          if (freeRoomLookup) {
            roomName = freeRoomLookup(slotHours);
          }
          const timeText = DAY_LABELS[dayNum] + " " + formatHourRange(startHour, startHour + needed);
          return {
            found: true,
            timeText: timeText,
            roomName: roomName,
            text: roomName
              ? "Move " + targetLabel + " to " + timeText + " (" + roomName + ")"
              : "Move " + targetLabel + " to " + timeText,
            shortLabel: targetLabel + " (" + DAY_LABELS[dayNum] + " " + formatHourShort(startHour) + ")"
          };
        }
      }
    }
    return { found: false, text: "No solutions available.", shortLabel: "" };
  },

  /**
   * Finds a substitute available room free at all overlapping (dayNum, hour) slots.
   */
  findSubstituteVenue(clashingRoomId, clashHours, venuesList, occupiedByRoom) {
    const currentRoom = venuesList.find(function (v) { return v.id === clashingRoomId; }) || null;
    const minCap = currentRoom ? Number(currentRoom.capacity || 0) : 0;
    const wantType = currentRoom ? String(currentRoom.type || "").toLowerCase() : "";
    const wantBlock = currentRoom ? String(currentRoom.block || "") : "";

    let sameTypeMatch = null;
    let fallbackMatch = null;

    for (let i = 0; i < venuesList.length; i++) {
      const candidate = venuesList[i];
      if (!candidate || candidate.id === clashingRoomId) continue;
      const roomBusy = occupiedByRoom[candidate.id];
      if (!roomBusy) continue; // Only pick rooms whose schedule was checked

      let free = true;
      for (let h = 0; h < clashHours.length; h++) {
        if (roomBusy[clashHours[h].dayNum + "_" + clashHours[h].hour]) {
          free = false;
          break;
        }
      }
      if (!free) continue;

      const capOk = Number(candidate.capacity || 0) >= minCap;
      const typeOk = wantType && String(candidate.type || "").toLowerCase() === wantType;
      const label = candidate.shortName ? (candidate.block + " " + candidate.shortName) : candidate.id;

      if (typeOk && capOk && candidate.block === wantBlock) {
        return { found: true, id: candidate.id, label: label };
      }
      if (typeOk && capOk && !sameTypeMatch) {
        sameTypeMatch = { found: true, id: candidate.id, label: label };
      }
      if (capOk && !fallbackMatch) {
        fallbackMatch = { found: true, id: candidate.id, label: label };
      }
    }

    if (sameTypeMatch) return sameTypeMatch;
    if (fallbackMatch) return fallbackMatch;
    return { found: false, id: "", label: "" };
  },

  /**
   * Builds a list of clash pair objects from a set of slots belonging to one person.
   */
  detectPairsFromSlots(slots) {
    const bySlot = {};
    for (let i = 0; i < slots.length; i++) {
      const s = slots[i];
      const key = s.dayNum + "_" + s.hour;
      if (!bySlot[key]) bySlot[key] = [];
      const exists = bySlot[key].some(function (x) {
        return x.code === s.code && x.section === s.section;
      });
      if (!exists) {
        bySlot[key].push(s);
      }
    }

    const pairMap = {};
    for (const slotKey in bySlot) {
      const items = bySlot[slotKey];
      if (items.length < 2) continue;
      for (let i = 0; i < items.length; i++) {
        for (let j = i + 1; j < items.length; j++) {
          const a = items[i];
          const b = items[j];
          // Ignore same subject code + same section duplicate rows
          if (a.code === b.code && a.section === b.section) continue;
          const labelA = String(a.label || a.subsec || a.code || "");
          const labelB = String(b.label || b.subsec || b.code || "");
          const normA = a.label ? a : { ...a, label: labelA };
          const normB = b.label ? b : { ...b, label: labelB };
          const ordered = labelA.localeCompare(labelB) <= 0 ? [normA, normB] : [normB, normA];
          const pairKey = ordered[0].label + "|" + ordered[1].label;
          if (!pairMap[pairKey]) {
            pairMap[pairKey] = {
              a: ordered[0],
              b: ordered[1],
              overlaps: []
            };
          }
          pairMap[pairKey].overlaps.push({
            dayNum: a.dayNum,
            hour: a.hour,
            venueA: ordered[0].venueShort || ordered[0].venueCode || "TBA",
            venueB: ordered[1].venueShort || ordered[1].venueCode || "TBA"
          });
        }
      }
    }

    const pairs = [];
    for (const key in pairMap) {
      pairs.push(pairMap[key]);
    }
    return pairs;
  },

  /**
   * Role 1: Proactive Personal Clash Detection for Student (US013).
   */
  async detectStudentClashes(sesi, semester, userId, forceRefresh) {
    const rawSubjects = await api.getJson("", {
      entity: "pelajar_subjek",
      no_matrik: userId
    });
    if (!Array.isArray(rawSubjects)) {
      throw new Error("Timetable data is currently unavailable. Please try again later.");
    }

    const active = rawSubjects.filter(function (s) {
      return (
        s &&
        s.kod_subjek &&
        s.seksyen !== undefined &&
        s.seksyen !== null &&
        (!s.sesi || String(s.sesi).trim() === sesi) &&
        (!s.semester || String(s.semester).trim() === semester)
      );
    });

    const enrolledCourses = [];
    const courseSlotsMap = {};
    const allSlots = [];
    const sigParts = ["STU", userId, sesi, semester];

    const slotResults = await Promise.all(
      active.map((sub) => {
        const code = String(sub.kod_subjek).trim();
        const section = String(sub.seksyen).trim();
        return this.fetchSubjectSectionSlots(sesi, semester, code, section, forceRefresh).then(function (slots) {
          return { code: code, section: section, label: code + "-" + section, slots: slots };
        });
      })
    );

    for (let i = 0; i < slotResults.length; i++) {
      const item = slotResults[i];
      enrolledCourses.push({ code: item.code, section: item.section, label: item.label });
      courseSlotsMap[item.label] = item.slots;
      sigParts.push(item.label + ":" + item.slots.length);
      for (let j = 0; j < item.slots.length; j++) {
        const s = item.slots[j];
        sigParts.push(s.dayNum + "@" + s.hour + "@" + s.venueCode);
        allSlots.push({
          dayNum: s.dayNum,
          dayLabel: s.dayLabel,
          hour: s.hour,
          code: item.code,
          section: item.section,
          label: item.label,
          venueCode: s.venueCode,
          venueShort: s.venueShort
        });
      }
    }

    const signature = buildSignature(sigParts);
    const prev = this.getSavedReport("Student", userId, sesi, semester);
    if (!forceRefresh && prev && prev.signature === signature && !prev.error) {
      return prev;
    }

    const pairs = this.detectPairsFromSlots(allSlots);
    const clashes = [];

    if (pairs.length > 0) {
      const subjectSectionsMap = await this.fetchAllSubjectSectionsMap(sesi, semester, false);

      for (let i = 0; i < pairs.length; i++) {
        const pair = pairs[i];
        const range = groupOverlapRanges(pair.overlaps);
        const venueSet = [];
        for (let v = 0; v < pair.overlaps.length; v++) {
          const va = pair.overlaps[v].venueA;
          const vb = pair.overlaps[v].venueB;
          if (va && venueSet.indexOf(va) === -1) venueSet.push(va);
          if (vb && venueSet.indexOf(vb) === -1) venueSet.push(vb);
        }

        const solutions = await this.findAlternativeSections(
          sesi,
          semester,
          pair,
          enrolledCourses,
          courseSlotsMap,
          subjectSectionsMap
        );

        const currentSections = enrolledCourses.map(function (c) {
          const isClash = c.label === pair.a.label || c.label === pair.b.label;
          return { code: c.label, status: isClash ? "clash" : "normal" };
        });

        let solutionText = "No solutions available.";
        let proposedSections = [];
        if (solutions.length > 0) {
          const first = solutions[0];
          solutionText = first.text;
          proposedSections = enrolledCourses.map(function (c) {
            if (c.label === first.replaceLabel) {
              return { code: first.withLabel, status: "changed" };
            }
            return { code: c.label, status: "normal" };
          });
        }

        clashes.push({
          id: "sc-" + pair.a.label + "-" + pair.b.label,
          type: "TIME",
          level: "urgent",
          courses: pair.a.label + " & " + pair.b.label,
          slot: range.text,
          venue: venueSet.length ? venueSet.join(" / ") : "TBA",
          solution: solutionText,
          hasSolution: solutions.length > 0,
          solutionsCount: solutions.length,
          currentSections: currentSections,
          proposedSections: proposedSections
        });
      }
    }

    const report = {
      role: "Student",
      userId: userId,
      sesi: sesi,
      semester: semester,
      signature: signature,
      generatedAt: new Date().toISOString(),
      studentClashes: clashes,
      lecturerClashes: [],
      venueClashes: [],
      adminAlerts: [],
      error: ""
    };
    this.saveReport(report);
    return report;
  },

  /**
   * Role 2: Proactive Personal Clash Detection for Lecturer (US013).
   * Checks both personal teaching time clashes AND room double-bookings
   * for rooms assigned to the lecturer's classes.
   */
  async detectLecturerClashes(sesi, semester, userId, forceRefresh) {
    const rawSubjects = await api.getJson("", {
      entity: "pensyarah_subjek",
      no_pekerja: userId
    });
    if (!Array.isArray(rawSubjects)) {
      throw new Error("Timetable data is currently unavailable. Please try again later.");
    }

    const active = rawSubjects.filter(function (s) {
      return (
        s &&
        s.kod_subjek &&
        s.seksyen !== undefined &&
        s.seksyen !== null &&
        (!s.sesi || String(s.sesi).trim() === sesi) &&
        (!s.semester || String(s.semester).trim() === semester)
      );
    });

    const assignedCourses = [];
    const allSlots = [];
    const busySet = {};
    const usedRoomCodes = [];
    const sigParts = ["LEC", userId, sesi, semester];

    const slotResults = await Promise.all(
      active.map((sub) => {
        const code = String(sub.kod_subjek).trim();
        const section = String(sub.seksyen).trim();
        return this.fetchSubjectSectionSlots(sesi, semester, code, section, forceRefresh).then(function (slots) {
          return { code: code, section: section, label: code + "-" + section, slots: slots };
        });
      })
    );

    for (let i = 0; i < slotResults.length; i++) {
      const item = slotResults[i];
      assignedCourses.push({ code: item.code, section: item.section, label: item.label });
      sigParts.push(item.label + ":" + item.slots.length);
      for (let j = 0; j < item.slots.length; j++) {
        const s = item.slots[j];
        busySet[s.dayNum + "_" + s.hour] = true;
        sigParts.push(s.dayNum + "@" + s.hour + "@" + s.venueCode);
        if (s.venueCode && usedRoomCodes.indexOf(s.venueCode) === -1) {
          usedRoomCodes.push(s.venueCode);
        }
        allSlots.push({
          dayNum: s.dayNum,
          dayLabel: s.dayLabel,
          hour: s.hour,
          code: item.code,
          section: item.section,
          label: item.label,
          venueCode: s.venueCode,
          venueShort: s.venueShort
        });
      }
    }

    // Check venues used by this lecturer for room double-bookings
    const roomScheduleResults = await Promise.all(
      usedRoomCodes.map((roomCode) => {
        return this.fetchRoomSlotsRaw(sesi, semester, roomCode, forceRefresh).then(function (slots) {
          return { roomCode: roomCode, slots: slots };
        });
      })
    );

    const occupiedByRoom = {};
    for (let i = 0; i < roomScheduleResults.length; i++) {
      const r = roomScheduleResults[i];
      const map = {};
      for (let j = 0; j < r.slots.length; j++) {
        const s = r.slots[j];
        map[s.dayNum + "_" + s.hour] = true;
        sigParts.push("R:" + r.roomCode + ":" + s.label + "@" + s.dayNum + "@" + s.hour);
      }
      occupiedByRoom[r.roomCode] = map;
    }

    const signature = buildSignature(sigParts);
    const prev = this.getSavedReport("Lecturer", userId, sesi, semester);
    if (!forceRefresh && prev && prev.signature === signature && !prev.error) {
      return prev;
    }

    const clashes = [];
    const pairs = this.detectPairsFromSlots(allSlots);

    // 1. Teaching Time Clashes
    for (let i = 0; i < pairs.length; i++) {
      const pair = pairs[i];
      const range = groupOverlapRanges(pair.overlaps);
      const venueSet = [];
      for (let v = 0; v < pair.overlaps.length; v++) {
        const va = pair.overlaps[v].venueA;
        const vb = pair.overlaps[v].venueB;
        if (va && venueSet.indexOf(va) === -1) venueSet.push(va);
        if (vb && venueSet.indexOf(vb) === -1) venueSet.push(vb);
      }

      const freeRoomLookup = function (slotHours) {
        for (let r = 0; r < usedRoomCodes.length; r++) {
          const roomCode = usedRoomCodes[r];
          const roomMap = occupiedByRoom[roomCode];
          if (!roomMap) continue;
          let free = true;
          for (let h = 0; h < slotHours.length; h++) {
            if (roomMap[slotHours[h].dayNum + "_" + slotHours[h].hour]) {
              free = false;
              break;
            }
          }
          if (free) return roomCode;
        }
        return "";
      };

      const altSlot = this.findAlternativeTimeSlot(busySet, range.durationHours, pair.b.label, freeRoomLookup);
      const currentSections = assignedCourses.map(function (c) {
        const isClash = c.label === pair.a.label || c.label === pair.b.label;
        return { code: c.label, status: isClash ? "clash" : "normal" };
      });
      const proposedSections = altSlot.found
        ? assignedCourses.map(function (c) {
            if (c.label === pair.b.label) {
              return { code: altSlot.shortLabel, status: "changed" };
            }
            return { code: c.label, status: "normal" };
          })
        : [];

      clashes.push({
        id: "lc-time-" + pair.a.label + "-" + pair.b.label,
        type: "TIME",
        level: "urgent",
        courses: pair.a.label + " & " + pair.b.label,
        slot: range.text,
        venue: venueSet.length ? venueSet.join(" / ") : "TBA",
        solution: altSlot.text,
        hasSolution: altSlot.found,
        solutionsCount: altSlot.found ? 1 : 0,
        currentSections: currentSections,
        proposedSections: proposedSections
      });
    }

    // 2. Venue Clashes involving the lecturer's assigned classes
    const myLabels = {};
    for (let i = 0; i < assignedCourses.length; i++) {
      myLabels[assignedCourses[i].label] = true;
    }

    let venuesList = null;
    for (let i = 0; i < roomScheduleResults.length; i++) {
      const roomRes = roomScheduleResults[i];
      const byHour = {};
      for (let j = 0; j < roomRes.slots.length; j++) {
        const s = roomRes.slots[j];
        const key = s.dayNum + "_" + s.hour;
        if (!byHour[key]) byHour[key] = [];
        const dup = byHour[key].some(function (x) { return x.label === s.label; });
        if (!dup) byHour[key].push(s);
      }

      const venuePairs = {};
      for (const slotKey in byHour) {
        const items = byHour[slotKey];
        if (items.length < 2) continue;
        const involvesLecturer = items.some(function (x) { return myLabels[x.label]; });
        if (!involvesLecturer) continue;

        for (let a = 0; a < items.length; a++) {
          for (let b = a + 1; b < items.length; b++) {
            const first = items[a];
            const second = items[b];
            const ordered = first.label.localeCompare(second.label) <= 0 ? [first, second] : [second, first];
            const pKey = roomRes.roomCode + "|" + ordered[0].label + "|" + ordered[1].label;
            if (!venuePairs[pKey]) {
              venuePairs[pKey] = {
                roomCode: roomRes.roomCode,
                a: ordered[0],
                b: ordered[1],
                overlaps: []
              };
            }
            venuePairs[pKey].overlaps.push({ dayNum: first.dayNum, hour: first.hour });
          }
        }
      }

      for (const pKey in venuePairs) {
        const vp = venuePairs[pKey];
        if (!venuesList) {
          venuesList = (await api.getVenues()) || [];
        }
        const range = groupOverlapRanges(vp.overlaps);
        const subRoom = this.findSubstituteVenue(vp.roomCode, range.hoursList, venuesList, occupiedByRoom);
        const moveTarget = myLabels[vp.b.label] ? vp.a.label : vp.b.label;
        const keepTarget = moveTarget === vp.a.label ? vp.b.label : vp.a.label;

        clashes.push({
          id: "lc-venue-" + vp.roomCode + "-" + vp.a.label + "-" + vp.b.label,
          type: "VENUE",
          level: "warn",
          courses: vp.a.label + " & " + vp.b.label,
          slot: range.text,
          venue: vp.roomCode,
          solution: subRoom.found
            ? "Reassign " + moveTarget + " to " + subRoom.label + " (Available)"
            : "No solutions available.",
          hasSolution: subRoom.found,
          solutionsCount: subRoom.found ? 1 : 0,
          currentSections: [
            { code: keepTarget + " (" + vp.roomCode + ")", status: "clash" },
            { code: moveTarget + " (" + vp.roomCode + ")", status: "clash" }
          ],
          proposedSections: subRoom.found
            ? [
                { code: keepTarget + " (" + vp.roomCode + ")", status: "normal" },
                { code: moveTarget + " (" + subRoom.label + ")", status: "changed" }
              ]
            : []
        });
      }
    }

    const report = {
      role: "Lecturer",
      userId: userId,
      sesi: sesi,
      semester: semester,
      signature: signature,
      generatedAt: new Date().toISOString(),
      studentClashes: [],
      lecturerClashes: clashes,
      venueClashes: [],
      adminAlerts: [],
      error: ""
    };
    this.saveReport(report);
    return report;
  },

  /**
   * Role 3: Proactive Faculty-Wide Clash Detection for Admin (US014).
   * Combines:
   *   1. Student & Time clashes via `stat_students_dayhours` + `subjek_seksyen`
   *   2. Lecturer & Time clashes via `stat_lecturers_dayhours` + `pensyarah`
   *   3. Space & Time clashes via `ruang` + `jadual_ruang` (batched)
   */
  async detectAdminClashes(sesi, semester, forceRefresh) {
    // Step 1: Fetch core faculty-wide data in parallel (reusing API caches)
    const results = await Promise.all([
      api.cachedFetch("raw_stat_students_" + sesi + "_" + semester, function () {
        return api.getJson("", { entity: "stat_students_dayhours", sesi: sesi, semester: semester });
      }, { forceRefresh: Boolean(forceRefresh) }),
      api.cachedFetch("raw_stat_lecturers_" + sesi + "_" + semester, function () {
        return api.getJson("", { entity: "stat_lecturers_dayhours", sesi: sesi, semester: semester });
      }, { forceRefresh: Boolean(forceRefresh) }),
      api.getVenues().catch(function () { return []; }),
      this.fetchAllSubjectSectionsMap(sesi, semester, forceRefresh).catch(function () { return {}; })
    ]);

    const studentStatRows = results[0];
    const lecturerStatRows = results[1];
    const venuesList = Array.isArray(results[2]) ? results[2] : [];
    const subjectSectionsMap = results[3] || {};

    if (!Array.isArray(studentStatRows) && !Array.isArray(lecturerStatRows) && !venuesList.length) {
      throw new Error("Timetable data is currently unavailable. Please try again later.");
    }

    // Build quick lookup maps for names (best effort via protected endpoints)
    const studentNameMap = {};
    const lecturerNameMap = {};
    try {
      const students = await api.getStudents();
      if (Array.isArray(students)) {
        for (let i = 0; i < students.length; i++) {
          const st = students[i];
          if (st && st.id) studentNameMap[st.id] = st;
        }
      }
    } catch (err) {
      console.log("[ClashDetector] Student name lookup skipped:", err);
    }
    try {
      const lecturers = await api.getLecturers();
      if (Array.isArray(lecturers)) {
        for (let i = 0; i < lecturers.length; i++) {
          const lc = lecturers[i];
          if (lc && lc.id) lecturerNameMap[lc.id] = lc;
        }
      }
    } catch (err) {
      console.log("[ClashDetector] Lecturer name lookup skipped:", err);
    }

    // Compute lightweight fingerprint from actual content to detect any schedule/venue change
    const sigParts = [
      "ADM",
      sesi,
      semester,
      "S:" + (Array.isArray(studentStatRows) ? studentStatRows.length : 0),
      "L:" + (Array.isArray(lecturerStatRows) ? lecturerStatRows.length : 0),
      "V:" + venuesList.length
    ];
    if (Array.isArray(studentStatRows)) {
      let stuSeqText = "";
      for (let i = 0; i < studentStatRows.length; i++) {
        if (studentStatRows[i] && studentStatRows[i].jsonstr_dtseq) {
          stuSeqText += String(studentStatRows[i].jsonstr_dtseq);
        }
      }
      sigParts.push("SH:" + buildHash(stuSeqText));
    }
    if (Array.isArray(lecturerStatRows)) {
      let lecSeqText = "";
      for (let i = 0; i < lecturerStatRows.length; i++) {
        if (lecturerStatRows[i] && lecturerStatRows[i].jsonstr_dtseq) {
          lecSeqText += String(lecturerStatRows[i].jsonstr_dtseq);
        }
      }
      sigParts.push("LH:" + buildHash(lecSeqText));
    }
    sigParts.push("VH:" + buildHash(JSON.stringify(Object.keys(subjectSectionsMap).map(function (k) {
      return k + ":" + subjectSectionsMap[k].length;
    }))));
    const signature = buildSignature(sigParts);
    const prev = this.getSavedReport("Admin", "faculty", sesi, semester);
    if (!forceRefresh && prev && prev.signature === signature && !prev.error) {
      return prev;
    }

    // ---- A. Detect Admin STUDENT & TIME Clashes ----
    const studentClashes = [];
    if (Array.isArray(studentStatRows)) {
      const detectedStudents = [];
      for (let i = 0; i < studentStatRows.length; i++) {
        const row = studentStatRows[i];
        if (!row || !row.jsonstr_dtseq) continue;
        const slots = parseDtseq(row.jsonstr_dtseq);
        if (slots.length < 2) continue;

        const pairs = this.detectPairsFromSlots(slots);
        if (!pairs.length) continue;

        const studentId = String(row.no_matrik || row.id || ("S" + i)).trim();
        const extra = studentNameMap[studentId];
        const studentName = String(row.nama || (extra && extra.name) || studentId).trim();
        const prog = String(row.kod_kursus || (extra && extra.curriculum) || "").trim();
        const yearNum = String(row.tahun_kursus || "").trim();
        const yearTag = yearNum ? (yearNum + " " + prog).trim() : (extra ? (extra.year + " " + prog).trim() : prog);

        // Unique enrolled courses list for chip display
        const courseMap = {};
        const enrolledCourses = [];
        for (let s = 0; s < slots.length; s++) {
          const lbl = slots[s].subsec;
          if (!courseMap[lbl]) {
            courseMap[lbl] = true;
            enrolledCourses.push({
              code: slots[s].code,
              section: slots[s].section,
              label: lbl
            });
          }
        }

        detectedStudents.push({
          studentId: studentId,
          studentName: studentName,
          yearTag: yearTag,
          faculty: String(row.kod_fakulti || "FSKSM").trim(),
          enrolledCourses: enrolledCourses,
          pairs: pairs
        });
      }

      // Compute conflict-free alternative sections for top clashing students
      const courseSlotsMap = {};
      for (let i = 0; i < detectedStudents.length; i++) {
        const ds = detectedStudents[i];
        const firstPair = ds.pairs[0];
        const range = groupOverlapRanges(firstPair.overlaps);
        let solutions = [];

        if (i < MAX_ADMIN_DEEP_SOLUTIONS) {
          for (let c = 0; c < ds.enrolledCourses.length; c++) {
            const ec = ds.enrolledCourses[c];
            if (!courseSlotsMap[ec.label]) {
              courseSlotsMap[ec.label] = await this.fetchSubjectSectionSlots(sesi, semester, ec.code, ec.section, false);
            }
          }
          solutions = await this.findAlternativeSections(
            sesi,
            semester,
            firstPair,
            ds.enrolledCourses,
            courseSlotsMap,
            subjectSectionsMap
          );
        }

        const currentSections = ds.enrolledCourses.map(function (c) {
          const isClash = c.label === firstPair.a.label || c.label === firstPair.b.label;
          return { code: c.label, status: isClash ? "clash" : "normal" };
        });

        let solutionText = "No solutions available.";
        let proposedSections = [];
        if (solutions.length > 0) {
          const first = solutions[0];
          solutionText = solutions.length === 1
            ? "1 solution available"
            : solutions.length + " solutions available";
          proposedSections = ds.enrolledCourses.map(function (c) {
            if (c.label === first.replaceLabel) {
              return { code: first.withLabel, status: "changed" };
            }
            return { code: c.label, status: "normal" };
          });
        }

        studentClashes.push({
          id: "ac-s-" + ds.studentId + "-" + firstPair.a.label + "-" + firstPair.b.label,
          type: "STUDENT",
          level: solutions.length > 0 ? "warn" : "urgent",
          courses: ds.yearTag ? (ds.studentName + " (" + ds.yearTag + ")") : ds.studentName,
          slot: firstPair.a.label + " : " + firstPair.b.label + " (" + range.text + ")",
          venue: ds.faculty + ", " + ds.enrolledCourses.length + " Courses",
          alertKey: firstPair.a.label + "|" + firstPair.b.label,
          alertTitle: "Time Clash: " + firstPair.a.label + " & " + firstPair.b.label,
          alertDetail: ds.yearTag || ds.studentName,
          alertMeta: range.text,
          solution: solutionText,
          hasSolution: solutions.length > 0,
          solutionsCount: solutions.length,
          currentSections: currentSections,
          proposedSections: proposedSections
        });
      }
    }

    // ---- B. Detect Admin LECTURER & TIME Clashes ----
    const lecturerClashes = [];
    if (Array.isArray(lecturerStatRows)) {
      for (let i = 0; i < lecturerStatRows.length; i++) {
        const row = lecturerStatRows[i];
        if (!row || !row.jsonstr_dtseq) continue;
        const slots = parseDtseq(row.jsonstr_dtseq);
        if (slots.length < 2) continue;

        const pairs = this.detectPairsFromSlots(slots);
        if (!pairs.length) continue;

        const staffId = String(row.no_pekerja || row.id || ("L" + i)).trim();
        const extra = lecturerNameMap[staffId];
        const lecturerName = String(row.nama || (extra && extra.name) || ("Lecturer #" + staffId)).trim();
        const dept = String(row.kod_jabatan || (extra && extra.department) || "FSKSM").trim();

        const busySet = {};
        const courseMap = {};
        const assignedCourses = [];
        for (let s = 0; s < slots.length; s++) {
          busySet[slots[s].dayNum + "_" + slots[s].hour] = true;
          const lbl = slots[s].subsec;
          if (!courseMap[lbl]) {
            courseMap[lbl] = true;
            assignedCourses.push({ code: slots[s].code, section: slots[s].section, label: lbl });
          }
        }

        for (let p = 0; p < pairs.length; p++) {
          const pair = pairs[p];
          const range = groupOverlapRanges(pair.overlaps);
          const altSlot = this.findAlternativeTimeSlot(busySet, range.durationHours, pair.b.label, null);

          const currentSections = assignedCourses.map(function (c) {
            const isClash = c.label === pair.a.label || c.label === pair.b.label;
            return { code: c.label, status: isClash ? "clash" : "normal" };
          });
          const proposedSections = altSlot.found
            ? assignedCourses.map(function (c) {
                if (c.label === pair.b.label) {
                  return { code: altSlot.shortLabel, status: "changed" };
                }
                return { code: c.label, status: "normal" };
              })
            : [];

          lecturerClashes.push({
            id: "ac-l-" + staffId + "-" + pair.a.label + "-" + pair.b.label,
            type: "LECTURER",
            level: "urgent",
            courses: lecturerName,
            slot: pair.a.label + " : " + pair.b.label + " (" + range.text + ")",
            venue: dept + ", " + assignedCourses.length + " Courses",
            alertKey: staffId,
            alertTitle: "Time Clash: " + pair.a.label + " & " + pair.b.label,
            alertDetail: lecturerName,
            alertMeta: range.text,
            solution: altSlot.text,
            hasSolution: altSlot.found,
            solutionsCount: altSlot.found ? 1 : 0,
            currentSections: currentSections,
            proposedSections: proposedSections
          });
        }
      }
    }

    // ---- C. Detect Admin SPACE & TIME (Venue) Clashes ----
    const venueClashes = [];
    const occupiedByRoom = {};
    const roomPairList = [];

    for (let i = 0; i < venuesList.length; i += VENUE_SCAN_BATCH_SIZE) {
      const batch = venuesList.slice(i, i + VENUE_SCAN_BATCH_SIZE);
      const batchResults = await Promise.all(
        batch.map((venue) => {
          return this.fetchRoomSlotsRaw(sesi, semester, venue.id, forceRefresh).then(function (slots) {
            return { venue: venue, slots: slots };
          });
        })
      );

      for (let b = 0; b < batchResults.length; b++) {
        const res = batchResults[b];
        const roomMap = {};
        const bySlot = {};
        for (let s = 0; s < res.slots.length; s++) {
          const item = res.slots[s];
          const key = item.dayNum + "_" + item.hour;
          roomMap[key] = true;
          if (!bySlot[key]) bySlot[key] = [];
          const dup = bySlot[key].some(function (x) { return x.label === item.label; });
          if (!dup) bySlot[key].push(item);
        }
        occupiedByRoom[res.venue.id] = roomMap;

        const pairMap = {};
        for (const slotKey in bySlot) {
          const items = bySlot[slotKey];
          if (items.length < 2) continue;
          for (let x = 0; x < items.length; x++) {
            for (let y = x + 1; y < items.length; y++) {
              const ordered = items[x].label.localeCompare(items[y].label) <= 0
                ? [items[x], items[y]]
                : [items[y], items[x]];
              const pKey = ordered[0].label + "|" + ordered[1].label;
              if (!pairMap[pKey]) {
                pairMap[pKey] = {
                  venue: res.venue,
                  a: ordered[0],
                  b: ordered[1],
                  overlaps: []
                };
              }
              pairMap[pKey].overlaps.push({ dayNum: items[x].dayNum, hour: items[x].hour });
            }
          }
        }
        for (const pKey in pairMap) {
          roomPairList.push(pairMap[pKey]);
        }
      }
    }

    for (let i = 0; i < roomPairList.length; i++) {
      const rp = roomPairList[i];
      const range = groupOverlapRanges(rp.overlaps);
      const subRoom = this.findSubstituteVenue(rp.venue.id, range.hoursList, venuesList, occupiedByRoom);
      const roomTitle = rp.venue.shortName
        ? (rp.venue.block + " " + rp.venue.shortName + " (" + rp.venue.name + ")")
        : rp.venue.id;

      const roomShortTitle = rp.venue.shortName
        ? (rp.venue.block + " " + rp.venue.shortName)
        : rp.venue.id;
      venueClashes.push({
        id: "ac-v-" + rp.venue.id + "-" + rp.a.label + "-" + rp.b.label,
        type: "SPACE",
        level: subRoom.found ? "warn" : "urgent",
        courses: roomTitle,
        slot: rp.a.label + " : " + rp.b.label + " (" + range.text + ")",
        venue: (rp.venue.department || "FSKSM") + ", " + (rp.venue.type || "Room"),
        alertKey: rp.venue.id,
        alertTitle: "Venue Double-Booked: " + roomShortTitle,
        alertDetail: rp.a.label + " & " + rp.b.label,
        alertMeta: range.text,
        solution: subRoom.found
          ? "Reassign " + rp.b.label + " to " + subRoom.label
          : "No solutions available.",
        hasSolution: subRoom.found,
        solutionsCount: subRoom.found ? 1 : 0,
        currentSections: [
          { code: rp.a.label + " (" + rp.venue.id + ")", status: "clash" },
          { code: rp.b.label + " (" + rp.venue.id + ")", status: "clash" }
        ],
        proposedSections: subRoom.found
          ? [
              { code: rp.a.label + " (" + rp.venue.id + ")", status: "normal" },
              { code: rp.b.label + " (" + subRoom.label + ")", status: "changed" }
            ]
          : []
      });
    }

    // Build concise, deduplicated HomePage Attention & Alerts
    const adminAlerts = buildAdminAlerts(studentClashes, lecturerClashes, venueClashes);

    const report = {
      role: "Admin",
      userId: "faculty",
      sesi: sesi,
      semester: semester,
      signature: signature,
      generatedAt: new Date().toISOString(),
      studentClashes: studentClashes,
      lecturerClashes: lecturerClashes,
      venueClashes: venueClashes,
      adminAlerts: adminAlerts,
      error: ""
    };
    this.saveReport(report);
    return report;
  },

  /**
   * Main proactive entry point called automatically in the background:
   *   - after login
   *   - on app boot (if already authenticated)
   *   - on role switch
   *   - whenever timetable or venue information is refreshed/updated
   */
  async runDetection(role, options) {
    const opts = options || {};
    const forceRefresh = Boolean(opts.forceRefresh);
    const session = auth.getSession();
    const targetRole = role || session.role || "Student";
    const userId = targetRole === "Admin"
      ? "faculty"
      : (targetRole === "Lecturer" ? (session.staffNo || session.username) : session.username);

    const inflightKey = targetRole + "_" + (userId || "faculty");
    if (this._inFlight[inflightKey] && !forceRefresh) {
      return this._inFlight[inflightKey];
    }

    const runPromise = (async () => {
      let sem;
      try {
        sem = await api.getActiveSessionSemester({ forceRefresh: forceRefresh });
      } catch (err) {
        throw new Error("Fail to connect to the data service. Please try again later.");
      }
      if (!sem || !sem.sesi) {
        throw new Error("Fail to connect to the data service. Please try again later.");
      }

      if (targetRole === "Admin") {
        return await this.detectAdminClashes(sem.sesi, sem.semester, forceRefresh);
      }
      if (!userId) {
        throw new Error("Timetable data is currently unavailable. Please try again later.");
      }
      if (targetRole === "Lecturer") {
        return await this.detectLecturerClashes(sem.sesi, sem.semester, userId, forceRefresh);
      }
      return await this.detectStudentClashes(sem.sesi, sem.semester, userId, forceRefresh);
    })();

    this._inFlight[inflightKey] = runPromise;
    try {
      return await runPromise;
    } catch (err) {
      const message = err && err.message ? err.message : "Fail to connect to the data service. Please try again later.";
      const isUnavailable = message.indexOf("unavailable") !== -1;
      throw new Error(isUnavailable ? message : "Fail to connect to the data service. Please try again later.");
    } finally {
      delete this._inFlight[inflightKey];
    }
  },

  /**
   * Demo preview mode: runs the exact same clash detection & solution logic
   * against `clashDemoData.js` so all 3 roles can preview how clashes display
   * without touching or overwriting saved live TTMS reports.
   */
  runDemoDetection(role) {
    const targetRole = role || "Student";
    const sesi = clashDemoData.sesi;
    const semester = clashDemoData.semester;

    const toNormalizedSubjectSlots = function (label) {
      const raw = clashDemoData.subjectSchedules[label] || [];
      const out = [];
      for (let i = 0; i < raw.length; i++) {
        const r = raw[i];
        const dayNum = Number(r.hari);
        const hour = api.mapTtmsSlotToHour(r.masa);
        out.push({
          dayNum: dayNum,
          dayLabel: DAY_LABELS[dayNum] || "Day",
          hour: hour,
          venueCode: normalizeVenueCode(r),
          venueShort: normalizeVenueShort(r)
        });
      }
      return out;
    };

    const findDemoAlternativeSections = function (clashPair, enrolledCourses, courseSlotsMap) {
      const solutions = [];
      const candidates = [clashPair.a, clashPair.b];
      for (let c = 0; c < candidates.length; c++) {
        const target = candidates[c];
        const secList = clashDemoData.subjectSectionsMap[target.code] || [];
        if (secList.length <= 1) continue;

        const otherSlots = [];
        for (let e = 0; e < enrolledCourses.length; e++) {
          const enrolled = enrolledCourses[e];
          if (enrolled.code === target.code && isSameSection(enrolled.section, target.section)) {
            continue;
          }
          const slots = courseSlotsMap[enrolled.label] || [];
          for (let s = 0; s < slots.length; s++) {
            otherSlots.push(slots[s]);
          }
        }

        for (let s = 0; s < secList.length; s++) {
          const altSec = String(secList[s].seksyen || "").trim();
          if (!altSec || isSameSection(altSec, target.section)) continue;
          const altLabel = target.code + "-" + altSec;
          const altSlots = toNormalizedSubjectSlots(altLabel);
          if (!altSlots.length) continue;
          if (!hasSlotOverlap(altSlots, otherSlots)) {
            solutions.push({
              replaceLabel: target.label,
              withLabel: altLabel,
              text: "Switch " + target.label + " to " + altLabel
            });
          }
        }
      }
      return solutions;
    };

    const buildOccupiedByRoom = function () {
      const map = {};
      for (let i = 0; i < clashDemoData.venuesList.length; i++) {
        const v = clashDemoData.venuesList[i];
        const rows = clashDemoData.roomSchedules[v.id] || [];
        const busy = {};
        for (let j = 0; j < rows.length; j++) {
          const hour = api.mapTtmsSlotToHour(rows[j].masa);
          busy[Number(rows[j].hari) + "_" + hour] = true;
        }
        map[v.id] = busy;
      }
      return map;
    };

    const occupiedByRoom = buildOccupiedByRoom();

    // ---- 1. Student Demo Clashes ----
    if (targetRole === "Student") {
      const enrolled = clashDemoData.student.enrolledCourses;
      const courseSlotsMap = {};
      const allSlots = [];
      for (let i = 0; i < enrolled.length; i++) {
        const ec = enrolled[i];
        const slots = toNormalizedSubjectSlots(ec.label);
        courseSlotsMap[ec.label] = slots;
        for (let j = 0; j < slots.length; j++) {
          allSlots.push({
            dayNum: slots[j].dayNum,
            dayLabel: slots[j].dayLabel,
            hour: slots[j].hour,
            code: ec.code,
            section: ec.section,
            label: ec.label,
            venueCode: slots[j].venueCode,
            venueShort: slots[j].venueShort
          });
        }
      }

      const pairs = this.detectPairsFromSlots(allSlots);
      const studentClashes = [];
      for (let i = 0; i < pairs.length; i++) {
        const pair = pairs[i];
        const range = groupOverlapRanges(pair.overlaps);
        const venueSet = [];
        for (let v = 0; v < pair.overlaps.length; v++) {
          if (pair.overlaps[v].venueA && venueSet.indexOf(pair.overlaps[v].venueA) === -1) venueSet.push(pair.overlaps[v].venueA);
          if (pair.overlaps[v].venueB && venueSet.indexOf(pair.overlaps[v].venueB) === -1) venueSet.push(pair.overlaps[v].venueB);
        }
        const solutions = findDemoAlternativeSections(pair, enrolled, courseSlotsMap);
        const currentSections = enrolled.map(function (c) {
          return {
            code: c.label,
            status: (c.label === pair.a.label || c.label === pair.b.label) ? "clash" : "normal"
          };
        });
        const proposedSections = solutions.length > 0
          ? enrolled.map(function (c) {
              return c.label === solutions[0].replaceLabel
                ? { code: solutions[0].withLabel, status: "changed" }
                : { code: c.label, status: "normal" };
            })
          : [];

        studentClashes.push({
          id: "demo-sc-" + pair.a.label + "-" + pair.b.label,
          type: "TIME",
          level: solutions.length > 0 ? "warn" : "urgent",
          courses: pair.a.label + " & " + pair.b.label,
          slot: range.text,
          venue: venueSet.join(" / "),
          solution: solutions.length > 0 ? solutions[0].text : "No solutions available.",
          hasSolution: solutions.length > 0,
          solutionsCount: solutions.length,
          currentSections: currentSections,
          proposedSections: proposedSections
        });
      }

      return {
        role: "Student",
        userId: clashDemoData.student.userId,
        isDemo: true,
        sesi: sesi,
        semester: semester,
        generatedAt: new Date().toISOString(),
        studentClashes: studentClashes,
        lecturerClashes: [],
        venueClashes: [],
        adminAlerts: [],
        error: ""
      };
    }

    // ---- 2. Lecturer Demo Clashes ----
    if (targetRole === "Lecturer") {
      const assigned = clashDemoData.lecturer.assignedCourses;
      const allSlots = [];
      const busySet = {};
      const usedRoomCodes = [];

      for (let i = 0; i < assigned.length; i++) {
        const ac = assigned[i];
        const slots = toNormalizedSubjectSlots(ac.label);
        for (let j = 0; j < slots.length; j++) {
          const s = slots[j];
          busySet[s.dayNum + "_" + s.hour] = true;
          if (s.venueCode && usedRoomCodes.indexOf(s.venueCode) === -1) {
            usedRoomCodes.push(s.venueCode);
          }
          allSlots.push({
            dayNum: s.dayNum,
            dayLabel: s.dayLabel,
            hour: s.hour,
            code: ac.code,
            section: ac.section,
            label: ac.label,
            venueCode: s.venueCode,
            venueShort: s.venueShort
          });
        }
      }

      const lecturerClashes = [];
      const pairs = this.detectPairsFromSlots(allSlots);

      for (let i = 0; i < pairs.length; i++) {
        const pair = pairs[i];
        const range = groupOverlapRanges(pair.overlaps);
        const venueSet = [];
        for (let v = 0; v < pair.overlaps.length; v++) {
          if (pair.overlaps[v].venueA && venueSet.indexOf(pair.overlaps[v].venueA) === -1) venueSet.push(pair.overlaps[v].venueA);
          if (pair.overlaps[v].venueB && venueSet.indexOf(pair.overlaps[v].venueB) === -1) venueSet.push(pair.overlaps[v].venueB);
        }
        const freeRoomLookup = function (slotHours) {
          for (let r = 0; r < usedRoomCodes.length; r++) {
            const roomCode = usedRoomCodes[r];
            const roomMap = occupiedByRoom[roomCode];
            if (!roomMap) continue;
            let free = true;
            for (let h = 0; h < slotHours.length; h++) {
              if (roomMap[slotHours[h].dayNum + "_" + slotHours[h].hour]) {
                free = false;
                break;
              }
            }
            if (free) return roomCode;
          }
          return "";
        };

        const altSlot = this.findAlternativeTimeSlot(busySet, range.durationHours, pair.b.label, freeRoomLookup);
        lecturerClashes.push({
          id: "demo-lc-time-" + pair.a.label + "-" + pair.b.label,
          type: "TIME",
          level: "urgent",
          courses: pair.a.label + " & " + pair.b.label,
          slot: range.text,
          venue: venueSet.join(" / "),
          solution: altSlot.text,
          hasSolution: altSlot.found,
          solutionsCount: altSlot.found ? 1 : 0,
          currentSections: assigned.map(function (c) {
            return {
              code: c.label,
              status: (c.label === pair.a.label || c.label === pair.b.label) ? "clash" : "normal"
            };
          }),
          proposedSections: altSlot.found
            ? assigned.map(function (c) {
                return c.label === pair.b.label
                  ? { code: altSlot.shortLabel, status: "changed" }
                  : { code: c.label, status: "normal" };
              })
            : []
        });
      }

      // Venue double-bookings involving this lecturer
      const myLabels = {};
      for (let i = 0; i < assigned.length; i++) myLabels[assigned[i].label] = true;

      for (let r = 0; r < usedRoomCodes.length; r++) {
        const roomCode = usedRoomCodes[r];
        const rows = clashDemoData.roomSchedules[roomCode] || [];
        const bySlot = {};
        for (let j = 0; j < rows.length; j++) {
          const item = rows[j];
          const hour = api.mapTtmsSlotToHour(item.masa);
          const lbl = item.kod_subjek + "-" + item.seksyen;
          const key = Number(item.hari) + "_" + hour;
          if (!bySlot[key]) bySlot[key] = [];
          if (!bySlot[key].some(function (x) { return x.label === lbl; })) {
            bySlot[key].push({ dayNum: Number(item.hari), hour: hour, label: lbl });
          }
        }
        const pairMap = {};
        for (const key in bySlot) {
          const items = bySlot[key];
          if (items.length < 2 || !items.some(function (x) { return myLabels[x.label]; })) continue;
          const ordered = items[0].label.localeCompare(items[1].label) <= 0 ? [items[0], items[1]] : [items[1], items[0]];
          const pKey = ordered[0].label + "|" + ordered[1].label;
          if (!pairMap[pKey]) pairMap[pKey] = { a: ordered[0], b: ordered[1], overlaps: [] };
          pairMap[pKey].overlaps.push({ dayNum: items[0].dayNum, hour: items[0].hour });
        }
        for (const pKey in pairMap) {
          const vp = pairMap[pKey];
          const range = groupOverlapRanges(vp.overlaps);
          const subRoom = this.findSubstituteVenue(roomCode, range.hoursList, clashDemoData.venuesList, occupiedByRoom);
          const moveTarget = myLabels[vp.b.label] ? vp.a.label : vp.b.label;
          const keepTarget = moveTarget === vp.a.label ? vp.b.label : vp.a.label;

          lecturerClashes.push({
            id: "demo-lc-venue-" + roomCode + "-" + vp.a.label + "-" + vp.b.label,
            type: "VENUE",
            level: "warn",
            courses: vp.a.label + " & " + vp.b.label,
            slot: range.text,
            venue: roomCode,
            solution: subRoom.found
              ? "Reassign " + moveTarget + " to " + subRoom.label + " (Available)"
              : "No solutions available.",
            hasSolution: subRoom.found,
            solutionsCount: subRoom.found ? 1 : 0,
            currentSections: [
              { code: keepTarget + " (" + roomCode + ")", status: "clash" },
              { code: moveTarget + " (" + roomCode + ")", status: "clash" }
            ],
            proposedSections: subRoom.found
              ? [
                  { code: keepTarget + " (" + roomCode + ")", status: "normal" },
                  { code: moveTarget + " (" + subRoom.label + ")", status: "changed" }
                ]
              : []
          });
        }
      }

      return {
        role: "Lecturer",
        userId: clashDemoData.lecturer.userId,
        isDemo: true,
        sesi: sesi,
        semester: semester,
        generatedAt: new Date().toISOString(),
        studentClashes: [],
        lecturerClashes: lecturerClashes,
        venueClashes: [],
        adminAlerts: [],
        error: ""
      };
    }

    // ---- 3. Admin Demo Clashes (Student & Time, Lecturer & Time, Space & Time) ----
    const studentClashes = [];
    for (let i = 0; i < clashDemoData.adminStudentStats.length; i++) {
      const row = clashDemoData.adminStudentStats[i];
      const slots = parseDtseq(row.jsonstr_dtseq);
      const pairs = this.detectPairsFromSlots(slots);
      if (!pairs.length) continue;

      const courseMap = {};
      const enrolledCourses = [];
      const courseSlotsMap = {};
      for (let s = 0; s < slots.length; s++) {
        const lbl = slots[s].subsec;
        if (!courseMap[lbl]) {
          courseMap[lbl] = true;
          enrolledCourses.push({ code: slots[s].code, section: slots[s].section, label: lbl });
          courseSlotsMap[lbl] = toNormalizedSubjectSlots(lbl);
        }
      }

      const firstPair = pairs[0];
      const range = groupOverlapRanges(firstPair.overlaps);
      const solutions = findDemoAlternativeSections(firstPair, enrolledCourses, courseSlotsMap);
      studentClashes.push({
        id: "demo-ac-s-" + row.no_matrik,
        type: "STUDENT",
        level: solutions.length > 0 ? "warn" : "urgent",
        courses: row.nama + " (" + row.tahun_kursus + " " + row.kod_kursus + ")",
        slot: firstPair.a.label + " : " + firstPair.b.label + " (" + range.text + ")",
        venue: row.kod_fakulti + ", " + enrolledCourses.length + " Courses",
        alertKey: firstPair.a.label + "|" + firstPair.b.label,
        alertTitle: "Time Clash: " + firstPair.a.label + " & " + firstPair.b.label,
        alertDetail: row.tahun_kursus + " " + row.kod_kursus,
        alertMeta: range.text,
        solution: solutions.length > 0
          ? (solutions.length === 1 ? "1 solution available" : solutions.length + " solutions available")
          : "No solutions available.",
        hasSolution: solutions.length > 0,
        solutionsCount: solutions.length,
        currentSections: enrolledCourses.map(function (c) {
          return {
            code: c.label,
            status: (c.label === firstPair.a.label || c.label === firstPair.b.label) ? "clash" : "normal"
          };
        }),
        proposedSections: solutions.length > 0
          ? enrolledCourses.map(function (c) {
              return c.label === solutions[0].replaceLabel
                ? { code: solutions[0].withLabel, status: "changed" }
                : { code: c.label, status: "normal" };
            })
          : []
      });
    }

    const lecturerClashes = [];
    for (let i = 0; i < clashDemoData.adminLecturerStats.length; i++) {
      const row = clashDemoData.adminLecturerStats[i];
      const slots = parseDtseq(row.jsonstr_dtseq);
      const pairs = this.detectPairsFromSlots(slots);
      if (!pairs.length) continue;

      const busySet = {};
      const courseMap = {};
      const assignedCourses = [];
      for (let s = 0; s < slots.length; s++) {
        busySet[slots[s].dayNum + "_" + slots[s].hour] = true;
        if (!courseMap[slots[s].subsec]) {
          courseMap[slots[s].subsec] = true;
          assignedCourses.push({ code: slots[s].code, section: slots[s].section, label: slots[s].subsec });
        }
      }
      const pair = pairs[0];
      const range = groupOverlapRanges(pair.overlaps);
      const altSlot = this.findAlternativeTimeSlot(busySet, range.durationHours, pair.b.label, null);

      lecturerClashes.push({
        id: "demo-ac-l-" + row.no_pekerja,
        type: "LECTURER",
        level: "urgent",
        courses: row.nama,
        slot: pair.a.label + " : " + pair.b.label + " (" + range.text + ")",
        venue: row.kod_jabatan + ", " + assignedCourses.length + " Courses",
        alertKey: row.no_pekerja,
        alertTitle: "Time Clash: " + pair.a.label + " & " + pair.b.label,
        alertDetail: row.nama,
        alertMeta: range.text,
        solution: altSlot.text,
        hasSolution: altSlot.found,
        solutionsCount: altSlot.found ? 1 : 0,
        currentSections: assignedCourses.map(function (c) {
          return {
            code: c.label,
            status: (c.label === pair.a.label || c.label === pair.b.label) ? "clash" : "normal"
          };
        }),
        proposedSections: altSlot.found
          ? assignedCourses.map(function (c) {
              return c.label === pair.b.label
                ? { code: altSlot.shortLabel, status: "changed" }
                : { code: c.label, status: "normal" };
            })
          : []
      });
    }

    const venueClashes = [];
    for (let i = 0; i < clashDemoData.venuesList.length; i++) {
      const venue = clashDemoData.venuesList[i];
      const rows = clashDemoData.roomSchedules[venue.id] || [];
      const bySlot = {};
      for (let j = 0; j < rows.length; j++) {
        const item = rows[j];
        const hour = api.mapTtmsSlotToHour(item.masa);
        const lbl = item.kod_subjek + "-" + item.seksyen;
        const key = Number(item.hari) + "_" + hour;
        if (!bySlot[key]) bySlot[key] = [];
        if (!bySlot[key].some(function (x) { return x.label === lbl; })) {
          bySlot[key].push({ dayNum: Number(item.hari), hour: hour, label: lbl });
        }
      }
      const pairMap = {};
      for (const key in bySlot) {
        const items = bySlot[key];
        if (items.length < 2) continue;
        const ordered = items[0].label.localeCompare(items[1].label) <= 0 ? [items[0], items[1]] : [items[1], items[0]];
        const pKey = ordered[0].label + "|" + ordered[1].label;
        if (!pairMap[pKey]) pairMap[pKey] = { a: ordered[0], b: ordered[1], overlaps: [] };
        pairMap[pKey].overlaps.push({ dayNum: items[0].dayNum, hour: items[0].hour });
      }
      for (const pKey in pairMap) {
        const rp = pairMap[pKey];
        const range = groupOverlapRanges(rp.overlaps);
        const subRoom = this.findSubstituteVenue(venue.id, range.hoursList, clashDemoData.venuesList, occupiedByRoom);
        venueClashes.push({
          id: "demo-ac-v-" + venue.id + "-" + rp.a.label + "-" + rp.b.label,
          type: "SPACE",
          level: subRoom.found ? "warn" : "urgent",
          courses: venue.block + " " + venue.shortName + " (" + venue.name + ")",
          slot: rp.a.label + " : " + rp.b.label + " (" + range.text + ")",
          venue: venue.department + ", " + venue.type,
          alertKey: venue.id,
          alertTitle: "Venue Double-Booked: " + venue.block + " " + venue.shortName,
          alertDetail: rp.a.label + " & " + rp.b.label,
          alertMeta: range.text,
          solution: subRoom.found ? "Reassign " + rp.b.label + " to " + subRoom.label : "No solutions available.",
          hasSolution: subRoom.found,
          solutionsCount: subRoom.found ? 1 : 0,
          currentSections: [
            { code: rp.a.label + " (" + venue.id + ")", status: "clash" },
            { code: rp.b.label + " (" + venue.id + ")", status: "clash" }
          ],
          proposedSections: subRoom.found
            ? [
                { code: rp.a.label + " (" + venue.id + ")", status: "normal" },
                { code: rp.b.label + " (" + subRoom.label + ")", status: "changed" }
              ]
            : []
        });
      }
    }

    const adminAlerts = buildAdminAlerts(studentClashes, lecturerClashes, venueClashes);

    return {
      role: "Admin",
      userId: "faculty",
      isDemo: true,
      sesi: sesi,
      semester: semester,
      generatedAt: new Date().toISOString(),
      studentClashes: studentClashes,
      lecturerClashes: lecturerClashes,
      venueClashes: venueClashes,
      adminAlerts: adminAlerts,
      error: ""
    };
  }
};

export default clashDetector;
