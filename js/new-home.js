// New home page: the changing sentence, the beach and the phone menu.
(function () {
    const $ = (selector) => document.querySelector(selector);

    // ---- "This Sunday, [who] and I will [what] because somebody should." ----
    // Add a line here to add an idea. scene is a picture in assets/home/. Keep
    // the texts under 17 letters so that the sentence fits a phone.
    const IDEAS = [
        { who: 'someone new', what: 'clean a beach', scene: 'clean', ground: '#c3ceff' },
        { who: 'my best friend', what: 'teach a child', scene: 'teach', ground: '#ffd0cb' },
        { who: 'my whole class', what: 'plant a tree', scene: 'plant', ground: '#ffe79a' },
        { who: 'my roommate', what: 'serve hot food', scene: 'feed', ground: '#b9f0d6' },
        { who: 'four friends', what: 'paint a school', scene: 'paint', ground: '#c3ceff' },
        { who: 'a total stranger', what: 'feed street dogs', scene: 'dogs', ground: '#ffd0cb' },
    ];
    const SECONDS = 3.6;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
    const stage = $('#stage');
    const pause = $('#pause');
    let current = 0;
    let playing = !calm.matches;
    let timer;

    function swap(chip, text) {
        const old = chip.querySelector('span:not(.leaving)');
        if (old.textContent === text) return;
        chip.querySelectorAll('.leaving').forEach((e) => e.remove());
        const next = document.createElement('span');
        next.textContent = text;
        if (calm.matches) {
            chip.replaceChildren(next);
            chip.style.width = '';
            return;
        }
        chip.style.width = `${chip.getBoundingClientRect().width}px`;
        old.className = 'leaving';
        next.className = 'arriving';
        chip.append(next);
        chip.style.width = `${Math.ceil(next.getBoundingClientRect().width)}px`;
        // Back to the natural width, so that the words still fit after a resize
        setTimeout(() => {
            old.remove();
            if (next.isConnected && !next.classList.contains('leaving')) chip.style.width = '';
        }, 560);
    }

    function show(index) {
        current = index % IDEAS.length;
        const idea = IDEAS[current];
        swap($('#who'), idea.who);
        setTimeout(() => swap($('#what'), idea.what), calm.matches ? 0 : 140);
        stage.style.setProperty('--ground', idea.ground);
        stage.querySelectorAll('img').forEach((img) => img.classList.toggle('on', img.dataset.scene === idea.scene));
        const why = $('#why');
        why.classList.remove('nod');
        void why.offsetWidth; // starts the animation again
        why.classList.add('nod');
    }

    function schedule() {
        clearTimeout(timer);
        if (playing && !document.hidden) {
            timer = setTimeout(() => {
                show(current + 1);
                schedule();
            }, SECONDS * 1000);
        }
        pause.textContent = playing ? 'Pause' : 'Play';
    }

    $('#another').addEventListener('click', () => {
        show(current + 1);
        $('#spoken').textContent = `This Sunday, ${IDEAS[current].who} and I will ${IDEAS[current].what} because somebody should.`;
        schedule();
    });
    pause.addEventListener('click', () => {
        playing = !playing;
        schedule();
    });
    document.addEventListener('visibilitychange', schedule);
    schedule();

    // ---- Every friend you bring clears some of the beach ----
    const LINES = [
        'Just you, and a lot of mess.',
        'Two of you. Already better.',
        'Three. Now it feels like a team.',
        'Four. Somebody started singing.',
        'Five. Nearly there.',
        'Six friends, one clean beach.',
    ];
    let friends = 1;

    function drawBeach() {
        document.querySelectorAll('.friend').forEach((e) => e.classList.toggle('here', Number(e.dataset.friend) <= friends));
        document.querySelectorAll('.litter').forEach((e) => e.classList.toggle('gone', Number(e.dataset.litter) <= friends));
        $('#count').textContent = LINES[friends];
        $('#bring').textContent = friends === LINES.length - 1 ? 'Start again' : 'Bring a friend';
    }

    $('#bring').addEventListener('click', () => {
        friends = (friends + 1) % LINES.length;
        drawBeach();
    });
    drawBeach();

    // ---- Phone menu ----
    const menu = $('#menu');
    const menuButton = $('#menu-button');
    function openMenu(open) {
        menu.classList.toggle('open', open);
        menuButton.setAttribute('aria-expanded', String(open));
        menuButton.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    }
    menuButton.addEventListener('click', () => openMenu(!menu.classList.contains('open')));
    menu.addEventListener('click', (event) => event.target.closest('a') && openMenu(false));
    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && menu.classList.contains('open')) {
            openMenu(false);
            menuButton.focus();
        }
    });
}());
