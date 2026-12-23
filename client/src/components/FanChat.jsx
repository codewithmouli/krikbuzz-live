
import { useCallback, useEffect, useState } from "react";
import api from "../services/api";

function FanChat({ matchId, latestChatMessage }) {
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  // Merge messages without duplicates.
  const mergeMessages = useCallback((previousMessages, newMessages) => {
    const messageMap = new Map();

    previousMessages.forEach((message) => {
      if (message?.id) {
        messageMap.set(message.id, message);
      }
    });

    newMessages.forEach((message) => {
      if (message?.id) {
        messageMap.set(message.id, message);
      }
    });

    return Array.from(messageMap.values()).sort((a, b) => {
      return new Date(a.createdAt || 0) - new Date(b.createdAt || 0);
    });
  }, []);

  // Add a message without removing messages already received.
  const addMessage = useCallback((newMessage) => {
    if (!newMessage?.id) return;

    setMessages((previousMessages) =>
      mergeMessages(previousMessages, [newMessage])
    );
  }, [mergeMessages]);

  // Load previously approved messages.
  const fetchMessages = useCallback(async () => {
    try {
      const response = await api.get(`/matches/${matchId}/chat`);

      const historyMessages = response.data.messages || [];

      // Merge instead of replacing: WebSocket messages may
      // have arrived while this request was still running.
      setMessages((previousMessages) =>
        mergeMessages(previousMessages, historyMessages)
      );

      setError("");
    } catch (err) {
      console.error("Chat loading error:", err);
      setError("Unable to load chat messages.");
    } finally {
      setLoading(false);
    }
  }, [matchId, mergeMessages]);

  // Reset and load messages when the selected match changes.
  useEffect(() => {
    if (!matchId) {
      setMessages([]);
      setLoading(false);
      return;
    }

    let active = true;

    setMessages([]);
    setLoading(true);
    setError("");

    const load = async () => {
      try {
        const response = await api.get(`/matches/${matchId}/chat`);

        if (!active) return;

        const historyMessages = response.data.messages || [];

        setMessages((previousMessages) =>
          mergeMessages(previousMessages, historyMessages)
        );
      } catch (err) {
        if (!active) return;

        console.error("Chat loading error:", err);
        setError("Unable to load chat messages.");
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    load();

    return () => {
      active = false;
    };
  }, [matchId, mergeMessages]);

  // Add messages received through WebSocket.
  useEffect(() => {
    if (latestChatMessage?.matchId === matchId) {
      addMessage(latestChatMessage);
    }
  }, [latestChatMessage, matchId, addMessage]);

  // Send a new chat message.
  const sendMessage = async (event) => {
    event.preventDefault();

    const trimmedText = text.trim();

    if (!trimmedText) {
      setError("Please enter a message.");
      return;
    }

    if (sending) return;

    try {
      setSending(true);
      setError("");

      const response = await api.post(`/matches/${matchId}/chat`, {
        text: trimmedText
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

      {error && <p className="error" role="alert">{error}</p>}

      <div
        className="fan-chat-messages"
        aria-live="polite"
        aria-label="Fan chat messages"
      >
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
          aria-label="Write a chat message"
          maxLength={1000}
          disabled={sending}
        />

        <button type="submit" disabled={sending || !text.trim()}>
          {sending ? "Sending..." : "Send"}
        </button>
      </form>
    </section>
  );
}

export default FanChat;