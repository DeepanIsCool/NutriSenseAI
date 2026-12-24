/** Email and password sign-in through Firebase Auth. Nothing typed here is stored by the app. */
import React, { useState } from "react";
import ErrorLine from "./ErrorLine";

const REASONS = {
  "auth/invalid-credential": "That email and password do not match an account.",
  "auth/wrong-password": "That email and password do not match an account.",
  "auth/user-not-found": "That email and password do not match an account.",
  "auth/email-already-in-use": "There is already an account with this email. Sign in instead.",
  "auth/weak-password": "Use a password of at least 6 characters.",
  "auth/too-many-requests": "Too many tries. Wait a few minutes and try again.",
  "auth/network-request-failed": "The sign-in service did not answer. Check your connection.",
};

export default function AuthForm({ signIn, signUp }) {
  const [isNew, setIsNew] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await (isNew ? signUp : signIn)(email, password);
    } catch (err) {
      setError(REASONS[err.code] ?? `The sign-in failed (${err.code ?? err.message}).`);
    } finally {
      setLoading(false);
    }
  };

  const name = isNew ? "Create account" : "Sign in";
  return (
    <div className="sign-in">
      <h1>{name}</h1>
      <form onSubmit={submit}>
        <label>
          Email
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
        </label>
        <label>
          Password
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={6}
            autoComplete={isNew ? "new-password" : "current-password"}
          />
        </label>
        <ErrorLine error={error} />
        <button type="submit" className="main-action" disabled={loading}>
          {loading ? "Please wait…" : name}
        </button>
      </form>
      <button
        type="button"
        className="quiet"
        onClick={() => {
          setIsNew(!isNew);
          setError(null);
        }}
      >
        {isNew ? "I have an account" : "I need an account"}
      </button>
      <p className="aside">
        No account yet? <a href="?sample">Look at a sample week first</a>.
      </p>
    </div>
  );
}
