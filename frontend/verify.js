// ==========================================
// VERIFY.JS (Public Certificate Verification Logic)
// Endpoints:
// - GET /api/public/verify-certificate/{id}
// - GET /api/public/verify-certificate/{id}/download
// ==========================================

document.addEventListener('DOMContentLoaded', () => {
    const input = document.getElementById('cert-id-input');
    const clearBtn = document.getElementById('cert-clear-btn');
    const verifyForm = document.getElementById('verify-form');

    // Handle clear button visibility
    if (input && clearBtn) {
        input.addEventListener('input', () => {
            clearBtn.style.display = input.value.trim() ? 'inline-flex' : 'none';
        });
        clearBtn.addEventListener('click', () => {
            input.value = '';
            clearBtn.style.display = 'none';
            input.focus();
        });
    }

    // Handle form submit
    if (verifyForm) {
        verifyForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const id = input.value.trim();
            if (id) {
                runVerification(id);
            }
        });
    }

    // Check for query parameters (?id=... or ?cert=...) or path /verify/:id
    const urlParams = new URLSearchParams(window.location.search);
    const idFromQuery = urlParams.get('id') || urlParams.get('cert') || urlParams.get('uuid');

    if (idFromQuery) {
        if (input) {
            input.value = idFromQuery;
            if (clearBtn) clearBtn.style.display = 'inline-flex';
        }
        runVerification(idFromQuery);
    } else {
        // Check if path has an ID, e.g., /verify/550e8400...
        const pathParts = window.location.pathname.split('/').filter(Boolean);
        const lastPart = pathParts[pathParts.length - 1];
        if (lastPart && lastPart !== 'verify' && lastPart !== 'verify.html' && lastPart.length > 10) {
            if (input) {
                input.value = decodeURIComponent(lastPart);
                if (clearBtn) clearBtn.style.display = 'inline-flex';
            }
            runVerification(decodeURIComponent(lastPart));
        }
    }
});

// Main verification runner
async function runVerification(rawId) {
    const cleanId = rawId.trim();
    if (!cleanId) return;

    // Update URL without reloading for easy sharing
    const [folder, inFolder] = window.location.pathname.split('/frontend/'); // "/humbloo" on GitHub Pages
    const root = inFolder === undefined ? '' : folder;
    const newUrl = `${root}/frontend/verify.html?id=${encodeURIComponent(cleanId)}`;
    window.history.replaceState({ certId: cleanId }, '', newUrl);

    const introView = document.getElementById('verify-intro');
    const loadingView = document.getElementById('verify-loading');
    const successView = document.getElementById('verify-success');
    const errorView = document.getElementById('verify-error');
    const submitBtn = document.getElementById('verify-submit-btn');

    // UI state transitions
    if (introView) introView.style.display = 'none';
    if (successView) successView.style.display = 'none';
    if (errorView) errorView.style.display = 'none';
    if (loadingView) loadingView.style.display = 'block';
    if (submitBtn) submitBtn.disabled = true;

    try {
        // Execute GET /api/public/verify-certificate/{id}
        const response = await ApiClient.request(`/public/verify-certificate/${encodeURIComponent(cleanId)}`, 'GET');

        if (loadingView) loadingView.style.display = 'none';

        if (response && response.success && response.data) {
            renderVerifiedCredential(response.data);
        } else {
            const errorMsg = (response && response.message) ? response.message : 'The requested certificate could not be validated.';
            renderVerificationError(cleanId, errorMsg);
        }
    } catch (err) {
        if (loadingView) loadingView.style.display = 'none';
        const errorMsg = err.message || 'The certificate identifier is either invalid or does not exist in our registry.';
        renderVerificationError(cleanId, errorMsg, err.code);
    } finally {
        if (submitBtn) submitBtn.disabled = false;
        if (window.lucide) lucide.createIcons();
    }
}

// Render Success State
function renderVerifiedCredential(cert) {
    const successView = document.getElementById('verify-success');
    if (!successView) return;

    const isMaster = cert.certificate_type === 'master';
    const typeLabel = { master: 'Milestone Diploma (60+ Hours)', task: 'Special Task Certificate' }[cert.certificate_type] || 'Event Service Certificate';
    const eventTitle = isMaster ? 'Master Volunteer Milestone (60+ Hours)' : (cert.event || 'Community service');
    const fields = {
        'res-recipient-name': cert.volunteer_name,
        'res-event-title': eventTitle,
        'res-hours-credited': `${Certificate.hoursText(cert.hours)} Hours`,
        'res-issued-date': Certificate.issuedText(cert.issued_at),
        'res-cert-id': cert.certificate_id,
        'res-cert-type': typeLabel,
    };
    for (const [id, text] of Object.entries(fields)) document.getElementById(id).innerText = text;

    const preview = document.getElementById('res-certificate-preview');
    Certificate.render(preview, {
        id: cert.certificate_id, type: cert.certificate_type, name: cert.volunteer_name, eventTitle,
        hours: cert.hours, issuedAt: cert.issued_at, description: cert.description,
    });

    // Wire action buttons
    const downloadBtn = document.getElementById('res-download-btn');
    if (downloadBtn) {
        downloadBtn.onclick = () => Certificate.download(preview, cert.certificate_id, downloadBtn);
    }

    const copyBtn = document.getElementById('res-copy-btn');
    if (copyBtn) {
        copyBtn.onclick = () => copyVerificationLink(cert.certificate_id, copyBtn);
    }

    successView.style.display = 'block';
    successView.scrollIntoView({ behavior: 'smooth', block: 'start' });
    if (window.lucide) lucide.createIcons();
}

// Render Error / Not Found State
function renderVerificationError(certId, message, code) {
    const errorView = document.getElementById('verify-error');
    if (!errorView) return;

    const errMsgEl = document.getElementById('error-message-text');
    const errIdEl = document.getElementById('error-attempted-id');

    const titleEl = errorView.querySelector('.error-title');
    if (titleEl) {
        titleEl.innerText = { CERTIFICATE_REVOKED: 'Certificate Revoked', CERTIFICATE_NOT_FOUND: 'Certificate Not Found' }[code] || 'Verification Notice';
    }
    if (errMsgEl) errMsgEl.innerText = message || 'This certificate ID does not exist in our verified database.';
    if (errIdEl) errIdEl.innerText = certId;

    errorView.style.display = 'block';
    errorView.scrollIntoView({ behavior: 'smooth', block: 'start' });
    if (window.lucide) lucide.createIcons();
}

// Copy Verification Link
function copyVerificationLink(certId, btnEl) {
    const shareUrl = Certificate.verifyUrl(certId);
    // The clipboard exists only on https pages
    Promise.resolve().then(() => navigator.clipboard.writeText(shareUrl)).then(() => {
        const originalText = btnEl.innerHTML;
        btnEl.innerHTML = `<i data-lucide="check" style="width: 14px; height: 14px; color: #10B981;"></i> Copied!`;
        if (window.lucide) lucide.createIcons();
        setTimeout(() => {
            btnEl.innerHTML = originalText;
            if (window.lucide) lucide.createIcons();
        }, 2000);
    }).catch(() => {
        Dialog.show('Copy this link:', shareUrl);
    });
}
