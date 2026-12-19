import auth from "../../services/auth.js";

/**
 * FILE PURPOSE: Shared Login Page (Options API for Student, Lecturer, and Admin).
 * - Displays the UTM TTMS logo banner and sign-in form.
 * - Includes a Role (Demo) dropdown so you can preview any role without a backend yet.
 */
export default {
  name: "LoginPage",
  emits: ["login-success"],
  data() {
    return {
      // Reactive form fields bound to the HTML inputs via v-model
      username: "",
      password: "",
      showPassword: false,
      loading: false,
      errorMessage: ""
    };
  },
  methods: {
    // Runs when user clicks "Login": validates inputs, calls auth.login(), and opens Home
    async submitLogin() {
      if (!this.username.trim() || !this.password.trim()) {
        this.errorMessage = "Please enter your ID and password.";
        return;
      }

      this.errorMessage = "";
      this.loading = true;
      try {
        const session = await auth.login(
          this.username.trim(),
          this.password
        );
        this.$emit("login-success", session);
      } catch (err) {
        this.errorMessage = err.message || "Login failed. Please check your credentials.";
      } finally {
        this.loading = false;
      }
    }
  },
  // HTML UI OUTPUT: Top brand logo section + rounded Login form card
  template: `
    <section class="login-page">
      <!-- Top Brand / System Logo Section -->
      <div class="login-hero">
        <img
          src="assets/TTMSLogo.png"
          alt="UTM Timetable System"
          class="login-logo-img"
        />
      </div>

      <!-- Login Form Section -->
      <div class="login-body">
        <form class="login-card" @submit.prevent="submitLogin" novalidate>
          <h1 class="login-title">Sign In</h1>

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
        </form>
      </div>
    </section>
  `
};
