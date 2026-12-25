// A simulated API with the answer shapes of sevalog_backend. Texts contain HTML
// on purpose: if a page inserts one of them unescaped, window.attacked is set.
const BASE = 'http://api.test/api';
const XSS = `It's "x" <img src=x onerror="window.attacked=1">`;
const ID = (n) => `00000000-0000-4000-8000-00000000000${n}`;

const day = (offset) => new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10);
const event = (n, more = {}) => ({
    event_id: ID(n), title: `Event ${n} ${XSS}`, category: 'Other', status: 'published', dynamic_status: 'upcoming',
    event_date: day(10), start_time: '09:00:00', end_time: '12:00:00', location_name: XSS, location_address: XSS, description: XSS,
    google_maps_link: 'javascript:alert(1)', contact_person_name: XSS, contact_person_phone: '9000000000',
    volunteers_needed: 5, max_volunteers: 5, current_registrations: 1, current_registered: 1, volunteers_registered: 1,
    registration_open: true, registration_status_message: 'Open', is_full: false, has_ended: false, can_withdraw: false,
    registration_deadline: null, user_registration_status: null, check_in_time: null, check_out_time: null, hours_logged: '0.00', ...more,
});
const task = {
    task_id: ID(1), title: XSS, description: `${XSS} https://example.org`, status: 'in_progress', event_id: ID(1), event_title: XSS,
    assigned_to: ID(9), assignee_first: XSS, assignee_last: XSS, created_by: ID(8), creator_first: XSS, creator_last: XSS, creator_is_active: true,
    can_manage: true, hours_awarded: '2.00', deadline: `${day(5)}T10:00:00.000Z`, is_public: true, admin_remarks: XSS, volunteer_remarks: XSS,
};
const person = {
    user_id: ID(9), role: 'volunteer', first_name: XSS, last_name: XSS, email: XSS, phone_number: XSS, city: XSS, is_active: true,
    created_at: `${day(-30)}T10:00:00.000Z`, total_hours_served: '3.00', date_of_birth: '2000-01-31', college_name: XSS, profession: XSS,
    skills: [XSS], languages_spoken: [XSS], interested_activities: [XSS], emergency_contact_name: XSS, emergency_contact_relation: XSS, emergency_contact_number: XSS,
};
const history = { attendance_id: ID(3), event_id: ID(1), title: XSS, event_date: day(-3), status: 'present', hours_logged: '3.00', check_in_time: `${day(-3)}T03:30:15.000Z`, check_out_time: `${day(-3)}T06:30:15.000Z`, admin_remarks: 'late' };
const certificate = { certificate_id: ID(4), type: 'event', hours_credited: '3.00', issued_at: `${day(-2)}T10:00:00.000Z`, description: `<p class="cert-text">for <strong>${XSS}</strong></p>`, revoked_at: null, event_title: XSS, event_date: day(-3), first_name: XSS, last_name: 'X' };
const feed = { action: XSS, timestamp: `${day(-1)}T10:00:00.000Z`, first_name: XSS, last_name_initial: 'K', event_title: XSS };
const stats = {
    overview: { total_seva_hours_logged: 12, event_hours_logged: 10, task_hours_logged: 2, total_registered_volunteers: 7, active_volunteers_count: 3, volunteer_engagement_rate_percent: 43, total_activities_completed: 4, total_certificates_issued: 6 },
    events: { total_events_conducted: 3, total_events_scheduled: 4, total_volunteer_attendances: 5, total_event_registrations: 6 },
    tasks: { total_tasks_completed: 1, total_tasks_assigned: 2, task_completion_rate_percent: 50 },
    certificates_and_recognition: { total_certificates_awarded: 6, event_certificates: 5, task_certificates: 1, master_certificates_60hr_milestone: 0, total_badges_earned_by_volunteers: 2 },
    impact_by_category: [{ category: XSS, events_count: 1, hours_logged: 10, volunteer_participations: 5 }],
    volunteer_rank_distribution: [{ rank_name: XSS, min_hours: 0, color_hex: '#94A3B8', icon_name: 'user', volunteer_count: 7 }],
};
const user = (role) => ({ userId: role === 'admin' ? ID(8) : ID(9), role, firstName: XSS, lastName: XSS, email: XSS, emailVerified: true, adminLevel: role === 'admin' ? 'full' : null });

const page = (rows) => ({ data: rows, pagination: { totalRecords: rows.length, pageSize: 50, currentPage: 1, totalPages: 1 } });
const ANSWERS = [
    ['GET /public/impact-stats', () => ({ data: stats })],
    ['GET /public/latest-event', () => ({ data: event(1) })],
    ['GET /public/gallery', () => page([{ post_id: ID(5), title: XSS, category: XSS, description: XSS, people_reached: 5, image_path: '/public/gallery/x/image' }])],
    ['GET /public/verify-certificate/revoked', () => ({ status: 410, code: 'CERTIFICATE_REVOKED', message: 'This certificate was revoked.' })],
    ['GET /public/verify-certificate/', () => ({ data: { certificate_id: ID(4), volunteer_name: XSS, event: XSS, certificate_type: 'event', hours: '3.00', description: certificate.description, issued_at: certificate.issued_at } })],
    ['GET /public/events/', () => ({ data: event(1) })],
    ['GET /public/events', () => page([event(1), event(2, { is_full: true, registration_status_message: 'Waitlist open' })])],
    ['POST /auth/login', (body) => (body.password === 'right-password' ? { data: { token: 'new-token', user: user('volunteer') } } : { status: 401, code: 'INVALID_CREDENTIALS', message: 'Invalid email or password.' })],
    ['POST /auth/register', () => ({ data: { token: 'new-token', user: user('volunteer') } })],
    ['POST /auth/logout', () => ({ message: 'Signed out.' })],
    ['POST /auth/resend-verification', () => ({ message: 'We sent you a new confirmation link.' })],
    ['POST /auth/verify-email', (body) => (body.token === 'good' ? { message: 'ok' } : { status: 400, code: 'VERIFY_LINK_INVALID', message: 'This confirmation link is invalid or has expired.' })],
    ['PUT /auth/change-password', () => ({ data: { token: 'changed-token' } })],
    ['POST /volunteer/events/', () => ({ message: 'The event is full. You are on the waitlist.', data: { status: 'waitlisted' } })],
    ['GET /volunteer/events', () => page([
        event(1), event(2, { is_full: true }), event(3, { user_registration_status: 'registered', can_withdraw: true }),
        event(4, { dynamic_status: 'completed', has_ended: true, event_date: day(-3), user_registration_status: 'present', check_out_time: history.check_out_time }),
    ])],
    ['GET /volunteer/dashboard', () => ({ data: { impact: { total_hours_logged: '3.10', total_activities_attended: 1, current_rank: XSS, next_rank_hours: 15, earned_badges: [] } } })],
    ['GET /volunteer/feed', () => ({ data: [feed] })],
    ['GET /volunteer/leaderboard', () => ({ data: [{ first_name: XSS, last_name_initial: 'K', group_tag: XSS, total_hours: '3.00', is_me: true }] })],
    ['GET /volunteer/certificates', () => ({ data: [certificate] })],
    ['GET /volunteer/profile', () => ({ data: person })],
    ['GET /volunteer/tasks/', () => ({ data: task })],
    ['GET /volunteer/tasks', () => page([task])],
    ['GET /admin/dashboard', () => ({ data: { overview: { total_active_volunteers: 3, total_seva_hours: '12.00', total_completed_events: 4, new_volunteers_this_month: 1, upcoming_published_events: 1, events_awaiting_completion: 0, action_required_drafts: 0 }, topVolunteers: [], upcomingEvents: [event(1)], recentActivity: [{ actor_first_name: XSS, actor_last_name: XSS, event_title: XSS, action: XSS, timestamp: feed.timestamp }] } })],
    ['PUT /admin/events/', () => ({ data: {} })],
    ['GET /admin/events/', () => ({ data: { ...event(1), creator_first: XSS, creator_last: XSS, timeline: [{ action: XSS, first_name: XSS, last_name: XSS, timestamp: feed.timestamp, created_at: feed.timestamp }], roster: [{ attendance_id: ID(3), attendance_status: 'present', check_in_time: history.check_in_time, check_out_time: null, hours_logged: '0.00', admin_remarks: 'late', user_id: ID(9), first_name: XSS, last_name: XSS, email: XSS, phone_number: XSS }] } })],
    ['GET /admin/events', () => page([event(1), event(2, { status: 'draft', dynamic_status: 'draft' })])],
    ['PATCH /admin/volunteers/', () => ({ data: {} })],
    ['GET /admin/volunteers/', () => ({ data: { ...person, attendance_history: [history] } })],
    ['GET /admin/volunteers', () => page([person])],
    ['GET /admin/admins', () => ({ data: [{ ...person, user_id: ID(8), role: 'admin' }] })],
    ['PATCH /admin/tasks/', () => ({ data: {} })],
    ['GET /admin/tasks/', (_, path) => ({ data: path.includes(ID(2)) ? { ...task, task_id: ID(2), status: 'pending_verification' } : task })],
    ['GET /admin/tasks', () => page([task, { ...task, task_id: ID(2), status: 'pending_verification' }])],
];

// Returns { requests, errors, overrides }. overrides: { 'GET /path': answer }
async function mockApi(target, { role } = {}) {
    const state = { requests: [], errors: [], overrides: {} };
    const cors = {
        'access-control-allow-origin': 'http://localhost:3100', 'access-control-allow-credentials': 'true',
        'access-control-allow-headers': 'content-type', 'access-control-allow-methods': 'GET,POST,PUT,PATCH,DELETE',
    };
    target.on('console', (m) => /Content Security Policy/.test(m.text()) && state.errors.push(m.text()));
    target.on('pageerror', (e) => state.errors.push(e.message));
    if (role) {
        await target.addInitScript((u) => {
            // Not in embedded frames such as the map: storage is blocked there
            if (window !== window.top || sessionStorage.getItem('seeded')) return;
            sessionStorage.setItem('seeded', '1');
            localStorage.setItem('samithi_user', JSON.stringify(u));
        }, user(role));
    }
    await target.route((url) => url.hostname !== 'localhost', async (route) => {
        const request = route.request();
        if (!request.url().startsWith(BASE)) return route.abort();
        if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
        const path = `${request.method()} ${request.url().slice(BASE.length)}`;
        const body = request.postDataJSON();
        state.requests.push({ path, body });
        const override = Object.entries(state.overrides).find(([key]) => path.startsWith(key))?.[1];
        const answer = path === 'GET /auth/me' && role ? () => ({ data: user(role) }) : ANSWERS.find(([key]) => path.startsWith(key))?.[1];
        if (!override && !answer) {
            state.errors.push(`no answer for ${path}`);
            return route.fulfill({ status: 404, headers: cors, json: { success: false, message: 'Not found' } });
        }
        const { status = 200, ...content } = override || answer(body, path);
        return route.fulfill({ status, headers: cors, json: { success: status < 400, ...content } });
    });
    return state;
}

module.exports = { mockApi, ID, day };
