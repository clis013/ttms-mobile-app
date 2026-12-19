/**
 * clashDemoData.js - Sample Clashing TTMS-Format Schedules (Student, Lecturer, Admin)
 * -----------------------------------------------------------------------------
 * Provides realistic UTM FSKSM schedules in TTMS format that intentionally
 * contain timetable & venue clashes so you can preview how clashes and
 * suggested solutions render for every role (Student, Lecturer, Admin).
 *
 * Day numbers (hari): 1=Sun, 2=Mon, 3=Tue, 4=Wed, 5=Thu, 6=Fri, 7=Sat
 * Time slots (masa) : 1=7am, 2=8am, 3=9am, 4=10am, 5=11am, 6=12pm,
 *                     7=1pm, 8=2pm, 9=3pm, 10=4pm, 11=5pm
 */

const clashDemoData = {
  sesi: "2026/2027",
  semester: "1",

  // Shared subject schedule slots (`jadual_subjek` format)
  subjectSchedules: {
    // --- Student & Admin Student Clash 1 (HAS SOLUTION: switch SCSE1224-1 -> SCSE1224-2) ---
    "SCSE1224-1": [
      { hari: 5, masa: 4, ruang: { kod_ruang: "N28-105-03", nama_ruang_singkatan: "N28 BK3" } },
      { hari: 5, masa: 5, ruang: { kod_ruang: "N28-105-03", nama_ruang_singkatan: "N28 BK3" } },
      { hari: 5, masa: 6, ruang: { kod_ruang: "N28-105-03", nama_ruang_singkatan: "N28 BK3" } }
    ],
    "SCSE1224-2": [
      { hari: 6, masa: 2, ruang: { kod_ruang: "N28-105-04", nama_ruang_singkatan: "N28 BK4" } },
      { hari: 6, masa: 3, ruang: { kod_ruang: "N28-105-04", nama_ruang_singkatan: "N28 BK4" } },
      { hari: 6, masa: 4, ruang: { kod_ruang: "N28-105-04", nama_ruang_singkatan: "N28 BK4" } }
    ],
    "SCSE2133-1": [
      { hari: 5, masa: 4, ruang: { kod_ruang: "N28-DK1", nama_ruang_singkatan: "N28 DK1" } },
      { hari: 5, masa: 5, ruang: { kod_ruang: "N28-DK1", nama_ruang_singkatan: "N28 DK1" } }
    ],
    "SCSE2103-1": [
      { hari: 2, masa: 2, ruang: { kod_ruang: "N28-105-02", nama_ruang_singkatan: "N28 BK2" } },
      { hari: 2, masa: 3, ruang: { kod_ruang: "N28-105-02", nama_ruang_singkatan: "N28 BK2" } }
    ],
    "SCSE2123-4": [
      { hari: 3, masa: 8, ruang: { kod_ruang: "N28A-BT2", nama_ruang_singkatan: "N28a BT2" } },
      { hari: 3, masa: 9, ruang: { kod_ruang: "N28A-BT2", nama_ruang_singkatan: "N28a BT2" } }
    ],
    "SCSR2043-5": [
      { hari: 4, masa: 3, ruang: { kod_ruang: "N28-105-05", nama_ruang_singkatan: "N28 BK5" } },
      { hari: 4, masa: 4, ruang: { kod_ruang: "N28-105-05", nama_ruang_singkatan: "N28 BK5" } }
    ],

    // --- Student Clash 2 (NO SOLUTION: only alt section overlaps SCSR2043-5) ---
    "SECV2113-1": [
      { hari: 2, masa: 2, ruang: { kod_ruang: "N28A-BT1", nama_ruang_singkatan: "N28a BT1" } },
      { hari: 2, masa: 3, ruang: { kod_ruang: "N28A-BT1", nama_ruang_singkatan: "N28a BT1" } }
    ],
    "SECV2113-2": [
      { hari: 4, masa: 3, ruang: { kod_ruang: "N28A-BT2", nama_ruang_singkatan: "N28a BT2" } },
      { hari: 4, masa: 4, ruang: { kod_ruang: "N28A-BT2", nama_ruang_singkatan: "N28a BT2" } }
    ],

    // --- Admin Student Clash 2 (HAS SOLUTION: switch ULRS1032-4 -> ULRS1032-5) ---
    "ULRS1032-4": [
      { hari: 2, masa: 5, ruang: { kod_ruang: "N28-105-01", nama_ruang_singkatan: "N28 BK1" } },
      { hari: 2, masa: 6, ruang: { kod_ruang: "N28-105-01", nama_ruang_singkatan: "N28 BK1" } }
    ],
    "ULRS1032-5": [
      { hari: 4, masa: 8, ruang: { kod_ruang: "N28-105-06", nama_ruang_singkatan: "N28 BK6" } },
      { hari: 4, masa: 9, ruang: { kod_ruang: "N28-105-06", nama_ruang_singkatan: "N28 BK6" } }
    ],
    "SECJ3203-1": [
      { hari: 2, masa: 5, ruang: { kod_ruang: "N28-DK2", nama_ruang_singkatan: "N28 DK2" } },
      { hari: 2, masa: 6, ruang: { kod_ruang: "N28-DK2", nama_ruang_singkatan: "N28 DK2" } }
    ],
    "SECJ3104-2": [
      { hari: 3, masa: 4, ruang: { kod_ruang: "N28A-BT2", nama_ruang_singkatan: "N28a BT2" } },
      { hari: 3, masa: 5, ruang: { kod_ruang: "N28A-BT2", nama_ruang_singkatan: "N28a BT2" } }
    ],

    // --- Lecturer Teaching & Venue Clash Schedules ---
    "SECV3104-1": [
      { hari: 3, masa: 8, ruang: { kod_ruang: "N28-DK2", nama_ruang_singkatan: "N28 DK2" } },
      { hari: 3, masa: 9, ruang: { kod_ruang: "N28-DK2", nama_ruang_singkatan: "N28 DK2" } }
    ],
    "SECV2113-3": [
      { hari: 3, masa: 8, ruang: { kod_ruang: "N28A-HYF", nama_ruang_singkatan: "Hyflex Room" } },
      { hari: 3, masa: 9, ruang: { kod_ruang: "N28A-HYF", nama_ruang_singkatan: "Hyflex Room" } }
    ],
    "SECI1013-1": [
      { hari: 2, masa: 2, ruang: { kod_ruang: "N28-105-03", nama_ruang_singkatan: "N28 BK3" } },
      { hari: 2, masa: 3, ruang: { kod_ruang: "N28-105-03", nama_ruang_singkatan: "N28 BK3" } }
    ],
    "SECV3213-2": [
      { hari: 4, masa: 4, ruang: { kod_ruang: "N28A-BT1", nama_ruang_singkatan: "N28a BT1" } },
      { hari: 4, masa: 5, ruang: { kod_ruang: "N28A-BT1", nama_ruang_singkatan: "N28a BT1" } }
    ]
  },

  // Alternative section lists (`subjek_seksyen` format)
  subjectSectionsMap: {
    SCSE1224: [{ seksyen: "1" }, { seksyen: "2" }],
    SCSE2133: [{ seksyen: "1" }],
    SCSE2103: [{ seksyen: "1" }],
    SCSE2123: [{ seksyen: "4" }],
    SCSR2043: [{ seksyen: "5" }],
    SECV2113: [{ seksyen: "1" }, { seksyen: "2" }],
    ULRS1032: [{ seksyen: "4" }, { seksyen: "5" }],
    SECJ3203: [{ seksyen: "1" }],
    SECJ3104: [{ seksyen: "2" }]
  },

  // Student personal enrollment (1 clash with solution + 1 clash with NO solution)
  student: {
    userId: "A23CS0042",
    name: "ABDULRHMAN ALI RAMADAN",
    enrolledCourses: [
      { code: "SCSE1224", section: "1", label: "SCSE1224-1" },
      { code: "SCSE2133", section: "1", label: "SCSE2133-1" },
      { code: "SCSE2103", section: "1", label: "SCSE2103-1" },
      { code: "SECV2113", section: "1", label: "SECV2113-1" },
      { code: "SCSE2123", section: "4", label: "SCSE2123-4" },
      { code: "SCSR2043", section: "5", label: "SCSR2043-5" }
    ]
  },

  // Lecturer personal teaching assignment (1 TIME clash + 1 VENUE double-booking clash)
  lecturer: {
    userId: "12085",
    name: "DR. NORAZIRA BINTI AHMAD",
    assignedCourses: [
      { code: "SECV3104", section: "1", label: "SECV3104-1" },
      { code: "SECV2113", section: "3", label: "SECV2113-3" },
      { code: "SECI1013", section: "1", label: "SECI1013-1" },
      { code: "SECV3213", section: "2", label: "SECV3213-2" }
    ]
  },

  // Venues list (`ruang` format)
  venuesList: [
    { id: "N28A-BT1", name: "Bilik Tutorial 1", shortName: "BT1", block: "N28a", department: "FSKSM", type: "Lab", capacity: 35 },
    { id: "N28A-BT2", name: "Bilik Tutorial 2", shortName: "BT2", block: "N28a", department: "FSKSM", type: "Lab", capacity: 40 },
    { id: "N28-105-03", name: "Bilik Kuliah 3", shortName: "BK3", block: "N28", department: "FSKSM", type: "Lecture Room", capacity: 60 },
    { id: "N28-105-04", name: "Bilik Kuliah 4", shortName: "BK4", block: "N28", department: "FSKSM", type: "Lecture Room", capacity: 60 },
    { id: "N28-DK2", name: "Dewan Kuliah 2", shortName: "DK2", block: "N28", department: "FSKSM", type: "Hall", capacity: 120 },
    { id: "N28A-HYF", name: "Hyflex Room", shortName: "HYF", block: "N28a", department: "FSKSM", type: "Lab", capacity: 40 }
  ],

  // Room schedules (`jadual_ruang` format — includes intentional double-bookings!)
  roomSchedules: {
    "N28A-BT1": [
      // Double-booking: SECV3213-2 & SECD2523-1 on Wed 10am-12pm
      { hari: 4, masa: 4, kod_subjek: "SECV3213", seksyen: "2" },
      { hari: 4, masa: 5, kod_subjek: "SECV3213", seksyen: "2" },
      { hari: 4, masa: 4, kod_subjek: "SECD2523", seksyen: "1" },
      { hari: 4, masa: 5, kod_subjek: "SECD2523", seksyen: "1" }
    ],
    "N28A-BT2": [
      // Occupied only Tue 10am-12pm & 2pm-4pm -> FREE Wed 10am-12pm!
      { hari: 3, masa: 4, kod_subjek: "SECJ3104", seksyen: "2" },
      { hari: 3, masa: 5, kod_subjek: "SECJ3104", seksyen: "2" },
      { hari: 3, masa: 8, kod_subjek: "SCSE2123", seksyen: "4" },
      { hari: 3, masa: 9, kod_subjek: "SCSE2123", seksyen: "4" }
    ],
    "N28-105-03": [
      // Double-booking: SECI1013-2 & SECR1013-1 on Thu 2pm-4pm
      { hari: 2, masa: 2, kod_subjek: "SECI1013", seksyen: "1" },
      { hari: 2, masa: 3, kod_subjek: "SECI1013", seksyen: "1" },
      { hari: 5, masa: 8, kod_subjek: "SECI1013", seksyen: "2" },
      { hari: 5, masa: 9, kod_subjek: "SECI1013", seksyen: "2" },
      { hari: 5, masa: 8, kod_subjek: "SECR1013", seksyen: "1" },
      { hari: 5, masa: 9, kod_subjek: "SECR1013", seksyen: "1" }
    ],
    "N28-105-04": [
      // Occupied Fri 8am-11am -> FREE Thu 2pm-4pm!
      { hari: 6, masa: 2, kod_subjek: "SCSE1224", seksyen: "2" },
      { hari: 6, masa: 3, kod_subjek: "SCSE1224", seksyen: "2" },
      { hari: 6, masa: 4, kod_subjek: "SCSE1224", seksyen: "2" }
    ],
    "N28-DK2": [
      { hari: 3, masa: 8, kod_subjek: "SECV3104", seksyen: "1" },
      { hari: 3, masa: 9, kod_subjek: "SECV3104", seksyen: "1" }
    ],
    "N28A-HYF": [
      { hari: 3, masa: 8, kod_subjek: "SECV2113", seksyen: "3" },
      { hari: 3, masa: 9, kod_subjek: "SECV2113", seksyen: "3" }
    ]
  },

  // Admin Student & Time stats (`stat_students_dayhours` format)
  adminStudentStats: [
    {
      no_matrik: "A23CS0042",
      nama: "ABDULRHMAN ALI RAMADAN",
      kod_kursus: "SCSEH",
      tahun_kursus: "1",
      kod_fakulti: "FSKSM",
      jsonstr_dtseq: JSON.stringify([
        { day: 5, time: 4, subsec: "SCSE1224-1" },
        { day: 5, time: 5, subsec: "SCSE1224-1" },
        { day: 5, time: 6, subsec: "SCSE1224-1" },
        { day: 5, time: 4, subsec: "SCSE2133-1" },
        { day: 5, time: 5, subsec: "SCSE2133-1" },
        { day: 2, time: 2, subsec: "SCSE2103-1" },
        { day: 2, time: 3, subsec: "SCSE2103-1" },
        { day: 3, time: 8, subsec: "SCSE2123-4" },
        { day: 3, time: 9, subsec: "SCSE2123-4" },
        { day: 4, time: 3, subsec: "SCSR2043-5" },
        { day: 4, time: 4, subsec: "SCSR2043-5" }
      ])
    },
    {
      no_matrik: "A21CS0118",
      nama: "AHMED ALI ABDALLA MUSA",
      kod_kursus: "SECJH",
      tahun_kursus: "3",
      kod_fakulti: "FSKSM",
      jsonstr_dtseq: JSON.stringify([
        { day: 2, time: 5, subsec: "ULRS1032-4" },
        { day: 2, time: 6, subsec: "ULRS1032-4" },
        { day: 2, time: 5, subsec: "SECJ3203-1" },
        { day: 2, time: 6, subsec: "SECJ3203-1" },
        { day: 3, time: 4, subsec: "SECJ3104-2" },
        { day: 3, time: 5, subsec: "SECJ3104-2" }
      ])
    },
    {
      no_matrik: "A22CS0209",
      nama: "LIM WEI CHEN",
      kod_kursus: "SECVH",
      tahun_kursus: "2",
      kod_fakulti: "FSKSM",
      jsonstr_dtseq: JSON.stringify([
        { day: 2, time: 2, subsec: "SECV2113-1" },
        { day: 2, time: 3, subsec: "SECV2113-1" },
        { day: 2, time: 2, subsec: "SCSE2103-1" },
        { day: 2, time: 3, subsec: "SCSE2103-1" },
        { day: 4, time: 3, subsec: "SCSR2043-5" },
        { day: 4, time: 4, subsec: "SCSR2043-5" }
      ])
    }
  ],

  // Admin Lecturer & Time stats (`stat_lecturers_dayhours` format)
  // Mixes object format & array format `[day, time, subsec]` to verify both TTMS shapes!
  adminLecturerStats: [
    {
      no_pekerja: "12085",
      nama: "DR. NORAZIRA BINTI AHMAD",
      kod_jabatan: "FSKSM",
      jsonstr_dtseq: JSON.stringify([
        { day: 3, time: 8, subsec: "SECV3104-1" },
        { day: 3, time: 9, subsec: "SECV3104-1" },
        { day: 3, time: 8, subsec: "SECV2113-3" },
        { day: 3, time: 9, subsec: "SECV2113-3" },
        { day: 2, time: 2, subsec: "SECI1013-1" },
        { day: 2, time: 3, subsec: "SECI1013-1" },
        { day: 4, time: 4, subsec: "SECV3213-2" },
        { day: 4, time: 5, subsec: "SECV3213-2" }
      ])
    },
    {
      no_pekerja: "11842",
      nama: "DR. MOHD FARHAN BIN HASSAN",
      kod_jabatan: "FSKSM",
      jsonstr_dtseq: JSON.stringify([
        [5, 2, "SECJ1043-2"],
        [5, 3, "SECJ1043-2"],
        [5, 2, "SECJ3203-1"],
        [5, 3, "SECJ3203-1"],
        [2, 4, "SECJ2013-1"],
        [2, 5, "SECJ2013-1"]
      ])
    }
  ]
};

export default clashDemoData;
