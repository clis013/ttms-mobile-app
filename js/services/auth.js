/**
 * TTMS System Authentication Service (Owner: Vera — 2-Step Auth + LocalStorage Session).
 *
 * CURRENT CODE DOES:
 *   - Supports offline Quick Fill Demo (`demo1234` for A23CS0001 / L1024 / ADM01).
 *   - For any other login, calls real TTMS `?entity=authentication` -> then `api.getAdminSession()`
 *     (`auth-admin.php`) -> saves `{ authenticated, role, username, fullName, staffNo, sessionId, adminSessionId }`.
 *   - `clearSession()` clears saved session + `api.clearCache()` on logout.
 *
 * WHAT TO CHECK / IMPLEMENT (VERA):
 *   - Test with real Student, Lecturer, and Admin UTM TTMS credentials and verify how
 *     TTMS `user.description` labels Admin/Academic Advisor accounts in Step 1.
 */
window.TTMS.services.auth = {
  SESSION_KEY: "ttms_session",

  getSession() {
    return window.TTMS.services.storage.get(this.SESSION_KEY, {
      authenticated: false,
      role: "Student",
      username: "",
      fullName: "",
      staffNo: "",
      sessionId: "",
      adminSessionId: ""
    });
  },

  setSession(session) {
    window.TTMS.services.storage.set(this.SESSION_KEY, {
      authenticated: Boolean(session.authenticated),
      role: session.role || "Student",
      username: session.username || "",
      fullName: session.fullName || "",
      staffNo: session.staffNo || "",
      sessionId: session.sessionId || "",
      adminSessionId: session.adminSessionId || ""
    });
  },

  /**
   * Authenticates using real 2-step TTMS flow (`?entity=authentication` -> `auth-admin.php`),
   * while still supporting Quick Fill Demo credentials for offline UI preview.
   */
  async login(username, password, demoRole = "Student") {
    const api = window.TTMS.services.api;
    const isDemoFill =
      password === "demo1234" &&
      ["A23CS0001", "L1024", "ADM01"].includes(String(username).trim());

    if (isDemoFill) {
      console.log("[TTMS Auth] Using offline Quick Fill Demo credentials for role:", demoRole);
      return {
        authenticated: true,
        role: demoRole,
        username,
        fullName: "",
        staffNo: demoRole === "Lecturer" ? username : "",
        sessionId: "",
        adminSessionId: ""
      };
    }

    const rootUrl = (api && (api.baseUrl || api.liveDemoUrl)) || "";
    if (!rootUrl) {
      throw new Error("TTMS API URL is not configured in api.js.");
    }

    // STEP 1: Normal TTMS Login (?entity=authentication)
    console.log("[TTMS Auth] Step 1 Login for:", username);
    const rows = await api.getJson(
      "",
      { entity: "authentication", login: username, password },
      rootUrl
    );
    const user = Array.isArray(rows) ? rows[0] : rows;
    console.log("[TTMS Auth] Step 1 user object:", user);

    if (!user || !user.session_id) {
      throw new Error("Invalid TTMS Matric/Staff ID or password.");
    }

    // Determine role from TTMS `description` (falls back to selectedRole if Admin/custom)
    const desc = String(user.description || "").toLowerCase();
    let role = demoRole;
    if (desc.includes("pelajar")) {
      role = "Student";
    } else if (desc.includes("pensyarah")) {
      role = "Lecturer";
    } else if (desc.includes("admin")) {
      role = "Admin";
    }

    // STEP 2: Elevate normal session_id -> adminSessionId via auth-admin.php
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
    window.TTMS.services.storage.remove(this.SESSION_KEY);
    if (window.TTMS.services.api && window.TTMS.services.api.clearCache) {
      window.TTMS.services.api.clearCache();
    }
  }
};
