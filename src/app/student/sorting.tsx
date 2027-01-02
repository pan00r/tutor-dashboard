import { useId, useState } from "react";
import { RATING_LABELS, type Rating, type Topic } from "../../shared/schemas";

/** What a screen reader hears about the cards on Start and Themen: what they are, how keys 1 to 3 sort them, and where they went. */
export function useSorting() {
  const keysId = useId();
  const [said, setSaid] = useState({ text: "", count: 0 });
  const say = (text: string) => setSaid((old) => ({ text, count: old.count + 1 }));
  return {
    // "application" makes screen readers pass the digits on instead of using them to jump between headings.
    card: (label: string) => ({ tabIndex: 0, role: "application", "aria-roledescription": "Karte", "aria-label": label, "aria-describedby": keysId }),
    keysHint: <p id={keysId} hidden>Drück 1 für wackelig, 2 für okay oder 3 für sitzt.</p>,
    sayMoved: (topic: Topic, rating: Rating) => say(`${topic.title} liegt jetzt bei ${RATING_LABELS[rating]}.`),
    sayReturned: (topic: Topic) => say(`${topic.title} wurde nicht gespeichert und liegt wieder am alten Platz.`),
    // A new element each time, so the same sentence is read out again.
    said: <p key={said.count}>{said.text}</p>,
  };
}
