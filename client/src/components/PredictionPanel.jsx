
import { useEffect, useState } from "react";
import api from "../services/api";

function PredictionPanel({
  matchId,
  currentInnings,
  legalBalls,
  latestBall,
  cycleNumber = 0
}) {
  const [bucket, setBucket] = useState("ZERO_TO_FIVE");
  const [leaderboard, setLeaderboard] = useState([]);
  const [nextOver, setNextOver] = useState(0);
  const [loading, setLoading] = useState(false);
  const [overLoading, setOverLoading] = useState(true);
  const [leaderboardLoading, setLeaderboardLoading] = useState(true);
  const [predictionSubmitted, setPredictionSubmitted] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  // Find the next available over in the current ODI cycle.
  const fetchNextOver = async () => {
    try {
      setOverLoading(true);
      setError("");

      const response = await api.get(
        `/matches/${matchId}/balls?since=0`
      );

      const currentCycleBalls = response.data.balls.filter(
        (ball) =>
          ball.cycleNumber === cycleNumber &&
          ball.innings === currentInnings
      );

      let targetOver = 0;

      if (currentCycleBalls.length > 0) {
        const latestCycleBall = currentCycleBalls.reduce(
          (latest, ball) =>
            ball.seq > latest.seq ? ball : latest
        );

        // The current over has already started.
        // Predictions are for the following over.
        targetOver = latestCycleBall.overNumber + 1;
      }

      setNextOver(targetOver);

      const predictionResponse = await api.get(
        `/matches/${matchId}/predictions/current`,
        {
          params: {
            cycleNumber,
            innings: currentInnings,
            over: targetOver
          }
        }
      );

      if (predictionResponse.data.prediction) {
        setPredictionSubmitted(true);
        setMessage(
          "You have already submitted your prediction for this over."
        );
        setBucket(predictionResponse.data.prediction.bucket);
      } else {
        setPredictionSubmitted(false);
        setMessage("");
        setBucket("ZERO_TO_FIVE");
      }

    } catch (err) {
      console.error("Prediction availability error:", err);

      setError(
        err.response?.data?.message ||
        "Unable to check prediction availability."
      );
    } finally {
      setOverLoading(false);
    }
  };

  // Load leaderboard for the current cycle.
  const fetchLeaderboard = async () => {
    try {
      setLeaderboardLoading(true);

      const response = await api.get(
        `/matches/${matchId}/leaderboard`
      );

      setLeaderboard(response.data.leaderboard || []);
    } catch (err) {
      console.error("Leaderboard loading error:", err);
    } finally {
      setLeaderboardLoading(false);
    }
  };

  useEffect(() => {
    if (matchId) {
      fetchNextOver();
      fetchLeaderboard();
    }
  }, [
    matchId,
    currentInnings,
    cycleNumber,
    legalBalls,
    latestBall?.seq
  ]);

  // Submit fan prediction.
  const submitPrediction = async (event) => {
    event.preventDefault();

    if (predictionSubmitted || loading || overLoading) {
      return;
    }

    try {
      setLoading(true);
      setMessage("");
      setError("");

      const response = await api.post(
        `/matches/${matchId}/predictions`,
        {
          cycleNumber,
          innings: currentInnings,
          over: nextOver,
          bucket
        }
      );

      setPredictionSubmitted(true);
      setMessage(response.data.message);

      await fetchLeaderboard();

    } catch (err) {
      console.error("Prediction submission error:", err);

      const errorMessage =
        err.response?.data?.message ||
        "Unable to submit your prediction.";

      setError(errorMessage);

      if (err.response?.status === 409) {
        await fetchNextOver();
      }

    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="prediction-panel">
      <h2>Over Prediction Challenge</h2>

      <p>
        Predict the total runs scored in the next over.
      </p>

      <p>
        Cycle: {cycleNumber} | Innings: {currentInnings} |
        Next over: {nextOver + 1}
      </p>

      {overLoading ? (
        <p>Checking prediction availability...</p>
      ) : (
        <form onSubmit={submitPrediction}>
          <label htmlFor="prediction-bucket">
            Choose your prediction:
          </label>

          <select
            id="prediction-bucket"
            value={bucket}
            disabled={loading || predictionSubmitted}
            onChange={(event) => setBucket(event.target.value)}
          >
            <option value="ZERO_TO_FIVE">0–5 runs</option>
            <option value="SIX_TO_TEN">6–10 runs</option>
            <option value="ELEVEN_PLUS">11+ runs</option>
          </select>

          <button
            type="submit"
            disabled={loading || predictionSubmitted}
          >
            {loading
              ? "Submitting..."
              : predictionSubmitted
                ? "Prediction Submitted"
                : "Submit Prediction"}
          </button>
        </form>
      )}

      {message && <p className="success">{message}</p>}
      {error && <p className="error">{error}</p>}

      <div className="leaderboard">
        <h3>Fan Leaderboard</h3>

        {leaderboardLoading && <p>Loading leaderboard...</p>}

        {!leaderboardLoading && leaderboard.length === 0 && (
          <p>No predictions have been scored yet.</p>
        )}

        {leaderboard.map((fan) => (
          <div className="leaderboard-item" key={fan.userId}>
            <span>#{fan.rank} {fan.name}</span>
            <strong>{fan.points} points</strong>
          </div>
        ))}
      </div>
    </section>
  );
}

export default PredictionPanel;