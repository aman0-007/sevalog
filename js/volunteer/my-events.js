const { esc } = Utils;

// ==========================================
// MY-EVENTS.JS (Optimized Build with Scanner - API FIXED)
// ==========================================

document.addEventListener('DOMContentLoaded', async () => {
    let globalEventsData = [];
    let html5QrCode = null; // Global reference for hardware cleanup

    // 1. Setup Tabs
    const tabBtns = document.querySelectorAll('.tab-btn');
    const tabContents = document.querySelectorAll('.tab-content');

    tabBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            tabBtns.forEach(b => b.classList.remove('active'));
            tabContents.forEach(c => c.classList.remove('active'));
            
            btn.classList.add('active');
            document.getElementById(btn.dataset.target).classList.add('active');
        });
    });

    // 2. Initialize Auth Check
    if (!ApiClient.isSignedIn()) return; // auth.js redirects

    loadAllEvents();

    // 3. Fetch Data & Categorize
    async function loadAllEvents() {
        const upcomingGrid = document.getElementById('upcoming-grid');
        const myRegsGrid = document.getElementById('my-regs-grid');
        const pastGrid = document.getElementById('past-grid');

        myRegsGrid.innerHTML = '<div class="loading-state"><i data-lucide="loader-2" class="spin"></i> Fetching your schedule...</div>';

        try {
            // FIX 1: Matched the endpoint to your router.get('/events')
            const response = await ApiClient.request('/volunteer/events', 'GET');
            globalEventsData = response.data || [];
            
            const upcoming = [];
            const past = [];
            const myRegistrations = [];
            globalEventsData.forEach(ev => {
                const status = ev.user_registration_status;
                if (VolunteerUI.hasEnded(ev)) {
                    past.push(ev);
                } else {
                    upcoming.push(ev);
                    if (['registered', 'waitlisted', 'present', 'absent'].includes(status)) myRegistrations.push(ev);
                }
            });

            past.sort((a, b) => Utils.eventMoment(b, 'start_time') - Utils.eventMoment(a, 'start_time')); 
            myRegistrations.sort((a, b) => Utils.eventMoment(a, 'start_time') - Utils.eventMoment(b, 'start_time')); 

            renderEvents(upcoming, upcomingGrid);
            renderEvents(myRegistrations, myRegsGrid);
            renderEvents(past, pastGrid);

            if (window.lucide) lucide.createIcons();

        } catch (err) {
            console.error('Error loading events:', err);
            for (const grid of [upcomingGrid, myRegsGrid, pastGrid]) grid.innerHTML = '<p class="empty-msg">Unable to load events. Please try again.</p>';
        }
    }

    // 4. Render
    const CHECK_IN_OPENS_MINUTES = 30;
    const button = (ev, action, icon, label, color) => `
        <button class="btn-checkin action-btn" data-action="${action}" data-event-id="${esc(ev.event_id)}" style="background: ${color}; color: white; border: none; padding: 6px 12px; border-radius: 6px; cursor: pointer;">
            <i data-lucide="${icon}"></i> ${label}
        </button>`;
    const withdrawButton = (ev, label) => `<button class="btn-cancel action-btn" data-action="withdraw" data-event-id="${esc(ev.event_id)}">${label}</button>`;

    // What the volunteer can do with an event now, or its result.
    function actionFor(ev) {
        const ended = VolunteerUI.hasEnded(ev);
        const minutesToStart = (Utils.eventMoment(ev, 'start_time') - new Date()) / 60000;
        if (ev.dynamic_status === 'cancelled') return VolunteerUI.closedLabel('Event cancelled', '#EF4444');

        switch (ev.user_registration_status) {
        case 'present':
            if (ev.check_out_time || ev.dynamic_status === 'completed') {
                return `<span class="verified-badge" style="display: flex; justify-content: center; align-items: center; gap: 4px; color: #047857; font-weight: 600; padding: 6px 12px; background: rgba(16, 185, 129, 0.1); border-radius: 20px; width: 100%;">
                    <i data-lucide="check-circle" style="width: 16px;"></i> Attendance Completed</span>`;
            }
            return `<span class="registered-pill">Checked In</span>${button(ev, 'scan-checkout', 'qr-code', 'Check-Out', '#2563EB')}`;
        case 'absent':
            return VolunteerUI.closedLabel('Marked Absent', '#EF4444');
        case 'registered':
            if (ended) return VolunteerUI.closedLabel('Registered, attendance not recorded');
            return `${ev.can_withdraw ? withdrawButton(ev, 'Withdraw') : ''}
                ${minutesToStart <= CHECK_IN_OPENS_MINUTES ? button(ev, 'scan-checkin', 'qr-code', 'Check-In', '#047857') : '<span class="registered-pill">Registered</span>'}`;
        case 'waitlisted':
            return `${ev.can_withdraw && !ended ? withdrawButton(ev, 'Leave Waitlist') : ''}
                <span class="registered-pill" style="color: #B45309; background: rgba(245, 158, 11, 0.1); border-color: rgba(245, 158, 11, 0.2);">Waitlisted</span>`;
        default:
            if (ended) return VolunteerUI.closedLabel('Event ended');
            return ev.registration_open ? VolunteerUI.registerButton(ev) : VolunteerUI.closedLabel('Registration closed');
        }
    }

    function renderEvents(events, container) {
        container.innerHTML = events.length
            ? events.map((ev) => VolunteerUI.eventCard(ev, actionFor(ev))).join('')
            : '<p class="empty-msg">No events found in this category.</p>';
    }

    // 5. Centralized Event Delegation
    document.querySelector('.events-container').addEventListener('click', async (e) => {
        
        const actionBtn = e.target.closest('.action-btn');
        if (actionBtn) {
            e.stopPropagation(); 
            const eventId = actionBtn.dataset.eventId;
            const action = actionBtn.dataset.action; 
            
            // Branch for the new Scanner action
            if (action === 'scan-checkin') {
                startScannerModal(eventId, 'check-in');
                return;
            }
            if (action === 'scan-checkout') {
                startScannerModal(eventId, 'check-out');
                return;
            }
            
            if (action === 'withdraw' && !await Dialog.confirm("Are you sure you want to withdraw from this event?", { okLabel: 'Withdraw', danger: true })) return;

            const label = actionBtn.innerText;
            actionBtn.disabled = true;
            actionBtn.innerText = 'Processing...';

            try {
                const response = await ApiClient.request(`/volunteer/events/${eventId}/${action}`, 'POST');
                showToast(response.message || 'Success!', true);
                loadAllEvents(); 
            } catch (err) {
                showToast(err.message, false);
                actionBtn.disabled = false;
                actionBtn.innerText = label;
            }
        }
    });
    VolunteerUI.onCardOpen(document.querySelector('.events-container'), openEventDetails);

    const { showToast } = VolunteerUI;

    /// 7. Details Modal logic
    function openEventDetails(eventId) {
        const ev = globalEventsData.find(e => e.event_id === eventId);
        if (!ev) return;

        document.getElementById('detail-title').innerText = ev.title;
        document.getElementById('detail-category').innerText = ev.category || 'Seva Activity';
        
        const badge = document.getElementById('detail-status-badge');
        const status = ev.user_registration_status;
        if (['registered', 'present', 'waitlisted'].includes(status)) {
            badge.style.display = 'inline-flex';
            badge.innerText = status.charAt(0).toUpperCase() + status.slice(1);
        } else {
            badge.style.display = 'none';
        }
        
        // Date & Capacity
        const evDate = Utils.formatDate(ev.event_date);
        const time = VolunteerUI.timeRange(ev);
        document.getElementById('detail-datetime').innerText = `${evDate}\n${time}`;
        document.getElementById('detail-capacity').innerText = ev.max_volunteers ? `${ev.current_registrations} / ${ev.max_volunteers}` : `${ev.current_registrations} (No Limit)`;
        
        // Missing Data Fields: Contact & Deadline
        document.getElementById('detail-contact').innerText = ev.contact_person_name 
            ? `${ev.contact_person_name}\n${ev.contact_person_phone || ''}` 
            : 'Not Provided';
            
        document.getElementById('detail-deadline').innerText = ev.registration_deadline 
            ? new Date(ev.registration_deadline).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' }) 
            : 'No Deadline';

        // Missing Data Fields: Attendance Stats (Check-in / out / hours)
        const attendanceStats = document.getElementById('detail-attendance-stats');
        if (ev.user_registration_status === 'present') {
            attendanceStats.style.display = 'flex';
            
            const timeFormatOptions = { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true };
            
            document.getElementById('detail-checkin').innerText = ev.check_in_time 
                ? new Date(ev.check_in_time).toLocaleString('en-IN', timeFormatOptions) 
                : '--';
                
            document.getElementById('detail-checkout').innerText = ev.check_out_time 
                ? new Date(ev.check_out_time).toLocaleString('en-IN', timeFormatOptions) 
                : '--';
                
            // Format hours to max 2 decimal places to keep the UI clean
            document.getElementById('detail-hours').innerText = ev.hours_logged 
                ? `${parseFloat(ev.hours_logged).toFixed(2)} hrs` 
                : '--';
        } else {
            attendanceStats.style.display = 'none';
        }

        // Location & Iframe Embedded Map
        document.getElementById('detail-location-name').innerText = ev.location_name || 'Location TBD';
        document.getElementById('detail-address').innerText = ev.location_address || '--';
        document.getElementById('detail-desc').innerText = ev.description || 'No specific instructions provided for this event.';
        
        VolunteerUI.showMap(ev);

        document.getElementById('eventDetailsModal').classList.add('active');
        if (window.lucide) lucide.createIcons();
    }

    window.closeDetailsModal = function() {
        document.getElementById('eventDetailsModal').classList.remove('active');
    };

    // ==========================================
    // 8. CAMERA SCANNER ENGINE & HARDWARE CONTROL
    // ==========================================
    
    let currentScanType = 'check-in'; 
    let isProcessingScan = false;
    let isStartingCamera = false; // NEW: Strict lock to prevent double-spawning cameras

    async function startScannerModal(eventId, scanType = 'check-in') {
        if (isStartingCamera) return; 
        isStartingCamera = true;
        
        currentScanType = scanType;
        isProcessingScan = false; 
        
        const modalTitle = document.querySelector('#qrScannerModal h2');
        if (modalTitle) {
            modalTitle.innerText = scanType === 'check-in' ? 'Scan Check-In QR' : 'Scan Check-Out QR';
        }

        document.getElementById('qrScannerModal').classList.add('active');
        const placeholder = document.getElementById('reader-placeholder');
        placeholder.style.display = 'block';
        placeholder.innerHTML = 'Requesting camera...';

        if (!window.isSecureContext) {
            placeholder.innerHTML = `<span style="color: #EF4444; text-align: center; display: block; font-weight: 600;">Camera Blocked</span><span style="font-size: 12px; color: #94A3B8; display: block; margin-top: 8px;">Browsers strictly require HTTPS to access the camera.</span>`;
            isStartingCamera = false;
            return; 
        }

        if (html5QrCode) {
            try { 
                if (html5QrCode.isScanning) await html5QrCode.stop(); 
                html5QrCode.clear(); 
            } catch { /* the camera was already off */ }
        }
        
        const readerDiv = document.getElementById('reader');
        if (readerDiv) {
            readerDiv.innerHTML = ''; 
            readerDiv.removeAttribute('style'); 
            readerDiv.style.width = '100%';
            readerDiv.style.borderRadius = '16px';
            readerDiv.style.overflow = 'hidden';
        }
        
        if (typeof Html5Qrcode === 'undefined') {
            placeholder.innerText = 'The scanner could not be loaded. Check your connection and reload the page.';
            isStartingCamera = false;
            return;
        }
        html5QrCode = new Html5Qrcode("reader");
        
        const screenWidth = window.innerWidth;
        const boxSize = screenWidth < 400 ? 200 : 280;

        const config = { 
            fps: 30,
            qrbox: { width: boxSize, height: boxSize },
            aspectRatio: 1.0,
            formatsToSupport: [ Html5QrcodeSupportedFormats.QR_CODE ]
        };

        // ========================================================
        // NEW: SMART HARDWARE LENS DETECTOR
        // ========================================================
        let cameraTarget = { facingMode: "environment" }; // Fallback

        try {
            const devices = await Html5Qrcode.getCameras();
            if (devices && devices.length > 0) {
                // Filter to find only the rear-facing cameras
                const backCams = devices.filter(c => c.label.toLowerCase().includes('back') || c.label.toLowerCase().includes('rear') || c.label.toLowerCase().includes('environment'));
                
                if (backCams.length > 1) {
                    // Multi-lens phone detected!
                    // Camera 0 is usually the Ultra-Wide. Camera 1 is usually the Main/Standard lens.
                    // We select index 1 to grab the middle camera.
                    cameraTarget = backCams[1].id; 
                } else if (backCams.length === 1) {
                    // Only one back camera exists
                    cameraTarget = backCams[0].id;
                }
            }
        } catch (e) {
            console.warn("Could not query specific lenses, falling back to default.", e);
        }
        // ========================================================

        try {
            await html5QrCode.start(
                cameraTarget, // <-- WE PASS THE SMART TARGET HERE
                config, 
                async (decodedText) => {
                    if (isProcessingScan) return; 
                    isProcessingScan = true; 

                    try {
                        if (html5QrCode && html5QrCode.isScanning) await html5QrCode.pause();
                    } catch { /* keep going, the scan is locked anyway */ }

                    const endpoint = currentScanType === 'check-in' 
                        ? '/volunteer/events/check-in' 
                        : '/volunteer/events/check-out';

                    try {
                        const response = await ApiClient.request(endpoint, 'POST', {
                            token: decodedText 
                        });
                        
                        showToast(response.message || (currentScanType === 'check-in' ? "Attendance verified successfully!" : "Check-out successful!"), true);
                        
                        await window.closeScannerModal();
                        loadAllEvents(); 

                    } catch (err) {
                        showToast(err.message || `Invalid or expired ${currentScanType} Code.`, false);
                        
                        try {
                            if (html5QrCode) await html5QrCode.resume();
                        } catch { /* closed in the meantime */ }
                        
                        setTimeout(() => { isProcessingScan = false; }, 2000);
                    }
                },
                () => {}
            );
            placeholder.style.display = 'none';
            // Closed while the camera was starting: do not leave it running
            if (!document.getElementById('qrScannerModal').classList.contains('active')) await window.closeScannerModal();
        } catch (err) {
            console.error("Camera startup failed:", err);
            let errorMsg = "Camera access unavailable.";
            if (err.name === 'NotAllowedError') errorMsg = "Camera permission denied. Please allow camera access in your browser settings.";
            else if (err.name === 'NotFoundError') errorMsg = "No camera hardware detected on this device.";
            
            placeholder.innerHTML = `<span style="color: #EF4444; text-align: center; display: block;">${errorMsg}</span>`;
        } finally {
            isStartingCamera = false;
        }
    }

    window.closeScannerModal = async function() {
        document.getElementById('qrScannerModal').classList.remove('active');
        isProcessingScan = false;
        
        if (html5QrCode) {
            try {
                if (html5QrCode.isScanning) {
                    await html5QrCode.stop();
                }
                html5QrCode.clear();
            } catch { /* the camera was already off */ }
            html5QrCode = null;
        }
        
        // Final wipe on close
        const readerDiv = document.getElementById('reader');
        if (readerDiv) readerDiv.innerHTML = ''; 
    };
});

// Called from the HTML (see js/ui.js)
Actions.allow(
    'closeDetailsModal', 'closeScannerModal',
);
