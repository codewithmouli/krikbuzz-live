import { useState } from "react";
import api from "../services/api";

function AuthPanel({ onLogin }) {
  const [isSignup, setIsSignup] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (event) => {
    event.preventDefault();

    setError("");

    try {
      setLoading(true);

      const endpoint = isSignup ? "/auth/signup" : "/auth/login";

      const payload = isSignup
        ? { name: name.trim(), email: email.trim(), password }
        : { email: email.trim(), password };

      const response = await api.post(endpoint, payload);

      onLogin(response.data.token, response.data.user);

      setPassword("");
    } catch (err) {
      console.error("Authentication error:", err);

      setError(
        err.response?.data?.message ||
        "Authentication failed. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="auth-panel">
      <h2>{isSignup ? "Create Account" : "Fan Login"}</h2>

      <p>
        {isSignup
          ? "Join the Krikbuzz Live community."
          : "Log in to participate in the fan community."}
      </p>

      <form onSubmit={handleSubmit}>
        {isSignup && (
          <input
            type="text"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Your name"
            required
          />
        )}

        <input
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="Email address"
          required
        />

        <input
          type="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          placeholder="Password (minimum 8 characters)"
          minLength={8}
          required
        />

        <button type="submit" disabled={loading}>
          {loading
            ? "Please wait..."
            : isSignup
              ? "Sign Up"
              : "Log In"}
        </button>
      </form>

      {error && <p className="error">{error}</p>}

      <button
        type="button"
        className="auth-toggle"
        onClick={() => {
          setIsSignup(!isSignup);
          setError("");
        }}
      >
        {isSignup
          ? "Already have an account? Log in"
          : "New fan? Create an account"}
      </button>
    </section>
  );
}

export default AuthPanel;