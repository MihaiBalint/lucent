"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { MessageBody } from "@/components/message-body";
import { decodeShare, type SharePayload } from "@/lib/share";

export default function SharePage() {
  const [payload, setPayload] = useState<SharePayload | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const decoded = decodeShare(window.location.hash);
    if (!decoded) setError("This share link is empty or damaged.");
    else setPayload(decoded);
  }, []);

  return (
    <main className="share-page">
      <div className="column">
        <p className="share-top">
          <span className="eyebrow">Shared from Lucent</span>
          <Link href="/">Open Lucent</Link>
        </p>
        <h1>{payload?.title || "Shared chat"}</h1>
        {error && <p className="message-error">{error}</p>}
        {payload?.messages.map((message, index) => (
          <article key={index} className={message.role === "user" ? "message message-user" : "message message-assistant"}>
            {message.role === "user" ? <div className="user-bubble">{message.content}</div> : <MessageBody content={message.content} />}
          </article>
        ))}
        <p>
          <Link href="/">Open Lucent</Link>
        </p>
      </div>
    </main>
  );
}
