const BASE_URL = (process.env.REACT_APP_API_URL || '').replace(/\/$/, '');
let csrfToken = null;
let csrfPending = null;

class ApiError extends Error {
  constructor(message, status, dados) { super(message); this.name = 'ApiError'; this.status = status; this.dados = dados; }
}

async function decode(response) {
  const text = await response.text();
  let data = null;
  if (text) { try { data = JSON.parse(text); } catch { if (response.ok) throw new ApiError('Resposta inválida. Confira se a API Kasaleve está rodando.', response.status, null); } }
  if (!response.ok) {
    const fields = data?.errors ? Object.values(data.errors).flat().join(' ') : null;
    throw new ApiError(fields || data?.message || data?.title || (response.status === 401 ? 'Faça login para continuar.' : response.status === 404 ? 'Rota da API indisponível. Confira se o site está conectado à API Kasaleve.' : 'Não foi possível concluir a operação.'), response.status, data);
  }
  return data;
}

async function csrf() {
  if (csrfToken) return csrfToken;
  if (!csrfPending) {
    csrfPending = fetch(`${BASE_URL}/api/auth/csrf`, { credentials: 'include', cache: 'no-store', headers: { Accept: 'application/json' } })
      .then(decode).then(data => { csrfToken = data.requestToken; return csrfToken; }).finally(() => { csrfPending = null; });
  }
  return csrfPending;
}

async function request(path, options = {}) {
  const method = options.method || 'GET';
  const mutates = !['GET', 'HEAD', 'OPTIONS'].includes(method);
  const headers = { Accept: 'application/json', ...options.headers };
  if (typeof options.body === 'string') headers['Content-Type'] = 'application/json';
  if (mutates) headers['X-CSRF-TOKEN'] = await csrf();
  const response = await fetch(`${BASE_URL}${path}`, { ...options, method, headers, credentials: 'include', cache: 'no-store' });
  try {
    return await decode(response);
  } catch (error) {
    if (error.dados?.code === 'csrf_invalid') csrfToken = null;
    if (error.status === 401 && path !== '/api/auth/login' && typeof window !== 'undefined') window.dispatchEvent(new Event('kasaleve:unauthorized'));
    throw error;
  } finally {
    // CSRF tokens are identity-bound. Never retry a mutation automatically.
    if (['/api/auth/login', '/api/auth/logout', '/api/auth/senha'].includes(path) || response.status === 401) csrfToken = null;
  }
}

export const api = {
  get: path => request(path),
  post: (path, body) => request(path, { method: 'POST', body: body === undefined ? undefined : JSON.stringify(body) }),
  postForm: (path, form) => request(path, { method: 'POST', body: form }),
  putForm: (path, form) => request(path, { method: 'PUT', body: form }),
  put: (path, body) => request(path, { method: 'PUT', body: JSON.stringify(body) }),
  patch: (path, body) => request(path, { method: 'PATCH', body: JSON.stringify(body) }),
  delete: path => request(path, { method: 'DELETE' }),
  async listAll(path) {
    const rows = [];
    for (let pagina = 1; ; pagina++) {
      const batch = await request(`${path}${path.includes('?') ? '&' : '?'}pagina=${pagina}&tamanho=500`);
      rows.push(...batch);
      if (batch.length < 500) return rows;
    }
  }
};
export const imagemProdutoUrl = img => img?.startsWith('/api/produtos/imagens/') ? `${BASE_URL}${img}` : img;
export { ApiError };
