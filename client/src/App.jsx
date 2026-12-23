
import { useEffect, useState } from "react";
import api from "./services/api";
import useLiveMatch from "./hooks/useLiveMatch";
import CommentaryPanel from "./components/CommentaryPanel";
import MatchAssistant from "./components/MatchAssistant";
import AuthPanel from "./components/AuthPanel";
import FanChat from "./components/FanChat";
import PredictionPanel from "./components/PredictionPanel";
import "./App.css";

function formatOvers(legalBalls = 0) {
  const overs = Math.floor(legalBalls / 6);
  const balls = legalBalls % 6;
  return `${overs}.${balls}`;
}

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

  // Always prioritise the permanent demo match.
  const liveMatch =
    matches.find((match) => match.id === "demo") ||
    matches.find((match) => match.status === "LIVE") ||
    matches[0];

  const {
    latestBall,
    latestChatMessage,
    matchState,
    connectionStatus
  } = useLiveMatch(liveMatch?.id);

  // Refresh scoreboard when a new ball arrives.
  useEffect(() => {
    if (latestBall) {
      fetchMatches();
    }
  }, [latestBall]);

  // Apply real-time match state from WebSocket.
  const displayedLiveMatch =
    liveMatch &&
    matchState &&
    matchState.id === liveMatch.id
      ? { ...liveMatch, ...matchState }
      : liveMatch;

  // Predictions are allowed only during active innings.
  const canPredict =
    displayedLiveMatch &&
    (
      displayedLiveMatch.phase === "FIRST_INNINGS" ||
      displayedLiveMatch.phase === "SECOND_INNINGS"
    );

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
          {matches.map((match) => {
            const isSelectedMatch =
              match.id === displayedLiveMatch?.id;

            const displayMatch = isSelectedMatch
              ? displayedLiveMatch
              : match;

            const legalBalls = displayMatch.legalBalls || 0;
            const totalRuns = displayMatch.totalRuns || 0;

            const runRate =
              legalBalls > 0
                ? (totalRuns / (legalBalls / 6)).toFixed(2)
                : "0.00";

            return (
              <div className="match-card" key={match.id}>
                <div className="match-header">
                  <span>{displayMatch.title}</span>

                  <span className="live-status">
                    {displayMatch.status}
                  </span>
                </div>

                <h3>
                  {totalRuns}/{displayMatch.wickets}
                </h3>

                <p>
                  Overs: {formatOvers(legalBalls)}
                </p>

                <p>
                  Run Rate: {runRate}
                </p>

                <p>
                  Innings: {displayMatch.currentInnings}
                </p>

                {displayMatch.phase && (
                  <p>
                    Phase:{" "}
                    {displayMatch.phase.replaceAll("_", " ")}
                  </p>
                )}

                {displayMatch.cycleNumber !== undefined && (
                  <p>
                    Match Cycle: {displayMatch.cycleNumber}
                  </p>
                )}

                {displayMatch.firstInningsRuns !== null &&
                  displayMatch.firstInningsRuns !== undefined && (
                    <p>
                      First Innings Score:{" "}
                      {displayMatch.firstInningsRuns}/
                      {displayMatch.firstInningsWickets}
                    </p>
                  )}

                {displayMatch.target !== null &&
                  displayMatch.target !== undefined && (
                    <p>
                      Target: {displayMatch.target} runs
                    </p>
                  )}

                {displayMatch.phase === "INNINGS_BREAK" && (
                  <p>
                    Innings break. Second innings starting soon.
                  </p>
                )}

                {displayMatch.phase === "COMPLETED" && (
                  <p className="match-result">
                    Result: {displayMatch.result || "Match completed"}
                  </p>
                )}

                {latestBall && isSelectedMatch && (
                  <p className="latest-ball">
                    Latest delivery: {latestBall.runs} run(s)
                    {latestBall.isWicket ? " - WICKET!" : ""}
                    {" | "}Ball #{latestBall.seq}
                  </p>
                )}
              </div>
            );
          })}
        </div>

        {displayedLiveMatch && (
          <>
            <CommentaryPanel
              matchId={displayedLiveMatch.id}
              latestBall={latestBall}
              cycleNumber={displayedLiveMatch.cycleNumber}
            />

            <MatchAssistant
              matchId={displayedLiveMatch.id}
            />

            {user && canPredict && (
              <PredictionPanel
                matchId={displayedLiveMatch.id}
                currentInnings={displayedLiveMatch.currentInnings}
                legalBalls={displayedLiveMatch.legalBalls}
                latestBall={latestBall}
                cycleNumber={displayedLiveMatch.cycleNumber}
              />
            )}

            <section className="account-section">
              {user ? (
                <>
                  <h2>Welcome, {user.name}!</h2>

                  <p>
                    You are logged in to Krikbuzz Live.
                  </p>

                  <button
                    type="button"
                    onClick={handleLogout}
                  >
                    Log Out
                  </button>

                  <FanChat
                    matchId={displayedLiveMatch.id}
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