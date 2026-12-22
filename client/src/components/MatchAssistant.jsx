
import { useState } from "react";
import api from "../services/api";

function MatchAssistant({ matchId }) {
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const askQuestion = async (event) => {
    event.preventDefault();

    if (!question.trim()) {
      setError("Please enter a question.");
      return;
    }

    try {
      setLoading(true);
      setError("");
      setAnswer("");

      const response = await api.post(`/matches/${matchId}/ask`, {
        question: question.trim()
      });

      setAnswer(response.data.answer);
    } catch (err) {
      console.error("Match assistant error:", err);

      setError(
        err.response?.data?.message ||
        "Unable to get an answer. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="assistant-panel">
      <h2>AI Match Assistant</h2>

      <p>
        Ask questions about the current match and get answers
        using available match statistics.
      </p>

      <form onSubmit={askQuestion}>
        <input
          type="text"
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          placeholder="Ask something about the match..."
          maxLength={500}
        />

        <button type="submit" disabled={loading}>
          {loading ? "Thinking..." : "Ask AI"}
        </button>
      </form>

      {error && <p className="error">{error}</p>}

      {answer && (
        <div className="assistant-answer">
          <strong>Assistant:</strong>
          <p>{answer}</p>
        </div>
      )}
    </section>
  );
}

export default MatchAssistant;