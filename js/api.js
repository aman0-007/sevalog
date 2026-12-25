// The only place that talks to the API. The login itself is a cookie that scripts
// cannot read; the browser storage only remembers who is signed in, to show the name.
const BASE_URL = (window.SEVALOG_CONFIG?.apiBaseUrl || 'https://sai9.tech/api').replace(/\/+$/, '');

// Earlier versions kept the login token here
localStorage.removeItem('samithi_token');

const ApiClient = {
    baseUrl: BASE_URL,
    signIns: 0,

    isSignedIn: () => Boolean(ApiClient.getUser()),

    getUser: () => {
        try {
            return JSON.parse(localStorage.getItem('samithi_user') || 'null');
        } catch {
            return null;
        }
    },

    setUser: (user) => {
        ApiClient.signIns += 1;
        localStorage.setItem('samithi_user', JSON.stringify(user));
    },

    dropSession: () => localStorage.removeItem('samithi_user'),

    // /frontend/ page prefix, also for the short URLs that server.js offers (/login, /admin.html).
    isProtectedPage: () => /\/(admin|volunteer)\//.test(window.location.pathname) && !/\/login(\.html)?$/.test(window.location.pathname),

    // Log out. Only the server can remove the cookie, so without it the user is still signed in.
    logout: async (redirectUrl = '/index.html') => {
        try {
            await ApiClient.request('/auth/logout', 'POST');
        } catch (error) {
            return Dialog.alert(`You are still signed in. ${error.message}`);
        }
        ApiClient.dropSession();
        window.location.href = redirectUrl;
    },

    // The session ended by itself: ask to sign in again and come back here.
    // Public pages just continue signed out.
    expireSession: () => {
        ApiClient.dropSession();
        if (ApiClient.isProtectedPage()) ApiClient.goToLogin();
    },

    goToLogin: () => {
        const { pathname, search } = window.location;
        window.location.replace(`/frontend/login.html?redirect=${encodeURIComponent(pathname + search)}`);
    },

    homePage: (role) => (role === 'admin' ? '/frontend/admin/admin.html' : '/frontend/volunteer/dashboard.html'),

    // Where to go after signing in. Only pages of this site that fit the role.
    landingPage: (role, redirect) => {
        const home = ApiClient.homePage(role);
        if (!redirect) return home;
        try {
            const url = new URL(redirect, `${window.location.origin}/frontend/login.html`);
            const area = role === 'admin' ? '/frontend/admin/' : '/frontend/volunteer/';
            if (url.origin === window.location.origin && url.pathname.startsWith(area)) return url.pathname + url.search;
        } catch { /* not a URL */ }
        return home;
    },

    // Refresh the stored user. Returns the stored one when the API is unreachable.
    validateSession: async () => {
        if (!ApiClient.isSignedIn()) return null;
        try {
            const { data } = await ApiClient.request('/auth/me');
            const user = { ...ApiClient.getUser(), ...data };
            localStorage.setItem('samithi_user', JSON.stringify(user));
            return user;
        } catch {
            return ApiClient.getUser();
        }
    },

    request: async (endpoint, method = 'GET', body = null, timeoutMs = 15000) => {
        const headers = body ? { 'Content-Type': 'application/json' } : {};
        const { signIns } = ApiClient;

        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), timeoutMs);
        try {
            const response = await fetch(BASE_URL + endpoint, {
                method, headers, credentials: 'include', signal: controller.signal, body: body ? JSON.stringify(body) : undefined,
            });
            const text = await response.text();
            let data = {};
            try {
                data = text ? JSON.parse(text) : {};
            } catch { /* a proxy error page, for example */ }

            if (!response.ok) {
                // Other 401s, such as a wrong password at login, do not end the session.
                if (response.status === 401 && String(data.code || '').startsWith('TOKEN_') && signIns === ApiClient.signIns) {
                    ApiClient.expireSession();
                }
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
