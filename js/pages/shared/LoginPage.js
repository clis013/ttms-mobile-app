/**
 * FILE PURPOSE: Shared Login Page (Options API for Student, Lecturer, and Admin).
 * - Displays the UTM TTMS logo banner and sign-in form.
 * - Includes a Role (Demo) dropdown so you can preview any role without a backend yet.
 */
window.TTMS.pages.shared.LoginPage = {
  name: "LoginPage",
  emits: ["login-success"],
  data() {
    return {
      // Reactive form fields bound to the HTML inputs via v-model
      selectedRole: "Student",
      username: "",
      password: "",
      showPassword: false,
      loading: false,
      errorMessage: "",
      roles: ["Student", "Lecturer", "Admin"]
    };
  },
  methods: {
    // Helper button for quick testing: fills in sample ID & password for the chosen role
    fillDemoCredentials() {
      const defaults = {
        Student: "A23CS0001",
        Lecturer: "L1024",
        Admin: "ADM01"
      };
      this.username = defaults[this.selectedRole] || "A23CS0001";
      this.password = "demo1234";
      this.errorMessage = "";
    },

    // Runs when user clicks "Login": validates inputs, calls auth.login(), and opens Home
    async submitLogin() {
      if (!this.username.trim() || !this.password.trim()) {
        this.errorMessage = "Please enter your ID and password (or use Demo Fill).";
        return;
      }

      this.errorMessage = "";
      this.loading = true;
      try {
        // CURRENT: Calls `auth.login()` (supports offline Quick Fill Demo + real 2-step TTMS login).
        // WHAT TO CHANGE (Vera): Test real Matric/Staff ID & Admin logins and adjust error/role mapping in auth.js if needed.
        const session = await window.TTMS.services.auth.login(
          this.username.trim(),
          this.password,
          this.selectedRole
        );
        this.$emit("login-success", session);
      } catch (err) {
        this.errorMessage = err.message || "Login failed. Please check your credentials.";
      } finally {
        this.loading = false;
      }
    }
  },
  // HTML UI OUTPUT: Top maroon logo section + rounded Login form card
  template: `
    <section class="login-page">
      <!-- Top Brand / System Logo Section -->
      <div class="login-hero">
        <img
          src="assets/TTMSLogo.png"
          alt="UTM Timetable System"
          class="login-logo-img"
        />
        <p class="login-subtitle">Faculty of Computing • Timetable System</p>
      </div>

      <!-- Login Form Section -->
      <div class="login-body">
        <form class="login-card" @submit.prevent="submitLogin" novalidate>
          <h1 class="login-title">Sign In</h1>
          <p class="login-desc">Use your UTM TTMS account to continue.</p>

          <div class="login-field">
            <label for="login-role" class="login-label">Role (Demo)</label>
            <select id="login-role" v-model="selectedRole" class="login-input login-select">
              <option v-for="role in roles" :key="role" :value="role">
                {{ role }}
              </option>
            </select>
          </div>

          <div class="login-field">
            <label for="login-username" class="login-label">Matric / Staff ID</label>
            <input
              id="login-username"
              v-model="username"
              type="text"
              class="login-input"
              placeholder="e.g. A23CS0001"
              autocomplete="username"
            />
          </div>

          <div class="login-field">
            <label for="login-password" class="login-label">Password</label>
            <div class="login-password-wrap">
              <input
                id="login-password"
                v-model="password"
                :type="showPassword ? 'text' : 'password'"
                class="login-input login-password-input"
                placeholder="Enter password"
                autocomplete="current-password"
              />
              <button
                type="button"
                class="login-toggle-pw"
                @click="showPassword = !showPassword"
              >
                {{ showPassword ? 'Hide' : 'Show' }}
              </button>
            </div>
          </div>

          <p v-if="errorMessage" class="login-error">{{ errorMessage }}</p>

          <button type="submit" class="login-submit-btn" :disabled="loading">
            {{ loading ? 'Signing in...' : 'Login' }}
          </button>

          <button type="button" class="login-demo-btn" @click="fillDemoCredentials">
            Quick Fill Demo ({{ selectedRole }})
          </button>
        </form>
      </div>
    </section>
  `
};
