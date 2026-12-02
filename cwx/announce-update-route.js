// Route addition for the cwx-alerts Cloudflare Worker: POST /announce-update
//
// Purpose: after the apps-hub publish step puts a new release in updates.json, it calls this
// endpoint once and every subscribed phone is told instantly. Sends ONE FCM data message to the
// FIXED topic "updates-betahunter" with a fixed payload shape; the caller cannot choose the topic
// or add fields. Authenticated with the worker's existing X-Cron-Key check (same as /poll and
// /self-test). Uses only helpers already defined in worker.mjs (isCronAuthed, getFcmAccessToken,
// PROJECT, isoNow, jsonResp). Adds no secrets, no bindings, and touches no alert code path.
//
// Insert inside the default export's fetch(request, env, ctx) handler, immediately BEFORE the
// final line:    return jsonResp({ error: 'not found' }, 404);

    // Protected update announcement for the apps hub: after the publish step puts a new release in
    // updates.json, it calls this once and every subscribed phone is told instantly. Sends ONE FCM
    // data message to the FIXED topic "updates-betahunter" with a fixed payload shape; the caller
    // cannot choose the topic or add fields. Same X-Cron-Key auth as /poll and /self-test.
    // Touches no alert code path: no change to /poll, runPoll, sendFcmPush, topics or KV state.
    if (request.method === 'POST' && path === '/announce-update') {
      if (!isCronAuthed(request)) {
        return jsonResp({ error: 'unauthorized' }, 401);
      }
      try {
        const raw = (await request.text()).slice(0, 1000);
        const body = JSON.parse(raw || '{}');
        const vc = Number.parseInt(String(body.versionCode), 10);
        const name = String(body.versionName || '').trim().slice(0, 40);
        if (!Number.isInteger(vc) || vc <= 0 || !name) {
          return jsonResp({ error: 'bad request: need integer versionCode and versionName' }, 400);
        }
        const { token } = await getFcmAccessToken(env, false);
        const msg = {
          message: {
            topic: 'updates-betahunter',
            data: { type: 'update', versionCode: String(vc), versionName: name },
            android: { priority: 'high' },
          },
        };
        const resp = await fetch(`https://fcm.googleapis.com/v1/projects/${PROJECT}/messages:send`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify(msg),
        });
        const text = (await resp.text()).slice(0, 180);
        return jsonResp({ ok: resp.ok, fcm_status: resp.status, fcm_body: resp.ok ? undefined : text, now_utc: isoNow() }, resp.ok ? 200 : 502);
      } catch (e) {
        return jsonResp({ ok: false, error: String(e).slice(0, 200) }, 500);
      }
    }
