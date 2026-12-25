// The link in the confirmation email: /verify-email#<token>
document.addEventListener('DOMContentLoaded', async () => {
    const show = (title, text) => {
        document.getElementById('verify-title').textContent = title;
        document.getElementById('verify-text').textContent = text;
    };
    const token = window.location.hash.slice(1);
    if (!token) return show('No confirmation link', 'Please open the link from your email again.');
    // Keep the token out of the browser history
    window.history.replaceState(null, '', window.location.pathname);
    try {
        await ApiClient.request('/auth/verify-email', 'POST', { token });
        show('Your email address is confirmed', 'Thank you! You can now sign up for events.');
    } catch (error) {
        show('This did not work', `${error.message} You can request a new link on your dashboard.`);
    }
    return undefined;
});
