/**
 * AI mission debrief via OpenRouter (Claude Haiku 4.5).
 * If OPENROUTER_API_KEY is unset, returns null and the frontend
 * uses its own local one-liners — so this is always optional.
 */
const KEY = process.env.OPENROUTER_API_KEY;
const MODEL = 'anthropic/claude-haiku-4.5';

export const hasAI = Boolean(KEY);

function layerName(altitudeM: number): string {
  const km = altitudeM / 1000;
  if (km >= 100) return 'space, past the Kármán line';
  if (km >= 85) return 'the thermosphere';
  if (km >= 50) return 'the mesosphere';
  if (km >= 12) return 'the stratosphere';
  return 'the troposphere';
}

export async function debriefLine(altitudeM: number, score: number): Promise<string | null> {
  if (!KEY) return null;

  const km = (altitudeM / 1000).toFixed(1);
  const where = layerName(altitudeM);

  const system =
    'You are flight control for SKYBREAK, a vertical-ascent arcade shooter where pilots climb from the ground into space. ' +
    'Write ONE punchy mission-debrief line for the pilot after their run. ' +
    'Max 14 words. Dry, cool, a little cocky — like a control tower with attitude. ' +
    'No emojis, no hashtags, no quotation marks. Reference how high they got.';

  const user = `Pilot reached ${km} km (${where}) with a score of ${score}. Give the debrief line.`;

  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 6000);

    const r = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${KEY}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': 'https://playskybreak.xyz',
        'X-Title': 'SKYBREAK'
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 40,
        temperature: 0.9,
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user }
        ]
      }),
      signal: ctrl.signal
    });

    clearTimeout(timer);
    if (!r.ok) return null;

    const j: any = await r.json();
    const line = j?.choices?.[0]?.message?.content?.trim();
    if (!line) return null;

    // strip stray wrapping quotes, clamp length
    return line.replace(/^["'\s]+|["'\s]+$/g, '').slice(0, 120);
  } catch {
    return null;
  }
}
