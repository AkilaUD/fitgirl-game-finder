// camelRun serves the Claude Managed Agents API (beta managed-agents-2026-04-01) under /anthropic.
// The official Anthropic SDK talks to it by changing only the base URL and the key.
// The SDK appends /v1 itself, so CAMELRUN_BASE_URL must not end with /v1.
// Docs: https://github.com/qaml-ai/run/blob/main/v2/docs/compat/anthropic-managed-agents.md
//
// CAMELRUN_API_KEY is a server-only camelRun tenant key (cr_live_...). It is read from the
// environment and never sent to the browser.

import Anthropic from '@anthropic-ai/sdk';

export const CAMELRUN_BASE_URL = 'https://run.camelai.com/anthropic';

const DEFAULT_MODEL = 'azure/gpt-6-luna'; // covered by the camelRun starter credit
const DEFAULT_TURN_TIMEOUT_MS = 120 * 1000;
const MAX_TURN_TIMEOUT_MS = 240 * 1000;

export function camelRunConfigured() {
  return Boolean(process.env.CAMELRUN_API_KEY);
}

// Starter-credit accounts must use azure/gpt-6-luna. With added balance or a BYOK key,
// set CAMELRUN_MODEL=claude-sonnet-5-5 (or any camelRun model id).
export function camelRunModel() {
  return process.env.CAMELRUN_MODEL || DEFAULT_MODEL;
}

export function camelRunTurnTimeoutMs() {
  const n = Number(process.env.CAMELRUN_TURN_TIMEOUT_MS);
  return Number.isFinite(n) && n > 0 ? Math.min(n, MAX_TURN_TIMEOUT_MS) : DEFAULT_TURN_TIMEOUT_MS;
}

export function createCamelRunClient() {
  const apiKey = process.env.CAMELRUN_API_KEY;
  if (!apiKey) throw new Error('CAMELRUN_API_KEY is not set on the server.');
  return new Anthropic({ baseURL: CAMELRUN_BASE_URL, apiKey });
}

/** One cloud environment, one agent and one session - the camelRun Managed Agents setup. */
export async function createAgentSession(client, { name = 'Game Finder' } = {}) {
  const environment = await client.beta.environments.create({ name, config: { type: 'cloud' } });
  const agent = await client.beta.agents.create({
    name,
    model: camelRunModel(),
    tools: [{ type: 'agent_toolset_20260401' }],
  });
  const session = await client.beta.sessions.create({ agent: agent.id, environment_id: environment.id });
  return { environment, agent, session };
}

function stopReasonType(stopReason) {
  if (!stopReason) return null;
  return typeof stopReason === 'string' ? stopReason : stopReason.type || null;
}

function messageText(content) {
  return (content || [])
    .filter((block) => block.type === 'text')
    .map((block) => block.text)
    .join('')
    .trim();
}

/**
 * Send one user.message and wait for the turn to end.
 * Requires an agent.message reply and session.status_idle with stop_reason end_turn,
 * with no session.error and no session termination.
 */
export async function sendTurn(client, sessionId, text, { timeoutMs = camelRunTurnTimeoutMs() } = {}) {
  const stream = await client.beta.sessions.events.stream(sessionId, { event_deltas: ['agent.message'] });
  let timer;
  let timedOut = false;
  timer = setTimeout(() => {
    timedOut = true;
    stream.controller.abort();
  }, timeoutMs);
  if (timer.unref) timer.unref();

  const replies = [];
  let stopReason = null;
  let idle = false;
  let sessionError = null;
  let terminated = false;

  try {
    await client.beta.sessions.events.send(sessionId, {
      events: [{ type: 'user.message', content: [{ type: 'text', text }] }],
    });

    for await (const ev of stream) {
      if (ev.type === 'agent.message') {
        const reply = messageText(ev.content);
        if (reply) replies.push(reply);
      } else if (ev.type === 'session.error') {
        sessionError = ev.error || { type: 'unknown_error' };
        break;
      } else if (ev.type === 'session.status_terminated') {
        terminated = true;
        break;
      } else if (ev.type === 'session.status_idle') {
        stopReason = stopReasonType(ev.stop_reason);
        idle = true;
        break;
      }
    }
  } catch (e) {
    if (!timedOut) throw e;
  } finally {
    clearTimeout(timer);
    stream.controller.abort();
  }

  if (timedOut) throw new Error(`camelRun turn timed out after ${timeoutMs} ms.`);
  if (sessionError) {
    const detail = sessionError.message ? ` (${sessionError.message})` : '';
    throw new Error(`camelRun session error: ${sessionError.type || 'unknown_error'}${detail}.`);
  }
  if (terminated) throw new Error('camelRun session terminated before the turn went idle.');
  if (!idle) throw new Error('camelRun stream ended before session.status_idle.');
  if (stopReason !== 'end_turn') {
    throw new Error(`camelRun turn ended with stop_reason ${stopReason || 'unknown'}, not end_turn.`);
  }
  if (!replies.length) throw new Error('camelRun turn produced no agent.message reply.');
  return { reply: replies.join('\n\n'), stopReason };
}

const FIRST_PROMPT = 'Remember this code for later: OAK-4173. Reply with just: OK';
const FOLLOW_UP_PROMPT = 'What was the code I asked you to remember? Reply with just the code.';

/**
 * End-to-end check: create the cloud environment, agent and session, send one message,
 * then send a follow-up in the same session and require a reply that kept the context.
 */
export async function verifyCamelRun() {
  const client = createCamelRunClient();
  const name = `game-finder-verify-${Date.now()}`;
  const { environment, agent, session } = await createAgentSession(client, { name });

  const first = await sendTurn(client, session.id, FIRST_PROMPT);
  const followUp = await sendTurn(client, session.id, FOLLOW_UP_PROMPT);

  if (!/oak[\s-]?4173/i.test(followUp.reply)) {
    throw new Error(`camelRun follow-up did not keep the session context. Reply: ${followUp.reply.slice(0, 200)}`);
  }

  return {
    ok: true,
    baseURL: CAMELRUN_BASE_URL,
    model: camelRunModel(),
    environmentId: environment.id,
    agentId: agent.id,
    sessionId: session.id,
    camelrunAgentKey: session.camelrun_agent_key || null,
    turns: [
      { prompt: FIRST_PROMPT, reply: first.reply, stopReason: first.stopReason },
      { prompt: FOLLOW_UP_PROMPT, reply: followUp.reply, stopReason: followUp.stopReason },
    ],
    followUpInSession: true,
    contextKept: true,
  };
}