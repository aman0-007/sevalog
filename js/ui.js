// Buttons and dialogs. Load after utils.js.

// HTML says what to do with data attributes instead of inline code, so the site
// can forbid inline scripts:  <button data-click="openTask" data-args='["id"]'>
// Also data-change, data-input and data-submit. Each page script lists what its
// HTML may call: Actions.allow('openTask'). Special arguments: "$event", "$this", "$value".
const Actions = (() => {
    const allowed = new Set();

    function run(type, event) {
        const element = event.target.closest?.(`[data-${type}]`);
        if (!element) return;
        const name = element.dataset[type];
        if (!allowed.has(name)) return console.error(`Unknown action: ${name}`);
        const special = { $event: event, $this: element, $value: element.value };
        const args = JSON.parse(element.dataset.args || '[]').map((a) => (Object.hasOwn(special, a) ? special[a] : a));
        window[name](...args);
    }

    // Capture phase: actions run before other listeners, as inline handlers did.
    for (const type of ['click', 'change', 'input', 'submit']) document.addEventListener(type, (e) => run(type, e), true);

    // Rows and cards that act like buttons also react to the Enter key.
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && e.target.matches?.('[data-enter]')) e.target.click();
    });
    document.addEventListener('click', (e) => {
        if (e.target.matches?.('input[data-picker]')) e.target.showPicker?.();
    });

    return { allow: (...names) => names.forEach((n) => allowed.add(n)), isAllowed: (name) => allowed.has(name) };
})();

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
        .ui-dialog button[value=ok] { background: #2563EB; border-color: #2563EB; color: #FFFFFF; }
        .ui-dialog.danger button[value=ok] { background: #DC2626; border-color: #DC2626; }
        .ui-toast { position: fixed; left: 50%; bottom: 110px; transform: translateX(-50%); z-index: 100000; max-width: calc(100vw - 32px); padding: 12px 20px; border-radius: 10px;
            background: #0F172A; color: #FFFFFF; font: 600 14px 'Plus Jakarta Sans', sans-serif; box-shadow: 0 12px 30px rgba(15, 23, 42, 0.3); }`;

    const element = (tag, props) => Object.assign(document.createElement(tag), props);

    function addStyle() {
        if (!document.getElementById('ui-style')) document.head.append(element('style', { id: 'ui-style', textContent: STYLE }));
    }

    // Resolves with "ok" or "" (Cancel, Escape), and the text of the input if there is one.
    function open({ message, okLabel = 'OK', cancelLabel, danger = false, input }) {
        addStyle();
        const dialog = element('dialog', { className: `ui-dialog${danger ? ' danger' : ''}` });
        const form = element('form', { method: 'dialog' });
        const text = element('p', { id: 'ui-dialog-text', textContent: message });
        const field = input && element('input', { ...input });
        const buttons = element('menu');
        dialog.setAttribute('role', 'alertdialog');
        dialog.setAttribute('aria-labelledby', text.id);
        field?.setAttribute('aria-labelledby', text.id);
        if (cancelLabel) buttons.append(element('button', { type: 'button', textContent: cancelLabel, onclick: () => dialog.close('') }));
        buttons.append(element('button', { value: 'ok', textContent: okLabel, autofocus: !field && !danger }));
        form.append(text, ...(field ? [field] : []), buttons);
        dialog.append(form);
        document.body.append(dialog);
        return new Promise((resolve) => {
            dialog.addEventListener('close', () => {
                dialog.remove();
                resolve({ ok: dialog.returnValue === 'ok', value: field?.value });
            });
            dialog.showModal();
            field?.select();
        });
    }

    let toastTimer;
    function toast(message) {
        addStyle();
        document.querySelector('.ui-toast')?.remove();
        const box = element('div', { className: 'ui-toast', textContent: message });
        box.setAttribute('role', 'status');
        document.body.append(box);
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => box.remove(), 4000);
    }

    return {
        toast,
        alert: async (message) => void (await open({ message })),
        // true or false
        confirm: async (message, { okLabel = 'Continue', danger = false } = {}) => (await open({ message, okLabel, cancelLabel: 'Go Back', danger })).ok,
        // The text, or null when cancelled
        prompt: async (message, input = { type: 'text' }) => {
            const answer = await open({ message, input, cancelLabel: 'Cancel' });
            return answer.ok ? answer.value : null;
        },
        // Read-only text to copy by hand
        show: async (message, value) => void (await open({ message, input: { type: 'text', value, readOnly: true } })),
    };
})();
