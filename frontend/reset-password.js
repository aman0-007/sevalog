// The link in the email: /reset-password/<user id>/<token>. Some web servers turn it into ?userId=...&token=...
document.addEventListener('DOMContentLoaded', () => {
    const element = (id) => document.getElementById(id);
    const form = element('reset-form');
    const fields = [element('new-password'), element('repeat-password')];
    const query = new URLSearchParams(window.location.search);
    const [, userId = query.get('userId'), token = query.get('token')] = /\/reset-password(?:\.html)?\/([^/]+)\/([^/]+)/.exec(window.location.pathname) || [];
    // Keep the token out of the browser history
    window.history.replaceState(null, '', '/frontend/reset-password.html');

    const finish = (title, text) => {
        element('reset-title').textContent = title;
        element('reset-text').textContent = text;
        form.hidden = true;
    };
    if (!userId || !token) return finish('This link is not complete', 'Please open the link from your email again, or ask for a new one in the app.');

    element('show-password').addEventListener('change', (e) => {
        for (const field of fields) field.type = e.target.checked ? 'text' : 'password';
    });

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const [password, repeated] = fields.map((field) => field.value);
        const problem = element('reset-error');
        problem.textContent = '';
        if (password.length < 8) problem.textContent = 'Please use at least 8 characters.';
        else if (password !== repeated) problem.textContent = 'The two passwords are different.';
        if (problem.textContent) return undefined;

        const button = form.querySelector('button');
        button.disabled = true;
        try {
            await ApiClient.request(`/auth/reset-password/${encodeURIComponent(userId)}/${encodeURIComponent(token)}`, 'POST', { newPassword: password });
            finish('Done!', 'Your new password works from now on. Go back to the app and log in.');
        } catch (error) {
            problem.textContent = `${error.message} If the link is too old, ask for a new one in the app.`;
        } finally {
            button.disabled = false;
        }
        return undefined;
    });
    return undefined;
});
