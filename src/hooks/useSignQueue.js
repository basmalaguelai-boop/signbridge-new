import { useEffect, useState } from "react";

// Words waiting to be signed, and the one Nour is signing right now. The stage
// tile and the speech panel both read from it, so it lives above them.
export default function useSignQueue(incoming) {
  const [queue, setQueue] = useState([]);
  const [current, setCurrent] = useState("");

  const enqueue = (text) => {
    const words = (text || "").toUpperCase().split(/[^A-Z]+/).filter(Boolean);
    if (words.length > 0) setQueue((previous) => [...previous, ...words]);
  };

  useEffect(() => {
    if (current || queue.length === 0) return;
    setCurrent(queue[0]);
    setQueue((previous) => previous.slice(1));
  }, [current, queue]);

  // Speech the other person produced is signed here, on this side.
  useEffect(() => {
    if (!incoming?.text) return;
    const words = incoming.text.toUpperCase().split(/[^A-Z]+/).filter(Boolean);
    if (words.length > 0) setQueue((previous) => [...previous, ...words]);
  }, [incoming]);

  return { current, enqueue, finish: () => setCurrent("") };
}