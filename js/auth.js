// ==========================================
// AUTH.JS (Optimized Identity & Session)
// ==========================================

document.addEventListener('DOMContentLoaded', () => {

    // Helper: Manage button loading states cleanly across all forms
    const setButtonState = (btn, isLoading, originalHtml = '') => {
        if (isLoading) {
            btn.disabled = true;
            btn.innerHTML = `<i data-lucide="loader-2" class="spin" style="width:18px;"></i> Processing...`;
        } else {
            btn.disabled = false;
            btn.innerHTML = originalHtml;
        }
        if (window.lucide) lucide.createIcons();
    };

    // Helper: Safely get input values
    const getVal = (id) => document.getElementById(id)?.value.trim() || '';
    // Spaces are part of a password
    const getPassword = (id) => document.getElementById(id)?.value || '';
    const MIN_PASSWORD = 8;
    const MAX_PASSWORD = 72;
    const getChecked = (name) => Array.from(document.querySelectorAll(`input[name="${name}"]:checked`)).map(cb => cb.value);

    // Global Alert Notification Helpers
    // message is plain text. Pass extraHtml only for markup written in this file.
    const showAlert = (elId, message, type = 'error', extraHtml = '') => {
        const el = document.getElementById(elId);
        if (!el) return;
        el.className = `auth-alert auth-alert-${type} visible`;
        const iconName = type === 'success' ? 'check-circle-2' : (type === 'info' ? 'info' : 'alert-circle');
        el.innerHTML = `<i data-lucide="${iconName}"></i><div>${Utils.esc(message)}${extraHtml}</div>`;
        if (window.lucide) lucide.createIcons();
    };

    const hideAlert = (elId) => {
        const el = document.getElementById(elId);
        if (el) {
            el.className = 'auth-alert';
            el.innerHTML = '';
        }
    };

    // Global Password Visibility Toggle
    const setupPwToggle = (toggleBtnId, inputId) => {
        const toggleBtn = document.getElementById(toggleBtnId);
        const input = document.getElementById(inputId);
        if (toggleBtn && input) {
            toggleBtn.addEventListener('click', (e) => {
                e.preventDefault();
                const isPassword = input.type === 'password';
                input.type = isPassword ? 'text' : 'password';
                toggleBtn.innerHTML = `<i data-lucide="${isPassword ? 'eye-off' : 'eye'}" style="width: 18px; height: 18px;"></i>`;
                if (window.lucide) lucide.createIcons();
            });
        }
    };

    // ==========================================
    // 1. GLOBAL SESSION UI
    // ==========================================
    // (The logout button is handled in public-main.js and admin/main.js.)
    const currentPath = window.location.pathname;
    const isLoginPage = /\/login(\.html)?$/.test(currentPath);
    const isAdminArea = currentPath.includes('/admin/');
    const redirectAfterLogin = new URLSearchParams(window.location.search).get('redirect');
    const user = ApiClient.getUser();
    const hasSession = Boolean(user);

    if (!hasSession && ApiClient.isProtectedPage()) return ApiClient.goToLogin();

    const showUser = (u) => {
        const setText = (id, text) => {
            const el = document.getElementById(id);
            if (el) el.innerText = text;
        };
        const firstName = u.firstName || 'User';
        const fullName = `${firstName} ${u.lastName || ''}`.trim();
        setText('welcome-text', `Welcome back, ${firstName}!`);
        setText('user-name-top', fullName);
        setText('user-initial', firstName.charAt(0).toUpperCase());
        showEmailReminder(u);
    };

    // Shown until the address is confirmed: events can only be joined after that.
    const showEmailReminder = (u) => {
        const existing = document.getElementById('verify-email-banner');
        if (u.role !== 'volunteer' || u.emailVerified !== false || !ApiClient.isProtectedPage()) return existing?.remove();
        if (existing) return undefined;
        const banner = document.createElement('div');
        banner.id = 'verify-email-banner';
        banner.setAttribute('role', 'status');
        banner.innerHTML = `<span>Please confirm your email address to sign up for events. We sent a link to <strong>${Utils.esc(u.email)}</strong>.</span>
            <button type="button">Send Again</button>`;
        banner.querySelector('button').addEventListener('click', async (e) => {
            const button = e.currentTarget;
            button.disabled = true;
            try {
                Dialog.toast((await ApiClient.request('/auth/resend-verification', 'POST')).message);
            } catch (error) {
                Dialog.alert(error.message);
                button.disabled = false;
            }
        });
        document.querySelector('main')?.prepend(banner);
        return undefined;
    };

    if (hasSession) {
        // Signed-in users have nothing to do on the login pages, and each role has its own area.
        if (isLoginPage && !(isAdminArea && user.role !== 'admin')) {
            return window.location.replace(ApiClient.landingPage(user.role, redirectAfterLogin));
        }
        if (ApiClient.isProtectedPage() && isAdminArea !== (user.role === 'admin')) {
            return window.location.replace(ApiClient.homePage(user.role));
        }
        showUser(user);
        ApiClient.validateSession().then((fresh) => fresh && showUser(fresh));
    }

    // ==========================================
    // 2. LOGIN FORM
    // ==========================================
    const loginForm = document.getElementById('login-form'); 
    if (loginForm) {
        setupPwToggle('toggle-login-password', 'login-password');

        loginForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const btn = document.getElementById('login-submit-btn') || loginForm.querySelector('button[type="submit"]') || loginForm.querySelector('button');
            const origHtml = btn.innerHTML;
            
            try {
                hideAlert('login-alert');
                setButtonState(btn, true);
                const email = getVal('login-email');
                const password = getPassword('login-password');
                
                const response = await ApiClient.request('/auth/login', 'POST', { email, password });
                ApiClient.setUser(response.data.user);

                window.location.href = ApiClient.landingPage(response.data.user.role, redirectAfterLogin);
            } catch (error) {
                showAlert('login-alert', error.message || 'Invalid email or password. Please try again.', 'error');
                setButtonState(btn, false, origHtml);
            }
        });
    }

    // ==========================================
    // 3. REGISTRATION FORM
    // ==========================================
    const regForm = document.getElementById('registration-form');
    if (regForm) {
        setupPwToggle('toggle-reg-password', 'password_hash');
        setupPwToggle('toggle-reg-confirm', 'confirm_password');

        // Helper: Focus and smoothly scroll to the first invalid field
        const focusAndScrollToField = (fieldId, errorMessage) => {
            const field = document.getElementById(fieldId);
            if (field) {
                const wrapper = field.closest('.input-field') || field;
                wrapper.classList.add('is-invalid', 'field-error-pulse');
                setTimeout(() => wrapper.classList.remove('field-error-pulse'), 600);
                wrapper.scrollIntoView({ behavior: 'smooth', block: 'center' });
                setTimeout(() => {
                    field.focus();
                }, 300);
            }
            if (errorMessage) {
                showAlert('reg-alert', errorMessage, 'error');
            }
        };

        // 3a. Dynamic Date of Birth range: Min 14 years old, Max 60 years old
        const dobInput = document.getElementById('date_of_birth');
        const dobHint = document.getElementById('dob-hint');
        const dobWrapper = document.getElementById('dob-field-wrapper');
        const now = new Date();
        const maxDobDate = new Date(now.getFullYear() - 14, now.getMonth(), now.getDate());
        const minDobDate = new Date(now.getFullYear() - 60, now.getMonth(), now.getDate());

        if (dobInput) {
            dobInput.min = Utils.toDateInput(minDobDate);
            dobInput.max = Utils.toDateInput(maxDobDate);

            const checkDobLive = () => {
                const val = dobInput.value;
                if (!val) {
                    if (dobHint) { dobHint.textContent = ''; dobHint.className = 'field-live-feedback'; }
                    dobWrapper?.classList.remove('is-valid', 'is-invalid');
                    return null;
                }
                const chosenDate = Utils.parseDate(val);
                if (chosenDate > maxDobDate) {
                    if (dobHint) {
                        dobHint.textContent = 'Volunteers must be at least 14 years old.';
                        dobHint.className = 'field-live-feedback is-invalid';
                    }
                    dobWrapper?.classList.add('is-invalid');
                    dobWrapper?.classList.remove('is-valid');
                    return false;
                } else if (chosenDate < minDobDate) {
                    if (dobHint) {
                        dobHint.textContent = 'Volunteer age limit is up to 60 years.';
                        dobHint.className = 'field-live-feedback is-invalid';
                    }
                    dobWrapper?.classList.add('is-invalid');
                    dobWrapper?.classList.remove('is-valid');
                    return false;
                } else {
                    let calculatedAge = now.getFullYear() - chosenDate.getFullYear();
                    if (new Date(now.getFullYear(), chosenDate.getMonth(), chosenDate.getDate()) > now) calculatedAge--;
                    if (dobHint) {
                        dobHint.textContent = `✓ Age: ${calculatedAge} years (Eligible range 14–60)`;
                        dobHint.className = 'field-live-feedback is-valid';
                    }
                    dobWrapper?.classList.add('is-valid');
                    dobWrapper?.classList.remove('is-invalid');
                    return true;
                }
            };

            dobInput.addEventListener('change', checkDobLive);
            dobInput.addEventListener('input', checkDobLive);
        }

        // 1c. College vs. Profession Visual Indicator
        const collegeInput = document.getElementById('college_name');
        const profInput = document.getElementById('profession');
        const occBadge = document.getElementById('occupation-requirement-badge');
        const collegeWrapper = document.getElementById('college-field-wrapper');
        const profWrapper = document.getElementById('profession-field-wrapper');

        const checkOccupationRequirement = () => {
            const collegeVal = collegeInput?.value.trim() || '';
            const profVal = profInput?.value.trim() || '';
            const isMet = !!(collegeVal || profVal);

            if (occBadge) {
                if (isMet) {
                    occBadge.className = 'occupation-requirement-badge is-satisfied';
                    const detail = (collegeVal && profVal) ? 'Both provided' : (collegeVal ? `College: ${collegeVal}` : `Profession: ${profVal}`);
                    occBadge.innerHTML = `<i data-lucide="check-circle-2" style="width: 15px; height: 15px;"></i> <span>✓ Requirement met (${Utils.esc(detail)})</span>`;
                } else {
                    occBadge.className = 'occupation-requirement-badge';
                    occBadge.innerHTML = `<i data-lucide="alert-circle" style="width: 15px; height: 15px;"></i> <span>Provide at least one: College Name or Current Profession</span>`;
                }
                if (window.lucide) lucide.createIcons();
            }

            if (collegeVal) collegeWrapper?.classList.add('is-valid'); else collegeWrapper?.classList.remove('is-valid');
            if (profVal) profWrapper?.classList.add('is-valid'); else profWrapper?.classList.remove('is-valid');

            if (isMet) {
                collegeWrapper?.classList.remove('is-invalid');
                profWrapper?.classList.remove('is-invalid');
            }
            return isMet;
        };

        collegeInput?.addEventListener('input', checkOccupationRequirement);
        profInput?.addEventListener('input', checkOccupationRequirement);

        // Live validation for email
        const emailInput = document.getElementById('email');
        const emailHint = document.getElementById('email-hint');
        const emailWrapper = document.getElementById('email-field-wrapper');
        const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

        const validateEmailLive = () => {
            if (!emailInput || !emailHint) return;
            const val = emailInput.value.trim();
            if (!val) {
                emailHint.textContent = '';
                emailHint.className = 'field-live-feedback';
                emailWrapper?.classList.remove('is-valid', 'is-invalid');
                return;
            }
            if (emailRegex.test(val)) {
                emailHint.textContent = '✓ Valid email address format';
                emailHint.className = 'field-live-feedback is-valid';
                emailWrapper?.classList.add('is-valid');
                emailWrapper?.classList.remove('is-invalid');
            } else {
                emailHint.textContent = 'Please enter a valid email format (e.g. name@domain.com)';
                emailHint.className = 'field-live-feedback is-invalid';
                emailWrapper?.classList.add('is-invalid');
                emailWrapper?.classList.remove('is-valid');
            }
        };

        if (emailInput) {
            emailInput.addEventListener('input', validateEmailLive);
            emailInput.addEventListener('blur', validateEmailLive);
        }

        // 2a. Password Strength calculation & Live validation
        const pwInput = document.getElementById('password_hash');
        const confirmPwInput = document.getElementById('confirm_password');
        const pwHint = document.getElementById('password-hint');
        const confirmPwHint = document.getElementById('confirm-password-hint');
        const pwWrapper = document.getElementById('password-field-wrapper');
        const confirmPwWrapper = document.getElementById('confirm-password-field-wrapper');
        const pwStrengthContainer = document.getElementById('password-strength-container');
        const strengthText = document.getElementById('strength-text');

        const evaluatePasswordStrength = (pw) => {
            if (!pw) return { score: 0, label: 'Enter password', levelClass: '' };
            if (pw.length < MIN_PASSWORD) return { score: 1, label: `Too short (min ${MIN_PASSWORD})`, levelClass: 'strength-weak' };

            let score = 0;
            if (pw.length >= 8) score++;
            if (pw.length >= 12) score++;
            if (/[A-Z]/.test(pw)) score++;
            if (/[0-9]/.test(pw)) score++;
            if (/[^A-Za-z0-9]/.test(pw)) score++;

            if (score <= 2) {
                return { score: 1, label: 'Weak (add numbers/uppercase)', levelClass: 'strength-weak' };
            } else if (score <= 4) {
                return { score: 2, label: 'Medium (good password)', levelClass: 'strength-medium' };
            } else {
                return { score: 3, label: 'Strong (great password!)', levelClass: 'strength-strong' };
            }
        };

        const validatePasswordsLive = () => {
            const pwVal = pwInput?.value || '';
            const confirmVal = confirmPwInput?.value || '';

            // Password strength evaluation
            if (pwStrengthContainer && strengthText) {
                const strength = evaluatePasswordStrength(pwVal);
                pwStrengthContainer.className = 'password-strength-container ' + strength.levelClass;
                strengthText.innerHTML = `Password Strength: <span>${strength.label}</span>`;
            }

            // Password length check
            if (pwHint) {
                if (!pwVal) {
                    pwHint.textContent = '';
                    pwHint.className = 'field-live-feedback';
                    pwWrapper?.classList.remove('is-valid', 'is-invalid');
                } else if (pwVal.length < MIN_PASSWORD) {
                    pwHint.textContent = `At least ${MIN_PASSWORD} characters required (${pwVal.length}/${MIN_PASSWORD})`;
                    pwHint.className = 'field-live-feedback is-invalid';
                    pwWrapper?.classList.add('is-invalid');
                    pwWrapper?.classList.remove('is-valid');
                } else {
                    pwHint.textContent = `✓ Minimum ${MIN_PASSWORD} characters met`;
                    pwHint.className = 'field-live-feedback is-valid';
                    pwWrapper?.classList.add('is-valid');
                    pwWrapper?.classList.remove('is-invalid');
                }
            }

            // Confirm password matching check
            if (confirmPwHint) {
                if (!confirmVal) {
                    confirmPwHint.textContent = '';
                    confirmPwHint.className = 'field-live-feedback';
                    confirmPwWrapper?.classList.remove('is-valid', 'is-invalid');
                } else if (pwVal && confirmVal === pwVal) {
                    if (pwVal.length >= MIN_PASSWORD) {
                        confirmPwHint.textContent = '✓ Passwords match';
                        confirmPwHint.className = 'field-live-feedback is-valid';
                        confirmPwWrapper?.classList.add('is-valid');
                        confirmPwWrapper?.classList.remove('is-invalid');
                    } else {
                        confirmPwHint.textContent = `Passwords match, but min. ${MIN_PASSWORD} characters required`;
                        confirmPwHint.className = 'field-live-feedback is-invalid';
                        confirmPwWrapper?.classList.add('is-invalid');
                        confirmPwWrapper?.classList.remove('is-valid');
                    }
                } else {
                    confirmPwHint.textContent = '✕ Passwords do not match';
                    confirmPwHint.className = 'field-live-feedback is-invalid';
                    confirmPwWrapper?.classList.add('is-invalid');
                    confirmPwWrapper?.classList.remove('is-valid');
                }
            }
        };

        if (pwInput) {
            pwInput.addEventListener('input', validatePasswordsLive);
        }
        if (confirmPwInput) {
            confirmPwInput.addEventListener('input', validatePasswordsLive);
        }

        regForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const btn = regForm.querySelector('button[type="submit"]') || regForm.querySelector('button');
            const origHtml = btn.innerHTML;
            
            try {
                hideAlert('reg-alert');

                // Basic required fields check with auto-scroll
                const firstName = getVal('first_name');
                if (!firstName) {
                    focusAndScrollToField('first_name', "Please enter your first name.");
                    return;
                }

                const lastName = getVal('last_name');
                if (!lastName) {
                    focusAndScrollToField('last_name', "Please enter your last name.");
                    return;
                }

                // Email constraint
                const email = getVal('email');
                if (!email || !emailRegex.test(email)) {
                    focusAndScrollToField('email', "Please enter a valid email address (e.g. name@domain.com).");
                    return;
                }

                // Phone number constraint (10 digits, optional +91)
                const phone = getVal('phone_number');
                const cleanPhone = phone.replace(/[\s-]/g, '');
                if (!cleanPhone || !/^(\+91)?[0-9]{10}$/.test(cleanPhone)) {
                    focusAndScrollToField('phone_number', "Please enter a valid 10-digit mobile number.");
                    return;
                }

                // Date of birth constraint: Eligible range 14 to 60 years
                const dob = getVal('date_of_birth');
                if (dob) {
                    const dobDate = Utils.parseDate(dob);
                    if (dobDate > maxDobDate) {
                        focusAndScrollToField('date_of_birth', "Volunteers must be at least 14 years old.");
                        return;
                    }
                    if (dobDate < minDobDate) {
                        focusAndScrollToField('date_of_birth', "Volunteer age limit is up to 60 years.");
                        return;
                    }
                }

                // Gender & Blood Group constraints
                const gender = getVal('gender');
                if (!gender) {
                    focusAndScrollToField('gender', "Please select your Gender.");
                    return;
                }

                const bloodGroup = getVal('blood_group');
                if (!bloodGroup) {
                    focusAndScrollToField('blood_group', "Please select your Blood Group.");
                    return;
                }

                // Pre-flight check for the CHECK constraint: College or Profession
                const college = getVal('college_name');
                const prof = getVal('profession');
                if (!college && !prof) {
                    focusAndScrollToField('college_name', "Please provide either your College Name or Profession.");
                    return;
                }

                // Emergency contact phone constraint (if provided)
                const emergencyPhone = getVal('emergency_contact_number');
                if (emergencyPhone) {
                    const cleanEmergPhone = emergencyPhone.replace(/[\s-]/g, '');
                    if (!/^(\+91)?[0-9]{10}$/.test(cleanEmergPhone)) {
                        focusAndScrollToField('emergency_contact_number', "Please enter a valid 10-digit emergency contact number.");
                        return;
                    }
                }

                // Pincode constraint (6 digits if provided)
                const pincode = getVal('pincode');
                if (pincode && !/^[0-9]{6}$/.test(pincode.trim())) {
                    focusAndScrollToField('pincode', "Please enter a valid 6-digit postal pincode.");
                    return;
                }

                // Password validation & matching
                const password = getPassword('password_hash');
                const confirmPassword = getPassword('confirm_password');
                if (password.length < MIN_PASSWORD || password.length > MAX_PASSWORD) {
                    focusAndScrollToField('password_hash', `Password must have ${MIN_PASSWORD} to ${MAX_PASSWORD} characters.`);
                    return;
                }
                if (password !== confirmPassword) {
                    focusAndScrollToField('confirm_password', "Passwords do not match. Please verify your confirm password.");
                    return;
                }

                setButtonState(btn, true);

                const { data } = await ApiClient.request('/auth/register', 'POST', {
                    firstName, lastName, email, password,
                    phoneNumber: cleanPhone,
                    collegeName: college,
                    profession: prof,
                    dateOfBirth: dob || null,
                    gender, bloodGroup, pincode,
                    residentialAddress: getVal('residential_address'),
                    city: getVal('city'),
                    state: getVal('state'),
                    educationLevel: getVal('education_level'),
                    emergencyContactName: getVal('emergency_contact_name'),
                    emergencyContactRelation: getVal('emergency_contact_relation'),
                    emergencyContactNumber: emergencyPhone.replace(/[\s-]/g, ''),
                    medicalConditions: getVal('medical_conditions'),
                    languagesSpoken: getChecked('languages_spoken'),
                    skills: getChecked('skills'),
                    interestedActivities: getChecked('interested_activities'),
                });
                ApiClient.setUser(data.user);
                window.location.href = ApiClient.homePage(data.user.role);

            } catch (error) {
                showAlert('reg-alert', error.message || 'Registration failed. Please review your details.', 'error');
                document.getElementById('reg-alert')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                setButtonState(btn, false, origHtml);
            }
        });
    }

    // ==========================================
    // 4. ADMIN PORTAL LOGIN
    // ==========================================
    const adminLoginForm = document.getElementById('loginForm'); // Kept your specific ID
    if (adminLoginForm) {
        adminLoginForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const btn = document.getElementById('login-btn');
            const errBox = document.getElementById('error-msg');
            const errText = document.getElementById('error-text');
            const origHtml = btn.innerHTML;
            
            try {
                setButtonState(btn, true);
                errBox.style.display = 'none';
                
                const email = getVal('email');
                const password = getPassword('password');
                const response = await ApiClient.request('/auth/login', 'POST', { email, password });
                
                const user = response.data.user;

                if (user.role !== 'admin') {
                    await ApiClient.request('/auth/logout', 'POST');
                    throw new Error("Access Denied: Not an Admin.");
                }

                ApiClient.setUser(user);
                window.location.href = ApiClient.landingPage('admin', redirectAfterLogin);

            } catch (error) {
                errText.innerText = error.message;
                errBox.style.display = "flex";
                setButtonState(btn, false, origHtml);
            }
        });
    }

    // ==========================================
    // 6. FORGOT PASSWORD (MODAL & STANDALONE)
    // ==========================================
    const forgotLink = document.getElementById('forgot-password-link');
    const forgotModal = document.getElementById('forgot-password-modal');
    const forgotModalClose = document.getElementById('forgot-modal-close');

    if (forgotLink && forgotModal) {
        forgotLink.addEventListener('click', (e) => {
            e.preventDefault();
            forgotModal.classList.add('active');
            const emailInput = document.getElementById('forgot-modal-email');
            const loginEmail = document.getElementById('login-email');
            if (emailInput && loginEmail && loginEmail.value.trim()) {
                emailInput.value = loginEmail.value.trim();
            }
            emailInput?.focus();
        });

        forgotModalClose?.addEventListener('click', () => {
            forgotModal.classList.remove('active');
            hideAlert('forgot-modal-alert');
        });

        forgotModal.addEventListener('click', (e) => {
            if (e.target === forgotModal) {
                forgotModal.classList.remove('active');
                hideAlert('forgot-modal-alert');
            }
        });
    }

    // Modal Form submission
    const forgotModalForm = document.getElementById('forgot-password-modal-form');
    if (forgotModalForm) {
        forgotModalForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const btn = document.getElementById('forgot-modal-submit-btn') || forgotModalForm.querySelector('button[type="submit"]');
            const origHtml = btn.innerHTML;
            const email = getVal('forgot-modal-email');

            try {
                hideAlert('forgot-modal-alert');
                setButtonState(btn, true);

                const response = await ApiClient.request('/auth/forgot-password', 'POST', { email });
                const successMsg = response.message || "A password reset link has been sent to your email.";
                showAlert('forgot-modal-alert', successMsg, 'success');
                btn.disabled = true;
                btn.innerHTML = `<i data-lucide="check" style="width:18px;"></i> Reset Link Sent`;
                if (window.lucide) lucide.createIcons();
            } catch (error) {
                showAlert('forgot-modal-alert', error.message || "Failed to send reset link. Please try again.", 'error');
                setButtonState(btn, false, origHtml);
            }
        });
    }

    // Standalone Page Form submission (frontend/forgot-password.html)
    const forgotPageForm = document.getElementById('forgot-password-page-form');
    if (forgotPageForm) {
        forgotPageForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const btn = document.getElementById('forgot-page-submit-btn') || forgotPageForm.querySelector('button[type="submit"]');
            const origHtml = btn.innerHTML;
            const email = getVal('forgot-page-email');

            try {
                hideAlert('forgot-page-alert');
                setButtonState(btn, true);

                const response = await ApiClient.request('/auth/forgot-password', 'POST', { email });
                const successMsg = response.message || "A password reset link has been dispatched to your email address.";
                showAlert('forgot-page-alert', successMsg, 'success');
                btn.disabled = true;
                btn.innerHTML = `<i data-lucide="check" style="width:18px;"></i> Reset Link Sent`;
                if (window.lucide) lucide.createIcons();
            } catch (error) {
                showAlert('forgot-page-alert', error.message || "Failed to request password reset.", 'error');
                setButtonState(btn, false, origHtml);
            }
        });
    }

    // ==========================================
    // 7. RESET PASSWORD (POST /auth/reset-password/{userId}/{token})
    // ==========================================
    const resetPageForm = document.getElementById('reset-password-page-form');
    if (resetPageForm) {
        const tokenBadge = document.getElementById('token-detected-badge');
        const tokenBadgeText = document.getElementById('token-badge-text');
        const manualFields = document.getElementById('manual-token-fields');
        const hiddenUserIdInput = document.getElementById('hidden-user-id');
        const hiddenTokenInput = document.getElementById('hidden-token');
        const manualUserIdInput = document.getElementById('reset-user-id');
        const manualTokenInput = document.getElementById('reset-token');

        const linkInput = document.getElementById('reset-link-input');
        const parseLinkBtn = document.getElementById('btn-parse-link');
        const linkFeedback = document.getElementById('link-extract-feedback');
        const pasteGroup = document.getElementById('reset-link-paste-group');
        const togglePasteWrap = document.getElementById('toggle-paste-link-wrap');
        const togglePasteBtn = document.getElementById('btn-toggle-paste');

        // Account Details Card elements
        const accountCard = document.getElementById('account-info-card');
        const accountStatusLabel = document.getElementById('account-status-label');
        const accountBadgeChip = document.getElementById('account-badge-chip');
        const accountEmailRow = document.getElementById('account-email-row');
        const accountEmailText = document.getElementById('account-email-text');
        const accountIdText = document.getElementById('account-id-text');
        const accountExpiryRow = document.getElementById('account-expiry-row');
        const accountActionRow = document.getElementById('account-action-row');
        const btnRequestFreshToken = document.getElementById('btn-request-fresh-token');
        const accountEmailGroup = document.getElementById('account-email-input-group');
        const resetUserEmailInput = document.getElementById('reset-user-email');

        // Helper to safely decode JWT base64url payload
        const decodeJwtPayload = (jwtToken) => {
            if (!jwtToken || typeof jwtToken !== 'string') return null;
            const parts = jwtToken.split('.');
            if (parts.length < 2) return null;
            try {
                let base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
                while (base64.length % 4 !== 0) {
                    base64 += '=';
                }
                const jsonPayload = decodeURIComponent(
                    atob(base64)
                        .split('')
                        .map(c => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
                        .join('')
                );
                return JSON.parse(jsonPayload);
            } catch (e) {
                try {
                    return JSON.parse(atob(parts[1]));
                } catch (_) {
                    return null;
                }
            }
        };

        // Helper to request a brand new reset link for the user
        const requestFreshResetLink = async (targetEmail, triggeringBtn = null) => {
            let email = (targetEmail || (accountEmailText && accountEmailText.textContent.trim()) || (resetUserEmailInput && resetUserEmailInput.value.trim()) || '').trim();
            if (!email) {
                const entered = await Dialog.prompt("Please enter your account email address to receive a fresh reset link:", { type: 'email', autocomplete: 'email' });
                if (!entered || !entered.trim()) return;
                email = entered.trim();
            }

            let origBtnHtml = '';
            if (triggeringBtn) {
                origBtnHtml = triggeringBtn.innerHTML;
                triggeringBtn.disabled = true;
                triggeringBtn.innerHTML = `<i data-lucide="loader-2" style="width: 14px; animation: spin 1s linear infinite;"></i> Requesting New Link...`;
                if (window.lucide) lucide.createIcons();
            }

            try {
                await ApiClient.request('/auth/forgot-password', 'POST', { email });
                showAlert('reset-page-alert', `If ${email} belongs to an account, a new reset link is on its way. Open the link from your inbox, or paste it below.`, 'success');
                if (pasteGroup) pasteGroup.style.display = 'block';
                if (togglePasteWrap) togglePasteWrap.style.display = 'none';
                if (linkInput) {
                    linkInput.focus();
                    linkInput.placeholder = "Paste the fresh link from your email...";
                }
            } catch (err) {
                showAlert('reset-page-alert', err.message || "Failed to generate new reset link. Please try again or visit the Forgot Password page.", 'error');
            } finally {
                if (triggeringBtn) {
                    triggeringBtn.disabled = false;
                    triggeringBtn.innerHTML = origBtnHtml;
                    if (window.lucide) lucide.createIcons();
                }
            }
        };

        if (btnRequestFreshToken) {
            btnRequestFreshToken.addEventListener('click', (e) => {
                e.preventDefault();
                const email = (accountEmailText && accountEmailText.textContent.trim()) || (resetUserEmailInput && resetUserEmailInput.value.trim());
                requestFreshResetLink(email, btnRequestFreshToken);
            });
        }

        // Helper to parse reset links in any format (URL, pathname, query params, hash, or raw string)
        const parseResetLink = (linkStr) => {
            if (!linkStr || typeof linkStr !== 'string') return null;
            linkStr = linkStr.trim();
            if (!linkStr) return null;

            let userId = null;
            let token = null;

            try {
                // Ensure proper protocol for URL constructor
                const testUrl = (linkStr.startsWith('http://') || linkStr.startsWith('https://'))
                    ? linkStr
                    : 'https://placeholder.local/' + linkStr.replace(/^\/+/, '');
                const urlObj = new URL(testUrl);

                // 1. Check query parameters (?userId=...&token=...)
                userId = urlObj.searchParams.get('userId') || urlObj.searchParams.get('user_id') || urlObj.searchParams.get('id');
                token = urlObj.searchParams.get('token') || urlObj.searchParams.get('t');

                // 2. Check path segments (/reset-password/:userId/:token or /frontend/reset-password.html/:userId/:token)
                if (!userId || !token) {
                    const segments = urlObj.pathname.split('/').filter(Boolean);
                    const resetIdx = segments.findIndex(s => {
                        const lower = s.toLowerCase();
                        return lower === 'reset-password' || lower === 'reset-password.html';
                    });
                    if (resetIdx !== -1 && segments.length >= resetIdx + 3) {
                        userId = segments[resetIdx + 1];
                        token = segments[resetIdx + 2];
                    }
                }
            } catch (e) {
                // URL parsing failed, fall through to regex
            }

            // 3. Fallback regex matching for standard UUID and JWT anywhere in the string
            if (!userId) {
                const uuidMatch = linkStr.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i);
                if (uuidMatch) userId = uuidMatch[0];
            }
            if (!token) {
                const jwtMatch = linkStr.match(/eyJ[a-zA-Z0-9_-]+\.eyJ[a-zA-Z0-9_-]+\.[a-zA-Z0-9_.-]+/);
                if (jwtMatch) token = jwtMatch[0];
            }

            // 4. Secondary fallback regex for path segment (/reset-password/UUID/TOKEN)
            if (!userId || !token) {
                const pathMatch = linkStr.match(/reset-password(?:\.html)?\/([a-zA-Z0-9_-]+)\/([a-zA-Z0-9_.-]+)/i);
                if (pathMatch) {
                    if (!userId) userId = pathMatch[1];
                    if (!token) token = pathMatch[2];
                }
            }

            // 5. Secondary fallback regex for query parameters
            if (!userId) {
                const uMatch = linkStr.match(/[?&](?:userId|user_id|id)=([a-zA-Z0-9_-]+)/i);
                if (uMatch) userId = uMatch[1];
            }
            if (!token) {
                const tMatch = linkStr.match(/[?&](?:token|t)=([a-zA-Z0-9_.-]+)/i);
                if (tMatch) token = tMatch[1];
            }

            // Decode JWT payload to retrieve user email and fallback userId
            let payload = null;
            if (token) {
                payload = decodeJwtPayload(token);
                if (payload && !userId && (payload.userId || payload.user_id || payload.id)) {
                    userId = payload.userId || payload.user_id || payload.id;
                }
            }

            if (userId && token) {
                return { userId, token, payload };
            }
            return null;
        };

        // Helper to apply and enter extracted details into the page
        const applyExtractedDetails = (data, fromInput = false) => {
            const { userId, token, payload } = data;

            // Populate hidden inputs for form submission
            if (hiddenUserIdInput) hiddenUserIdInput.value = userId;
            if (hiddenTokenInput) hiddenTokenInput.value = token;

            // Populate manual inputs
            if (manualUserIdInput) manualUserIdInput.value = userId;
            if (manualTokenInput) manualTokenInput.value = token;

            // Update Account Details Card
            if (accountCard) {
                accountCard.style.display = 'block';

                if (accountIdText) {
                    accountIdText.textContent = userId;
                }

                // If email is present in payload, enter into email input and display
                const email = payload && (payload.email || payload.userEmail || payload.sub);
                if (email) {
                    if (accountEmailText) accountEmailText.textContent = email;
                    if (accountEmailRow) accountEmailRow.style.display = 'block';
                    if (resetUserEmailInput) resetUserEmailInput.value = email;
                    if (accountEmailGroup) accountEmailGroup.style.display = 'block';
                } else {
                    if (accountEmailRow) accountEmailRow.style.display = 'none';
                    if (accountEmailGroup) accountEmailGroup.style.display = 'none';
                }

                // Handle token expiration verification
                if (payload && payload.exp) {
                    const expMs = payload.exp * 1000;
                    const isExpired = expMs < Date.now();
                    const expDateStr = new Date(expMs).toLocaleString(undefined, {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit'
                    });

                    if (isExpired) {
                        if (accountStatusLabel) accountStatusLabel.textContent = 'Reset Link Expired';
                        if (accountBadgeChip) {
                            accountBadgeChip.textContent = 'Expired';
                            accountBadgeChip.style.background = '#DC2626';
                        }
                        if (accountCard) {
                            accountCard.style.background = '#FEF2F2';
                            accountCard.style.borderColor = '#FECACA';
                        }
                        if (accountExpiryRow) {
                            accountExpiryRow.innerHTML = `<span style="color: #DC2626; font-weight: 700;">Link expired on ${expDateStr}.</span> Security tokens are valid for 15 minutes.`;
                        }
                        if (accountActionRow) {
                            accountActionRow.style.display = 'block';
                        }
                        showAlert(
                            'reset-page-alert',
                            `This reset link expired on ${expDateStr}. Links work for 15 minutes.`,
                            'info',
                            '<div style="margin-top: 8px;"><button type="button" id="btn-alert-resend-fresh" class="btn btn-primary" style="font-size: 12.5px; padding: 6px 12px; border-radius: 8px; font-weight: 700;"><i data-lucide="refresh-cw" style="width: 14px;"></i> Request Fresh Reset Link</button></div>',
                        );
                        const alertResendBtn = document.getElementById('btn-alert-resend-fresh');
                        if (alertResendBtn) {
                            alertResendBtn.addEventListener('click', (e) => {
                                e.preventDefault();
                                requestFreshResetLink(email, alertResendBtn);
                            });
                        }
                    } else {
                        if (accountStatusLabel) accountStatusLabel.textContent = 'Valid Reset Link Detected';
                        if (accountBadgeChip) {
                            accountBadgeChip.textContent = 'Active';
                            accountBadgeChip.style.background = '#16A34A';
                        }
                        if (accountCard) {
                            accountCard.style.background = '#F0FDF4';
                            accountCard.style.borderColor = '#BBF7D0';
                        }
                        if (accountExpiryRow) {
                            accountExpiryRow.innerHTML = `<span style="color: #166534;">Token active and valid until ${expDateStr}.</span>`;
                        }
                        if (accountActionRow) {
                            accountActionRow.style.display = 'none';
                        }
                    }
                } else if (accountExpiryRow) {
                    accountExpiryRow.textContent = 'Token attached and ready to set new password.';
                }
            }

            // Security token badge
            if (tokenBadge) {
                tokenBadge.style.display = 'inline-flex';
                if (tokenBadgeText) {
                    const shortId = userId.length > 8 ? `${userId.slice(0, 8)}...` : userId;
                    tokenBadgeText.textContent = `Reset link detected (${shortId})`;
                }
            }

            if (manualFields) {
                manualFields.style.display = 'none';
            }

            // If parsed on initial URL load, collapse paste group to streamline UI
            if (!fromInput) {
                if (pasteGroup && togglePasteWrap) {
                    pasteGroup.style.display = 'none';
                    togglePasteWrap.style.display = 'block';
                }
                const newPwInput = document.getElementById('reset-new-password');
                if (newPwInput) setTimeout(() => newPwInput.focus(), 150);
            }

            // Feedback when filled via the input
            if (fromInput && linkFeedback) {
                linkFeedback.style.display = 'block';
                linkFeedback.style.color = '#166534';
                linkFeedback.innerHTML = `<span style="display: inline-flex; align-items: center; gap: 5px;"><i data-lucide="check-circle" style="width: 14px;"></i> Reset details auto-fetched and entered!</span>`;
                if (window.lucide) lucide.createIcons();

                const newPwInput = document.getElementById('reset-new-password');
                if (newPwInput) newPwInput.focus();
            }

            if (window.lucide) lucide.createIcons();
        };

        // Step 1: Detect userId and token from existing browser URL (Path or Query Parameter)
        const initialParsed = parseResetLink(window.location.href);
        if (initialParsed) {
            if (linkInput) linkInput.value = window.location.href;
            applyExtractedDetails(initialParsed, false);
        } else {
            if (manualFields) manualFields.style.display = 'block';
            if (tokenBadge) tokenBadge.style.display = 'none';
        }

        // Toggle paste link box if user wants to use a different link
        if (togglePasteBtn && pasteGroup && togglePasteWrap) {
            togglePasteBtn.addEventListener('click', () => {
                const isHidden = pasteGroup.style.display === 'none';
                pasteGroup.style.display = isHidden ? 'block' : 'none';
                togglePasteBtn.innerHTML = isHidden
                    ? `<i data-lucide="chevron-up" style="width: 14px; height: 14px;"></i> Hide Link Box`
                    : `<i data-lucide="link-2" style="width: 14px; height: 14px;"></i> Using a different link?`;
                if (window.lucide) lucide.createIcons();
                if (isHidden && linkInput) linkInput.focus();
            });
        }

        // Handler for parsing pasted/entered link
        const handleProcessLink = () => {
            const rawVal = linkInput ? linkInput.value.trim() : '';
            if (!rawVal) {
                if (linkFeedback) {
                    linkFeedback.style.display = 'block';
                    linkFeedback.style.color = '#991B1B';
                    linkFeedback.innerHTML = `<span style="display: inline-flex; align-items: center; gap: 5px;"><i data-lucide="alert-circle" style="width: 14px;"></i> Please paste a link first.</span>`;
                    if (window.lucide) lucide.createIcons();
                }
                return;
            }

            const parsed = parseResetLink(rawVal);
            if (parsed) {
                applyExtractedDetails(parsed, true);
            } else {
                if (linkFeedback) {
                    linkFeedback.style.display = 'block';
                    linkFeedback.style.color = '#991B1B';
                    linkFeedback.innerHTML = `<span style="display: inline-flex; align-items: center; gap: 5px;"><i data-lucide="alert-circle" style="width: 14px;"></i> Could not find both User ID and Token in the link. Please check the URL or use manual fields below.</span>`;
                    if (window.lucide) lucide.createIcons();
                }
                if (manualFields) manualFields.style.display = 'block';
            }
        };

        if (parseLinkBtn) {
            parseLinkBtn.addEventListener('click', (e) => {
                e.preventDefault();
                handleProcessLink();
            });
        }

        if (linkInput) {
            linkInput.addEventListener('paste', () => {
                setTimeout(handleProcessLink, 50);
            });
            linkInput.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    handleProcessLink();
                }
            });
        }

        // Toggle Password Visibility Handlers (Reusing shared helper)
        setupPwToggle('toggle-new-pw', 'reset-new-password');
        setupPwToggle('toggle-confirm-pw', 'reset-confirm-password');

        // Form Submit Handler
        resetPageForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const btn = document.getElementById('reset-page-submit-btn') || resetPageForm.querySelector('button[type="submit"]');
            const origHtml = btn.innerHTML;

            const userId = (hiddenUserIdInput && hiddenUserIdInput.value.trim()) || getVal('reset-user-id');
            const token = (hiddenTokenInput && hiddenTokenInput.value.trim()) || getVal('reset-token');
            const newPassword = getPassword('reset-new-password');
            const confirmPassword = getPassword('reset-confirm-password');

            try {
                hideAlert('reset-page-alert');

                if (!userId) {
                    throw new Error("User ID is missing. Paste your reset link in the box above or enter your User ID.");
                }
                if (!token) {
                    throw new Error("Security Token is missing. Paste your reset link in the box above or enter your token.");
                }
                if (newPassword.length < MIN_PASSWORD || newPassword.length > MAX_PASSWORD) {
                    throw new Error(`Password must have ${MIN_PASSWORD} to ${MAX_PASSWORD} characters.`);
                }
                if (newPassword !== confirmPassword) {
                    throw new Error("Passwords do not match. Please re-enter.");
                }

                setButtonState(btn, true);

                const response = await ApiClient.request(
                    `/auth/reset-password/${encodeURIComponent(userId)}/${encodeURIComponent(token)}`,
                    'POST',
                    { newPassword }
                );

                const successMsg = (response && response.message) || "Password reset successfully! Redirecting you to sign in...";
                showAlert('reset-page-alert', successMsg, 'success');
                btn.disabled = true;
                btn.innerHTML = `<i data-lucide="check" style="width:18px;"></i> Password Updated!`;
                if (window.lucide) lucide.createIcons();

                // Smooth redirect to login page after 2 seconds
                setTimeout(() => {
                    window.location.href = '/frontend/login.html';
                }, 2000);

            } catch (error) {
                const errorMsg = error.message || "Failed to reset password. The link or token may be invalid or expired.";
                const isExpiredOrInvalid = /expired|invalid/i.test(errorMsg);

                if (isExpiredOrInvalid) {
                    const email = (accountEmailText && accountEmailText.textContent.trim()) || (resetUserEmailInput && resetUserEmailInput.value.trim());
                    showAlert(
                        'reset-page-alert', errorMsg, 'error',
                        '<div style="display: flex; gap: 8px; flex-wrap: wrap; margin-top: 8px;"><button type="button" id="btn-submit-resend-fresh" class="btn btn-primary" style="font-size: 12.5px; padding: 6px 12px; border-radius: 8px; font-weight: 700;"><i data-lucide="refresh-cw" style="width: 14px;"></i> Request Fresh Link</button><a href="/frontend/forgot-password.html" class="btn btn-outline" style="font-size: 12.5px; padding: 6px 12px; border-radius: 8px; text-decoration: none; font-weight: 600;">Use Another Email</a></div>',
                    );
                    const submitResendBtn = document.getElementById('btn-submit-resend-fresh');
                    if (submitResendBtn) {
                        submitResendBtn.addEventListener('click', (e) => {
                            e.preventDefault();
                            requestFreshResetLink(email, submitResendBtn);
                        });
                    }
                    if (accountActionRow) accountActionRow.style.display = 'block';
                } else {
                    showAlert('reset-page-alert', errorMsg, 'error');
                }
                setButtonState(btn, false, origHtml);
            }
        });
    }
});