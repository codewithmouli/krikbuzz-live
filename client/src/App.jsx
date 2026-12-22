
import { useEffect, useState } from "react";
import api from "./services/api";
import useLiveMatch from "./hooks/useLiveMatch";
import CommentaryPanel from "./components/CommentaryPanel";
import MatchAssistant from "./components/MatchAssistant";
import AuthPanel from "./components/AuthPanel";
import FanChat from "./components/FanChat";
import PredictionPanel from "./components/PredictionPanel";
import "./App.css";

function App() {
  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [user, setUser] = useState(() => {
    const token = localStorage.getItem("krikbuzz_token");
    const savedUser = localStorage.getItem("krikbuzz_user");

    if (!token || !savedUser) {
      return null;
    }

    try {
      return JSON.parse(savedUser);
    } catch {
      return null;
    }
  });

  const handleLogin = (token, loggedInUser) => {
    localStorage.setItem("krikbuzz_token", token);
    localStorage.setItem(
      "krikbuzz_user",
      JSON.stringify(loggedInUser)
    );

    setUser(loggedInUser);
  };

  const handleLogout = () => {
    localStorage.removeItem("krikbuzz_token");
    localStorage.removeItem("krikbuzz_user");
    setUser(null);
  };

  const fetchMatches = async () => {
    try {
      const response = await api.get("/matches");
      setMatches(response.data.matches);
      setError("");
    } catch (err) {
      console.error("Unable to fetch matches:", err);
      setError("Unable to load matches. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMatches();
  }, []);

  const liveMatch =
    matches.find((match) => match.status === "LIVE") || matches[0];

  const {
    latestBall,
    latestChatMessage,
    connectionStatus
  } = useLiveMatch(liveMatch?.id);

  useEffect(() => {
    if (latestBall) {
      fetchMatches();
    }
  }, [latestBall]);

  return (
    <div className="app">
      <header className="navbar">
        <h1>KRIKBUZZ LIVE</h1>
        <span>LIVE CRICKET EXPERIENCE</span>
      </header>

      <main className="dashboard">
        <h2>Match Centre</h2>

        <p className="subtitle">
          Follow live scores, match updates and cricket action.
        </p>

        {liveMatch && (
          <p className="connection-status">
            WebSocket:{" "}
            <span className={connectionStatus}>
              {connectionStatus.toUpperCase()}
            </span>
          </p>
        )}

        {loading && <p>Loading matches...</p>}

        {error && <p className="error">{error}</p>}

        {!loading && !error && matches.length === 0 && (
          <p>No matches available.</p>
        )}

        <div className="match-list">
          {matches.map((match) => (
            <div className="match-card" key={match.id}>
              <div className="match-header">
                <span>{match.title}</span>
                <span className="live-status">{match.status}</span>
              </div>

              <h3>
                {match.totalRuns}/{match.wickets}
              </h3>

              <p>Overs: {match.overs}</p>

              <p>
                Run Rate:{" "}
                {Number(match.currentRunRate).toFixed(2)}
              </p>

              <p>Innings: {match.currentInnings}</p>

              {latestBall && match.id === liveMatch?.id && (
                <p className="latest-ball">
                  Latest delivery: {latestBall.runs} run(s)
                  {latestBall.isWicket ? " - WICKET!" : ""}
                  {" | "}Ball #{latestBall.seq}
                </p>
              )}
            </div>
          ))}
        </div>

        {liveMatch && (
          <>
            <CommentaryPanel
              matchId={liveMatch.id}
              latestBall={latestBall}
            />

            <MatchAssistant matchId={liveMatch.id} />

            {user && (
              <PredictionPanel
  matchId={liveMatch.id}
  currentInnings={liveMatch.currentInnings}
  legalBalls={liveMatch.legalBalls}
  latestBall={latestBall}
/>
            )}

            <section className="account-section">
              {user ? (
                <>
                  <h2>Welcome, {user.name}!</h2>
                  <p>You are logged in to Krikbuzz Live.</p>

                  <button
                    type="button"
                    onClick={handleLogout}
                  >
                    Log Out
                  </button>

                  <FanChat
                    matchId={liveMatch.id}
                    latestChatMessage={latestChatMessage}
                  />
                </>
              ) : (
                <AuthPanel onLogin={handleLogin} />
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
}

export default App;
