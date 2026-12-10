const API_ROOT = 'api';

export class ApiError extends Error {
  constructor(message, { status = 0, code = 'error', details = {} } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function buildUrl(path, params) {
  const url = new URL(`${API_ROOT}/${path}`, window.location.href);

  if (params && typeof params === 'object') {
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        url.searchParams.set(key, String(value));
      }
    });
  }

  return url;
}

async function request(path, { method = 'GET', body, params } = {}) {
  const options = {
    method,
    headers: { Accept: 'application/json' },
    credentials: 'same-origin',
  };

  if (body !== undefined) {
    options.headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(body);
  }

  let response;
  try {
    response = await fetch(buildUrl(path, params), options);
  } catch {
    throw new ApiError('Cannot reach the API. Make sure the PHP server is running.', {
      status: 0,
      code: 'network_error',
    });
  }

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    throw new ApiError(`The server returned an unreadable response (${response.status}).`, {
      status: response.status,
      code: 'invalid_response',
    });
  }

  if (!response.ok || payload?.success === false) {
    const error = payload?.error ?? {};

    if (response.status === 401 && !path.startsWith('auth.php')) {
      window.dispatchEvent(new CustomEvent('hms:unauthorized'));
    }

    throw new ApiError(error.message || `Request failed (${response.status}).`, {
      status: response.status,
      code: error.code || 'request_failed',
      details: error.details || {},
    });
  }

  return payload?.data ?? null;
}

export const api = {
  get(path, params) {
    return request(path, { params });
  },
  post(path, body) {
    return request(path, { method: 'POST', body });
  },
  put(path, body) {
    return request(path, { method: 'PUT', body });
  },
  del(path) {
    return request(path, { method: 'DELETE' });
  },
  health() {
    return request('health.php');
  },
};
