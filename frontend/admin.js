// The numbers for organisers. Names of people, colleges and outings are set as text, never as HTML.
document.addEventListener('DOMContentLoaded', () => {
    const byId = (id) => document.getElementById(id);
    const { COLORS, SERIES, make, number } = Charts;
    const count = (value, one, many) => `${number(value)} ${value === 1 ? one : many}`;
    const share = (part, whole) => (whole > 0 ? `${Math.round((part / whole) * 100)}%` : '0%');
    const monthDate = (month) => new Date(Number(month.slice(0, 4)), Number(month.slice(5)) - 1, 1);

    const MONTHS = [
        { key: 'hours', label: 'Hours', unit: 'hours', type: 'area', color: COLORS.blue },
        { key: 'active_volunteers', label: 'People who helped', unit: 'people', type: 'area', color: COLORS.green },
        { key: 'new_volunteers', label: 'New volunteers', unit: 'new volunteers', type: 'columns', color: COLORS.red },
        { key: 'outings', label: 'Outings', unit: 'outings', type: 'columns', color: COLORS.yellow },
    ];
    const GENDER_COLORS = { Female: COLORS.yellow, Male: COLORS.blue, Other: COLORS.green, 'Not given': COLORS.grey };
    const WORK_COLORS = {
        'Teaching & Mentorship': COLORS.blue, 'Wall Painting': COLORS.yellow, 'Core & Planning': COLORS.red, 'Tech & Development': COLORS.green,
        'Media & Photography': COLORS.pink, 'Content & Design': COLORS.mint, Other: COLORS.sky,
    };
    // The same as the friends in the app
    const RANK_COLORS = [COLORS.blue, COLORS.red, COLORS.green, COLORS.pink, COLORS.yellow, COLORS.blue, COLORS.red];
    const BUBBLE_COLORS = [COLORS.yellow, COLORS.blue, COLORS.pink, COLORS.green, COLORS.red, COLORS.sky, COLORS.mint];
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
        byId(id).replaceChildren(...list.map(({ value, label, detail, look = '' }) => make('div', { className: look },
            make('dt', { textContent: label }),
            make('dd', { className: 'value', textContent: typeof value === 'number' ? number(value) : value }),
            ...(detail ? [make('dd', { className: 'detail', textContent: detail })] : []))));
    }

    /** A chart in its box, or a sentence when there is nothing to draw. rows: { name, value, note, color } */
    function card(title, rows, draw, empty = 'Nothing yet.') {
        return make('div', { className: 'card' }, make('h3', { textContent: title }),
            Charts.largestOf(rows) > 0 ? draw(rows) : make('p', { className: 'soft', textContent: empty }));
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

    function drawMonths() {
        Charts.hideTip();
        const { key, unit } = monthMeasure;
        byId('months').replaceChildren(Charts.plot(data.months.map((month, i) => ({
            value: month[key],
            name: monthDate(month.month).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }) + (i === data.months.length - 1 ? ', so far' : ''),
            short: monthDate(month.month).toLocaleDateString('en-IN', { month: 'short' }),
            text: `${number(month[key])} ${unit}`,
        })), monthMeasure));
    }

    function drawMonthsTable() {
        const head = make('tr', {}, ...['Month', ...MONTHS.map((m) => m.label)].map((textContent) => make('th', { scope: 'col', textContent })));
        const rows = data.months.toReversed().map((month) => make('tr', {},
            make('th', { scope: 'row', textContent: monthDate(month.month).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' }) }),
            ...MONTHS.map(({ key }) => make('td', { textContent: number(month[key]) }))));
        byId('months-table').replaceChildren(make('thead', {}, head), make('tbody', {}, ...rows));
    }

    function drawGroups() {
        Charts.hideTip();
        const { key, withShare } = groupMeasure;
        const whole = { volunteers: data.people.volunteers, hours: data.genders.reduce((sum, g) => sum + g.hours, 0) }[key];
        const rows = (list, colorOf) => list.map((g, i) => ({
            name: g.name, value: g[key], color: colorOf(g, i), note: withShare ? share(g[key], whole) : count(g.volunteers, 'person', 'people'),
        }));
        const sorted = (list) => list.toSorted((a, b) => b.value - a.value);
        // Averages are not parts of a whole, so they are bars next to each other
        const parts = (list) => (withShare ? Charts.ring(list, key === 'hours' ? 'hours' : 'volunteers') : Charts.bars(list));

        // The four largest cities, and everybody else
        const cities = rows(data.cities, (_, i) => SERIES[i] ?? COLORS.grey);
        const largest = cities.slice(0, 4);
        const rest = withShare ? Math.max(0, whole - largest.reduce((sum, c) => sum + c.value, 0)) : 0;
        if (rest > 0.05) largest.push({ name: 'Other or not given', value: rest, color: COLORS.grey, note: share(rest, whole) });

        byId('groups').replaceChildren(
            card('Women and men', rows(data.genders, (g) => GENDER_COLORS[g.name]), parts),
            card('Age', rows(data.age_groups, () => COLORS.green), (list) => Charts.plot(list.map((a) => ({
                name: a.name, short: a.name, value: a.value, text: `${number(a.value)} ${withShare ? groupMeasure.label.toLowerCase() : 'hours'}, ${a.note}`,
            })), { type: 'columns', color: COLORS.green })),
            card('Colleges', sorted(rows(data.colleges, () => COLORS.red)), (list) => Charts.bars(list)),
            card('Cities', withShare ? largest : sorted(cities), parts));
    }

    function draw() {
        const { people, hours, outings, tasks, certificates } = data;
        const [women, men] = data.genders;
        byId('updated').textContent = `As of ${new Date(data.generated_at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}`;
        tiles('main-numbers', [
            { look: 'hero', value: hours.total, label: 'hours of seva', detail: 'All outings and tasks together' },
            { value: people.volunteers, label: 'Volunteers', detail: `${number(people.new_this_month)} new this month`, look: 'mint' },
            { value: people.active_volunteers, label: 'Active volunteers', detail: `${people.active_percent}% of all`, look: 'yellow' },
            { value: women.volunteers, label: 'Women', detail: `${share(women.volunteers, people.volunteers)}, ${number(women.hours)} hours` },
            { value: men.volunteers, label: 'Men', detail: `${share(men.volunteers, people.volunteers)}, ${number(men.hours)} hours` },
            { value: hours.average_per_volunteer, label: 'Average hours', detail: 'Of all volunteers' },
            { value: hours.average_per_active_volunteer, label: 'Average hours if active', detail: `Half of them have ${number(hours.median_per_active_volunteer)} or more` },
            { value: hours.average_per_activity, label: 'Hours each time', detail: 'Average of an outing or task' },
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
            { value: outings.completed, label: 'Outings done', look: 'mint' },
            { value: outings.average_people, label: 'People at an outing', detail: 'On average', look: 'sky' },
            { value: tasks.completed, label: 'Tasks done', look: 'pink' },
            { value: tasks.hours, label: 'Hours from tasks', look: 'yellow' },
        ]);
        byId('rates').replaceChildren(...Charts.gauges([
            { percent: outings.attendance_percent, label: 'Came as promised', detail: `${number(outings.present)} came, ${number(outings.absent)} did not`, color: COLORS.green },
            { percent: outings.filled_percent, label: 'Places filled', detail: `${number(outings.people_needed)} people were needed`, color: COLORS.yellow },
            { percent: people.returning_percent, label: 'Came again', detail: `${number(people.returning_volunteers)} of ${number(people.active_volunteers)} active volunteers`, color: COLORS.blue },
            { percent: tasks.completed_percent, label: 'Tasks finished', detail: `${number(tasks.completed)} of ${number(tasks.total)}`, color: COLORS.red },
        ]));
        byId('work').replaceChildren(
            card('Hours by kind of work', data.categories.map((c) => ({ name: c.name, value: c.hours, note: count(c.outings, 'outing', 'outings'), color: WORK_COLORS[c.name] ?? COLORS.grey })), Charts.blocks),
            card('All tasks', [['Done', tasks.completed, COLORS.green], ['Open', tasks.open, COLORS.blue], ['To check', tasks.to_check, COLORS.yellow], ['Cancelled', tasks.cancelled, COLORS.red]]
                .map(([name, value, color]) => ({ name, value, color, note: name === 'Open' && tasks.late ? `${number(tasks.late)} late` : '' })), Charts.strip),
            card('All outings', [['Done', outings.completed, COLORS.green], ['Coming up', outings.upcoming, COLORS.blue], ['To close', outings.to_close, COLORS.yellow], ['Drafts', outings.drafts, COLORS.grey], ['Cancelled', outings.cancelled, COLORS.red]]
                .map(([name, value, color]) => ({ name, value, color })), Charts.strip),
            card('Outings with the most hours', data.top_outings.map((o) => ({ name: o.title, value: o.hours, note: count(o.volunteers, 'person', 'people'), color: COLORS.blue })), (rows) => Charts.bars(rows, { dots: true })));

        byId('thanks').replaceChildren(
            card('Ranks', data.ranks.map((r, i) => ({ name: r.name, value: r.volunteers, note: `from ${number(r.min_hours)} h`, color: RANK_COLORS[i % RANK_COLORS.length] })), (rows) => Charts.bars(rows)),
            card('Certificates', [['For outings', certificates.for_outings, COLORS.blue], ['For tasks', certificates.for_tasks, COLORS.red], ['For 60 hours', certificates.for_60_hours, COLORS.yellow]]
                .map(([name, value, color]) => ({ name, value, color })), (rows) => Charts.ring(rows, 'certificates')),
            card('Badges', data.badges.filter((b) => b.volunteers > 0).map((b) => ({ name: b.name, value: b.volunteers, color: COLORS.red })), (rows) => Charts.bars(rows, { dots: true }), 'Nobody has a badge yet.'));
        byId('more').replaceChildren(
            card('Most hours', data.top_volunteers.map((v) => ({ name: v.name, value: v.hours, note: count(v.activities, 'activity', 'activities') })), Charts.podium),
            card('Blood groups', data.blood_groups.map((b) => ({ name: b.name, value: b.volunteers })), Charts.bloodGroups, 'Nobody has entered one yet.'),
            card('What people like to do', data.interests.map((x, i) => ({ name: x.name, value: x.volunteers, color: BUBBLE_COLORS[i % BUBBLE_COLORS.length] })), Charts.bubbles, 'Nobody has chosen anything yet.'));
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
