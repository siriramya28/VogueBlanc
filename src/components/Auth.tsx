"use client";
import { useState } from "react";
import { supabase } from "@/lib/supabase";
export default function Auth({ onDone }: { onDone: () => void }) {
  const [signup, setSignup] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [handle, setHandle] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  if (!supabase)
    return (
      <div>
        <p>Member accounts are not configured on this installation yet.</p>
        <p className="muted">
          You can still discover sample events, style preset garments, and
          export a lookbook. Follow the setup guide to connect Supabase and
          enable accounts.
        </p>
      </div>
    );
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setMessage("");
        try {
          const result = signup
            ? await supabase!.auth.signUp({
                email,
                password,
                options: {
                  data: { handle },
                  emailRedirectTo: window.location.origin,
                },
              })
            : await supabase!.auth.signInWithPassword({ email, password });
          if (result.error) throw result.error;
          if (result.data.session) onDone();
          else
            setMessage(
              "Check your email to confirm your account, then return here to sign in.",
            );
        } catch (error) {
          setMessage(
            error instanceof Error ? error.message : "Could not sign in.",
          );
        } finally {
          setBusy(false);
        }
      }}
    >
      <p className="muted">
        {signup
          ? "A wardrobe of your own. Looks worth keeping."
          : "Your wardrobe, your plans, your next great look."}
      </p>
      {signup && (
        <label>
          Your handle
          <input
            required
            pattern="[A-Za-z0-9_]{2,30}"
            title="2–30 letters, numbers, or underscores"
            value={handle}
            onChange={(e) => setHandle(e.target.value)}
            autoComplete="nickname"
          />
        </label>
      )}
      <label>
        Email
        <input
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </label>
      <label>
        Password
        <input
          type="password"
          minLength={10}
          required
          autoComplete={signup ? "new-password" : "current-password"}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </label>
      <p className="small muted">Use at least 10 characters.</p>
      <button className="button dark full" disabled={busy}>
        {busy ? "Please wait…" : signup ? "Create account" : "Sign in"}
      </button>
      <p role="status">{message}</p>
      <button
        type="button"
        className="text-button"
        onClick={() => {
          setSignup(!signup);
          setMessage("");
        }}
      >
        {signup ? "Already a member? Sign in" : "New here? Create an account"}
      </button>
    </form>
  );
}
