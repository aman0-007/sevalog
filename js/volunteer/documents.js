const { esc } = Utils;

// ==========================================
// DOCUMENTS.JS (List View & Pop-up Modal)
// ==========================================

document.addEventListener('DOMContentLoaded', async () => {

    if (!ApiClient.isSignedIn()) return; // auth.js redirects

    // Store data globally so the modal can access it when clicked
    let globalCertificates = [];

    async function loadCertificates() {
        const container = document.getElementById('certificates-container');
        
        try {
            // Concurrent fetch
            const [certRes, dashRes] = await Promise.all([
                ApiClient.request('/volunteer/certificates', 'GET'),
                ApiClient.request('/volunteer/dashboard', 'GET')
            ]);

            // Save globally for the popup modal
            globalCertificates = certRes.data || [];
            
            const dashboardData = dashRes.data || {};
            // Safely grab total hours (Handle different API return structures)
            const currentHours = parseFloat((dashboardData.impact && dashboardData.impact.total_hours_logged) ? dashboardData.impact.total_hours_logged : 0);

            // Separate Master vs Standard (Events + Tasks) certificates
            const masterCert = globalCertificates.find(c => c.type === 'master');
            const standardCerts = globalCertificates.filter(c => c.type === 'event' || c.type === 'task');

            let html = '';

            // --- 1. THE LOCKED MASTER BANNER ---
            if (masterCert) {
                html += renderCertCard(masterCert, true);
            } else {
                const progressPct = Math.min((currentHours / 60) * 100, 100);
                html += `
                <div class="locked-certificate">
                    <!-- Left: Icon & Text Grouped Together -->
                    <div style="display: flex; align-items: center; gap: 16px; flex: 1;">
                        <div class="locked-cert-icon-box">
                            <i data-lucide="lock" style="width: 24px; height: 24px; color: var(--text-muted);"></i>
                        </div>
                        <div>
                            <h3 class="locked-cert-title">Master Service Diploma</h3>
                            <p class="locked-cert-subtitle">Unlocks at 60 verified hours.</p>
                        </div>
                    </div>
                    
                    <!-- Right/Bottom: Progress Bar -->
                    <div class="locked-progress-container">
                        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
                            <span class="locked-progress-label">Progress</span>
                            <span class="locked-progress-val">${Certificate.hoursText(currentHours)} / 60 Hrs</span>
                        </div>
                        <div class="locked-progress-bg">
                            <div class="locked-progress-fill" style="width: ${progressPct}%;"></div>
                        </div>
                    </div>
                </div>`;
            }

            // --- 2. THE EVENT CERTIFICATES LIST ---
            html += `<h3 class="doc-section-header">Event &amp; Task Certificates</h3>`;
            
            if (standardCerts.length > 0) {
                html += `<div class="cert-card-grid">`;
                html += standardCerts.map(cert => renderCertCard(cert, false)).join('');
                html += `</div>`;
            } else {
                html += `
                <div class="doc-empty-state">
                    <div class="doc-empty-icon">
                        <i data-lucide="award" style="width: 24px; height: 24px;"></i>
                    </div>
                    <p class="doc-empty-text">Complete your first event check-out to earn an event certificate.</p>
                </div>`;
            }

            container.innerHTML = html;
            if (window.lucide) lucide.createIcons();

        } catch (err) {
            console.error("Failed to load certificates:", err);
            container.innerHTML = '<p class="empty-msg" style="color: #EF4444;">Unable to load your certificates at this time.</p>';
        }
    }

    // Helper: Draws the small clickable cards for the list view
    function renderCertCard(cert, isMaster) {
        const date = Certificate.issuedText(cert.issued_at);
        const title = isMaster ? 'Master Volunteer Diploma' : (cert.event_title || 'Certificate of Appreciation');
        let badgeText = 'VERIFIED EVENT';
        if (isMaster) badgeText = 'MILESTONE ACHIEVED';
        else if (cert.type === 'task') badgeText = 'VERIFIED TASK';

        const icon = isMaster ? 'crown' : 'award';
        const cssClass = isMaster ? 'cert-card cert-card-master' : 'cert-card';
        
        return `
        <div class="${cssClass}" tabindex="0" role="button" data-click="openCertificateModal" data-args="${Utils.args(cert.certificate_id)}" data-enter>
            <span class="status-badge" style="background: var(--bg-surface); color: var(--accent-primary); border: 1px solid var(--border); width: fit-content; font-size: 11px;">
                <i data-lucide="${icon}" style="width: 12px; display: inline; margin-bottom: -2px;"></i> ${badgeText}
            </span>
            <h4 style="margin: 0; font-size: 16px; color: var(--text-main); line-height: 1.3;">${esc(title)}</h4>
            <div style="font-size: 13px; color: var(--text-muted); margin-top: auto;">
                <i data-lucide="clock" style="width: 14px; display: inline; margin-bottom: -2px; color: var(--accent-primary);"></i> <b style="color: var(--text-main);">${esc(Certificate.hoursText(cert.hours_credited))}</b> Hours Credited
                <br>
                <i data-lucide="calendar" style="width: 14px; display: inline; margin-bottom: -2px; margin-top: 6px; color: var(--accent-primary);"></i> Issued: ${date}
            </div>
        </div>`;
    }

    // Modal Builder: Generates the full high-res verifiable certificate inside the popup
    window.openCertificateModal = function(certId) {
        const cert = globalCertificates.find(c => c.certificate_id === certId);
        if (!cert) return;

        const area = document.getElementById('modal-certificate-render-area');
        Certificate.render(area, {
            id: cert.certificate_id,
            type: cert.type,
            name: `${cert.first_name || ''} ${cert.last_name || ''}`.trim(),
            eventTitle: cert.event_title,
            hours: cert.hours_credited,
            issuedAt: cert.issued_at,
            description: cert.description,
        });
        document.getElementById('modal-download-btn').onclick = (e) => Certificate.download(area, cert.certificate_id, e.currentTarget);

        document.getElementById('certificateModal').classList.add('active');
        if (window.lucide) lucide.createIcons();
    };

    window.closeCertificateModal = function() {
        document.getElementById('certificateModal').classList.remove('active');
    };

    // Initialization
    loadCertificates();
});

// Called from the HTML (see js/ui.js)
Actions.allow(
    'closeCertificateModal', 'openCertificateModal',
);
