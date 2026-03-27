import { useEffect, useMemo, useState } from "react";

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? "").replace(/\/$/, "");

function buildApiUrl(path) {
  return API_BASE_URL ? `${API_BASE_URL}${path}` : path;
}

const countryCodes = ["+1", "+44", "+61", "+91", "+971", "+81", "+49", "+33"];

const socialProviders = [
  { id: "github", label: "GitHub", icon: "</>" },
  { id: "google", label: "Google", icon: "G" },
  { id: "facebook", label: "Facebook", icon: "f" },
];

const initialRegistrationState = {
  name: "",
  username: "",
  email: "",
  countryCode: "+91",
  phoneNumber: "",
  password: "",
  confirmPassword: "",
};

const initialLoginState = {
  email: "",
  password: "",
};

function getInitialRoute() {
  const route = window.location.pathname.toLowerCase();
  if (route === "/home") return "home";
  if (route === "/register") return "register";
  return "login";
}

function App() {
  const [route, setRoute] = useState(getInitialRoute);
  const [registrationForm, setRegistrationForm] = useState(initialRegistrationState);
  const [loginForm, setLoginForm] = useState(initialLoginState);
  const [registrationErrors, setRegistrationErrors] = useState([]);
  const [loginErrors, setLoginErrors] = useState([]);
  const [registrationSuccess, setRegistrationSuccess] = useState("");
  const [loginMessage, setLoginMessage] = useState("");
  const [isRegistering, setIsRegistering] = useState(false);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [token, setToken] = useState(() => localStorage.getItem("auth_token") ?? "");
  const [userEmail, setUserEmail] = useState(() => localStorage.getItem("auth_email") ?? "");
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);

  useEffect(() => {
    const syncRoute = () => setRoute(getInitialRoute());
    window.addEventListener("popstate", syncRoute);
    return () => window.removeEventListener("popstate", syncRoute);
  }, []);

  useEffect(() => {
    if (token) {
      localStorage.setItem("auth_token", token);
    } else {
      localStorage.removeItem("auth_token");
    }
  }, [token]);

  useEffect(() => {
    if (userEmail) {
      localStorage.setItem("auth_email", userEmail);
    } else {
      localStorage.removeItem("auth_email");
    }
  }, [userEmail]);

  useEffect(() => {
    if (route === "home" && !token) {
      navigate("login");
    }
  }, [route, token]);

  const passwordChecks = useMemo(
    () => [
      {
        label: "At least 8 characters",
        passed: registrationForm.password.length >= 8,
      },
      {
        label: "Contains an uppercase letter",
        passed: /[A-Z]/.test(registrationForm.password),
      },
      {
        label: "Contains a special character",
        passed: /[^A-Za-z0-9]/.test(registrationForm.password),
      },
    ],
    [registrationForm.password]
  );

  const passwordStrength = useMemo(() => {
    const passedCount = passwordChecks.filter((item) => item.passed).length;
    if (!registrationForm.password) return { label: "Start typing", tone: "muted" };
    if (passedCount === 3) return { label: "Strong password", tone: "strong" };
    if (passedCount === 2) return { label: "Getting there", tone: "medium" };
    return { label: "Too weak", tone: "weak" };
  }, [passwordChecks, registrationForm.password]);

  function navigate(nextRoute) {
    const path = nextRoute === "login" ? "/" : `/${nextRoute}`;
    window.history.pushState({}, "", path);
    setRoute(nextRoute);
    setIsProfileMenuOpen(false);
  }

  function updateRegistrationField(field, value) {
    setRegistrationForm((current) => ({ ...current, [field]: value }));
  }

  function updateLoginField(field, value) {
    setLoginForm((current) => ({ ...current, [field]: value }));
  }

  async function handleRegisterSubmit(event) {
    event.preventDefault();
    setIsRegistering(true);
    setRegistrationErrors([]);
    setRegistrationSuccess("");

    const combinedPhone = `${registrationForm.countryCode}${registrationForm.phoneNumber.trim()}`;

    try {
      const response = await fetch(buildApiUrl("/api/auth/register"), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: registrationForm.name,
          username: registrationForm.username,
          email: registrationForm.email,
          phone: combinedPhone,
          password: registrationForm.password,
          confirmPassword: registrationForm.confirmPassword,
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        setRegistrationErrors(data.errors ?? ["Registration failed."]);
        return;
      }

      const successMessage = data.message ?? "Registration successful.";
      setRegistrationSuccess(successMessage);
      window.alert(successMessage);
      setRegistrationForm(initialRegistrationState);
      navigate("login");
    } catch {
      setRegistrationErrors(["Unable to reach the registration service."]);
    } finally {
      setIsRegistering(false);
    }
  }

  async function handleLoginSubmit(event) {
    event.preventDefault();
    setIsLoggingIn(true);
    setLoginErrors([]);
    setLoginMessage("");

    try {
      const response = await fetch(buildApiUrl("/api/auth/login"), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(loginForm),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        setLoginErrors(data.errors ?? ["Login failed."]);
        return;
      }

      setToken(data.token ?? "");
      setUserEmail(loginForm.email);
      setLoginMessage(data.message ?? "Login successful.");
      navigate("home");
    } catch {
      setLoginErrors(["Unable to reach the login service."]);
    } finally {
      setIsLoggingIn(false);
    }
  }

  function handleLogout() {
    setToken("");
    setUserEmail("");
    setLoginForm(initialLoginState);
    navigate("login");
  }

  return (
    <div className="app-shell">
      <BackgroundArtwork />
      <header className="topbar">
        <button className="brand" type="button" onClick={() => navigate(token ? "home" : "login")}>
          CompanyName
        </button>

        {route === "home" && token ? (
          <div className="profile-menu-wrap">
            <button
              type="button"
              className="profile-button"
              onClick={() => setIsProfileMenuOpen((current) => !current)}
            >
              <span className="profile-dot" />
              Profile
            </button>
            {isProfileMenuOpen ? (
              <div className="profile-menu">
                <button type="button" className="profile-menu-item profile-menu-item-disabled" disabled>
                  Profile
                </button>
                <button type="button" className="profile-menu-item" onClick={handleLogout}>
                  Logout
                </button>
              </div>
            ) : null}
          </div>
        ) : null}
      </header>

      <main className={`page page-${route}`}>
        {route === "register" ? (
          <RegistrationPage
            form={registrationForm}
            errors={registrationErrors}
            successMessage={registrationSuccess}
            passwordChecks={passwordChecks}
            passwordStrength={passwordStrength}
            isSubmitting={isRegistering}
            onFieldChange={updateRegistrationField}
            onSubmit={handleRegisterSubmit}
            onNavigateToLogin={() => navigate("login")}
          />
        ) : null}

        {route === "login" ? (
          <LoginPage
            form={loginForm}
            errors={loginErrors}
            message={loginMessage}
            isSubmitting={isLoggingIn}
            onFieldChange={updateLoginField}
            onSubmit={handleLoginSubmit}
            onNavigateToRegister={() => navigate("register")}
          />
        ) : null}

        {route === "home" ? <HomePage userEmail={userEmail} onLogout={handleLogout} /> : null}
      </main>
    </div>
  );
}

function RegistrationPage({
  form,
  errors,
  successMessage,
  passwordChecks,
  passwordStrength,
  isSubmitting,
  onFieldChange,
  onSubmit,
  onNavigateToLogin,
}) {
  return (
    <section className="auth-layout">
      <div className="hero-card">
        <p className="eyebrow">Create account</p>
        <h1>Secure onboarding with clear guardrails.</h1>
        <p className="hero-copy">
          Build a user account with username validation, email checks, international phone input,
          and strong password feedback before the request reaches the API.
        </p>
      </div>

      <form className="auth-card" onSubmit={onSubmit}>
        <div className="section-heading">
          <h2>Registration</h2>
          <button type="button" className="ghost-link" onClick={onNavigateToLogin}>
            Already have an account?
          </button>
        </div>

        <Input
          label="Name"
          value={form.name}
          onChange={(value) => onFieldChange("name", value)}
          placeholder="Ariana Cole"
        />
        <Input
          label="Username"
          value={form.username}
          onChange={(value) => onFieldChange("username", value)}
          placeholder="ariana.cole"
        />
        <Input
          label="Email"
          type="email"
          value={form.email}
          onChange={(value) => onFieldChange("email", value)}
          placeholder="name@example.com"
        />

        <div className="field-group">
          <label className="field-label">Phone</label>
          <div className="phone-row">
            <select
              className="input input-select"
              value={form.countryCode}
              onChange={(event) => onFieldChange("countryCode", event.target.value)}
            >
              {countryCodes.map((code) => (
                <option key={code} value={code}>
                  {code}
                </option>
              ))}
            </select>
            <input
              className="input"
              type="tel"
              value={form.phoneNumber}
              onChange={(event) => onFieldChange("phoneNumber", event.target.value.replace(/\D/g, ""))}
              placeholder="9876543210"
            />
          </div>
        </div>

        <Input
          label="Password"
          type="password"
          value={form.password}
          onChange={(value) => onFieldChange("password", value)}
          placeholder="Create a strong password"
        />

        <div className="strength-card">
          <div className={`strength-pill strength-pill-${passwordStrength.tone}`}>
            {passwordStrength.label}
          </div>
          <div className="strength-list">
            {passwordChecks.map((check) => (
              <p key={check.label} className={check.passed ? "strength-item passed" : "strength-item"}>
                {check.label}
              </p>
            ))}
          </div>
        </div>

        <Input
          label="Confirm Password"
          type="password"
          value={form.confirmPassword}
          onChange={(value) => onFieldChange("confirmPassword", value)}
          placeholder="Repeat your password"
        />

        {successMessage ? <StatusPanel tone="success" items={[successMessage]} /> : null}
        {errors.length ? <StatusPanel tone="error" items={errors} /> : null}

        <button className="primary-button" type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Creating account..." : "Register"}
        </button>
      </form>
    </section>
  );
}

function LoginPage({ form, errors, message, isSubmitting, onFieldChange, onSubmit, onNavigateToRegister }) {
  return (
    <section className="auth-layout">
      <div className="hero-card">
        <p className="eyebrow">Welcome back</p>
        <h1>Sign in and move straight to the home page.</h1>
        <p className="hero-copy">
          Use your registered email and password to receive a token and continue into the product.
        </p>
        <div className="social-strip">
          {socialProviders.map((provider) => (
            <button key={provider.id} type="button" className="social-icon" aria-label={provider.label}>
              {provider.icon}
            </button>
          ))}
        </div>
      </div>

      <form className="auth-card" onSubmit={onSubmit}>
        <div className="section-heading">
          <h2>Login</h2>
          <button type="button" className="ghost-link" onClick={onNavigateToRegister}>
            Create an account
          </button>
        </div>

        <Input
          label="Email"
          type="email"
          value={form.email}
          onChange={(value) => onFieldChange("email", value)}
          placeholder="name@example.com"
        />
        <Input
          label="Password"
          type="password"
          value={form.password}
          onChange={(value) => onFieldChange("password", value)}
          placeholder="Enter your password"
        />

        {message ? <StatusPanel tone="success" items={[message]} /> : null}
        {errors.length ? <StatusPanel tone="error" items={errors} /> : null}

        <button className="primary-button" type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Signing in..." : "Login"}
        </button>
      </form>
    </section>
  );
}

function HomePage({ userEmail, onLogout }) {
  return (
    <section className="home-card">
      <p className="eyebrow">Home page</p>
      <h1>Authentication flow is live.</h1>
      <p className="hero-copy">
        You reached the protected destination after login. The profile menu in the top-right keeps
        the requested `Profile` placeholder and `Logout` action.
      </p>
      <div className="home-metrics">
        <div className="metric-card">
          <span className="metric-label">Signed in as</span>
          <strong>{userEmail || "Authenticated user"}</strong>
        </div>
        <div className="metric-card">
          <span className="metric-label">Project</span>
          <strong>AuthSystem</strong>
        </div>
      </div>
      <button className="primary-button" type="button" onClick={onLogout}>
        Logout
      </button>
    </section>
  );
}

function Input({ label, type = "text", value, onChange, placeholder }) {
  return (
    <div className="field-group">
      <label className="field-label">{label}</label>
      <input
        className="input"
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
      />
    </div>
  );
}

function StatusPanel({ tone, items }) {
  return (
    <div className={`status-panel status-panel-${tone}`}>
      {items.map((item) => (
        <p key={item}>{item}</p>
      ))}
    </div>
  );
}

function BackgroundArtwork() {
  return (
    <div className="background-art" aria-hidden="true">
      <div className="glow glow-a" />
      <div className="glow glow-b" />
      <div className="grid" />
    </div>
  );
}

export default App;
