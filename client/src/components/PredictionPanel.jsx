
import { useEffect, useState } from "react";
import api from "../services/api";

function PredictionPanel({
  matchId,
  currentInnings,
  legalBalls,
  latestBall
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

  // Find the next over and check the logged-in user's prediction
  const fetchNextOver = async () => {
    try {
      setOverLoading(true);
      setError("");

      const response = await api.get(
        `/matches/${matchId}/balls?since=0`
      );

      const currentInningsBalls = response.data.balls.filter(
        (ball) => ball.innings === currentInnings
      );

      let targetOver = 0;

      if (currentInningsBalls.length > 0) {
        const latestBall = currentInningsBalls.reduce(
          (latest, ball) =>
            ball.seq > latest.seq ? ball : latest
        );

        targetOver = latestBall.overNumber + 1;
      }

      setNextOver(targetOver);

      // Check whether this fan has already predicted this over
      const predictionResponse = await api.get(
        `/matches/${matchId}/predictions/current`,
        {
          params: {
            innings: currentInnings,
            over: targetOver
          }
        }
      );

      if (predictionResponse.data.prediction) {
        setPredictionSubmitted(true);
        setMessage("You have already submitted your prediction for this over.");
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

  // Load leaderboard
  const fetchLeaderboard = async () => {
    try {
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

  // Refresh prediction status when a new ball arrives
  useEffect(() => {
    if (matchId) {
      fetchNextOver();
      fetchLeaderboard();
    }
  }, [matchId, currentInnings, legalBalls, latestBall?.seq]);

  // Submit fan prediction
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
        setPredictionSubmitted(true);
        setMessage("You have already submitted your prediction for this over.");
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
        Innings: {currentInnings} | Next over: {nextOver + 1}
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
