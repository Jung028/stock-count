/** The Anthropic API key: ANTHROPIC_API_KEY, or CLAUDE_API_KEY_30_DAYS from .env. Throws when neither is set. */
export function anthropicApiKey(env: Record<string, string | undefined> = process.env): string {
  const key = env.ANTHROPIC_API_KEY?.trim() || env.CLAUDE_API_KEY_30_DAYS?.trim();
  if (!key) throw new Error("ANTHROPIC_API_KEY is not set");
  return key;
}
