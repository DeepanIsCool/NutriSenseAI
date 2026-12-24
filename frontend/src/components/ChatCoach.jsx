/** The coach: questions go to Gemini with the names of the last five meals. */
import React, { useEffect, useRef, useState } from "react";
import useCall from "../hooks/useCall";
import { chatWithCoach } from "../utils/api";
import ErrorLine from "./ErrorLine";

/** Fixed in this version: there is no profile page to set them on. */
const GOAL = "maintain weight";
const RESTRICTIONS = "none";

export default function ChatCoach() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [unanswered, setUnanswered] = useState(null);
  const endRef = useRef(null);
  const { run, loading, error } = useCall(chatWithCoach);

  useEffect(() => {
    if (messages.length) endRef.current?.scrollIntoView({ block: "nearest" });
  }, [messages, loading]);

  const ask = async (question) => {
    setUnanswered(null);
    const reply = await run(question, GOAL, RESTRICTIONS);
    if (reply) setMessages((all) => [...all, { from: "coach", text: reply.reply, meals: reply.recent_meals_used }]);
    else setUnanswered(question);
  };

  const send = (event) => {
    event?.preventDefault();
    const question = input.trim();
    if (!question || loading) return;
    setMessages((all) => [...all, { from: "you", text: question }]);
    setInput("");
    ask(question);
  };

  return (
    <div className="coach">
      <h1 tabIndex={-1}>Coach</h1>
      <p>The answer takes your last five meals into account. The goal is set to maintain weight, with no restrictions.</p>
      <div role="log" aria-label="Conversation with the coach" className="chat">
        {messages.map((message, i) => (
          <div key={i} className={`said said-${message.from}`}>
            <span className="sr-only">{message.from === "you" ? "You: " : "Coach: "}</span>
            <p>{message.text}</p>
            {message.from === "coach" && (
              <small>
                {message.meals === 0
                  ? "No meals to go by yet"
                  : `Based on ${message.meals === 1 ? "your last meal" : `your last ${message.meals} meals`}`}
              </small>
            )}
          </div>
        ))}
        {loading && <p className="wait">Waiting for the answer…</p>}
        <div ref={endRef} />
      </div>
      <ErrorLine error={error} onRetry={unanswered ? () => ask(unanswered) : undefined} />
      <form onSubmit={send}>
        <label>
          Your question
          <textarea
            rows={3}
            value={input}
            maxLength={500}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) send(e);
            }}
          />
        </label>
        <button type="submit" className="main-action" disabled={loading || !input.trim()}>
          Ask
        </button>
      </form>
    </div>
  );
}
