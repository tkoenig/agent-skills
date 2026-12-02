import { test } from "node:test";
import assert from "node:assert/strict";
import { applyReasoningBudget } from "../budgets.ts";

test("thinking keeps answer space and does not mutate the payload", () => {
  const input = { max_tokens: 32768, reasoning_effort: "high", messages: [] };
  assert.deepEqual(applyReasoningBudget(input, 8192), { ...input, thinking_token_budget: 24576 });
  assert.equal("thinking_token_budget" in input, false);
});
test("small output caps scale the reserve; explicit budgets are bounded", () => {
  assert.equal((applyReasoningBudget({ max_tokens: 256 }, 8192) as any).thinking_token_budget, 192);
  assert.equal((applyReasoningBudget({ max_tokens: 32768, thinking_token_budget: 100 }, 8192) as any).thinking_token_budget, 100);
  assert.equal((applyReasoningBudget({ max_tokens: 32768, thinking_token_budget: 99999 }, 8192) as any).thinking_token_budget, 24576);
});
