import { CAMELRUN_BASE_URL, camelRunConfigured, camelRunModel, verifyCamelRun } from '../lib/camelRun.js';
import { json, originAllowed } from '../lib/httpJson.js';

/**
 * GET /api/camel-run reports whether camelRun is configured.
 * POST /api/camel-run creates a cloud environment, agent and session, sends one message,
 * then tests a follow-up in the same session. The key stays on the server.
 */
export default async function handler(req, res) {
  if (req.method === 'GET') {
    const configured = camelRunConfigured();
    json(res, 200, {
      ok: configured,
      configured,
      baseURL: CAMELRUN_BASE_URL,
      model: camelRunModel(),
      ...(configured ? {} : { hint: 'Set CAMELRUN_API_KEY on the server - see README.' }),
    });
    return;
  }
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    json(res, 405, { error: 'Use GET or POST.' });
    return;
  }
  if (!originAllowed(req)) {
    json(res, 403, { error: 'Origin not allowed.' });
    return;
  }
  if (!camelRunConfigured()) {
    json(res, 503, { error: 'camelRun is not configured: set CAMELRUN_API_KEY in .env or the deployment environment.' });
    return;
  }
  try {
    const result = await verifyCamelRun();
    json(res, 200, result);
  } catch (e) {
    json(res, 502, { ok: false, error: e?.message || 'camelRun verification failed.' });
  }
}