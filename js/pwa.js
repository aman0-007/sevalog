// Service worker registration and the "Install app" button.
// Only when the site has its own domain: on GitHub Pages it is a folder (/humbloo/) next to other projects.
if ('serviceWorker' in navigator && new URL(document.currentScript.src).pathname === '/js/pwa.js') {
    window.addEventListener('load', () => {
        // Pages come from the network first, so a new version shows on the next
        // page view. Reloading here would throw away half-filled forms.
        navigator.serviceWorker.register('/sw.js').catch((err) => console.warn('[PWA] Service worker not registered:', err.message));
    });
}

document.addEventListener('click', (e) => e.target.closest('[data-reload]') && window.location.reload());

(() => {
    let installPrompt = null;
    const button = () => document.getElementById('install-pwa-btn');

    window.addEventListener('beforeinstallprompt', (e) => {
        e.preventDefault();
        installPrompt = e;
        if (button()) button().style.display = 'flex';
    });

    document.addEventListener('click', async (e) => {
        if (!installPrompt || !e.target.closest('#install-pwa-btn')) return;
        const prompt = installPrompt;
        installPrompt = null;
        button().style.display = 'none';
        await prompt.prompt();
    });

    window.addEventListener('appinstalled', () => {
        installPrompt = null;
        if (button()) button().style.display = 'none';
    });
})();
