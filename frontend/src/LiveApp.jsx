/** The live app: a Firebase sign-in, then the week, the coach, the planner and places. */
import React from "react";
import AuthForm from "./components/AuthForm";
import ChatCoach from "./components/ChatCoach";
import LiveWeek from "./components/LiveWeek";
import MealPlanner from "./components/MealPlanner";
import NearbyMap from "./components/NearbyMap";
import Shell from "./components/Shell";
import { useAuth } from "./hooks/useAuth";
import useHashView from "./hooks/useHashView";

const PAGES = [
  { id: "this-week", label: "This week", Page: LiveWeek },
  { id: "coach", label: "Coach", Page: ChatCoach },
  { id: "plan", label: "Plan", Page: MealPlanner },
  { id: "nearby", label: "Nearby", Page: NearbyMap },
];

function SignedIn({ logOut }) {
  const view = useHashView(PAGES);
  const { Page } = PAGES.find((page) => page.id === view);
  return (
    <Shell
      pages={PAGES}
      view={view}
      action={
        <button type="button" onClick={logOut}>
          Sign out
        </button>
      }
    >
      <Page />
    </Shell>
  );
}

export default function LiveApp() {
  const { user, loading, signIn, signUp, logOut } = useAuth();
  if (loading) return <p className="wait">Loading NutriSense AI…</p>;
  // The key starts every account with empty pages, so nothing of one is shown to the next.
  if (user) return <SignedIn key={user.uid} logOut={logOut} />;
  return (
    <Shell>
      <AuthForm signIn={signIn} signUp={signUp} />
    </Shell>
  );
}
