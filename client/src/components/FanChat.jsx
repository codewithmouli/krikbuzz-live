
import { useEffect, useState } from "react";
import api from "../services/api";

function FanChat({ matchId, latestChatMessage }) {
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  // Add a message only if it is not already in the chat
  const addMessage = (newMessage) => {
    if (!newMessage?.id) return;

    setMessages((previousMessages) => {
      const alreadyExists = previousMessages.some(
        (message) => message.id === newMessage.id
      );

      if (alreadyExists) {
        return previousMessages;
      }

      return [...previousMessages, newMessage];
    });
  };

  // Load previously approved chat messages
  const fetchMessages = async () => {
    try {
      const response = await api.get(`/matches/${matchId}/chat`);
      setMessages(response.data.messages || []);
      setError("");
    } catch (err) {
      console.error("Chat loading error:", err);
      setError("Unable to load chat messages.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (matchId) {
      setLoading(true);
      fetchMessages();
    }
  }, [matchId]);

  // Add messages received through WebSocket
  useEffect(() => {
    if (latestChatMessage?.matchId === matchId) {
      addMessage(latestChatMessage);
    }
  }, [latestChatMessage, matchId]);

  // Send a new chat message
  const sendMessage = async (event) => {
    event.preventDefault();

    if (!text.trim()) {
      setError("Please enter a message.");
      return;
    }

    try {
      setSending(true);
      setError("");

      const response = await api.post(`/matches/${matchId}/chat`, {
        text: text.trim()
      });

      addMessage(response.data.message);
      setText("");
    } catch (err) {
      console.error("Chat sending error:", err);

      setError(
        err.response?.data?.message ||
        "Unable to send your message."
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <section className="fan-chat">
      <h2>Fan Community Chat</h2>

      <p>Share your thoughts about the live match.</p>

      {loading && <p>Loading messages...</p>}

      {error && <p className="error">{error}</p>}

      <div className="fan-chat-messages">
        {!loading && messages.length === 0 && (
          <p>No messages yet. Start the conversation!</p>
        )}

        {messages.map((message) => (
          <article className="fan-chat-message" key={message.id}>
            <strong>{message.user?.name || "Fan"}</strong>
            <p>{message.text}</p>
          </article>
        ))}
      </div>

      <form onSubmit={sendMessage}>
        <input
          type="text"
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="Write a message..."
          maxLength={1000}
        />

        <button type="submit" disabled={sending}>
          {sending ? "Sending..." : "Send"}
        </button>
      </form>
    </section>
  );
}

export default FanChat;
