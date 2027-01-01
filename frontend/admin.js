// The numbers for organisers. Names of people, colleges and outings are set as text, never as HTML.
document.addEventListener('DOMContentLoaded', () => {
    const byId = (id) => document.getElementById(id);
    const make = (tag, props = {}, ...children) => {
        const element = Object.assign(document.createElement(tag), props);
        element.append(...children);
        return element;
    };
    const number = (value) => value.toLocaleString('en-IN', { maximumFractionDigits: 1 });
    const count = (value, one, many) => `${number(value)} ${value === 1 ? one : many}`;
    const share = (part, whole) => (whole > 0 ? `${Math.round((part / whole) * 100)}%` : '0%');
    const monthDate = (month) => new Date(Number(month.slice(0, 4)), Number(month.slice(5)) - 1, 1);

    const MONTHS = [
        { key: 'hours', label: 'Hours', unit: 'hours' },
        { key: 'active_volunteers', label: 'People who helped', unit: 'people' },
        { key: 'new_volunteers', label: 'New volunteers', unit: 'new volunteers' },
        { key: 'outings', label: 'Outings', unit: 'outings' },
    ];
    const GROUPS = [
        { key: 'volunteers', label: 'People', withShare: true },
        { key: 'hours', label: 'Hours', withShare: true },
        { key: 'average_hours', label: 'Average hours' },
    ];
    let data;
    let monthMeasure = MONTHS[0];
    let groupMeasure = GROUPS[0];

    /* What is on the screen: the login, a message, or the numbers */
    function show(name) {
        for (const id of ['login', 'message', 'page']) byId(id).hidden = id !== name;
    }
    function showMessage(title, text, button, action) {
        byId('message-title').textContent = title;
        byId('message-text').textContent = text;
        byId('message-button').textContent = button;
        byId('message-button').onclick = action;
        show('message');
    }

    function tiles(id, list) {
        byId(id).replaceChildren(...list.map(({ value, label, detail, hero }) => make('div', { className: hero ? 'hero' : '' },
            make('dt', { textContent: label }),
            make('dd', { className: 'value', textContent: typeof value === 'number' ? number(value) : value }),
            ...(detail ? [make('dd', { className: 'detail', textContent: detail })] : []))));
    }

    /** rows: { name, value, note }. The longest bar is the largest value. */
    function bars(title, rows, empty = 'Nothing yet.') {
        const largest = Math.max(0, ...rows.map((r) => r.value));
        const list = rows.map(({ name, value, note }) => {
            const amount = make('span', { className: 'amount', textContent: number(value) });
            if (note) amount.append(make('span', { textContent: ` · ${note}` }));
            const bar = make('span', { className: value > 0 ? 'bar' : 'bar none' });
            bar.style.width = `${largest > 0 ? (value / largest) * 100 : 0}%`;
            return make('li', {}, make('span', { className: 'name', textContent: name }), amount, make('span', { className: 'track', ariaHidden: 'true' }, bar));
        });
        return make('div', { className: 'card' }, make('h3', { textContent: title }),
            largest > 0 ? make('ul', { className: 'bars' }, ...list) : make('p', { className: 'soft', textContent: empty }));
    }

    function switcher(id, options, current, onChange) {
        byId(id).replaceChildren(...options.map((option) => {
            const button = make('button', { type: 'button', textContent: option.label });
            button.setAttribute('aria-pressed', String(option === current));
            button.addEventListener('click', () => {
                onChange(option);
                for (const other of byId(id).children) other.setAttribute('aria-pressed', String(other === button));
            });
            return button;
        }));
    }

    /* Columns for the months */
    function topOfScale(largest) {
        if (largest <= 4) return 4;
        const size = 10 ** Math.floor(Math.log10(largest));
        return [1, 2, 4, 6, 8, 10].map((n) => n * size).find((n) => n >= largest && n % 4 === 0) || Math.ceil(largest / 4) * 4;
    }

    function hideTip() {
        byId('tip').hidden = true;
    }
    function showTip(column, month) {
        const tip = byId('tip');
        const name = monthDate(month.month).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
        tip.replaceChildren(make('strong', { textContent: `${number(month[monthMeasure.key])} ${monthMeasure.unit}` }), name);
        tip.hidden = false;
        const box = column.getBoundingClientRect();
        const bar = column.querySelector('i').getBoundingClientRect();
        const left = box.left + box.width / 2 - tip.offsetWidth / 2;
        tip.style.left = `${window.scrollX + Math.max(8, Math.min(left, document.documentElement.clientWidth - tip.offsetWidth - 8))}px`;
        tip.style.top = `${window.scrollY + bar.top - tip.offsetHeight - 24}px`;
    }

    function drawMonths() {
        hideTip();
        const { key, unit } = monthMeasure;
        const values = data.months.map((m) => m[key]);
        const largest = Math.max(...values);
        const top = topOfScale(largest);
        const ticks = [0, 1, 2, 3, 4].map((n) => (top / 4) * n);
        const place = (value) => `${100 - (value / top) * 100}%`;

        const scale = make('div', { className: 'scale', ariaHidden: 'true' }, make('span', { className: 'widest', textContent: number(top) }),
            ...ticks.map((tick) => {
                const label = make('span', { textContent: number(tick) });
                label.style.top = place(tick);
                return label;
            }));
        const columns = data.months.map((month, i) => {
            const bar = make('i');
            bar.style.height = `${(values[i] / top) * 100}%`;
            const column = make('div', { className: 'month', tabIndex: 0, role: 'img' }, bar);
            column.setAttribute('aria-label', `${monthDate(month.month).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}: ${number(values[i])} ${unit}`);
            // Only the best month carries its number. The others show it when pointed at, and in the table.
            if (values[i] > 0 && values.indexOf(largest) === i) {
                const label = make('b', { textContent: number(values[i]), ariaHidden: 'true' });
                label.style.bottom = `${(values[i] / top) * 100}%`;
                column.append(label);
            }
            for (const event of ['pointerenter', 'focus']) column.addEventListener(event, () => showTip(column, month));
            for (const event of ['pointerleave', 'blur']) column.addEventListener(event, hideTip);
            return column;
        });
        const lines = ticks.map((tick) => {
            const line = make('span', { className: 'line' });
            line.style.top = place(tick);
            return line;
        });
        byId('months').replaceChildren(scale,
            make('div', { className: 'plot' }, ...lines, ...columns, ...(largest > 0 ? [] : [make('p', { className: 'empty', textContent: 'Nothing in these months.' })])),
            make('div', { className: 'names', ariaHidden: 'true' }, ...data.months.map((m) => make('span', { textContent: monthDate(m.month).toLocaleDateString('en-IN', { month: 'short' }) }))));
    }

    function drawMonthsTable() {
        const head = make('tr', {}, ...['Month', ...MONTHS.map((m) => m.label)].map((textContent) => make('th', { scope: 'col', textContent })));
        const rows = data.months.toReversed().map((month) => make('tr', {},
            make('th', { scope: 'row', textContent: monthDate(month.month).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' }) }),
            ...MONTHS.map(({ key }) => make('td', { textContent: number(month[key]) }))));
        byId('months-table').replaceChildren(make('thead', {}, head), make('tbody', {}, ...rows));
    }

    function drawGroups() {
        const { key, withShare } = groupMeasure;
        const whole = { volunteers: data.people.volunteers, hours: data.genders.reduce((sum, g) => sum + g.hours, 0) }[key];
        const rows = (list, sort) => {
            const made = list.map((g) => ({ name: g.name, value: g[key], note: withShare ? share(g[key], whole) : count(g.volunteers, 'person', 'people') }));
            return sort ? made.sort((a, b) => b.value - a.value) : made;
        };
        byId('groups').replaceChildren(
            bars('Women and men', rows(data.genders)), bars('Age', rows(data.age_groups)),
            bars('Colleges', rows(data.colleges, true)), bars('Cities', rows(data.cities, true)));
    }

    function draw() {
        const { people, hours, outings, tasks, certificates } = data;
        const [women, men] = data.genders;
        byId('updated').textContent = `As of ${new Date(data.generated_at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}`;
        tiles('main-numbers', [
            { hero: true, value: hours.total, label: 'hours of seva', detail: `Outings and tasks, ${number(hours.average_per_activity)} hours each on average` },
            { value: people.volunteers, label: 'Volunteers', detail: `${number(people.new_this_month)} new this month` },
            { value: people.active_volunteers, label: 'Active volunteers', detail: `${people.active_percent}% of all` },
            { value: women.volunteers, label: 'Women', detail: `${share(women.volunteers, people.volunteers)}, ${number(women.hours)} hours` },
            { value: men.volunteers, label: 'Men', detail: `${share(men.volunteers, people.volunteers)}, ${number(men.hours)} hours` },
            { value: hours.average_per_volunteer, label: 'Average hours', detail: 'Of all volunteers' },
            { value: hours.average_per_active_volunteer, label: 'Average hours if active', detail: `Half of them have ${number(hours.median_per_active_volunteer)} or more` },
            { value: people.returning_volunteers, label: 'Came again', detail: `${people.returning_percent}% of the active ones` },
            { value: people.reached_60_hours, label: 'Reached 60 hours' },
            { value: people.unconfirmed_email, label: 'Email not confirmed' },
            { value: people.deactivated, label: 'Switched off', detail: 'Not counted in the others' },
        ]);

        switcher('month-measure', MONTHS, monthMeasure, (x) => { monthMeasure = x; drawMonths(); });
        switcher('group-measure', GROUPS, groupMeasure, (x) => { groupMeasure = x; drawGroups(); });
        drawMonths();
        drawMonthsTable();
        drawGroups();

        tiles('work-numbers', [
            { value: outings.completed, label: 'Outings done', detail: `${number(outings.average_people)} people on average` },
            { value: `${outings.attendance_percent}%`, label: 'Came as promised', detail: `${number(outings.present)} came, ${number(outings.absent)} did not` },
            { value: `${outings.filled_percent}%`, label: 'Places filled', detail: `${number(outings.people_needed)} people were needed` },
            { value: tasks.completed, label: 'Tasks done', detail: `${number(tasks.hours)} hours` },
        ]);
        byId('work').replaceChildren(
            bars('Hours by kind of work', data.categories.map((c) => ({ name: c.name, value: c.hours, note: count(c.outings, 'outing', 'outings') }))),
            bars('Outings with the most hours', data.top_outings.map((o) => ({ name: o.title, value: o.hours, note: count(o.volunteers, 'person', 'people') }))),
            bars('All outings', [['Done', outings.completed], ['Coming up', outings.upcoming], ['To close', outings.to_close], ['Drafts', outings.drafts], ['Cancelled', outings.cancelled]]
                .map(([name, value]) => ({ name, value }))),
            bars('All tasks', [['Done', tasks.completed], ['Open', tasks.open], ['To check', tasks.to_check], ['Cancelled', tasks.cancelled]]
                .map(([name, value]) => ({ name, value, note: name === 'Open' && tasks.late ? `${number(tasks.late)} late` : '' }))));

        tiles('thanks-numbers', [
            { value: certificates.total, label: 'Certificates' },
            { value: certificates.for_outings, label: 'For outings' },
            { value: certificates.for_tasks, label: 'For tasks' },
            { value: certificates.for_60_hours, label: 'For 60 hours' },
        ]);
        byId('thanks').replaceChildren(
            bars('Ranks', data.ranks.map((r) => ({ name: r.name, value: r.volunteers, note: `from ${number(r.min_hours)} h` }))),
            bars('Badges', data.badges.filter((b) => b.volunteers > 0).map((b) => ({ name: b.name, value: b.volunteers })), 'Nobody has a badge yet.'));
        byId('more').replaceChildren(
            bars('Most hours', data.top_volunteers.map((v) => ({ name: v.name, value: v.hours, note: count(v.activities, 'activity', 'activities') }))),
            bars('What people like to do', data.interests.map((i) => ({ name: i.name, value: i.volunteers })), 'Nobody has chosen anything yet.'),
            bars('Blood groups', data.blood_groups.map((b) => ({ name: b.name, value: b.volunteers })), 'Nobody has entered one yet.'));
    }

    async function load() {
        const page = byId('page');
        page.classList.add('busy');
        byId('refresh').disabled = true;
        try {
            ({ data } = await ApiClient.request('/admin/statistics', 'GET', null, { withSession: true }));
            show('page');
            draw();
        } catch (error) {
            if (error.status === 401) show('login');
            else if (error.status === 403) showMessage('Only for organisers', 'Your account is for volunteers. All about your seva is in the app.', 'Use another account', logout);
            else if (data) byId('updated').textContent = `${error.message} These are the numbers from before.`;
            else showMessage('That did not work', error.message, 'Try again', load);
        } finally {
            page.classList.remove('busy');
            byId('refresh').disabled = false;
        }
    }

    async function logout() {
        try {
            await ApiClient.request('/auth/logout', 'POST', null, { withSession: true });
        } catch (error) {
            // A session that is over is as good as logged out. Otherwise the cookie is still there.
            if (error.status !== 401) return showMessage('You are still logged in', error.message, 'Try again', logout);
        }
        data = undefined;
        byId('login-form').reset();
        byId('password').type = 'password';
        show('login');
        return undefined;
    }

    byId('refresh').addEventListener('click', load);
    byId('logout').addEventListener('click', logout);
    byId('show-password').addEventListener('change', (e) => { byId('password').type = e.target.checked ? 'text' : 'password'; });
    byId('login-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const problem = byId('login-error');
        const [email, password] = [byId('email').value.trim(), byId('password').value];
        problem.textContent = email && password ? '' : 'Please enter your email and your password.';
        if (problem.textContent) return;
        const button = e.target.querySelector('button');
        button.disabled = true;
        try {
            await ApiClient.request('/auth/login', 'POST', { email, password }, { withSession: true });
            byId('password').value = '';
            await load();
            // The browser did not keep the session, for example because it blocks cookies
            if (!byId('login').hidden) problem.textContent = 'The login worked, but your browser did not keep it. Please allow cookies for this page.';
        } catch (error) {
            problem.textContent = error.message;
        } finally {
            button.disabled = false;
        }
    });
    load();
});
