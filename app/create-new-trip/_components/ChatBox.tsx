"use client";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import axios from "axios";
import { Loader, Send } from "lucide-react";
import React, { useState } from "react";
import EmptyBoxState from "./EmptyBoxState";

type Message = {
  role: string;
  content: string;
};

function ChatBox() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [userInput, setUserInput] = useState<string>(""); // keep controlled [18]
  const [loading, setLoading] = useState(false);

  // Send handler accepts an optional override to avoid stale state when selecting presets [17]
  const onSend = async (override?: string) => {
    const text = (override ?? userInput).trim();
    if (!text) return;

    setLoading(true);

    const userMsg: Message = { role: "user", content: text };
    // Immediately reflect the user message in UI [17]
    setMessages((prev) => [...prev, userMsg]);

    try {
      // Snapshot of outgoing messages to avoid closure over stale state [17]
      const outgoing = [...messages, userMsg];

      console.log('Sending request to API:', { messages: outgoing });

      const result = await axios.post("/api/aimodel", {
        messages: outgoing,
      });

      console.log('API Response received:', result.data);

      const assistantText = String(result?.data?.resp ?? "");
      
      if (!assistantText || assistantText === 'No response generated') {
        throw new Error('Empty response from AI model');
      }

      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: assistantText },
      ]);
      setUserInput("");
    } catch (err: any) {
      console.error('Error in onSend:', err);
      // Gracefully surface server errors in the chat stream [16]
      const serverMsg =
        err?.response?.data?.resp ??
        err?.response?.data?.error ??
        err?.response?.data?.message ??
        err?.message ??
        "Internal Server Error";
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: String(serverMsg) },
      ]);
    } finally {
      setLoading(false); // ensure spinner stops even on failure [16]
    }
  };

  return (
    <div className="h-[85vh] flex flex-col">
      {messages.length === 0 && (
        // Pass selection directly to onSend to avoid setState-then-read issues [17]
        <EmptyBoxState onSelectOption={(v: string) => onSend(v)} />
      )}

      {/* Chat transcript */}
      <section className="flex-1 overflow-y-auto p-4">
        {messages.map((msg: Message, index) =>
          msg.role === "user" ? (
            <div className="flex justify-end mt-2" key={index}>
              <div className="max-w-lg text-white bg-primary px-4 py-2 rounded-lg">
                {msg.content}
              </div>
            </div>
          ) : (
            <div className="flex justify-start mt-2" key={index}>
              <div className="max-w-lg text-black bg-gray-100 px-4 py-2 rounded-lg">
                {msg.content}
              </div>
            </div>
          )
        )}
        {loading && (
          <div className="flex justify-start mt-2">
            <div className="max-w-lg text-black bg-gray-100 px-4 py-2 rounded-lg">
              <Loader className="animate-spin" />
            </div>
          </div>
        )}
      </section>

      {/* Input area */}
      <section>
        <div className="border rounded-2xl p-4 relative">
          <Textarea
            placeholder="Start typing here...."
            className="w-full h-28 bg-transparent border-none focus-visible:ring-0 shadow-none resize-none"
            onChange={(event) => setUserInput(event.target.value)}
            value={userInput}
            disabled={loading}
          />
          <Button
            size={"icon"}
            className="absolute bottom-6 right-6"
            onClick={() => onSend()}
            disabled={loading}
            aria-label="Send message"
          >
            <Send className="h-4 w-4" />
          </Button>
        </div>
      </section>
    </div>
  );
}

export default ChatBox;
