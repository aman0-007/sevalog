// Messages in place of the browser's own. Load after utils.js.

// In place of the browser's alert, confirm and prompt. Texts are never read as HTML.
const Dialog = (() => {
    const STYLE = `
        .ui-dialog { border: 1px solid var(--border, #E2E8F0); border-radius: 14px; padding: 24px; width: min(420px, calc(100vw - 32px)); margin: auto;
            background: var(--surface, var(--bg-surface, #FFFFFF)); color: var(--text-main, #0F172A); font: 500 15px/1.6 'Plus Jakarta Sans', sans-serif; box-shadow: 0 24px 60px rgba(15, 23, 42, 0.3); }
        .ui-dialog::backdrop { background: rgba(15, 23, 42, 0.55); }
        .ui-dialog p { margin: 0; white-space: pre-line; overflow-wrap: anywhere; }
        .ui-dialog input { width: 100%; box-sizing: border-box; margin-top: 14px; padding: 10px 12px; border-radius: 8px; border: 1px solid var(--border, #CBD5E1); background: transparent; color: inherit; font: inherit; }
        .ui-dialog menu { display: flex; justify-content: flex-end; gap: 10px; margin: 22px 0 0; padding: 0; }
        .ui-dialog button { padding: 10px 18px; border-radius: 8px; font: 600 14px 'Plus Jakarta Sans', sans-serif; cursor: pointer; border: 1px solid var(--border, #CBD5E1); background: transparent; color: inherit; }
        .ui-dialog button[value=ok] { background: #2563EB; border-color: #2563EB; color: #FFFFFF; }`;

    const element = (tag, props) => Object.assign(document.createElement(tag), props);

    function addStyle() {
        if (!document.getElementById('ui-style')) document.head.append(element('style', { id: 'ui-style', textContent: STYLE }));
    }

    function open({ message, input }) {
        addStyle();
        const dialog = element('dialog', { className: 'ui-dialog' });
        const form = element('form', { method: 'dialog' });
        const text = element('p', { id: 'ui-dialog-text', textContent: message });
        const field = input && element('input', { ...input });
        const buttons = element('menu');
        dialog.setAttribute('role', 'alertdialog');
        dialog.setAttribute('aria-labelledby', text.id);
        field?.setAttribute('aria-labelledby', text.id);
        buttons.append(element('button', { value: 'ok', textContent: 'OK', autofocus: !field }));
        form.append(text, ...(field ? [field] : []), buttons);
        dialog.append(form);
        document.body.append(dialog);
        return new Promise((resolve) => {
            dialog.addEventListener('close', () => {
                dialog.remove();
                resolve();
            });
            dialog.showModal();
            field?.select();
        });
    }

    return {
        alert: (message) => open({ message }),
        // Read-only text to copy by hand
        show: (message, value) => open({ message, input: { type: 'text', value, readOnly: true } }),
    };
})();
