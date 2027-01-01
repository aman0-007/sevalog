// The only place that talks to the API. Only the numbers for organisers (/admin) need a login; the session is a
// cookie that scripts cannot read.
const BASE_URL = (window.SEVALOG_CONFIG?.apiBaseUrl || 'https://sai9.tech/api').replace(/\/+$/, '');

const ApiClient = {
    request: async (endpoint, method = 'GET', body = null, { timeoutMs = 15000, withSession = false } = {}) => {
        const headers = body ? { 'Content-Type': 'application/json' } : {};

        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), timeoutMs);
        try {
            const response = await fetch(BASE_URL + endpoint, {
                method, headers, signal: controller.signal, body: body ? JSON.stringify(body) : undefined,
                credentials: withSession ? 'include' : 'same-origin',
            });
            const text = await response.text();
            let data = {};
            try {
                data = text ? JSON.parse(text) : {};
            } catch { /* a proxy error page, for example */ }

            if (!response.ok) {
                const error = new Error(data.message || `The server could not handle this request (${response.status}).`);
                error.status = response.status;
                error.code = data.code;
                error.errors = data.errors;
                throw error;
            }
            return data;
        } catch (error) {
            if (error.name === 'AbortError') throw new Error('The server took too long to answer. Check your connection and try again.', { cause: error });
            if (error instanceof TypeError) throw new Error('Could not reach the server. Check your connection and try again.', { cause: error });
            throw error;
        } finally {
            clearTimeout(timer);
        }
    },
};
