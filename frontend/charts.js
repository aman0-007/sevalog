// The charts of the page with all numbers. Each function returns an element. Names are set as text, never as HTML.
// A colour belongs to a thing (women, a kind of work, a rank) and stays with it when something else is shown.
const Charts = (() => {
    const COLORS = { blue: '#3a5bff', yellow: '#ffc400', red: '#ff4b3e', green: '#00a86b', pink: '#ffb3d1', mint: '#b9f0d6', sky: '#c3ceff', grey: '#cfd0c9' };
    const textOn = (color) => (color === COLORS.blue ? 'on-dark' : '');
    const SERIES = [COLORS.blue, COLORS.yellow, COLORS.red, COLORS.green];

    const make = (tag, props = {}, ...children) => {
        const element = Object.assign(document.createElement(tag), props);
        element.append(...children);
        return element;
    };
    const svg = (tag, attributes, ...children) => {
        const element = document.createElementNS('http://www.w3.org/2000/svg', tag);
        for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
        element.append(...children);
        return element;
    };
    const number = (value) => value.toLocaleString('en-IN', { maximumFractionDigits: 1 });
    const largestOf = (rows) => Math.max(0, ...rows.map((r) => r.value));
    const sumOf = (rows) => rows.reduce((sum, r) => sum + r.value, 0);

    /* The black label next to what is pointed at */
    function hideTip() {
        document.getElementById('tip').hidden = true;
    }
    function showTip(target, title, text) {
        const tip = document.getElementById('tip');
        tip.replaceChildren(make('strong', { textContent: title }), text);
        tip.hidden = false;
        const box = target.getBoundingClientRect();
        const left = box.left + box.width / 2 - tip.offsetWidth / 2;
        tip.style.left = `${window.scrollX + Math.max(8, Math.min(left, document.documentElement.clientWidth - tip.offsetWidth - 8))}px`;
        tip.style.top = `${window.scrollY + Math.max(4, box.top - tip.offsetHeight - 10)}px`;
    }
    function withTip(element, title, text, target = element) {
        for (const event of ['pointerenter', 'focus']) element.addEventListener(event, () => showTip(target, title, text));
        for (const event of ['pointerleave', 'blur']) element.addEventListener(event, hideTip);
        return element;
    }

    const amount = ({ value, note }) => {
        const element = make('span', { className: 'amount', textContent: number(value) });
        if (note) element.append(make('span', { textContent: ` · ${note}` }));
        return element;
    };
    const swatch = (color) => {
        const element = make('i', { className: 'swatch' });
        element.style.background = color;
        return element;
    };

    /** The names and numbers of a chart. Pointing at a part shows its line, and the other way round. */
    function withLegend(className, picture, rows, parts) {
        const lines = rows.map((row) => make('li', {}, swatch(row.color), make('span', { className: 'name', textContent: row.name }), amount(row)));
        const box = make('div', { className: `with-legend ${className}` }, picture, make('ul', { className: 'legend' }, ...lines));
        const light = (index) => [lines, parts].forEach((list) => list.forEach((x, i) => x?.classList.toggle('dim', index !== null && i !== index)));
        [...lines.entries(), ...parts.entries()].forEach(([i, element]) => {
            element?.addEventListener('pointerenter', () => light(i));
            element?.addEventListener('pointerleave', () => light(null));
        });
        return box;
    }

    /** Parts of a whole as a ring, with the whole in the middle. */
    function ring(rows, label) {
        const whole = sumOf(rows);
        const gap = rows.filter((r) => r.value > 0).length > 1 ? 0.9 : 0;
        let start = 0;
        const parts = rows.map(({ name, value, note, color }) => {
            const size = (value / whole) * 100;
            if (!value) return null;
            const part = svg('circle', {
                cx: 60, cy: 60, r: 48, pathLength: 100, stroke: color,
                'stroke-dasharray': `${Math.max(size - gap, 0.4)} 100`, 'stroke-dashoffset': -start,
            });
            start += size;
            return withTip(part, number(value), note ? `${name}, ${note}` : name);
        });
        const picture = make('div', { className: 'ring', ariaHidden: 'true' },
            svg('svg', { viewBox: '0 0 120 120' }, svg('g', { transform: 'rotate(-90 60 60)' }, ...parts.filter(Boolean))),
            make('p', {}, make('strong', { textContent: number(whole) }), label));
        // The label belongs to the part, not to the middle of the whole ring
        parts.forEach((part) => part?.addEventListener('pointermove', (e) => {
            const tip = document.getElementById('tip');
            tip.style.left = `${Math.max(8, e.pageX - tip.offsetWidth / 2)}px`;
            tip.style.top = `${e.pageY - tip.offsetHeight - 14}px`;
        }));
        return withLegend('with-ring', picture, rows, parts);
    }

    /** Parts of a whole as one thick bar. */
    function strip(rows) {
        const parts = rows.map(({ name, value, color }) => {
            if (!value) return null;
            const part = make('span', { textContent: number(value), className: textOn(color) });
            part.style.flexGrow = value;
            part.style.background = color;
            return withTip(part, number(value), name);
        });
        return withLegend('with-strip', make('div', { className: 'strip', ariaHidden: 'true' }, ...parts.filter(Boolean)), rows, parts);
    }

    /** Parts of a whole as areas. */
    function blocks(rows) {
        const shown = rows.filter((r) => r.value > 0).sort((a, b) => b.value - a.value);
        const placed = new Map();
        // Cuts the box where both halves are about equally heavy, always across the longer side. It is twice as wide as high.
        (function place(list, x, y, width, height) {
            if (list.length === 1) return placed.set(list[0], { x, y, width, height });
            const whole = sumOf(list);
            let cut = 1;
            let first = list[0].value;
            while (cut < list.length - 1 && Math.abs(first + list[cut].value - whole / 2) < Math.abs(first - whole / 2)) first += list[cut++].value;
            const part = first / whole;
            const wide = width * 1.8 >= height;
            place(list.slice(0, cut), x, y, wide ? width * part : width, wide ? height : height * part);
            return place(list.slice(cut), wide ? x + width * part : x, wide ? y : y + height * part, wide ? width * (1 - part) : width, wide ? height : height * (1 - part));
        })(shown, 0, 0, 100, 100);
        const parts = rows.map((row) => {
            const at = placed.get(row);
            if (!at) return null;
            const part = make('div', { className: textOn(row.color) }, make('b', { textContent: number(row.value) }), make('span', { textContent: row.name }));
            if (at.width < 20 || at.height < 30) part.classList.add('small');
            Object.assign(part.style, { left: `${at.x}%`, top: `${at.y}%`, width: `${at.width}%`, height: `${at.height}%` });
            part.style.setProperty('--color', row.color);
            return withTip(part, number(row.value), `${row.name}, ${row.note}`);
        });
        return withLegend('with-blocks', make('div', { className: 'blocks', ariaHidden: 'true' }, ...parts.filter(Boolean)), rows, parts);
    }

    /** Circles whose area is the number. */
    function bubbles(rows) {
        const largest = largestOf(rows);
        return make('ul', { className: 'bubbles' }, ...rows.filter((r) => r.value > 0).map(({ name, value, color }) => {
            const circle = make('b', { className: textOn(color), textContent: number(value) });
            const size = `${Math.max(34, Math.sqrt(value / largest) * 112)}px`;
            Object.assign(circle.style, { width: size, height: size, background: color });
            return make('li', {}, circle, make('span', { textContent: name }));
        }));
    }

    /** Lines of names with a bar, or a dot on a stem. The longest is the largest value. */
    function bars(rows, { dots = false } = {}) {
        const largest = largestOf(rows);
        return make('ul', { className: dots ? 'bars dots' : 'bars' }, ...rows.map((row) => {
            const bar = make('span', { className: row.value > 0 ? 'bar' : 'bar none' });
            bar.style.width = `${(row.value / largest) * 100}%`;
            bar.style.setProperty('--color', row.color);
            return make('li', {}, make('span', { className: 'name', textContent: row.name }), amount(row), make('span', { className: 'track', ariaHidden: 'true' }, bar));
        }));
    }

    /** The first three on steps, the others below. */
    function podium(rows) {
        const largest = largestOf(rows);
        const colors = [COLORS.yellow, COLORS.sky, COLORS.pink];
        const steps = rows.slice(0, 3).map((row, i) => {
            const step = make('div', { className: 'step', textContent: i + 1, ariaHidden: 'true' });
            step.style.height = `${Math.max(34, (row.value / largest) * 150)}px`;
            step.style.background = colors[i];
            return make('li', {}, make('span', { className: 'name', textContent: row.name }), amount(row), step);
        });
        const others = rows.slice(3).map((row, i) => make('li', {}, make('span', { className: 'place', textContent: i + 4 }), make('span', { className: 'name', textContent: row.name }), amount(row)));
        return make('div', {}, make('ol', { className: 'podium' }, ...steps), ...(others.length ? [Object.assign(make('ol', { className: 'others' }, ...others), { start: 4 })] : []));
    }

    /** Shares in percent, each as a ring that fills up. */
    function gauges(list) {
        return list.map(({ percent, label, detail, color }) => {
            const full = Math.min(100, Math.max(0, percent));
            const circle = (attributes) => svg('circle', { cx: 60, cy: 60, r: 50, pathLength: 100, ...attributes });
            return make('div', { className: 'gauge' },
                make('dt', { textContent: label }),
                make('dd', { className: 'dial' },
                    svg('svg', { viewBox: '0 0 120 120', 'aria-hidden': 'true' }, circle({ class: 'rest' }),
                        ...(full > 0 ? [circle({ stroke: color, 'stroke-dasharray': `${full} 100`, transform: 'rotate(-90 60 60)' })] : [])),
                    make('strong', { textContent: `${percent}%` })),
                make('dd', { className: 'detail', textContent: detail }));
        });
    }

    /** Blood groups in the order that everybody knows. The more people, the darker. */
    function bloodGroups(rows) {
        const usual = ['A+', 'B+', 'AB+', 'O+', 'A-', 'B-', 'AB-', 'O-'];
        const key = (name) => name.toUpperCase().replace(/\s/g, '').replace('−', '-');
        const found = new Map(rows.map((r) => [key(r.name), r]));
        const list = [...usual.map((name) => ({ name, value: found.get(name)?.value ?? 0 })), ...rows.filter((r) => !usual.includes(key(r.name)))];
        const largest = largestOf(list);
        return make('ul', { className: 'heat' }, ...list.map(({ name, value }) => {
            const box = make('li', { className: value / largest > 0.45 ? 'strong' : '' }, make('span', { textContent: name }), make('b', { textContent: number(value) }));
            box.style.setProperty('--heat', `${value ? 12 + (value / largest) * 88 : 0}%`);
            return box;
        }));
    }

    /* Something over time, or along a scale such as age */
    function topOfScale(largest) {
        if (largest <= 4) return 4;
        const size = 10 ** Math.floor(Math.log10(largest));
        return [1, 2, 4, 6, 8, 10].map((n) => n * size).find((n) => n >= largest && n % 4 === 0) || Math.ceil(largest / 4) * 4;
    }

    /** items: { name, short, value, text }. type: 'area' for a flow, 'columns' for things to count. */
    function plot(items, { type, color, empty = 'Nothing in these months.' }) {
        const largest = largestOf(items);
        const top = topOfScale(largest);
        const ticks = [0, 1, 2, 3, 4].map((n) => (top / 4) * n);
        const place = (value) => `${100 - (value / top) * 100}%`;
        const at = (element, value) => {
            element.style.top = place(value);
            return element;
        };
        const scale = make('div', { className: 'scale', ariaHidden: 'true' }, make('span', { className: 'widest', textContent: number(top) }),
            ...ticks.map((tick) => at(make('span', { textContent: number(tick) }), tick)));
        const best = items.findIndex((x) => x.value === largest);
        const columns = items.map((item, i) => {
            const mark = make('i');
            mark.style.height = `${(item.value / top) * 100}%`;
            const column = make('div', { className: 'month', tabIndex: 0, role: 'img' }, mark);
            column.setAttribute('aria-label', `${item.name}: ${item.text}`);
            // Only the best one carries its number. The others show it when pointed at.
            if (largest > 0 && i === best) {
                const label = make('b', { textContent: number(item.value), ariaHidden: 'true' });
                label.style.bottom = `${(item.value / top) * 100}%`;
                column.append(label);
            }
            return withTip(column, item.text, item.name, mark);
        });
        const area = () => {
            const points = items.map((x, i) => `${((i + 0.5) / items.length) * 100},${100 - (x.value / top) * 100}`);
            const [first, last] = [50 / items.length, 100 - 50 / items.length];
            return svg('svg', { viewBox: '0 0 100 100', preserveAspectRatio: 'none', 'aria-hidden': 'true' },
                svg('polygon', { points: `${first},100 ${points.join(' ')} ${last},100` }), svg('polyline', { points: points.join(' ') }));
        };
        const picture = make('div', { className: `columns ${type}` }, scale,
            make('div', { className: 'plot' }, ...ticks.map((tick) => at(make('span', { className: 'line' }), tick)), ...(type === 'area' && largest > 0 ? [area()] : []),
                ...columns, ...(largest > 0 ? [] : [make('p', { className: 'empty', textContent: empty })])),
            make('div', { className: 'names', ariaHidden: 'true' }, ...items.map((x) => make('span', { textContent: x.short }))));
        picture.style.setProperty('--color', color);
        picture.style.setProperty('--count', items.length);
        return picture;
    }

    return { COLORS, SERIES, make, number, hideTip, largestOf, ring, strip, blocks, bubbles, bars, podium, gauges, bloodGroups, plot };
})();
