// Runs first on the start page: long links that the web server answered with index.html,
// and signed-in users, go to their own page.
(function() {
    const path = window.location.pathname;
    const href = window.location.href;

    // Handle clean URL reset-password paths (e.g. when Nginx falls back to index.html)
    if (path.includes('/reset-password') || path.includes('/reset_password')) {
        const uuidMatch = href.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i);
        const jwtMatch = href.match(/eyJ[a-zA-Z0-9_-]+\.eyJ[a-zA-Z0-9_-]+\.[a-zA-Z0-9_.-]+/);
        let target = '/frontend/reset-password.html';
        const parts = [];
        if (uuidMatch) parts.push('userId=' + encodeURIComponent(uuidMatch[0]));
        if (jwtMatch) parts.push('token=' + encodeURIComponent(jwtMatch[0]));
        if (parts.length > 0) {
            target += '?' + parts.join('&');
        } else if (window.location.search) {
            target += window.location.search;
        }
        if (window.location.hash) target += window.location.hash;
        window.location.replace(target);
        return;
    }

    if (path.includes('/forgot-password') || path.includes('/forgot_password')) {
        window.location.replace('/frontend/forgot-password.html' + (window.location.search || ''));
        return;
    }

    if (path.includes('/verify-email')) {
        window.location.replace('/frontend/verify-email.html' + window.location.hash);
        return;
    }

    if (path.includes('/verify')) {
        window.location.replace('/frontend/verify.html' + (window.location.search || ''));
        return;
    }

    // Standard logged-in user dashboard redirect
    try {
        const user = JSON.parse(localStorage.getItem('samithi_user'));
        if (user) window.location.replace(user.role === 'admin' ? '/frontend/admin/admin.html' : '/frontend/volunteer/dashboard.html');
    } catch {
        localStorage.removeItem('samithi_user');
    }
})();
