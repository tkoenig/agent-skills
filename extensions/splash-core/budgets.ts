// Splash shares max_tokens between thinking and the visible answer.
// Its thinking_token_budget closes the thinking block at the budget.
export function applyReasoningBudget(payload: unknown, reserveTokens: number): unknown {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return payload;
  const body = payload as Record<string, unknown>;
  const maxTokens = Number(body.max_tokens);
  if (!Number.isSafeInteger(maxTokens) || maxTokens <= 1) return payload;
  const ceiling = maxTokens - Math.min(reserveTokens, Math.max(1, Math.floor(maxTokens / 4)));
  const requested = Number.isSafeInteger(body.thinking_token_budget) && Number(body.thinking_token_budget) >= 0
    ? Number(body.thinking_token_budget) : ceiling;
  return { ...body, thinking_token_budget: Math.min(requested, ceiling) };
}
