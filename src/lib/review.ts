import { isValidRange, type Token } from "./text.ts";
import type { Status } from "./types.ts";

// Offsets are UTF-16 indices in the unmodified submission, never a search for a quote.
export function pickedRange(tokens: Token[], first: number, last: number = first) {
  const a = tokens[Math.min(first, last)];
  const b = tokens[Math.max(first, last)];
  if (!a?.isWord || !b?.isWord) return null;
  return { start: a.start, end: b.end };
}

export function checkedQuote(body: string, start: string, end: string, expected: string) {
  if (!/^\d+$/.test(start) || !/^\d+$/.test(end)) return null;
  const bounds = { start: Number(start), end: Number(end) };
  if (!isValidRange(body, bounds)) return null;
  const quote = body.slice(bounds.start, bounds.end);
  return quote === expected ? { ...bounds, quote } : null;
}

type ReviewItem = {
  id: string; topic_id: string; quote: string; comment: string; student_fix: string;
  submissions: { status: Status };
};

export function topicCards(topicId: string, items: ReviewItem[]) {
  return items.filter(m => m.topic_id === topicId && m.submissions.status !== "submitted" && m.quote.trim())
    .map(m => ({
      id: m.id, quote: m.quote, hint: m.comment.trim(), fix: m.student_fix.trim(),
      accepted: m.submissions.status === "accepted",
    }));
}
