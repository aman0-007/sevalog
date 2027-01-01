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
const certificate = { certificate_id: ID(4), type: 'event', hours_credited: '3.00', issued_at: `${day(-2)}T10:00:00.000Z`, description: `<p class="cert-text">for <strong>${XSS}</strong></p>`, revoked_at: null, event_title: XSS, event_date: day(-3), first_name: XSS, last_name: 'X' };
const stats = {
    overview: { total_seva_hours_logged: 12, event_hours_logged: 10, task_hours_logged: 2, total_registered_volunteers: 7, active_volunteers_count: 3, volunteer_engagement_rate_percent: 43, total_activities_completed: 4, total_certificates_issued: 6 },
    events: { total_events_conducted: 3, total_events_scheduled: 4, total_volunteer_attendances: 5, total_event_registrations: 6 },
    tasks: { total_tasks_completed: 1, total_tasks_assigned: 2, task_completion_rate_percent: 50 },
    certificates_and_recognition: { total_certificates_awarded: 6, event_certificates: 5, task_certificates: 1, master_certificates_60hr_milestone: 0, total_badges_earned_by_volunteers: 2 },
    impact_by_category: [{ category: XSS, events_count: 1, hours_logged: 10, volunteer_participations: 5 }],
    volunteer_rank_distribution: [{ rank_name: XSS, min_hours: 0, color_hex: '#94A3B8', icon_name: 'user', volunteer_count: 7 }],
};

const group = (name, volunteers, hours) => ({ name, volunteers, active_volunteers: volunteers, hours, average_hours: volunteers ? hours / volunteers : 0 });
const statistics = {
    generated_at: '2027-01-01T06:30:00.000Z',
    people: { volunteers: 40, active_volunteers: 25, returning_volunteers: 10, reached_60_hours: 2, new_this_month: 3, unconfirmed_email: 1, activities: 60, deactivated: 4, active_percent: 63, returning_percent: 40 },
    hours: { total: 1234.5, average_per_volunteer: 30.9, average_per_active_volunteer: 49.4, median_per_active_volunteer: 12, average_per_activity: 2.5 },
    outings: { completed: 9, upcoming: 2, to_close: 1, drafts: 1, cancelled: 1, present: 80, absent: 20, withdrawn: 5, average_people: 8.9, people_needed: 100, attendance_percent: 80, filled_percent: 80 },
    tasks: { total: 8, open: 3, to_check: 1, completed: 4, cancelled: 0, late: 1, hours: 20, completed_percent: 50 },
    certificates: { total: 82, for_outings: 76, for_tasks: 4, for_60_hours: 2 },
    genders: [group('Female', 22, 800), group('Male', 15, 400), group('Other', 1, 10), group('Not given', 2, 24.5)],
    age_groups: [group('Under 18', 5, 100), group('18 to 20', 20, 700), group('21 to 25', 15, 434.5)],
    colleges: [group(XSS, 30, 1000)], cities: [group('Mumbai', 38, 1200)],
    blood_groups: [{ name: 'O+', volunteers: 12 }], interests: [{ name: XSS, volunteers: 9 }],
    months: Array.from({ length: 12 }, (_, i) => ({ month: i < 11 ? `2026-${String(i + 2).padStart(2, '0')}` : '2027-01', new_volunteers: i, outings: i % 3, active_volunteers: i * 2, hours: i * 20 })),
    categories: [{ name: 'Wall Painting', outings: 4, participations: 40, hours: 500 }],
    ranks: [{ name: 'New Friend', min_hours: 0, volunteers: 30 }, { name: 'Helping Hand', min_hours: 15, volunteers: 10 }],
    badges: [{ name: 'The First Brick', volunteers: 25 }, { name: 'Nobody has this', volunteers: 0 }],
    top_volunteers: [{ user_id: ID(1), name: XSS, hours: 72, activities: 19 }],
    top_outings: [{ event_id: ID(2), title: XSS, event_date: day(-3), volunteers: 20, hours: 60 }],
};

const page = (rows) => ({ data: rows, pagination: { totalRecords: rows.length, pageSize: 50, currentPage: 1, totalPages: 1 } });
const ANSWERS = [
    ['GET /public/impact-stats', () => ({ data: stats })],
    ['GET /public/latest-event', () => ({ data: event(1) })],
    ['GET /public/verify-certificate/revoked', () => ({ status: 410, code: 'CERTIFICATE_REVOKED', message: 'This certificate was revoked.' })],
    ['GET /public/verify-certificate/', () => ({ data: { certificate_id: ID(4), volunteer_name: XSS, event: XSS, certificate_type: 'event', hours: '3.00', description: certificate.description, issued_at: certificate.issued_at } })],
    ['GET /public/events/', () => ({ data: event(1) })],
    ['GET /public/events', () => page([event(1), event(2, { is_full: true, registration_status_message: 'Waitlist open' })])],
    ['GET /admin/statistics', () => ({ data: statistics })],
    ['POST /auth/login', () => ({ data: { token: 'x', user: { role: 'admin' } } })],
    ['POST /auth/logout', () => ({ message: 'ok' })],
    ['POST /auth/reset-password/', () => ({ message: 'ok' })],
    ['POST /auth/verify-email', (body) => (body.token === 'good' ? { message: 'ok' } : { status: 400, code: 'VERIFY_LINK_INVALID', message: 'This confirmation link is invalid or has expired.' })],
];

// Returns { requests, errors, overrides }. overrides: { 'GET /path': answer }
async function mockApi(target) {
    const state = { requests: [], errors: [], overrides: {} };
    const cors = {
        'access-control-allow-origin': 'http://localhost:3100',
        'access-control-allow-credentials': 'true',
        'access-control-allow-headers': 'content-type', 'access-control-allow-methods': 'GET,POST,PUT,PATCH,DELETE',
    };
    target.on('console', (m) => /Content Security Policy/.test(m.text()) && state.errors.push(m.text()));
    target.on('pageerror', (e) => state.errors.push(e.message));
    await target.route((url) => url.hostname !== 'localhost', async (route) => {
        const request = route.request();
        if (!request.url().startsWith(BASE)) return route.abort();
        if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
        const path = `${request.method()} ${request.url().slice(BASE.length)}`;
        const body = request.postDataJSON();
        state.requests.push({ path, body });
        const override = Object.entries(state.overrides).find(([key]) => path.startsWith(key))?.[1];
        const answer = ANSWERS.find(([key]) => path.startsWith(key))?.[1];
        if (!override && !answer) {
            state.errors.push(`no answer for ${path}`);
            return route.fulfill({ status: 404, headers: cors, json: { success: false, message: 'Not found' } });
        }
        const { status = 200, ...content } = override || answer(body, path);
        return route.fulfill({ status, headers: cors, json: { success: status < 400, ...content } });
    });
    return state;
}

module.exports = { mockApi, statistics, ID };
