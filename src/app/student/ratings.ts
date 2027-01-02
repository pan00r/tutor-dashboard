import { useRef, useState } from "react";
import { toast } from "sonner";
import type { Rating, StudentHome, Topic } from "../../shared/schemas";
import { api, messageOf } from "../ui/api";

/**
 * The student's own ratings. A card moves at once and is saved behind it. Saves run one after another,
 * so quick changes to the same card arrive in the order they were made.
 */
export function useRatings(home: StudentHome, reload: () => Promise<void>) {
  const [moved, setMoved] = useState<Record<string, Rating>>({});
  const [asked, setAsked] = useState<ReadonlySet<string>>(new Set());
  const saves = useRef({ chain: Promise.resolve(), waiting: 0 });
  const get = (t: Topic) => moved[t.id] ?? t.studentRating;

  /** `onFail` runs right before a card that could not be saved goes back. */
  function rate(topic: Topic, rating: Rating, onFail?: () => void) {
    const before = get(topic);
    setAsked((old) => new Set(old).add(topic.id));
    if (before === rating && topic.studentRating === rating) return;
    setMoved((old) => ({ ...old, [topic.id]: rating }));
    const s = saves.current;
    s.waiting++;
    s.chain = s.chain.then(async () => {
      try {
        await api("PATCH", `/student/topics/${topic.id}/rating`, { rating });
        if (before !== null && rating > before) toast.success("Schön, dass es besser klappt.", { id: "rating", duration: 2500 });
      } catch (error) {
        toast.error(messageOf(error), { id: "rating" });
        onFail?.();
        // Without the local move the card falls back to what the server knows.
        setMoved((old) => Object.fromEntries(Object.entries(old).filter(([id]) => id !== topic.id)));
        setAsked((old) => new Set([...old].filter((id) => id !== topic.id)));
      }
      if (--s.waiting === 0) await reload();
    });
  }

  /** Cards still to ask about in this visit: new ones first, then the shakiest. */
  const queue = home.topics.filter((t) => !asked.has(t.id) && get(t) !== 3).sort((a, b) => (get(a) ?? 0) - (get(b) ?? 0));
  return { get, rate, queue, askedCount: asked.size };
}
export type Ratings = ReturnType<typeof useRatings>;
