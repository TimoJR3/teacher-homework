import { test } from "node:test";
import assert from "node:assert/strict";
import { tokenize, segment } from "./text.ts";
import { pickedRange, checkedQuote, topicCards } from "./review.ts";

test("a repeated word keeps the selected occurrence from annotation through rendering", () => {
  const body = "I like apples. She like pears.";
  const tokens = tokenize(body);
  const i = tokens.findLastIndex(t => t.text === "like");
  const picked = pickedRange(tokens, i)!;
  assert.deepEqual(picked, { start: 19, end: 23 });
  const saved = checkedQuote(body, String(picked.start), String(picked.end), "like")!;
  assert.deepEqual(segment(body, [saved]).map(t => [t.kind,t.text]),
    [["text","I like apples. She "], ["mark","like"], ["text"," pears."]]);
  assert.deepEqual(pickedRange(tokens, i, i-2), { start: 15, end: 23 });
  assert.equal(pickedRange(tokens, i-1), null);
});

test("UTF-16, newlines and stale/invalid bounds", () => {
  const body = "🍐\nlike like";
  assert.equal(pickedRange(tokenize(body), 4)?.start, 8);
  assert.equal(checkedQuote(body, "8", "12", "like")?.quote, "like");
  for (const [a,b] of [["","4"],["-1","2"],["8","13"],["8","8"],["2","3"],["8.1","12"]])
    assert.equal(checkedQuote(body, a, b, "like"), null);
  assert.equal(checkedQuote(body, "8","12","likes"), null);
});

test("revision uses only visible mistakes on the requested topic", () => {
  const m = { id:"a", topic_id:"present", quote:"like", comment:"3rd person", student_fix:"likes",
    submissions:{status:"accepted" as const} };
  const rows = [m, {...m, id:"b", topic_id:"past", quote:"goed", student_fix:"went"},
    {...m, id:"c", submissions:{status:"submitted" as const}}];
  assert.deepEqual(topicCards("present", rows), [{id:"a",quote:"like",hint:"3rd person",fix:"likes",accepted:true}]);
  assert.deepEqual(topicCards("unknown",rows), []);
  assert.deepEqual(topicCards("present",[]), []);
  assert.equal(topicCards("present",[{...m,submissions:{status:"returned"}}])[0].accepted,false);
});
