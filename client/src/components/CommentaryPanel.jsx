
import { useEffect, useState } from "react";
import api from "../services/api";

function getDeliveryLabel(ball) {
  // Wicket takes priority.
  if (ball.isWicket) return "WICKET";

  // Extras must be identified before normal runs.
  if (ball.extraType === "WIDE") return "WIDE";

  if (ball.extraType === "NO_BALL") return "NO BALL";

  if (ball.extraType === "BYE") return "BYE";

  if (ball.extraType === "LEG_BYE") return "LEG BYE";

  if (ball.extraType === "PENALTY") return "PENALTY";

  // Normal delivery results.
  if (ball.batterRuns === 6) return "SIX";

  if (ball.batterRuns === 4) return "FOUR";

  if (ball.runs === 0) return "DOT BALL";

  return `${ball.runs} RUN${ball.runs === 1 ? "" : "S"}`;
}

function CommentaryPanel({ matchId, latestBall }) {
  const [commentary, setCommentary] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchCommentary = async () => {
    try {
      const response = await api.get(
        `/matches/${matchId}/commentary`
      );

      const latestCommentary = (
        response.data.commentary || []
      )
        .sort((a, b) => b.ball.seq - a.ball.seq)
        .slice(0, 8);

      setCommentary(latestCommentary);
      setError("");
    } catch (err) {
      console.error("Commentary fetch error:", err);
      setError("Unable to load commentary.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!matchId) return;

    setLoading(true);
    fetchCommentary();
  }, [matchId]);

  useEffect(() => {
    if (latestBall && matchId) {
      fetchCommentary();
    }
  }, [latestBall, matchId]);

  return (
    <section className="commentary-panel">
      <h2>Live Commentary</h2>

      <p className="subtitle">
        Latest 8 deliveries from the live match.
      </p>

      {loading && <p>Loading commentary...</p>}

      {error && <p className="error">{error}</p>}

      {!loading && !error && commentary.length === 0 && (
        <p>No commentary available yet.</p>
      )}

      <div className="commentary-list">
        {commentary.map((item) => {
          const ball = item.ball;

          const deliveryClass = ball.isWicket
            ? "delivery-wicket"
            : ball.extraType
            ? "delivery-normal"
            : ball.batterRuns === 4 || ball.batterRuns === 6
            ? "delivery-boundary"
            : "delivery-normal";

          const deliveryHeading =
            `Over ${ball.overNumber}.${ball.deliveryInOver}` +
            ` | ${getDeliveryLabel(ball)}`;

          return (
            <article
              className="commentary-item"
              key={item.id}
            >
              <div className="commentary-ball">
                <span className={deliveryClass}>
                  {deliveryHeading}
                </span>
              </div>

              <p>{item.text}</p>
            </article>
          );
        })}
      </div>
    </section>
  );
}

export default CommentaryPanel;
