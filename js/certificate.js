// The certificate picture, shared by "My Certificates" and the public verification page.
const Certificate = (() => {
    const ORGANISATION = 'Sri Sathya Sai Seva Organisations, Chembur Samithi';
    const { esc } = Utils;

    const hoursText = (hours) => String(Math.round((parseFloat(hours) || 0) * 100) / 100);
    const issuedText = (value) => {
        const d = new Date(value);
        return Number.isNaN(d.getTime()) ? '--' : d.toLocaleDateString('en-IN', { year: 'numeric', month: 'long', day: 'numeric' });
    };
    const verifyUrl = (id) => new URL(`verify.html?id=${encodeURIComponent(id)}`, window.location.href).href;

    // cert: { id, type, name, eventTitle, hours, issuedAt, description }
    function render(container, cert) {
        const isMaster = cert.type === 'master';
        container.innerHTML = `
        <div class="certificate-frame ${isMaster ? 'master-theme' : ''}">
            <div class="certificate-inner">
                <div class="certificate-core">
                    <div class="cert-header">
                        <i data-lucide="shield-check" style="color: #D4AF37; width: 32px; height: 32px;"></i>
                        <span class="cert-org">${esc(ORGANISATION)}</span>
                    </div>
                    <h1 class="cert-title">${isMaster ? 'Master Volunteer Diploma' : 'Certificate of Appreciation'}</h1>
                    <span class="cert-subtitle">is hereby proudly awarded to</span>
                    <h2 class="cert-name">${esc(cert.name)}</h2>
                    ${Utils.certificateText(cert.description, `for active participation in ${cert.eventTitle || 'community service'}.`)}
                    <div class="cert-footer">
                        <div class="cert-qr-block">
                            <span class="cert-qr-label">SCAN TO VERIFY</span>
                            <div class="cert-qr-box"></div>
                            <span class="cert-id-text">ID: ${esc(cert.id.split('-')[0].toUpperCase())}</span>
                        </div>
                        <div class="cert-sig-block">
                            <span class="cert-date">${esc(issuedText(cert.issuedAt))}</span>
                            <div class="cert-sig-line"></div>
                            <span class="cert-sig-label">Authorized Signatory</span>
                        </div>
                        <div class="premium-seal">
                            <div class="premium-seal-inner">
                                <span class="seal-hrs">${esc(hoursText(cert.hours))}</span>
                                <span class="seal-txt">Verified<br>Hours</span>
                            </div>
                            <div class="seal-ribbon left"></div>
                            <div class="seal-ribbon right"></div>
                        </div>
                    </div>
                </div>
            </div>
        </div>`;
        if (typeof QRCode !== 'undefined') {
            new QRCode(container.querySelector('.cert-qr-box'), {
                text: verifyUrl(cert.id), width: 70, height: 70,
                colorDark: '#0F172A', colorLight: '#ffffff', correctLevel: QRCode.CorrectLevel.L,
            });
        }
        if (window.lucide) lucide.createIcons();
    }

    // Save the rendered certificate as a PNG picture.
    async function download(container, id, button) {
        const label = button.innerHTML;
        button.disabled = true;
        button.innerHTML = '<i data-lucide="loader-2" class="spin" style="width: 16px; height: 16px;"></i> Creating image...';
        if (window.lucide) lucide.createIcons();
        try {
            const canvas = await html2canvas(container.querySelector('.certificate-frame'), {
                scale: 3, useCORS: true, backgroundColor: '#ffffff', logging: false,
            });
            const link = document.createElement('a');
            link.href = canvas.toDataURL('image/png');
            link.download = `Humbloo_Certificate_${id.slice(0, 8).toUpperCase()}.png`;
            link.click();
        } catch (error) {
            console.error('Certificate image failed:', error);
            Dialog.alert('The image could not be created. Please try again.');
        } finally {
            button.innerHTML = label;
            button.disabled = false;
            if (window.lucide) lucide.createIcons();
        }
    }

    return { render, download, verifyUrl, hoursText, issuedText };
})();
