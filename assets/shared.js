'use strict';
async function api(route, payload) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), route === 'pair' ? 8000 : 20000);
  const opts = {
    cache:'no-store', credentials:'same-origin', signal:controller.signal,
    headers:{'X-Portfolio-Request':'1', 'Accept':'application/json'}
  };
  if (payload !== undefined) {
    opts.method = 'POST';
    opts.headers['Content-Type'] = 'application/json';
    opts.body = JSON.stringify(payload);
  }
  let response, data;
  try {
    response = await fetch('/api/' + route, opts);
    if (!response.headers.get('content-type')?.includes('application/json')) {
      throw new Error('Unexpected response');
    }
    data = await response.json();
  } catch {
    if (controller.signal.aborted) {
      throw new Error(route === 'pair'
        ? 'The passcode check timed out. Please try again.'
        : 'The request timed out. Check your connection and try again.');
    }
    throw new Error('Couldn’t reach the server. Refresh the page and try again.');
  } finally {
    clearTimeout(timeout);
  }
  if (!response.ok) {
    const err = new Error(data.error || 'Something went wrong. Please try again.');
    err.status = response.status;
    throw err;
  }
  return data;
}
