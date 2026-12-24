/*
TTMS System Authentication Service: 2-Step Auth + LocalStorage Session.
 For login, calls real TTMS `?entity=authentication` -> then `api.getAdminSession()`
(`auth-admin.php`) -> saves `{ authenticated, role, username, fullName, staffNo, sessionId, adminSessionId }`.
 `clearSession()` clears saved session + `api.clearCache()` on logout.
 */
import storage from "./storage.js"; //handle saving and retrieving the session
import api from "./api.js"; //connect to TTMS API

const auth = {
  SESSION_KEY: "ttms_session", //key for storing the session in LocalStorage

  getSession() {  //retrieve current session
    return storage.get(this.SESSION_KEY, {
      authenticated: false,
      role: "Student",  //provide as default role
      username: "",
      fullName: "",
      staffNo: "",
      sessionId: "",
      adminSessionId: ""
    });
  },

  setSession(session) { //save the session information
    storage.set(this.SESSION_KEY, {
      authenticated: Boolean(session.authenticated),
      role: session.role || "Student",
      username: session.username || "",
      fullName: session.fullName || "",
      staffNo: session.staffNo || "",
      sessionId: session.sessionId || "",
      adminSessionId: session.adminSessionId || ""
    });
  },

  //authenticates using real 2-step TTMS flow (`?entity=authentication` -> `auth-admin.php`)
  async login(username, password, demoRole = "Student") {
    const cleanUser = String(username || "").trim();

    //hardcoded Admin account (US001) -> uses service account 12085 to obtain real TTMS adminSessionId
    if (cleanUser === "ADMIN123" && password === "1234") {
      const rootUrl = (api && (api.baseUrl || api.liveDemoUrl)) || "";
      let sessionId = "ADMIN-LOCAL-SESSION";
      let adminSessionId = "";
      if (rootUrl) {
        try {
          const adminRows = await api.getJson(
            "",
            { entity: "authentication", login: "12085", password: "S808323" },
            rootUrl
          );
          const adminUser = Array.isArray(adminRows) ? adminRows[0] : adminRows;
          if (adminUser && adminUser.session_id) {
            sessionId = String(adminUser.session_id);
            adminSessionId = await api.getAdminSession(sessionId);
          }
        } catch (err) {
          console.warn("[TTMS Auth] Admin service-account elevation failed:", err);
        }
      }
      return {
        authenticated: true,
        role: "Admin",
        username: "ADMIN123",
        fullName: "System Administrator",
        staffNo: "",
        sessionId,
        adminSessionId
      };
    }
    //demo purpose account
    const isDemoFill =
      password === "demo1234" &&
      ["A23CS0001", "L1024", "ADM01"].includes(cleanUser);

    if (isDemoFill) {
      return {
        authenticated: true,
        role: demoRole,
        username: cleanUser,
        fullName: "",
        staffNo: demoRole === "Lecturer" ? cleanUser : "",
        sessionId: "",
        adminSessionId: ""
      };
    }

    const rootUrl = (api && (api.baseUrl || api.liveDemoUrl)) || "";
    if (!rootUrl) {
      throw new Error("Login service unavailable, please try again later.");
    }

    //step 1: normal TTMS Login (?entity=authentication)
    let rows;
    try {
      rows = await api.getJson(
        "",
        { entity: "authentication", login: cleanUser, password },
        rootUrl
      );
    } catch (err) {
      throw new Error("Login service unavailable, please try again later.");
    }
    const user = Array.isArray(rows) ? rows[0] : rows;

    if (!user || !user.session_id) {
      throw new Error("Invalid username or password. Please try again.");
    }

    //determine role from TTMS `description` (falls back to selectedRole if Admin/custom)
    const desc = String(user.description || "").toLowerCase();
    let role = demoRole;
    if (desc.includes("pelajar")) {
      role = "Student";
    } else if (desc.includes("pensyarah")) {
      role = "Lecturer";
    } else if (desc.includes("admin")) {
      role = "Admin";
    }

    //step 2: elevate normal session_id -> adminSessionId via auth-admin.php
    let adminSessionId = "";
    try {
      adminSessionId = await api.getAdminSession(user.session_id);
    } catch (err) {
      console.warn("[TTMS Auth] Step 2 admin elevation failed (protected endpoints may not load):", err);
    }

    const session = {
      authenticated: true,
      role,
      username: user.login_name || username,
      fullName: user.full_name || "",
      staffNo: user.no_pekerja || "",
      sessionId: String(user.session_id),
      adminSessionId: adminSessionId || ""
    };
    console.log("[TTMS Auth] Login complete! Saved session:", session);
    return session;
  },

  clearSession() {
    storage.remove(this.SESSION_KEY);
    api.clearCache();
  }
};

export default auth;
