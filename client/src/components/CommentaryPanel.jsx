
import { useEffect, useState } from "react";
import api from "../services/api";

function CommentaryPanel({ matchId, latestBall }) {
  const [commentary, setCommentary] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchCommentary = async () => {
    try {
      const response = await api.get(`/matches/${matchId}/commentary`);

      setCommentary(response.data.commentary || []);
      setError("");
    } catch (err) {
      console.error("Commentary fetch error:", err);
      setError("Unable to load commentary.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (matchId) {
      fetchCommentary();
    }
  }, [matchId]);

  useEffect(() => {
    if (latestBall) {
      fetchCommentary();
    }
  }, [latestBall]);

  return (
    <section className="commentary-panel">
      <h2>Live Commentary</h2>

      {loading && <p>Loading commentary...</p>}

      {error && <p className="error">{error}</p>}

      {!loading && !error && commentary.length === 0 && (
        <p>No commentary available yet.</p>
      )}

      <div className="commentary-list">
        {[...commentary].reverse().map((item) => (
          <article className="commentary-item" key={item.id}>
            <div className="commentary-ball">
              Over {item.ball.overNumber}.{item.ball.deliveryInOver}
              <span>
                {item.ball.isWicket ? "WICKET" : `${item.ball.runs} RUNS`}
              </span>
            </div>

            <p>{item.text}</p>
          </article>
        ))}
      </div>
    </section>
  );
}

export default CommentaryPanel;