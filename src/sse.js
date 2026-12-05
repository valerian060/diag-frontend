/**
 * Parse a single SSE event block into a JSON payload, or return null if the block
 * has no data payload (e.g. comments, keep-alives, or `[DONE]`).
 */
export function parseSseBlock(block) {
  const dataLines = [];

  for (const line of block.split('\n')) {
    if (!line.startsWith('data:')) continue;
    dataLines.push(line.slice(5).replace(/^ /, ''));
  }

  if (dataLines.length === 0) return null;

  const payload = dataLines.join('\n').trim();
  if (!payload || payload === '[DONE]') return null;

  try {
    return JSON.parse(payload);
  } catch (error) {
    console.warn('Skipping malformed SSE payload:', payload, error);
    return null;
  }
}

/**
 * Read a `ReadableStream<Uint8Array>` of Server-Sent Events, buffering across
 * arbitrary chunk boundaries and invoking `onEvent` for each parsed JSON event.
 */
export async function readSseStream(body, onEvent) {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) {
        buffer += decoder.decode();
        const trailing = buffer.replace(/\r\n/g, '\n').trim();
        if (trailing) {
          for (const block of trailing.split('\n\n')) {
            const event = parseSseBlock(block);
            if (event) onEvent(event);
          }
        }
        break;
      }

      buffer += decoder.decode(value, { stream: true });
      const normalized = buffer.replace(/\r\n/g, '\n');
      const blocks = normalized.split('\n\n');
      buffer = blocks.pop() ?? '';

      for (const block of blocks) {
        if (!block.trim()) continue;
        const event = parseSseBlock(block);
        if (event) onEvent(event);
      }
    }
  } finally {
    reader.releaseLock();
  }
}

/**
 * Extract a human-readable error message from a failed HTTP response.
 */
export async function readErrorMessage(response) {
  const fallback = `Request failed (${response.status}${response.statusText ? ` ${response.statusText}` : ''}).`;

  try {
    const text = (await response.text()).trim();
    if (!text) return fallback;

    try {
      const data = JSON.parse(text);
      const detail = data?.detail ?? data?.message ?? data?.error;
      if (typeof detail === 'string' && detail.trim()) {
        return detail.trim();
      }
    } catch {
      // Response body is plain text rather than JSON.
    }

    return text;
  } catch {
    return fallback;
  }
}
