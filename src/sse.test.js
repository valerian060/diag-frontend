import test from 'node:test';
import assert from 'node:assert/strict';
import { parseSseBlock, readErrorMessage, readSseStream } from './sse.js';

function streamFromChunks(chunks) {
  const encoder = new TextEncoder();
  return new ReadableStream({
    start(controller) {
      for (const chunk of chunks) {
        controller.enqueue(encoder.encode(chunk));
      }
      controller.close();
    },
  });
}

test('parseSseBlock parses standard data lines and ignores comments or [DONE]', () => {
  assert.deepEqual(parseSseBlock('data: {"type":"token","content":"hi"}'), {
    type: 'token',
    content: 'hi',
  });
  assert.equal(parseSseBlock(': keep-alive'), null);
  assert.equal(parseSseBlock('data: [DONE]'), null);
  assert.equal(parseSseBlock('event: ping\ndata:'), null);
});

test('readSseStream buffers events split across arbitrary chunk boundaries', async () => {
  const stream = streamFromChunks([
    'data: {"type":"tok',
    'en","content":"Hello"}\n',
    '\ndata: {"type":"token","content":" world"}\r\n\r\n',
    'data: {"type":"token","content":"!"}',
  ]);

  const events = [];
  await readSseStream(stream, (event) => events.push(event));

  assert.deepEqual(events, [
    { type: 'token', content: 'Hello' },
    { type: 'token', content: ' world' },
    { type: 'token', content: '!' },
  ]);
});

test('readErrorMessage extracts JSON detail, plain text, or status fallback', async () => {
  const jsonResponse = new Response(JSON.stringify({ detail: 'Image could not be decoded.' }), {
    status: 422,
    statusText: 'Unprocessable Entity',
  });
  assert.equal(await readErrorMessage(jsonResponse), 'Image could not be decoded.');

  const textResponse = new Response('Backend unavailable', {
    status: 502,
    statusText: 'Bad Gateway',
  });
  assert.equal(await readErrorMessage(textResponse), 'Backend unavailable');

  const emptyResponse = new Response('', {
    status: 500,
    statusText: 'Internal Server Error',
  });
  assert.equal(await readErrorMessage(emptyResponse), 'Request failed (500 Internal Server Error).');
});
