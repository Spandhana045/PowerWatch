/**
 * PowerWatch - Resident Portal & Resident Dashboard Controller
 * Connects registration, login, outage complaints with photo upload,
 * status tracking (Submitted, In Progress, Resolved), electricity bills,
 * maintenance and support requests, outage history, recent activity, and notifications.
 */

let currentOutagePhotoData = null;
let currentOutagePhotoName = null;
let currentUploadedPhotoData = null;
let currentUploadedPhotoName = null;
let currentOutagePhotoFile = null;
let currentMaintenancePhotoFile = null;
let currentResidentProfile = null;

async function fetchResearchPapers() {
    if (typeof supabaseClient === "undefined") {
        throw new Error("Supabase is not configured.");
    }

    const { data, error } = await supabaseClient
        .from("research_papers")
        .select("*");
    if (error) throw error;
    return data;
}

async function fetchSurveySummary() {
    if (typeof supabaseClient === "undefined") {
        throw new Error("Supabase is not configured.");
    }

    const { data, error } = await supabaseClient
        .from("survey_summary")
        .select("*");
    if (error) throw error;
    return data;
}

window.fetchResearchPapers = fetchResearchPapers;
window.fetchSurveySummary = fetchSurveySummary;

async function displayResearchPapers() {
    const container = document.getElementById("research-papers-container");
    if (!container) return;

    container.textContent = "Loading research papers...";
    try {
        const papers = await fetchResearchPapers();
        container.replaceChildren();

        if (!papers || papers.length === 0) {
            container.textContent = "No research papers found.";
            return;
        }

        papers.forEach((paper) => {
            const article = document.createElement("article");
            const title = document.createElement("h4");
            title.textContent = paper.Title ?? "";
            article.appendChild(title);

            ["Paper_ID", "Year", "Authors", "Objective", "Key_Findings"].forEach((field) => {
                const paragraph = document.createElement("p");
                const label = document.createElement("strong");
                label.textContent = `${field}: `;
                paragraph.appendChild(label);
                paragraph.appendChild(document.createTextNode(paper[field] ?? ""));
                article.appendChild(paragraph);
            });

            container.appendChild(article);
        });
    } catch (error) {
        console.error("Unable to display research papers:", error);
        container.textContent = `Unable to load research papers: ${error.message || "Please try again."}`;
    }
}

async function displaySurveySummary() {
    const container = document.getElementById("survey-summary-container");
    if (!container) return;

    container.textContent = "Loading survey summary...";
    try {
        const summaries = await fetchSurveySummary();
        container.replaceChildren();

        if (!summaries || summaries.length === 0) {
            container.textContent = "No survey summary records found.";
            return;
        }

        summaries.forEach((summary) => {
            const article = document.createElement("article");
            const category = document.createElement("h4");
            category.textContent = summary.Category ?? "";
            article.appendChild(category);

            const details = document.createElement("p");
            details.textContent = summary.Details ?? "";
            article.appendChild(details);

            container.appendChild(article);
        });
    } catch (error) {
        console.error("Unable to display survey summary:", error);
        container.textContent = `Unable to load survey summary: ${error.message || "Please try again."}`;
    }
}

// ==========================================
// AUTHENTICATION & LOGIN INTEGRATION
// ==========================================
function showRegistration() {
    document.getElementById("resident-auth-form").hidden = false;
    document.getElementById("resident-password-recovery-form").hidden = true;
    document.getElementById("resident-forgot-password-link").hidden = true;
    document.getElementById("toggle-form-text").hidden = false;
    document.querySelector(".demo-login-box").hidden = false;
    document.getElementById("form-title").innerText = "Resident Registration";
    document.getElementById("form-subtitle").innerText = "Create your Munnekollal Resident Account";
    document.getElementById("name-field-group").style.display = "block";
    document.getElementById("resident-name").required = true;
    document.getElementById("resident-password").autocomplete = "new-password";
    document.getElementById("resident-password").minLength = 6;
    const btn = document.getElementById("auth-submit-btn");
    if (btn) btn.innerText = "Register & Open Dashboard";

    document.getElementById("toggle-form-text").innerHTML =
        'Already have an account? <a href="#" onclick="showLogin();return false;" style="color:#1765c1;font-weight:600;text-decoration:none;">Login here</a>';
    document.getElementById("login-message").innerText = "";
}

function showLogin() {
    document.getElementById("resident-auth-form").hidden = false;
    document.getElementById("resident-password-recovery-form").hidden = true;
    document.getElementById("resident-forgot-password-link").hidden = false;
    document.getElementById("toggle-form-text").hidden = false;
    document.querySelector(".demo-login-box").hidden = false;
    const recoveryMessage = document.getElementById("resident-password-recovery-message");
    if (recoveryMessage) recoveryMessage.innerText = "";
    document.getElementById("form-title").innerText = "Resident Login";
    document.getElementById("form-subtitle").innerText = "Enter your registered mobile credentials";
    document.getElementById("name-field-group").style.display = "none";
    document.getElementById("resident-name").required = false;
    document.getElementById("resident-password").autocomplete = "current-password";
    document.getElementById("resident-password").removeAttribute("minlength");
    const btn = document.getElementById("auth-submit-btn");
    if (btn) btn.innerText = "Login";

    document.getElementById("toggle-form-text").innerHTML =
        'New resident? <a href="#" onclick="showRegistration();return false;" style="color:#1765c1;font-weight:600;text-decoration:none;">Register here</a>';
    document.getElementById("login-message").innerText = "";
}

function showResidentPasswordRecovery() {
    const mobile = document.getElementById("resident-mobile").value.trim();
    document.getElementById("form-title").innerText = "Reset Your Password";
    document.getElementById("form-subtitle").innerText = "Enter the mobile number used for your resident account";
    document.getElementById("resident-auth-form").hidden = true;
    document.getElementById("resident-password-recovery-form").hidden = false;
    document.getElementById("toggle-form-text").hidden = true;
    document.querySelector(".demo-login-box").hidden = true;
    document.getElementById("resident-recovery-mobile").value = mobile;
    document.getElementById("resident-password-recovery-message").innerText = "";
    document.getElementById("resident-recovery-mobile").focus();
}

async function handleResidentPasswordRecovery(event) {
    event.preventDefault();
    const mobile = document.getElementById("resident-recovery-mobile").value.trim();
    const message = document.getElementById("resident-password-recovery-message");
    const submitButton = document.getElementById("resident-password-recovery-submit");
    message.style.color = "#475569";

    if (!/^[0-9]{10}$/.test(mobile)) {
        message.style.color = "#dc2626";
        message.innerText = "Enter a valid 10-digit mobile number.";
        return;
    }
    if (typeof supabaseClient === "undefined") {
        message.style.color = "#dc2626";
        message.innerText = "Password recovery is unavailable right now. Please contact support.";
        return;
    }

    try {
        submitButton.disabled = true;
        const { error } = await supabaseClient.functions.invoke("resident-recovery", {
            body: { action: "request-reset", mobile }
        });
        if (error) throw error;

        message.style.color = "#15803d";
        message.innerText =
            "If a resident account with a verified recovery email matches those details, a reset link will be sent. If no email arrives, contact support.";
    } catch {
        message.style.color = "#dc2626";
        message.innerText = "We couldn't process the request. Please try again later or contact support.";
    } finally {
        submitButton.disabled = false;
    }
}

function handleAuthSubmit(event) {
    if (event) event.preventDefault();
    const nameGroup = document.getElementById("name-field-group");
    if (nameGroup && nameGroup.style.display !== "none") {
        residentRegister();
    } else {
        residentLogin();
    }
}

function toResidentAuthEmail(mobileOrEmail) {
    const val = (mobileOrEmail || "").trim();
    return val.includes("@") ? val : `${val}@powerwatch.app`;
}

function setResidentAuthMessage(message, color) {
    const msgElem = document.getElementById("login-message");
    if (!msgElem) return;
    msgElem.style.color = color;
    msgElem.innerText = message;
}

async function residentRegister() {
    const name = document.getElementById("resident-name").value.trim();
    const mobile = document.getElementById("resident-mobile").value.trim();
    const password = document.getElementById("resident-password").value;
    const submitBtn = document.getElementById("auth-submit-btn");

    if (!name || !mobile || !password) {
        setResidentAuthMessage("Please fill in your name, mobile number, and password.", "#dc2626");
        return;
    }

    if (!/^\d{10}$/.test(mobile)) {
        setResidentAuthMessage("Please enter a valid 10-digit mobile number.", "#dc2626");
        return;
    }

    if (password.length < 6) {
        setResidentAuthMessage("Password should be at least 6 characters long.", "#dc2626");
        return;
    }

    if (typeof supabaseClient === "undefined") {
        setResidentAuthMessage("Supabase is not configured. Please contact the administrator.", "#dc2626");
        return;
    }

    const genResId = "PW-RES-" + Math.floor(1000 + Math.random() * 9000);
    const meterNo = "MKL-" + Math.floor(1000 + Math.random() * 9000) + "-D";
    const email = toResidentAuthEmail(mobile);
    let authUserCreated = false;

    try {
        if (submitBtn) submitBtn.disabled = true;
        setResidentAuthMessage("Creating your Supabase resident account...", "#1765c1");

        const { data, error } = await supabaseClient.auth.signUp({
            email,
            password,
            options: {
                data: {
                    name,
                    mobile,
                    consumer_id: genResId,
                    meter_no: meterNo,
                    address: "Munnekollal, Ward 85, Bengaluru",
                    locality: "Munnekollal, Bengaluru",
                    load: "3.00 kW"
                }
            }
        });
        if (error) throw error;
        if (!data.user) throw new Error("Supabase did not return the new user account.");
        authUserCreated = true;

        if (!data.session) {
            setResidentAuthMessage(
                "Your account was created. Complete the confirmation step sent by Supabase, then log in to finish setting up your resident profile.",
                "#1765c1"
            );
            return;
        }

        const { data: residentProfile, error: profileError } =
            await supabaseClient.rpc("claim_resident_profile");
        if (profileError) throw profileError;

        setResidentSession(residentProfile);
        showPowerWatchToast("Registration successful! Welcome, " + name);
    } catch (err) {
        console.error("Supabase registration error:", err);

        if (authUserCreated) {
            try {
                const { error: signOutError } = await supabaseClient.auth.signOut();
                if (signOutError) console.error("Supabase cleanup sign-out error:", signOutError);
            } catch (signOutError) {
                console.error("Supabase cleanup sign-out error:", signOutError);
            }
        }

        if (err.code === "23505") {
            const duplicateField = `${err.message || ""} ${err.details || ""} ${err.hint || ""}`;
            setResidentAuthMessage(
                /mobile/i.test(duplicateField)
                    ? "This mobile number is already registered. Please log in."
                    : "A resident profile already exists for this account. Please log in or contact the administrator.",
                "#dc2626"
            );
        } else if (/already registered|email_exists/i.test(err.message || "")) {
            setResidentAuthMessage("An account with this mobile number already exists. Please log in.", "#dc2626");
        } else if (authUserCreated) {
            setResidentAuthMessage(
                "Your Supabase account was created, but the resident details could not be saved. Check the residents table columns and RLS policies, then contact the administrator.",
                "#dc2626"
            );
        } else if (err.code === "weak_password" || err.status === 422) {
            setResidentAuthMessage("Password must be at least 6 characters long.", "#dc2626");
        } else {
            setResidentAuthMessage(err.message || "Registration failed. Please try again.", "#dc2626");
        }
    } finally {
        if (submitBtn) submitBtn.disabled = false;
    }
}

async function residentLogin() {
    const mobile = document.getElementById("resident-mobile").value.trim();
    const password = document.getElementById("resident-password").value;
    const submitBtn = document.getElementById("auth-submit-btn");

    if (!mobile || !password) {
        setResidentAuthMessage("Please enter your mobile number and password.", "#dc2626");
        return;
    }

    if (!/^\d{10}$/.test(mobile)) {
        setResidentAuthMessage("Please enter a valid 10-digit mobile number.", "#dc2626");
        return;
    }

    if (typeof supabaseClient === "undefined") {
        setResidentAuthMessage("Supabase is not configured. Please contact the administrator.", "#dc2626");
        return;
    }

    let authSucceeded = false;
    try {
        if (submitBtn) submitBtn.disabled = true;
        setResidentAuthMessage("Authenticating with Supabase...", "#1765c1");

        const email = toResidentAuthEmail(mobile);
        const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });
        if (error) throw error;
        authSucceeded = true;

        let { data: profile, error: profileError } = await supabaseClient
            .from("residents")
            .select("id, user_id, name, mobile, role, consumer_id, locality, address, recovery_email, recovery_email_verified_at")
            .eq("user_id", data.user.id)
            .maybeSingle();
        if (profileError) throw profileError;

        if (!profile) {
            const { data: claimedProfile, error: claimError } =
                await supabaseClient.rpc("claim_resident_profile");
            if (claimError) throw claimError;
            profile = Array.isArray(claimedProfile) ? claimedProfile[0] : claimedProfile;
        }

        if (!profile || profile.role !== "resident") {
            const { error: signOutError } = await supabaseClient.auth.signOut();
            if (signOutError) console.error("Supabase access-denied sign-out error:", signOutError);
            setResidentAuthMessage("Access denied: This account is not registered as a resident.", "#dc2626");
            return;
        }

        setResidentSession(profile);
        showPowerWatchToast("Welcome back, " + profile.name + "!");
    } catch (err) {
        console.error("Supabase login error:", err);
        if (authSucceeded) {
            try {
                const { error: signOutError } = await supabaseClient.auth.signOut();
                if (signOutError) console.error("Supabase profile-verification sign-out error:", signOutError);
            } catch (signOutError) {
                console.error("Supabase profile-verification sign-out error:", signOutError);
            }
            setResidentAuthMessage(
                "Signed in, but unable to verify your resident profile. Check the residents table and its SELECT RLS policy.",
                "#dc2626"
            );
        } else if (/invalid login credentials|invalid_credentials/i.test(err.message || "")) {
            setResidentAuthMessage(
                "Invalid mobile number or password. Please verify your credentials or register first.",
                "#dc2626"
            );
        } else {
            setResidentAuthMessage(err.message || "Login failed. Please try again.", "#dc2626");
        }
    } finally {
        if (submitBtn) submitBtn.disabled = false;
    }
}

async function restoreSupabaseResidentSession() {
    try {
        const { data, error } = await supabaseClient.auth.getSession();
        if (error) throw error;
        if (!data.session) return;

        let { data: profile, error: profileError } = await supabaseClient
            .from("residents")
            .select("id, user_id, name, mobile, role, consumer_id, locality, address, recovery_email, recovery_email_verified_at")
            .eq("user_id", data.session.user.id)
            .maybeSingle();
        if (profileError) throw profileError;

        if (!profile) {
            const { data: claimedProfile, error: claimError } =
                await supabaseClient.rpc("claim_resident_profile");
            if (claimError) throw claimError;
            profile = Array.isArray(claimedProfile) ? claimedProfile[0] : claimedProfile;
        }

        if (!profile || profile.role !== "resident") {
            const { error: signOutError } = await supabaseClient.auth.signOut();
            if (signOutError) console.error("Supabase invalid-session sign-out error:", signOutError);
            setResidentAuthMessage("This account does not have a resident profile.", "#dc2626");
            return;
        }

        setResidentSession(profile);
    } catch (err) {
        console.error("[PowerWatch] Failed to verify Supabase resident session:", err);
        setResidentAuthMessage("Unable to verify your account. Please sign in again.", "#dc2626");
    }
}

function startResidentRegistration() {
    showRegistration();
    document.getElementById("resident-name").focus();
}

function setResidentSession(profile) {
    currentResidentProfile = profile;
    const name = profile.name || "Resident";
    const mobile = profile.mobile || "";

    const msgElem = document.getElementById("login-message");
    if (msgElem) {
        msgElem.style.color = "#15803d";
        msgElem.innerText = "Login successful! Welcome, " + name;
    }

    applyLoggedInUI(profile);
}

function renderResidentRecoveryEmail(profile) {
    const status = document.getElementById("resident-recovery-email-status");
    const emailInput = document.getElementById("resident-recovery-email");
    const message = document.getElementById("resident-recovery-email-message");
    const currentPassword = document.getElementById("resident-recovery-current-password");
    if (!status || !emailInput) return;

    emailInput.value = profile.recovery_email || "";
    if (profile.recovery_email && profile.recovery_email_verified_at) {
        status.innerText =
            `Verified recovery email: ${profile.recovery_email}. A new address must be verified before it replaces this one.`;
        status.style.color = "#15803d";
    } else {
        status.innerText = "No verified recovery email is on file. Add one now so you can recover your account later.";
        status.style.color = "#475569";
    }

    if (message) message.innerText = "";
    if (currentPassword) currentPassword.value = "";
}

async function handleResidentRecoveryEmailSubmit(event) {
    event.preventDefault();
    const email = document.getElementById("resident-recovery-email").value.trim();
    const currentPassword = document.getElementById("resident-recovery-current-password").value;
    const message = document.getElementById("resident-recovery-email-message");
    const submitButton = document.getElementById("resident-recovery-email-submit");
    message.style.color = "#475569";

    if (!email || !currentPassword) {
        message.style.color = "#dc2626";
        message.innerText = "Enter a recovery email and confirm your current password.";
        return;
    }
    if (typeof supabaseClient === "undefined") {
        message.style.color = "#dc2626";
        message.innerText = "Recovery email setup is unavailable right now. Please contact support.";
        return;
    }

    try {
        submitButton.disabled = true;
        const { data, error } = await supabaseClient.functions.invoke("resident-recovery", {
            body: { action: "save-email", email, currentPassword }
        });
        if (error) {
            const status = error.context && error.context.status;
            if (status === 401) throw new Error("Current password could not be verified. Sign in again and retry.");
            if (status === 429) throw new Error("Too many requests. Please wait before trying again.");
            throw new Error("Unable to send a verification link. Please try again later.");
        }

        message.style.color = "#15803d";
        message.innerText = data.message;
        document.getElementById("resident-recovery-current-password").value = "";
    } catch (error) {
        message.style.color = "#dc2626";
        message.innerText = error.message || "Unable to set up a recovery email. Please try again.";
    } finally {
        submitButton.disabled = false;
    }
}

function checkLoginState() {
    clearResidentSession();
}

function clearResidentSession() {
    currentResidentProfile = null;
    stopPowerWatchRealtime();
    clearPowerWatchData();

    const dashboard = document.getElementById("resident-dashboard");
    const login = document.getElementById("resident-login");
    const portalLink = document.getElementById("nav-portal-link");
    const loggedInBadge = document.getElementById("nav-logged-in-badge");
    if (dashboard) dashboard.style.display = "none";
    if (login) login.style.display = "block";
    if (portalLink) portalLink.style.display = "inline-block";
    if (loggedInBadge) loggedInBadge.style.display = "none";
}

async function applyLoggedInUI(profile) {
    const name = profile.name || "Resident";
    const mobile = profile.mobile || "";
    const welcomeElem = document.getElementById("dash-resident-name");
    if (welcomeElem) welcomeElem.innerText = name;
    const localityElem = document.getElementById("resident-locality");
    if (localityElem) localityElem.innerText = profile.locality || profile.address || "Location not recorded";
    const consumerIdElem = document.getElementById("resident-consumer-id");
    if (consumerIdElem) consumerIdElem.innerText = "Consumer ID: " + (profile.consumer_id || "Not recorded");
    renderResidentRecoveryEmail(profile);

    const navUser = document.getElementById("nav-user-name");
    if (navUser) navUser.innerText = "👤 " + name;

    const contactInput = document.getElementById("report-contact");
    if (contactInput) contactInput.value = mobile;

    const maintContact = document.getElementById("maint-contact");
    if (maintContact) maintContact.value = mobile;

    const supportName = document.getElementById("support-resident-name");
    if (supportName && !supportName.value) supportName.value = name;

    const supportMobile = document.getElementById("support-resident-mobile");
    if (supportMobile && !supportMobile.value) supportMobile.value = mobile;

    document.getElementById("resident-login").style.display = "none";
    document.getElementById("resident-dashboard").style.display = "block";
    document.getElementById("nav-portal-link").style.display = "none";
    document.getElementById("nav-logged-in-badge").style.display = "flex";

    try {
        await loadPowerWatchData("resident");
        startPowerWatchRealtime(renderDashboardData);
        renderDashboardData();
    } catch (error) {
        console.error("[PowerWatch] Unable to load resident records:", error);
        setResidentAuthMessage(error.message || "Unable to load resident records. Please try again.", "#dc2626");
    }
}

async function residentLogout() {
    if (typeof supabaseClient !== "undefined") {
        try {
            const { error } = await supabaseClient.auth.signOut();
            if (error) throw error;
        } catch (err) {
            console.error("Supabase signOut error:", err);
            setResidentAuthMessage("Unable to complete sign out. Please try again.", "#dc2626");
            return;
        }
    }

    clearResidentSession();

    document.getElementById("resident-dashboard").style.display = "none";
    document.getElementById("resident-login").style.display = "block";
    document.getElementById("nav-portal-link").style.display = "inline-block";
    document.getElementById("nav-logged-in-badge").style.display = "none";

    const msgElem = document.getElementById("login-message");
    if (msgElem) {
        msgElem.style.color = "#475569";
        msgElem.innerText = "You have been logged out successfully.";
    }

    showPowerWatchToast("Logged out successfully.");
    document.getElementById("resident-portal-section").scrollIntoView({ behavior: "smooth" });
}

function goToPortalAction(tabName) {
    const isLoggedIn = currentResidentProfile !== null;
    if (!isLoggedIn) {
        document.getElementById("resident-portal-section").scrollIntoView({ behavior: "smooth" });
        const msgElem = document.getElementById("login-message");
        if (msgElem) {
            msgElem.style.color = "#1765c1";
            msgElem.innerText = "Please log in or register to access resident services.";
        }
    } else {
        document.getElementById("resident-dashboard").scrollIntoView({ behavior: "smooth" });
        switchDashboardTab(tabName);
    }
}

// ==========================================
// DASHBOARD TAB MANAGEMENT
// ==========================================
function switchDashboardTab(tabId) {
    const tabs = ['report', 'track', 'bills', 'maintenance', 'history', 'powersaving', 'notifications', 'support'];
    tabs.forEach(t => {
        const btn = document.getElementById("tab-btn-" + t);
        const panel = document.getElementById("panel-" + t);
        if (btn) btn.classList.remove("active");
        if (panel) panel.classList.remove("active");
    });

    const activeBtn = document.getElementById("tab-btn-" + tabId);
    const activePanel = document.getElementById("panel-" + tabId);
    if (activeBtn) activeBtn.classList.add("active");
    if (activePanel) activePanel.classList.add("active");

    if (tabId === 'track') renderComplaints();
    if (tabId === 'bills') renderBills();
    if (tabId === 'maintenance') renderMaintenance();
    if (tabId === 'history') renderHistory();
    if (tabId === 'powersaving') goToPowerSaving();
    if (tabId === 'notifications') renderNotifications();
    if (tabId === 'support') renderResidentSupportRequests();
}

function goToPowerSaving() {
    renderPowerSaving();
    const section = document.getElementById("power-saving-section");
    if (section) section.scrollIntoView({ behavior: "smooth" });
}

function goToSupportForm() {
    const section = document.getElementById("support-section");
    if (section) section.scrollIntoView({ behavior: "smooth" });
}

async function handleSupportRequestSubmit(event) {
    if (event) event.preventDefault();

    const name = document.getElementById("support-resident-name").value.trim();
    const mobile = document.getElementById("support-resident-mobile").value.trim();
    const category = document.getElementById("support-category").value;
    const message = document.getElementById("support-message").value.trim();
    const messageElem = document.getElementById("support-form-message");

    if (!name || !mobile || !category || !message) {
        messageElem.style.color = "#dc2626";
        messageElem.innerText = "Please complete all support request fields.";
        return;
    }

    if (!/^\d{10}$/.test(mobile)) {
        messageElem.style.color = "#dc2626";
        messageElem.innerText = "Please enter a valid 10-digit mobile number.";
        return;
    }

    if (!SUPPORT_REQUEST_CATEGORIES.includes(category)) {
        messageElem.style.color = "#dc2626";
        messageElem.innerText = "Please select a valid issue category.";
        return;
    }
    if (!currentResidentProfile) {
        messageElem.style.color = "#dc2626";
        messageElem.innerText = "Please log in to your resident account before submitting a support request.";
        return;
    }

    const form = document.getElementById("resident-support-form");
    const submitButton = form && form.querySelector('button[type="submit"]');
    try {
        if (submitButton) submitButton.disabled = true;
        const { data, error } = await supabaseClient.functions.invoke("create-support-request", {
            body: {
                resident_name: name,
                resident_mobile: mobile,
                category,
                message
            }
        });
        if (error) throw error;
        if (!data || !data.ticket_id) {
            throw new Error("The support service did not return a ticket number.");
        }

        form.reset();
        if (currentResidentProfile) {
            document.getElementById("support-resident-name").value = currentResidentProfile.name || "";
            document.getElementById("support-resident-mobile").value = currentResidentProfile.mobile || "";
            try {
                await loadPowerWatchData("resident");
            } catch (refreshError) {
                console.error("[PowerWatch] Support request submitted but list refresh failed:", refreshError);
            }
        }

        messageElem.style.color = "#15803d";
        messageElem.innerText = `Support request submitted. Your ticket ID is ${data.ticket_id}.`;
        renderResidentSupportRequests();
        showPowerWatchToast(`Support ticket ${data.ticket_id} submitted.`);
    } catch (error) {
        console.error("[PowerWatch] Support request submission failed:", error);
        messageElem.style.color = "#dc2626";
        messageElem.innerText = error.message || "Unable to submit support request. Please try again.";
    } finally {
        if (submitButton) submitButton.disabled = false;
    }
}

function renderResidentSupportRequests() {
    const container = document.getElementById("resident-support-requests");
    if (!container) return;

    const residentId = currentResidentProfile && currentResidentProfile.id;
    const requests = getSupportRequests().filter(request => request.residentId === residentId);

    if (!residentId || !requests.length) {
        container.innerHTML = `
            <div class="support-empty-state">
                ${residentId
                    ? "You have not submitted any support requests yet."
                    : "Log in to view support requests associated with your account."}
            </div>
        `;
        return;
    }

    container.innerHTML = requests.map(request => {
        const status = SUPPORT_REQUEST_STATUSES.includes(request.status) ? request.status : "Submitted";
        const statusClass = status === "Resolved" ? "badge-resolved" :
            status === "In Progress" ? "badge-in-progress" : "badge-submitted";
        const submittedAt = formatPowerWatchDate(request.submittedAt, {
            day: "2-digit", month: "short", year: "numeric",
            hour: "2-digit", minute: "2-digit"
        });

        return `
            <article class="support-request-card">
                <div class="support-request-card-heading">
                    <strong>${escapeHTML(request.id)}</strong>
                    <span class="badge ${statusClass}">${escapeHTML(status)}</span>
                </div>
                <div class="support-request-meta">
                    <span>${escapeHTML(request.category)}</span>
                    <span>Submitted ${escapeHTML(submittedAt)}</span>
                </div>
                <p class="support-request-message">${escapeHTML(request.message)}</p>
            </article>
        `;
    }).join("");
}

// ==========================================
// OUTAGE PHOTO UPLOAD HANDLERS
// ==========================================
function handleOutagePhotoUpload(event) {
    const file = event.target.files[0];
    if (!file) return;

    if (!isValidResidentPhoto(file)) {
        alert("Choose a JPG, PNG, or WebP image smaller than 5MB.");
        return;
    }

    currentOutagePhotoFile = file;
    const reader = new FileReader();
    reader.onload = function (e) {
        currentOutagePhotoData = e.target.result;
        currentOutagePhotoName = file.name;

        const previewBox = document.getElementById("outage-preview-box");
        const previewImg = document.getElementById("outage-preview-img");
        const previewName = document.getElementById("outage-preview-filename");

        if (previewBox && previewImg) {
            previewImg.src = currentOutagePhotoData;
            previewName.innerText = file.name + ` (${(file.size / 1024).toFixed(1)} KB)`;
            previewBox.style.display = "flex";
        }
    };
    reader.readAsDataURL(file);
}

function useOutagePresetPhoto(type) {
    if (SAMPLE_PHOTOS[type]) {
        currentOutagePhotoFile = null;
        currentOutagePhotoData = SAMPLE_PHOTOS[type];
        currentOutagePhotoName = type + "_outage_sample.jpg";

        const previewBox = document.getElementById("outage-preview-box");
        const previewImg = document.getElementById("outage-preview-img");
        const previewName = document.getElementById("outage-preview-filename");

        if (previewBox && previewImg) {
            previewImg.src = currentOutagePhotoData;
            previewName.innerText = currentOutagePhotoName;
            previewBox.style.display = "flex";
        }
        showPowerWatchToast("Preview only. Upload a real photo to attach it to your report.");
    }
}

function removeOutagePhoto() {
    currentOutagePhotoFile = null;
    currentOutagePhotoData = null;
    currentOutagePhotoName = null;
    const previewBox = document.getElementById("outage-preview-box");
    const fileInput = document.getElementById("outage-photo-input");
    if (previewBox) previewBox.style.display = "none";
    if (fileInput) fileInput.value = "";
}

function isValidResidentPhoto(file) {
    return file.size <= 5 * 1024 * 1024 &&
        ["image/jpeg", "image/png", "image/webp"].includes(file.type);
}

function handlePhotoDropzoneKeydown(event, inputId) {
    if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        document.getElementById(inputId).click();
    }
}

function handlePhotoDragOver(event) {
    event.preventDefault();
    event.currentTarget.classList.add("is-dragging");
}

function handlePhotoDragLeave(event) {
    event.currentTarget.classList.remove("is-dragging");
}

function handlePhotoDrop(event, uploadHandler) {
    event.preventDefault();
    event.currentTarget.classList.remove("is-dragging");
    const files = event.dataTransfer && event.dataTransfer.files;
    if (!files || files.length === 0) return;
    uploadHandler({ target: { files } });
}

async function uploadResidentPhoto(file, kind, userId) {
    if (!file) return null;
    if (!isValidResidentPhoto(file)) {
        throw new Error("Choose a JPG, PNG, or WebP image smaller than 5MB.");
    }

    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const path = `${userId}/${kind}/${Date.now()}-${Math.random().toString(36).slice(2, 10)}-${safeName}`;
    const { error } = await supabaseClient.storage
        .from("powerwatch-attachments")
        .upload(path, file, { contentType: file.type, upsert: false });
    if (error) throw error;
    return path;
}

// ==========================================
// 1. OUTAGE REPORTING & TRACKING
// ==========================================
async function handleOutageSubmit(event) {
    event.preventDefault();

    const category = document.getElementById("report-type").value;
    const locality = document.getElementById("report-locality").value.trim();
    const address = document.getElementById("report-address").value.trim();
    const description = document.getElementById("report-description").value.trim();

    const priorityElem = document.querySelector('input[name="report-priority"]:checked');
    const priority = priorityElem ? priorityElem.value : "Standard";

    let residentProfile;
    try {
        if (typeof supabaseClient === "undefined") {
            throw new Error("Supabase is not configured.");
        }

        const { data: authData, error: authError } = await supabaseClient.auth.getUser();
        if (authError) throw authError;
        if (!authData.user) {
            throw new Error("Please sign in again before submitting an outage report.");
        }

        const { data: profile, error: profileError } = await supabaseClient
            .from("residents")
            .select("id, user_id, name, mobile")
            .eq("user_id", authData.user.id)
            .single();
        if (profileError) throw profileError;
        if (!profile) {
            throw new Error("No resident profile is associated with this account.");
        }
        residentProfile = profile;
    } catch (err) {
        console.error("Unable to verify Supabase resident before outage submission:", err);
        showPowerWatchToast(err.message || "Unable to verify your resident account. Please sign in again.");
        return;
    }

    const residentMobile = residentProfile.mobile || "";

    let uploadedPhotoPath = null;
    let createdTicketId = null;
    try {
        uploadedPhotoPath = await uploadResidentPhoto(currentOutagePhotoFile, "outages", residentProfile.user_id);
        const { data: insertedReport, error: insertError } = await supabaseClient
            .from("outage_reports")
            .insert({
                resident_id: residentProfile.id,
                locality: locality,
                address: address,
                description: description,
                cause: category,
                priority: priority,
                status: "Submitted",
                photo_path: uploadedPhotoPath
            })
            .select("ticket_id")
            .single();
        if (insertError) throw insertError;
        if (!insertedReport || !insertedReport.ticket_id) {
            throw new Error("The database did not return a complaint ticket number.");
        }
        createdTicketId = insertedReport.ticket_id;

        document.getElementById("outage-report-form").reset();
        removeOutagePhoto();

        const now = new Date();
        document.getElementById("report-time").value = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
        document.getElementById("report-contact").value = residentMobile;

        await loadPowerWatchData("resident");
        showPowerWatchToast("Complaint " + createdTicketId + " submitted successfully!");
        renderDashboardData();
        switchDashboardTab("track");
    } catch (err) {
        if (uploadedPhotoPath && !createdTicketId) {
            const { error: cleanupError } = await supabaseClient.storage
                .from("powerwatch-attachments")
                .remove([uploadedPhotoPath]);
            if (cleanupError) console.error("[PowerWatch] Failed to remove an unlinked outage photo:", cleanupError);
        }
        console.error("Supabase outage report insert error:", err);
        if (createdTicketId) {
            showPowerWatchToast(`Complaint ${createdTicketId} was submitted, but the dashboard could not refresh.`);
            return;
        }
        showPowerWatchToast("Unable to submit outage report: " + (err.message || "Please try again."));
    }
}

function renderComplaints() {
    const container = document.getElementById("complaints-list-container");
    const complaints = getComplaints();

    if (!complaints.length) {
        container.innerHTML = `
            <div style="text-align:center;padding:40px 20px;color:#64748b;">
                <p style="font-size:32px;margin-bottom:10px;">📋</p>
                <p style="font-size:16px;font-weight:600;">No complaints lodged yet.</p>
                <p style="font-size:14px;margin-top:6px;">Use the 'Report Outage' tab to submit an electricity problem.</p>
            </div>
        `;
        return;
    }

    let html = "";
    complaints.forEach((c) => {
        const complaintKey = encodeURIComponent(String(c.id)).replace(/'/g, "%27");
        let badgeClass = "badge-submitted";
        let step = 1;
        let stepProgress = "15%";

        if (c.status === "In Progress" || c.status === "Lineman Dispatched") {
            badgeClass = "badge-in-progress";
            step = 2;
            stepProgress = "60%";
        } else if (c.status === "Resolved") {
            badgeClass = "badge-resolved";
            step = 3;
            stepProgress = "100%";
        }

        html += `
            <div class="complaint-card" id="card-${escapeHTML(c.id)}">
                <div class="complaint-header">
                    <div>
                        <div class="complaint-id">
                            <span>⚡ ${escapeHTML(c.id)}</span>
                            <span class="badge ${badgeClass}">${escapeHTML(c.status)}</span>
                            <span class="badge" style="background:#f1f5f9;color:#334155;border:1px solid #cbd5e1;">${escapeHTML(c.category)}</span>
                        </div>
                        <div class="complaint-date">Reported: ${escapeHTML(c.timeReported)} &bull; Priority: <strong>${escapeHTML(c.priority || 'Standard')}</strong></div>
                    </div>
                    <div style="display:flex;gap:8px;flex-wrap:wrap;">
                        <button class="btn btn-outline btn-sm" onclick="openComplaintDetails(decodeURIComponent('${complaintKey}'))">
                            View Details &rarr;
                        </button>
                    </div>
                </div>

                <div class="complaint-meta">
                    <div class="meta-item"><strong>Locality:</strong> ${escapeHTML(c.locality || 'Not recorded')}</div>
                    <div class="meta-item"><strong>Address:</strong> ${escapeHTML(c.address)}</div>
                    <div class="meta-item"><strong>Assigned Crew:</strong> ${escapeHTML(c.lineman || 'Not assigned')}</div>
                    <div class="meta-item"><strong>Restoration ETA:</strong> <span style="color:#15803d;font-weight:700;">${escapeHTML(c.eta || 'Not available')}</span></div>
                </div>

                ${c.photo ? `
                    <div style="display:flex;align-items:center;gap:12px;margin:10px 0;padding:8px 12px;background:#f8fafc;border-radius:8px;border:1px solid #e2e8f0;">
                        <img src="${escapeHTML(c.photo)}" alt="Outage photo" style="width:54px;height:42px;object-fit:cover;border-radius:4px;cursor:pointer;" onclick="openComplaintDetails(decodeURIComponent('${complaintKey}'))">
                        <div style="font-size:12.5px;color:#475569;">
                            📷 Attached photo: <strong>${escapeHTML(c.photoName || 'outage_photo.jpg')}</strong>
                        </div>
                    </div>
                ` : ''}

                <!-- 3-Stage Progress Stepper: Submitted -> In Progress -> Resolved -->
                <div class="stepper-container">
                    <div class="stepper">
                        <div class="stepper-progress" style="width: ${stepProgress};"></div>

                        <div class="step-node ${step >= 1 ? (step === 1 ? 'active' : 'completed') : ''}">
                            <div class="step-circle">${step > 1 ? '✓' : '1'}</div>
                            <div class="step-label">1. Submitted</div>
                        </div>

                        <div class="step-node ${step >= 2 ? (step === 2 ? 'active' : 'completed') : ''}">
                            <div class="step-circle">${step > 2 ? '✓' : '2'}</div>
                            <div class="step-label">2. In Progress</div>
                        </div>

                        <div class="step-node ${step >= 3 ? 'completed' : ''}">
                            <div class="step-circle">${step >= 3 ? '✓' : '3'}</div>
                            <div class="step-label">3. Resolved</div>
                        </div>
                    </div>
                </div>

                <div class="status-callout">
                    <div>
                        <strong>Latest Technician Update:</strong> ${escapeHTML(c.latestUpdate || 'No update recorded.')}
                    </div>
                    <div>
                        ${c.linemanPhone ? `<a href="tel:${escapeHTML(c.linemanPhone)}" style="color:#1765c1;font-weight:600;text-decoration:none;font-size:13px;">📞 Call Crew (${escapeHTML(c.linemanPhone)})</a>` : "Crew phone not recorded"}
                    </div>
                </div>

                ${c.status === "Resolved" ? (
                    c.feedback ? `
                        <div class="feedback-display-box">
                            <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:4px;">
                                <strong style="color:#102b55;font-size:13px;">⭐ Resident Feedback:</strong>
                                <span class="feedback-star-badge">★ ${escapeHTML(c.feedback.rating)}/5 &bull; ${escapeHTML(c.feedback.category)}</span>
                            </div>
                            <div style="font-size:13px;color:#334155;font-style:italic;">"${escapeHTML(c.feedback.comment)}"</div>
                            <div style="font-size:11px;color:#64748b;margin-top:4px;">Submitted: ${escapeHTML(c.feedback.submittedAt)}</div>
                        </div>
                    ` : `
                        <div style="margin-top:12px;padding:12px 14px;background:#f0fdf4;border:1px solid #bbf7d0;border-radius:8px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
                            <div>
                                <strong style="color:#15803d;font-size:13.5px;">⚡ Power Restored! How was our service?</strong>
                                <div style="font-size:12px;color:#475569;">Rate resolution speed and field lineman assistance</div>
                            </div>
                            <button class="btn btn-sm" style="background:#15803d;border-color:#15803d;" onclick="openFeedbackModal(decodeURIComponent('${complaintKey}'))">
                                ⭐ Rate Resolution &amp; Feedback
                            </button>
                        </div>
                    `
                ) : ''}
            </div>
        `;
    });

    container.innerHTML = html;
}

function filterComplaints() {
    const query = (document.getElementById("complaint-search-box").value || "").toLowerCase();
    const statusFilter = document.getElementById("complaint-status-filter").value;
    const complaints = getComplaints();

    const filtered = complaints.filter(c => {
        const matchesQuery = c.id.toLowerCase().includes(query) ||
            c.category.toLowerCase().includes(query) ||
            (c.address && c.address.toLowerCase().includes(query)) ||
            (c.locality && c.locality.toLowerCase().includes(query));

        let matchesStatus = true;
        if (statusFilter !== "ALL") {
            matchesStatus = c.status === statusFilter;
        }

        return matchesQuery && matchesStatus;
    });

    const container = document.getElementById("complaints-list-container");
    if (!filtered.length) {
        container.innerHTML = `<p style="text-align:center;padding:30px;color:#64748b;">No complaints match your filter criteria.</p>`;
        return;
    }

    let html = "";
    filtered.forEach(c => {
        const complaintKey = encodeURIComponent(String(c.id)).replace(/'/g, "%27");
        let badgeClass = "badge-submitted";
        let step = 1;
        let stepProgress = "15%";

        if (c.status === "In Progress" || c.status === "Lineman Dispatched") {
            badgeClass = "badge-in-progress";
            step = 2;
            stepProgress = "60%";
        } else if (c.status === "Resolved") {
            badgeClass = "badge-resolved";
            step = 3;
            stepProgress = "100%";
        }

        html += `
            <div class="complaint-card">
                <div class="complaint-header">
                    <div>
                        <div class="complaint-id">
                            <span>⚡ ${escapeHTML(c.id)}</span>
                            <span class="badge ${badgeClass}">${escapeHTML(c.status)}</span>
                            <span class="badge" style="background:#f1f5f9;color:#334155;border:1px solid #cbd5e1;">${escapeHTML(c.category)}</span>
                        </div>
                        <div class="complaint-date">Reported: ${escapeHTML(c.timeReported)} &bull; Priority: <strong>${escapeHTML(c.priority || 'Standard')}</strong></div>
                    </div>
                    <div style="display:flex;gap:8px;">
                        <button class="btn btn-outline btn-sm" onclick="openComplaintDetails(decodeURIComponent('${complaintKey}'))">
                            View Details &rarr;
                        </button>
                    </div>
                </div>
                <div class="complaint-meta">
                    <div class="meta-item"><strong>Locality:</strong> ${escapeHTML(c.locality || 'Not recorded')}</div>
                    <div class="meta-item"><strong>Location:</strong> ${escapeHTML(c.address)}</div>
                    <div class="meta-item"><strong>Assigned Crew:</strong> ${escapeHTML(c.lineman || 'Not assigned')}</div>
                    <div class="meta-item"><strong>Restoration ETA:</strong> <span style="color:#15803d;font-weight:700;">${escapeHTML(c.eta || 'Not available')}</span></div>
                </div>
                <div class="status-callout">
                    <strong>Latest Technician Update:</strong> ${escapeHTML(c.latestUpdate || 'No update recorded.')}
                </div>

                ${c.status === "Resolved" ? (
                    c.feedback ? `
                        <div class="feedback-display-box">
                            <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:4px;">
                                <strong style="color:#102b55;font-size:13px;">⭐ Resident Feedback:</strong>
                                <span class="feedback-star-badge">★ ${escapeHTML(c.feedback.rating)}/5 &bull; ${escapeHTML(c.feedback.category)}</span>
                            </div>
                            <div style="font-size:13px;color:#334155;font-style:italic;">"${escapeHTML(c.feedback.comment)}"</div>
                            <div style="font-size:11px;color:#64748b;margin-top:4px;">Submitted: ${escapeHTML(c.feedback.submittedAt)}</div>
                        </div>
                    ` : `
                        <div style="margin-top:12px;padding:12px 14px;background:#f0fdf4;border:1px solid #bbf7d0;border-radius:8px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
                            <div>
                                <strong style="color:#15803d;font-size:13.5px;">⚡ Power Restored! How was our service?</strong>
                                <div style="font-size:12px;color:#475569;">Rate resolution speed and field lineman assistance</div>
                            </div>
                            <button class="btn btn-sm" style="background:#15803d;border-color:#15803d;" onclick="openFeedbackModal(decodeURIComponent('${complaintKey}'))">
                                ⭐ Rate Resolution &amp; Feedback
                            </button>
                        </div>
                    `
                ) : ''}
            </div>
        `;
    });
    container.innerHTML = html;
}

function filterComplaintsByStatus(status) {
    const filterSelect = document.getElementById("complaint-status-filter");
    if (filterSelect) {
        filterSelect.value = status;
        filterComplaints();
    }
}

function openComplaintDetails(complaintId) {
    const complaints = getComplaints();
    const c = complaints.find(item => item.id === complaintId);
    if (!c) return;

    let badgeClass = "badge-submitted";
    if (c.status === "In Progress" || c.status === "Lineman Dispatched") badgeClass = "badge-in-progress";
    if (c.status === "Resolved") badgeClass = "badge-resolved";

    const complaintKey = encodeURIComponent(String(c.id)).replace(/'/g, "%27");
    const content = document.getElementById("complaint-modal-content");
    content.innerHTML = `
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;flex-wrap:wrap;gap:8px;">
            <div style="display:flex;align-items:center;gap:10px;">
                <h3 style="color:#102b55;font-size:22px;margin:0;">Ticket ${escapeHTML(c.id)}</h3>
                <span class="badge ${badgeClass}">${escapeHTML(c.status)}</span>
            </div>
            <span class="badge" style="background:#f1f5f9;color:#334155;border:1px solid #cbd5e1;">${escapeHTML(c.category)}</span>
        </div>
        <p style="color:#64748b;font-size:14px;margin-bottom:18px;">Power Grievance Details &amp; Field Timeline</p>

        ${c.photo ? `
            <div style="background:#0f172a;border-radius:10px;overflow:hidden;text-align:center;margin-bottom:18px;">
                <img src="${escapeHTML(c.photo)}" alt="Complaint Photo" style="max-height:240px;width:100%;object-fit:contain;display:block;">
                <div style="background:rgba(0,0,0,0.6);color:#cbd5e1;font-size:12px;padding:6px 10px;">
                    📷 Attached Photo: ${escapeHTML(c.photoName || 'outage_photo.jpg')}
                </div>
            </div>
        ` : ''}

        <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:16px;margin-bottom:18px;font-size:14px;">
            <p style="margin-bottom:6px;"><strong>Resident Name:</strong> ${escapeHTML(c.residentName || 'Resident')}</p>
            <p style="margin-bottom:6px;"><strong>Locality:</strong> ${escapeHTML(c.locality || 'Not recorded')}</p>
            <p style="margin-bottom:6px;"><strong>Address:</strong> ${escapeHTML(c.address)}</p>
            <p style="margin-bottom:6px;"><strong>Reported At:</strong> ${escapeHTML(c.timeReported)}</p>
            <p style="margin-bottom:6px;"><strong>Assigned Lineman:</strong> ${escapeHTML(c.lineman || 'Not assigned')}${c.linemanPhone ? ` (${escapeHTML(c.linemanPhone)})` : ""}</p>
            <p style="margin-bottom:6px;"><strong>Estimated Restoration:</strong> <span style="color:#15803d;font-weight:700;">${escapeHTML(c.eta || 'Not available')}</span></p>
            <p><strong>Resident Remarks:</strong> ${escapeHTML(c.description || 'No description recorded.')}</p>
        </div>

        <h4 style="font-size:15px;color:#102b55;margin-bottom:10px;">Activity Timeline:</h4>
        <div style="display:flex;flex-direction:column;gap:12px;border-left:2px solid #cbd5e1;padding-left:16px;margin-left:8px;font-size:13.5px;">
            <div>
                <div style="font-weight:700;color:#102b55;">1. Complaint Registered (Submitted)</div>
                <div style="color:#64748b;font-size:12px;">${escapeHTML(c.timeReported)}</div>
            </div>
            <div>
                <div style="font-weight:700;color:${c.status === 'In Progress' || c.status === 'Resolved' ? '#1765c1' : '#64748b'};">2. Field Inspection / In Progress</div>
                <div style="color:#475569;font-size:12.5px;">${escapeHTML(c.latestUpdate || 'No update recorded.')}</div>
            </div>
            <div>
                <div style="font-weight:700;color:${c.status === 'Resolved' ? '#15803d' : '#64748b'};">3. Power Restored &amp; Resolved</div>
                <div style="color:#64748b;font-size:12px;">${c.status === 'Resolved' ? 'Verified and closed by substation' : 'Pending resolution'}</div>
            </div>
        </div>

        ${c.status === "Resolved" ? (
            c.feedback ? `
                <div class="feedback-display-box" style="margin-top:18px;">
                    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;">
                        <strong style="color:#102b55;font-size:13.5px;">⭐ Resident Rating &amp; Feedback:</strong>
                        <span class="feedback-star-badge">★ ${escapeHTML(c.feedback.rating)}/5 &bull; ${escapeHTML(c.feedback.category)}</span>
                    </div>
                    <div style="font-size:13px;color:#334155;font-style:italic;">"${escapeHTML(c.feedback.comment)}"</div>
                    <div style="font-size:11.5px;color:#64748b;margin-top:4px;">Submitted: ${escapeHTML(c.feedback.submittedAt)}</div>
                </div>
            ` : `
                <div style="margin-top:16px;padding:12px 14px;background:#f0fdf4;border:1px solid #bbf7d0;border-radius:8px;">
                    <div style="font-weight:700;color:#15803d;font-size:13.5px;margin-bottom:4px;">⭐ How was your resolution experience?</div>
                    <p style="margin:0 0 10px 0;font-size:12.5px;color:#475569;">Please provide your rating.</p>
                    <button class="btn btn-sm" style="background:#15803d;border-color:#15803d;" onclick="closeDetailModal(); openFeedbackModal(decodeURIComponent('${complaintKey}'));">
                        ⭐ Rate Service &amp; Provide Feedback
                    </button>
                </div>
            `
        ) : ''}

        <div style="margin-top:24px;display:flex;gap:10px;">
            <button class="btn" style="flex:1;" onclick="closeDetailModal()">Close Details</button>
            ${c.linemanPhone ? `<a href="tel:${escapeHTML(c.linemanPhone)}" class="btn btn-outline" style="text-align:center;">Call Lineman</a>` : ""}
        </div>
    `;

    document.getElementById("complaint-detail-modal").style.display = "flex";
}

function closeDetailModal() {
    document.getElementById("complaint-detail-modal").style.display = "none";
}

// ==========================================
// 2. ELECTRICITY BILL MANAGEMENT
// ==========================================
function renderBills() {
    const billsData = getBills();
    const curr = billsData.current;
    const titleElem = document.getElementById("bill-month-title");
    const billNoElem = document.getElementById("bill-number-display");
    const unitsElem = document.getElementById("bill-units-display");
    const amountElem = document.getElementById("bill-amount-display");
    const dueElem = document.getElementById("bill-due-display");
    const actionBox = document.getElementById("bill-payment-action-box");
    const chargeBody = document.getElementById("bill-charges-body");
    const bannerAmount = document.getElementById("banner-bill-amount");
    const statBillAmount = document.getElementById("stat-bill-amount");
    const powerSavingBillAmount = document.getElementById("power-saving-bill-amount");
    const periodElem = document.getElementById("bill-period-display");
    const consumerIdElem = document.getElementById("bill-consumer-id-display");
    if (!curr) {
        if (titleElem) titleElem.innerText = "No bill available";
        if (billNoElem) billNoElem.innerText = "—";
        if (unitsElem) unitsElem.innerText = "—";
        if (amountElem) amountElem.innerText = "—";
        if (bannerAmount) bannerAmount.innerText = "—";
        if (statBillAmount) statBillAmount.innerText = "—";
        if (powerSavingBillAmount) powerSavingBillAmount.innerText = "—";
        if (periodElem) periodElem.innerText = "Not recorded";
        if (consumerIdElem) consumerIdElem.innerText = "Not recorded";
        if (dueElem) dueElem.innerText = "—";
        if (actionBox) actionBox.innerText = "No billing record is currently available.";
        const statusBadge = document.getElementById("bill-status-badge");
        const bannerStatusPill = document.getElementById("banner-bill-status-pill");
        const tabBadge = document.getElementById("tab-bill-badge");
        const statSub = document.getElementById("stat-bill-status-sub");
        const dueNote = document.getElementById("bill-due-note");
        if (statusBadge) statusBadge.innerText = "NO BILL";
        if (bannerStatusPill) bannerStatusPill.innerText = "Unavailable";
        if (tabBadge) tabBadge.innerText = "Unavailable";
        if (statSub) statSub.innerText = "No billing record";
        if (dueNote) dueNote.innerText = "";
        if (chargeBody) chargeBody.innerHTML = `<tr><td colspan="4" style="text-align:center;color:#64748b;">Bill detail records are not available.</td></tr>`;
        renderBillHistory();
        return;
    }

    if (titleElem) titleElem.innerText = curr.month || "Billing period";
    if (billNoElem) billNoElem.innerText = curr.billNo || "Not recorded";
    if (periodElem) periodElem.innerText = curr.billingPeriod || curr.month || "Not recorded";
    if (consumerIdElem) consumerIdElem.innerText = curr.consumerId || "Not recorded";

    if (unitsElem) unitsElem.innerText = curr.unitsConsumed;

    if (amountElem) amountElem.innerText = "₹" + curr.totalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 });
    const formattedAmount = "₹" + curr.totalAmount.toLocaleString("en-IN", { minimumFractionDigits: 2 });
    if (bannerAmount) bannerAmount.innerText = formattedAmount;
    if (statBillAmount) statBillAmount.innerText = formattedAmount;
    if (powerSavingBillAmount) powerSavingBillAmount.innerText = formattedAmount;
    if (dueElem) dueElem.innerText = curr.dueDate || "Not recorded";
    if (chargeBody) {
        chargeBody.innerHTML = `<tr><td colspan="3"><strong>Amount recorded in PowerWatch</strong></td><td style="text-align:right;">₹${Number(curr.totalAmount || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}</td></tr>`;
    }

    const statusBadge = document.getElementById("bill-status-badge");
    const dueNote = document.getElementById("bill-due-note");
    const bannerStatusPill = document.getElementById("banner-bill-status-pill");
    const tabBadge = document.getElementById("tab-bill-badge");
    const statSub = document.getElementById("stat-bill-status-sub");

    if (curr.status === "Paid") {
        if (statusBadge) {
            statusBadge.innerText = "PAID";
            statusBadge.style.background = "#dcfce7";
            statusBadge.style.color = "#15803d";
        }
        if (bannerStatusPill) {
            bannerStatusPill.innerText = "Paid";
            bannerStatusPill.style.background = "#15803d";
        }
        if (tabBadge) {
            tabBadge.innerText = "Paid";
            tabBadge.style.background = "#15803d";
        }
        if (statSub) {
            statSub.innerText = `${curr.month || "Bill"} (Paid status recorded)`;
        }
        if (dueNote) {
            dueNote.innerHTML = `<span style="color:#15803d;">Paid status manually recorded${curr.paidDate ? ` on ${escapeHTML(curr.paidDate)}` : ""}. No payment provider is connected.</span>`;
        }

        if (actionBox) {
            actionBox.innerHTML = `
                <div style="color:#15803d;font-weight:700;font-size:14.5px;margin-bottom:6px;display:flex;align-items:center;justify-content:center;gap:6px;">
                    <span>✓</span> Paid Status Recorded
                </div>
                <div style="font-size:12px;color:#475569;margin-bottom:10px;">
                    ${escapeHTML(curr.paymentMode || "Manual admin record")}<br>
                    No payment was processed by PowerWatch.
                </div>
                <button class="btn btn-outline btn-sm" style="width:100%;" onclick="openSampleBillModal('current')">
                    📄 View Bill Record
                </button>
            `;
        }
    } else {
        if (statusBadge) {
            statusBadge.innerText = "PENDING";
            statusBadge.style.background = "#fef3c7";
            statusBadge.style.color = "#b45309";
        }
        if (bannerStatusPill) {
            bannerStatusPill.innerText = "Due";
            bannerStatusPill.style.background = "#f59e0b";
        }
        if (tabBadge) {
            tabBadge.innerText = "Due";
            tabBadge.style.background = "#f59e0b";
        }
        if (statSub) {
            statSub.innerText = `${curr.month || "Bill"} (Pending)`;
        }
        if (dueNote) {
            dueNote.innerHTML = `Payment status is pending. No live payment service is connected.`;
        }

        if (actionBox) {
            actionBox.innerHTML = `
                <div style="color:#b45309;font-weight:700;font-size:13.5px;margin-bottom:6px;">
                    Payment Pending
                </div>
                <button class="btn btn-success" style="padding:9px 18px;font-size:13px;width:100%;margin-bottom:6px;" onclick="openPaymentModal()">
                    💳 Pay Bill (Demo)
                </button>
                <div style="font-size:11.5px;color:#64748b;">
                Simulation only — no payment will be processed.
                </div>
            `;
        }
    }

    renderBillHistory();
}

function renderBillHistory() {
    const billsData = getBills();
    const history = billsData.history || [];
    const tbody = document.getElementById("bill-history-body");
    if (!tbody) return;

    if (!history.length) {
        tbody.innerHTML = `<tr><td colspan="8" style="text-align:center;padding:25px;color:#64748b;">No billing history records found.</td></tr>`;
        return;
    }

    let html = "";
    history.forEach(item => {
        const billKey = encodeURIComponent(String(item.billNo || "")).replace(/'/g, "%27");
        const isPaid = item.status === "Paid";
        html += `
            <tr>
                <td><strong>${escapeHTML(item.month)}</strong></td>
                <td><span style="font-family:monospace;font-size:12.5px;color:#475569;">${escapeHTML(item.billNo)}</span></td>
                <td><strong>${escapeHTML(String(item.unitsConsumed))}</strong> kWh</td>
                <td><strong>₹${Number(item.amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</strong></td>
                <td>${escapeHTML(item.dueDate)}</td>
                <td>${escapeHTML(item.paidDate || "Not recorded")} <br><span style="font-size:11.5px;color:#64748b;">${isPaid ? "Manual status record" : "No payment recorded"}</span></td>
                <td><span class="badge ${isPaid ? "badge-paid" : "badge-in-progress"}">${isPaid ? "PAID" : "PENDING"}</span></td>
                <td>
                    <button class="btn btn-outline btn-sm" onclick="openSampleBillModal(decodeURIComponent('${billKey}'))">
                        📄 View Bill
                    </button>
                </td>
            </tr>
        `;
    });
    tbody.innerHTML = html;
}

function filterBillHistory() {
    const query = (document.getElementById("bill-history-search").value || "").toLowerCase();
    const billsData = getBills();
    const history = billsData.history || [];
    const tbody = document.getElementById("bill-history-body");

    const filtered = history.filter(h =>
        String(h.month || "").toLowerCase().includes(query) ||
        String(h.billNo || "").toLowerCase().includes(query) ||
        String(h.paymentMode || "").toLowerCase().includes(query) ||
        String(h.amount || "").includes(query) ||
        String(h.unitsConsumed || "").includes(query)
    );

    if (!filtered.length) {
        tbody.innerHTML = `<tr><td colspan="8" style="text-align:center;padding:25px;color:#64748b;">No matching billing records found.</td></tr>`;
        return;
    }

    let html = "";
    filtered.forEach(item => {
        const billKey = encodeURIComponent(String(item.billNo || "")).replace(/'/g, "%27");
        const isPaid = item.status === "Paid";
        html += `
            <tr>
                <td><strong>${escapeHTML(item.month)}</strong></td>
                <td><span style="font-family:monospace;font-size:12.5px;color:#475569;">${escapeHTML(item.billNo)}</span></td>
                <td><strong>${escapeHTML(String(item.unitsConsumed))}</strong> kWh</td>
                <td><strong>₹${Number(item.amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</strong></td>
                <td>${escapeHTML(item.dueDate)}</td>
                <td>${escapeHTML(item.paidDate || "Not recorded")} <br><span style="font-size:11.5px;color:#64748b;">${isPaid ? "Manual status record" : "No payment recorded"}</span></td>
                <td><span class="badge ${isPaid ? "badge-paid" : "badge-in-progress"}">${isPaid ? "PAID" : "PENDING"}</span></td>
                <td>
                    <button class="btn btn-outline btn-sm" onclick="openSampleBillModal(decodeURIComponent('${billKey}'))">
                        📄 View Bill
                    </button>
                </td>
            </tr>
        `;
    });
    tbody.innerHTML = html;
}

function openPaymentModal() {
    const billsData = getBills();
    const bill = billsData.current;
    document.getElementById("modal-pay-bill-no").innerText = bill.billNo || "Not recorded";
    document.getElementById("modal-pay-billing-cycle").innerText = bill.month || "Not recorded";
    document.getElementById("modal-pay-units").innerText = `${bill.unitsConsumed || 0} kWh`;
    document.getElementById("modal-pay-amount").innerText =
        `₹${Number(bill.totalAmount || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`;
    document.getElementById("payment-modal").style.display = "flex";
}

function closePaymentModal() {
    document.getElementById("payment-modal").style.display = "none";
}

function processSimulatedPayment() {
    closePaymentModal();
    showPowerWatchToast("Simulation only. No payment was made, and the bill status has not changed.");
}

function toggleBillStatusDemo() {
    showPowerWatchToast("Residents cannot change payment status. Payment features are simulation-only.");
}

function openSampleBillModal(billIdentifier) {
    const billsData = getBills();
    const b = billIdentifier && billIdentifier !== "current"
        ? billsData.history.find(item => item.billNo === billIdentifier)
        : billsData.current;
    if (!b) {
        showPowerWatchToast("Bill record not found.");
        return;
    }

    const residentName = b.consumerName ||
        (currentResidentProfile && currentResidentProfile.name) || "Resident";
    const isPaid = b.status === "Paid";

    const container = document.getElementById("sample-bill-content");
    container.innerHTML = `
        <div class="sample-bill-container">
            <div class="bill-stamp ${isPaid ? '' : 'due'}">
                ${isPaid ? 'PAID STATUS RECORDED' : 'PAYMENT STATUS PENDING'}
            </div>

            <div class="sample-bill-header">
                <h2>⚡ POWERWATCH BILL RECORD</h2>
                <p>Billing information recorded in PowerWatch</p>
                <p style="font-size:11.5px;color:#64748b;margin-top:2px;">Not an official BESCOM bill or payment receipt.</p>
            </div>

            <div class="bill-info-grid">
                <div>
                    <p style="margin-bottom:4px;"><strong>Resident:</strong> ${escapeHTML(residentName)}</p>
                    <p><strong>Consumer ID:</strong> ${escapeHTML(b.consumerId || "Not recorded")}</p>
                </div>
                <div>
                    <p style="margin-bottom:4px;"><strong>Bill Number:</strong> <span style="font-family:monospace;font-weight:700;">${escapeHTML(b.billNo || "Not recorded")}</span></p>
                    <p style="margin-bottom:4px;"><strong>Billing Period:</strong> ${escapeHTML(b.billingPeriod || b.month || "Not recorded")}</p>
                    <p><strong>Due Date:</strong> ${escapeHTML(b.dueDate || "Not recorded")}</p>
                </div>
            </div>

            <h4 style="font-size:14px;color:#102b55;margin-bottom:8px;">1. Meter Reading &amp; Consumption Details:</h4>
            <table class="data-table" style="font-size:13px;margin-bottom:16px;">
                <thead>
                    <tr>
                        <th>Billing Period</th>
                        <th>Previous Reading</th>
                        <th>Current Reading</th>
                        <th>Multiplier</th>
                        <th style="text-align:right;">Net Units Consumed</th>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        <td>${escapeHTML(b.billingPeriod || b.month || "Not recorded")}</td>
                        <td>Not recorded</td>
                        <td>Not recorded</td>
                        <td>Not recorded</td>
                        <td style="text-align:right;font-weight:800;font-size:14.5px;color:#102b55;">${escapeHTML(String(b.unitsConsumed == null ? "Not recorded" : b.unitsConsumed))} kWh</td>
                    </tr>
                </tbody>
            </table>

            <h4 style="font-size:14px;color:#102b55;margin-bottom:8px;">Recorded amount:</h4>
            <table class="data-table" style="font-size:13px;margin-bottom:16px;">
                <thead>
                    <tr>
                        <th>Charge Description</th>
                        <th>Rate / Basis</th>
                        <th style="text-align:right;">Amount (₹)</th>
                    </tr>
                </thead>
                <tbody>
                    <tr style="background:#e5efff;font-weight:700;font-size:14.5px;">
                        <td colspan="2">Amount recorded</td>
                        <td style="text-align:right;color:#102b55;">₹${Number(b.totalAmount || b.amount || 0).toFixed(2)}</td>
                    </tr>
                </tbody>
            </table>

            ${isPaid ? `
                <div style="background:#dcfce7;border:1px solid #86efac;border-radius:8px;padding:12px 16px;margin-bottom:16px;font-size:13px;color:#15803d;">
                    <strong>Paid status is recorded in PowerWatch${b.paidDate ? ` on ${escapeHTML(b.paidDate)}` : ""}.</strong><br>
                    This is a manual status record, not confirmation of a transaction.
                </div>
            ` : `
                <div style="background:#fef3c7;border:1px solid #fde68a;border-radius:8px;padding:12px 16px;margin-bottom:16px;font-size:13px;color:#92400e;">
                    <strong>Payment status is pending.</strong> PowerWatch does not process payments.
                </div>
            `}

            <div class="bill-barcode-sim">
                PowerWatch record only
                <div style="font-size:11px;letter-spacing:1px;font-family:sans-serif;color:#64748b;margin-top:4px;">
                    ${escapeHTML(b.billNo || "Bill number not recorded")} &bull; ${escapeHTML(b.consumerId || "Consumer ID not recorded")}
                </div>
            </div>
        </div>

        <div style="margin-top:20px;display:flex;gap:12px;justify-content:flex-end;">
            <button class="btn btn-outline" onclick="closeSampleBillModal()">Close</button>
            <button class="btn" onclick="printBill()">🖨️ Print / Save PDF</button>
        </div>
    `;

    document.getElementById("sample-bill-modal").style.display = "flex";
}

function closeSampleBillModal() {
    document.getElementById("sample-bill-modal").style.display = "none";
}

function printBill() {
    window.print();
}

// ==========================================
// 3. MAINTENANCE MANAGEMENT MODULE
// ==========================================
function switchMaintenanceSubTab(subTab) {
    const formView = document.getElementById("maint-subview-form");
    const listView = document.getElementById("maint-subview-list");
    const btnForm = document.getElementById("btn-maint-tab-form");
    const btnList = document.getElementById("btn-maint-tab-list");

    if (subTab === 'form') {
        formView.style.display = "block";
        listView.style.display = "none";
        btnForm.style.background = "#102b55";
        btnForm.style.color = "white";
        btnList.style.background = "white";
        btnList.style.color = "#102b55";
    } else {
        formView.style.display = "none";
        listView.style.display = "block";
        btnList.style.background = "#102b55";
        btnList.style.color = "white";
        btnForm.style.background = "white";
        btnForm.style.color = "#102b55";
        renderMaintenance();
    }
}

function handleCategoryChange() {
    const cat = document.getElementById("maint-category").value;
    const desc = document.getElementById("maint-description");
    if (cat === "Damaged wires") {
        desc.placeholder = "e.g. Overhead cable sagging low, wire spark near pole, broken insulator...";
    } else if (cat === "Transformer problem") {
        desc.placeholder = "e.g. Oil leakage from base, excessive humming noise, sparking bushing...";
    } else if (cat === "Streetlight problem") {
        desc.placeholder = "e.g. Streetlight not working, blinking continuously, broken pole casing...";
    } else if (cat === "Meter problem") {
        desc.placeholder = "e.g. Display blank, error code flashing, burnt terminal, meter reading stuck...";
    } else {
        desc.placeholder = "Please explain the maintenance issue observed in detail...";
    }
}

function handleMaintenancePhotoUpload(event) {
    const file = event.target.files[0];
    if (!file) return;

    if (!isValidResidentPhoto(file)) {
        alert("Choose a JPG, PNG, or WebP image smaller than 5MB.");
        return;
    }

    currentMaintenancePhotoFile = file;
    const reader = new FileReader();
    reader.onload = function (e) {
        currentUploadedPhotoData = e.target.result;
        currentUploadedPhotoName = file.name;

        const previewBox = document.getElementById("maint-preview-box");
        const previewImg = document.getElementById("maint-preview-img");
        const previewName = document.getElementById("maint-preview-filename");

        if (previewBox && previewImg) {
            previewImg.src = currentUploadedPhotoData;
            previewName.innerText = file.name + ` (${(file.size / 1024).toFixed(1)} KB)`;
            previewBox.style.display = "flex";
        }
    };
    reader.readAsDataURL(file);
}

function usePresetPhoto(type) {
    if (SAMPLE_PHOTOS[type]) {
        currentMaintenancePhotoFile = null;
        currentUploadedPhotoData = SAMPLE_PHOTOS[type];
        currentUploadedPhotoName = type + "_sample_photo.jpg";

        const previewBox = document.getElementById("maint-preview-box");
        const previewImg = document.getElementById("maint-preview-img");
        const previewName = document.getElementById("maint-preview-filename");

        if (previewBox && previewImg) {
            previewImg.src = currentUploadedPhotoData;
            previewName.innerText = currentUploadedPhotoName;
            previewBox.style.display = "flex";
        }
        showPowerWatchToast("Preview only. Upload a real photo to attach it to your request.");
    }
}

function removeMaintenancePhoto() {
    currentMaintenancePhotoFile = null;
    currentUploadedPhotoData = null;
    currentUploadedPhotoName = null;
    const previewBox = document.getElementById("maint-preview-box");
    const fileInput = document.getElementById("maint-photo-input");
    if (previewBox) previewBox.style.display = "none";
    if (fileInput) fileInput.value = "";
}

async function handleMaintenanceSubmit(event) {
    event.preventDefault();

    const category = document.getElementById("maint-category").value;
    const location = document.getElementById("maint-location").value.trim();
    const urgency = document.getElementById("maint-urgency").value;
    const description = document.getElementById("maint-description").value.trim();

    if (!category || !location || !description) {
        alert("Please fill in the category, location, and issue description.");
        return;
    }

    let residentProfile;
    let uploadedPhotoPath = null;
    let createdTicketId = null;
    try {
        if (typeof supabaseClient === "undefined") {
            throw new Error("Supabase is not configured.");
        }

        const { data: authData, error: authError } = await supabaseClient.auth.getUser();
        if (authError) throw authError;
        if (!authData.user) {
            throw new Error("Please sign in again before submitting a maintenance request.");
        }

        const { data: profile, error: profileError } = await supabaseClient
            .from("residents")
            .select("id, user_id, name, mobile")
            .eq("user_id", authData.user.id)
            .single();
        if (profileError) throw profileError;
        if (!profile) {
            throw new Error("No resident profile is associated with this account.");
        }
        residentProfile = profile;

        uploadedPhotoPath = await uploadResidentPhoto(currentMaintenancePhotoFile, "maintenance", residentProfile.user_id);
        const { data: insertedRequest, error: insertError } = await supabaseClient
            .from("maintenance_requests")
            .insert({
                resident_id: residentProfile.id,
                locality: location,
                request_type: category,
                description: description,
                urgency,
                status: "Pending",
                photo_path: uploadedPhotoPath
            })
            .select("ticket_id")
            .single();
        if (insertError) throw insertError;
        if (!insertedRequest || !insertedRequest.ticket_id) {
            throw new Error("The database did not return a maintenance ticket number.");
        }
        createdTicketId = insertedRequest.ticket_id;

        document.getElementById("maintenance-request-form").reset();
        removeMaintenancePhoto();
        await loadPowerWatchData("resident");
    } catch (err) {
        if (uploadedPhotoPath && !createdTicketId) {
            const { error: cleanupError } = await supabaseClient.storage
                .from("powerwatch-attachments")
                .remove([uploadedPhotoPath]);
            if (cleanupError) console.error("[PowerWatch] Failed to remove an unlinked maintenance photo:", cleanupError);
        }
        console.error("Supabase maintenance request insert error:", err);
        if (createdTicketId) {
            showPowerWatchToast(`Request ${createdTicketId} was submitted, but the dashboard could not refresh.`);
            return;
        }
        showPowerWatchToast("Unable to submit maintenance request: " + (err.message || "Please try again."));
        return;
    }

    showPowerWatchToast("Maintenance Request " + createdTicketId + " submitted successfully!");

    renderMaintenance();
    renderDashboardData();
    switchMaintenanceSubTab('list');
}

function renderMaintenance() {
    const container = document.getElementById("maintenance-cards-container");
    const maintList = getMaintenance();

    const activeRequests = maintList.filter(m => m.status !== "Resolved");
    const countElem = document.getElementById("tab-maint-count");
    const listCountElem = document.getElementById("maint-list-count");
    const statMaintCount = document.getElementById("stat-maint-count");

    if (countElem) countElem.innerText = activeRequests.length + " Active";
    if (listCountElem) listCountElem.innerText = maintList.length;
    if (statMaintCount) statMaintCount.innerText = activeRequests.length + " Active";

    if (!container) return;

    if (!maintList.length) {
        container.innerHTML = `
            <div style="text-align:center;padding:40px 20px;color:#64748b;">
                <p style="font-size:32px;margin-bottom:10px;">🛠️</p>
                <p style="font-size:16px;font-weight:600;">No maintenance requests logged yet.</p>
                <p style="font-size:14px;margin-top:6px;">Use the 'Report Maintenance Issue' button above to lodge a request.</p>
            </div>
        `;
        return;
    }

    let html = "";
    maintList.forEach(m => {
        const safeId = escapeHTML(String(m.id));
        const detailId = encodeURIComponent(String(m.id)).replace(/'/g, "%27");
        let badgeClass = "badge-submitted";
        let step = 1;
        let stepProgress = "20%";

        if (m.status === "In Progress") {
            badgeClass = "badge-in-progress";
            step = 2;
            stepProgress = "60%";
        } else if (m.status === "Resolved") {
            badgeClass = "badge-resolved";
            step = 3;
            stepProgress = "100%";
        }

        html += `
            <div class="maint-card" id="maint-card-${safeId}">
                <div class="complaint-header">
                    <div>
                        <div class="complaint-id">
                            <span>🛠️ ${safeId}</span>
                            <span class="badge ${badgeClass}">${escapeHTML(m.status)}</span>
                            <span class="badge" style="background:#f1f5f9;color:#334155;border:1px solid #cbd5e1;">${escapeHTML(m.category)}</span>
                        </div>
                        <div class="complaint-date">Submitted: ${escapeHTML(m.submittedDate)} &bull; Urgency: <strong>${escapeHTML(m.urgency || 'Standard')}</strong></div>
                    </div>
                    <button class="btn btn-outline btn-sm" onclick="openMaintenanceDetails(decodeURIComponent('${detailId}'))">
                        View Full Details &amp; Photo &rarr;
                    </button>
                </div>

                <div class="maint-card-body">
                    ${m.photo
                        ? `<img src="${escapeHTML(m.photo)}" alt="${escapeHTML(m.category)}" class="maint-thumb" onclick="openMaintenanceDetails(decodeURIComponent('${detailId}'))" title="Click to view full photo">`
                        : `<div class="maint-thumb" style="display:flex;align-items:center;justify-content:center;text-align:center;color:#64748b;font-size:12px;cursor:default;">No photo attached</div>`}

                    <div class="maint-card-details">
                        <div style="font-size:14px;color:#0f172a;margin-bottom:6px;">
                            <strong>Location:</strong> ${escapeHTML(m.location)}
                        </div>
                        <div style="font-size:13.5px;color:#475569;margin-bottom:10px;line-height:1.5;">
                            <strong>Description:</strong> ${escapeHTML(m.description)}
                        </div>
                        <div style="font-size:13px;color:#1e3a8a;background:#eff6ff;padding:8px 12px;border-radius:6px;border-left:3px solid #1765c1;">
                            <strong>Maintenance Status Log:</strong> ${escapeHTML(m.statusNote || 'Inspection crew reviewing request.')}
                        </div>
                    </div>
                </div>

                <div class="stepper-container" style="margin-top:10px;padding:6px 0;">
                    <div class="stepper">
                        <div class="stepper-progress" style="width: ${stepProgress};"></div>

                        <div class="step-node ${step >= 1 ? (step === 1 ? 'active' : 'completed') : ''}">
                            <div class="step-circle">${step > 1 ? '✓' : '1'}</div>
                            <div class="step-label">1. Submitted</div>
                        </div>

                        <div class="step-node ${step >= 2 ? (step === 2 ? 'active' : 'completed') : ''}">
                            <div class="step-circle">${step > 2 ? '✓' : '2'}</div>
                            <div class="step-label">2. In Progress</div>
                        </div>

                        <div class="step-node ${step >= 3 ? 'completed' : ''}">
                            <div class="step-circle">${step >= 3 ? '✓' : '3'}</div>
                            <div class="step-label">3. Resolved</div>
                        </div>
                    </div>
                </div>

                <div style="display:flex;justify-content:space-between;align-items:center;padding-top:10px;border-top:1px solid #f1f5f9;font-size:12.5px;color:#64748b;flex-wrap:wrap;gap:8px;">
                    <div>
                        Assigned Crew: <strong>${escapeHTML(m.assignedCrew || 'Not assigned')}</strong>
                    </div>
                    <div>
                        <a href="tel:${escapeHTML(m.crewPhone || '')}" style="color:#1765c1;font-weight:600;text-decoration:none;">
                            ${m.crewPhone ? `📞 Call Crew (${escapeHTML(m.crewPhone)})` : "Crew phone not recorded"}
                        </a>
                    </div>
                </div>
            </div>
        `;
    });

    container.innerHTML = html;
}

function filterMaintenance() {
    const query = (document.getElementById("maint-search-box").value || "").toLowerCase();
    const statusFilter = document.getElementById("maint-status-filter").value;
    const catFilter = document.getElementById("maint-cat-filter").value;

    const maintList = getMaintenance();
    const container = document.getElementById("maintenance-cards-container");

    const filtered = maintList.filter(m => {
        const matchesQuery = m.id.toLowerCase().includes(query) ||
            m.category.toLowerCase().includes(query) ||
            m.location.toLowerCase().includes(query) ||
            m.description.toLowerCase().includes(query);

        const matchesStatus = (statusFilter === "ALL") || (m.status === statusFilter);
        const matchesCat = (catFilter === "ALL") || (m.category === catFilter);

        return matchesQuery && matchesStatus && matchesCat;
    });

    if (!filtered.length) {
        container.innerHTML = `<p style="text-align:center;padding:30px;color:#64748b;">No maintenance requests match your search criteria.</p>`;
        return;
    }

    let html = "";
    filtered.forEach(m => {
        const detailId = encodeURIComponent(String(m.id)).replace(/'/g, "%27");
        let badgeClass = "badge-submitted";
        let step = 1;
        let stepProgress = "20%";

        if (m.status === "In Progress") {
            badgeClass = "badge-in-progress";
            step = 2;
            stepProgress = "60%";
        } else if (m.status === "Resolved") {
            badgeClass = "badge-resolved";
            step = 3;
            stepProgress = "100%";
        }

        html += `
            <div class="maint-card">
                <div class="complaint-header">
                    <div>
                        <div class="complaint-id">
                            <span>🛠️ ${escapeHTML(m.id)}</span>
                            <span class="badge ${badgeClass}">${escapeHTML(m.status)}</span>
                            <span class="badge" style="background:#f1f5f9;color:#334155;border:1px solid #cbd5e1;">${escapeHTML(m.category)}</span>
                        </div>
                        <div class="complaint-date">Submitted: ${escapeHTML(m.submittedDate)} &bull; Urgency: <strong>${escapeHTML(m.urgency || 'Standard')}</strong></div>
                    </div>
                    <button class="btn btn-outline btn-sm" onclick="openMaintenanceDetails(decodeURIComponent('${detailId}'))">
                        View Full Details &rarr;
                    </button>
                </div>
                <div class="maint-card-body">
                    ${m.photo
                        ? `<img src="${escapeHTML(m.photo)}" alt="${escapeHTML(m.category)}" class="maint-thumb" onclick="openMaintenanceDetails(decodeURIComponent('${detailId}'))">`
                        : `<div class="maint-thumb" style="display:flex;align-items:center;justify-content:center;text-align:center;color:#64748b;font-size:12px;cursor:default;">No photo attached</div>`}
                    <div class="maint-card-details">
                        <div style="font-size:14px;color:#0f172a;margin-bottom:6px;"><strong>Location:</strong> ${escapeHTML(m.location)}</div>
                        <div style="font-size:13.5px;color:#475569;margin-bottom:10px;"><strong>Description:</strong> ${escapeHTML(m.description)}</div>
                        <div style="font-size:13px;color:#1e3a8a;background:#eff6ff;padding:8px 12px;border-radius:6px;border-left:3px solid #1765c1;">
                            <strong>Status Log:</strong> ${escapeHTML(m.statusNote || 'In review.')}
                        </div>
                    </div>
                </div>
            </div>
        `;
    });
    container.innerHTML = html;
}

function openMaintenanceDetails(id) {
    const maintList = getMaintenance();
    const m = maintList.find(item => item.id === id);
    if (!m) return;

    const modalContent = document.getElementById("maintenance-modal-content");
    const photoMarkup = m.photo
        ? `<img src="${escapeHTML(m.photo)}" alt="Supporting Photo" style="max-height:260px;width:100%;object-fit:contain;display:block;">
           <div style="background:rgba(0,0,0,0.6);color:#cbd5e1;font-size:12px;padding:6px 10px;">📷 ${escapeHTML(m.photoName || "Attached photo")}</div>`
        : `<div style="padding:24px;color:#cbd5e1;">No photo attached to this request.</div>`;
    modalContent.innerHTML = `
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:14px;flex-wrap:wrap;gap:8px;">
            <div>
                <h3 style="color:#102b55;font-size:22px;margin:0;">Request ${escapeHTML(m.id)}</h3>
                <p style="color:#64748b;font-size:13.5px;margin-top:2px;">Category: <strong>${escapeHTML(m.category)}</strong></p>
            </div>
            <span class="badge ${m.status === 'Resolved' ? 'badge-resolved' : (m.status === 'In Progress' ? 'badge-in-progress' : 'badge-submitted')}" style="font-size:13px;padding:6px 14px;">
                ${escapeHTML(m.status)}
            </span>
        </div>

        <div style="background:#0f172a;border-radius:10px;overflow:hidden;text-align:center;margin-bottom:18px;">
            ${photoMarkup}
        </div>

        <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:16px;margin-bottom:16px;font-size:13.5px;">
            <p style="margin-bottom:6px;"><strong>Resident Reporter:</strong> ${escapeHTML(m.residentName || "Resident")} (${escapeHTML(m.residentMobile || "Mobile not recorded")})</p>
            <p style="margin-bottom:6px;"><strong>Location / Landmark:</strong> ${escapeHTML(m.location)}</p>
            <p style="margin-bottom:6px;"><strong>Date Submitted:</strong> ${escapeHTML(m.submittedDate)}</p>
            <p style="margin-bottom:6px;"><strong>Hazard Urgency:</strong> ${escapeHTML(m.urgency || 'Standard')}</p>
            <p style="margin-bottom:6px;"><strong>Assigned Field Team:</strong> ${escapeHTML(m.assignedCrew || 'Not assigned')}</p>
            <p><strong>Detailed Observations:</strong> ${escapeHTML(m.description)}</p>
        </div>

        <div style="background:#eff6ff;border-left:4px solid #1765c1;border-radius:0 8px 8px 0;padding:12px 14px;margin-bottom:20px;font-size:13px;color:#1e40af;">
            <strong>Work Order Status:</strong> ${escapeHTML(m.statusNote || 'Maintenance supervisor investigating.')}
        </div>

        <div style="display:flex;gap:12px;">
            <button class="btn" style="flex:1;" onclick="closeMaintenanceDetails()">Close Details</button>
            ${m.crewPhone
                ? `<a href="tel:${escapeHTML(m.crewPhone)}" class="btn btn-outline" style="text-align:center;">📞 Call Field Crew</a>`
                : ""}
        </div>
    `;

    document.getElementById("maintenance-detail-modal").style.display = "flex";
}

function closeMaintenanceDetails() {
    document.getElementById("maintenance-detail-modal").style.display = "none";
}

// ==========================================
// 4. OUTAGE HISTORY (Merges Seed History & Submitted Complaints)
// ==========================================
function renderHistory() {
    const tbody = document.getElementById("outage-history-body");
    if (!tbody) return;

    const complaints = getComplaints();
    const historyStore = getHistory();

    // Map active/recent complaints into history rows so submitted complaints appear here immediately
    const complaintHistoryItems = complaints.map(c => ({
        id: c.id,
        date: c.timeReported,
        category: c.category,
        location: c.address + (c.locality ? ", " + c.locality : ""),
        duration: c.status === "Resolved" ? "Restored" : (c.eta || "Under Inspection"),
        cause: c.description || c.latestUpdate || "Residential outage complaint",
        status: c.status,
        feedback: c.feedback || null
    }));

    // Merge and deduplicate by ID
    const combined = [...complaintHistoryItems];
    historyStore.forEach(h => {
        if (!combined.some(item => item.id === h.id)) {
            combined.push(h);
        }
    });

    if (!combined.length) {
        tbody.innerHTML = `<tr><td colspan="8" style="text-align:center;padding:25px;color:#64748b;">No outage history records available.</td></tr>`;
        return;
    }

    let html = "";
    combined.forEach(item => {
        const complaintKey = encodeURIComponent(String(item.id)).replace(/'/g, "%27");
        let badgeClass = "badge-submitted";
        if (item.status === "In Progress" || item.status === "Lineman Dispatched") badgeClass = "badge-in-progress";
        if (item.status === "Resolved") badgeClass = "badge-resolved";

        html += `
            <tr>
                <td><strong>${escapeHTML(item.id)}</strong></td>
                <td>${escapeHTML(item.date)}</td>
                <td>${escapeHTML(item.category)}</td>
                <td>${escapeHTML(item.location)}</td>
                <td><span style="font-weight:600;color:#102b55;">${escapeHTML(item.duration)}</span></td>
                <td>${escapeHTML(item.cause)}</td>
                <td><span class="badge ${badgeClass}">${escapeHTML(item.status)}</span></td>
                <td>
                    ${item.status === 'Resolved' ? (
                        item.feedback ? `
                            <span class="feedback-star-badge" title="${escapeHTML(item.feedback.comment)}">
                                ★ ${escapeHTML(item.feedback.rating)}/5 &bull; ${escapeHTML(item.feedback.category)}
                            </span>
                        ` : `
                            <button class="btn btn-outline btn-sm" onclick="openFeedbackModal(decodeURIComponent('${complaintKey}'))">
                                ⭐ Rate Service
                            </button>
                        `
                    ) : `
                        <span style="font-size:12px;color:#94a3b8;">In Progress</span>
                    `}
                </td>
            </tr>
        `;
    });
    tbody.innerHTML = html;
}

function filterHistoryTable() {
    const query = (document.getElementById("history-search-box").value || "").toLowerCase();
    const complaints = getComplaints();
    const historyStore = getHistory();

    const combined = complaints.map(c => ({
        id: c.id,
        date: c.timeReported,
        category: c.category,
        location: c.address + (c.locality ? ", " + c.locality : ""),
        duration: c.status === "Resolved" ? "Restored" : (c.eta || "Under Inspection"),
        cause: c.description || c.latestUpdate || "Residential outage complaint",
        status: c.status,
        feedback: c.feedback || null
    }));

    historyStore.forEach(h => {
        if (!combined.some(item => item.id === h.id)) combined.push(h);
    });

    const filtered = combined.filter(h =>
        h.id.toLowerCase().includes(query) ||
        h.category.toLowerCase().includes(query) ||
        h.location.toLowerCase().includes(query) ||
        h.cause.toLowerCase().includes(query) ||
        h.date.toLowerCase().includes(query) ||
        h.status.toLowerCase().includes(query)
    );

    const tbody = document.getElementById("outage-history-body");
    if (!filtered.length) {
        tbody.innerHTML = `<tr><td colspan="8" style="text-align:center;padding:25px;color:#64748b;">No matching outage history entries found.</td></tr>`;
        return;
    }

    let html = "";
    filtered.forEach(item => {
        const complaintKey = encodeURIComponent(String(item.id)).replace(/'/g, "%27");
        let badgeClass = "badge-submitted";
        if (item.status === "In Progress" || item.status === "Lineman Dispatched") badgeClass = "badge-in-progress";
        if (item.status === "Resolved") badgeClass = "badge-resolved";

        html += `
            <tr>
                <td><strong>${escapeHTML(item.id)}</strong></td>
                <td>${escapeHTML(item.date)}</td>
                <td>${escapeHTML(item.category)}</td>
                <td>${escapeHTML(item.location)}</td>
                <td><span style="font-weight:600;color:#102b55;">${escapeHTML(item.duration)}</span></td>
                <td>${escapeHTML(item.cause)}</td>
                <td><span class="badge ${badgeClass}">${escapeHTML(item.status)}</span></td>
                <td>
                    ${item.status === 'Resolved' ? (
                        item.feedback ? `
                            <span class="feedback-star-badge" title="${escapeHTML(item.feedback.comment)}">
                                ★ ${escapeHTML(item.feedback.rating)}/5 &bull; ${escapeHTML(item.feedback.category)}
                            </span>
                        ` : `
                            <button class="btn btn-outline btn-sm" onclick="openFeedbackModal(decodeURIComponent('${complaintKey}'))">
                                ⭐ Rate Service
                            </button>
                        `
                    ) : `
                        <span style="font-size:12px;color:#94a3b8;">In Progress</span>
                    `}
                </td>
            </tr>
        `;
    });
    tbody.innerHTML = html;
}

function printOutageReport() {
    window.print();
}

// ==========================================
// 5. NOTIFICATIONS
// ==========================================
function renderNotifications() {
    const container = document.getElementById("notifications-list-container");
    const notifications = getNotifications();

    if (!notifications.length) {
        container.innerHTML = `<p style="text-align:center;padding:30px;color:#64748b;">No notifications at this time.</p>`;
        return;
    }

    let html = "";
    let unreadCount = 0;

    notifications.forEach(n => {
        if (n.unread) unreadCount++;
        html += `
            <div class="notif-item ${n.unread ? 'unread' : ''}" onclick="markNotifRead('${escapeHTML(String(n.id))}')">
                <div class="notif-icon">${escapeHTML(n.icon || '🔔')}</div>
                <div class="notif-content">
                    <h5>${escapeHTML(n.title)} ${n.unread ? '<span style="color:#ef4444;font-size:10px;">● NEW</span>' : ''}</h5>
                    <p>${escapeHTML(n.message)}</p>
                    <span class="notif-time">${escapeHTML(n.time)}</span>
                </div>
            </div>
        `;
    });

    container.innerHTML = html;
    updateNotifCounts(unreadCount);
}

async function markNotifRead(id) {
    if (!currentResidentProfile) return;
    try {
        const { error } = await supabaseClient.from("notifications")
            .update({ is_read: true })
            .eq("id", id)
            .eq("resident_id", currentResidentProfile.id);
        if (error) throw error;
        const notification = getNotifications().find(item => String(item.id) === String(id));
        if (notification) notification.unread = false;
        renderNotifications();
        try {
            await loadPowerWatchData("resident");
            renderNotifications();
        } catch (refreshError) {
            console.error("[PowerWatch] Notification marked read but refresh failed:", refreshError);
            showPowerWatchToast("Notification marked as read; the list could not refresh.");
        }
    } catch (error) {
        console.error("[PowerWatch] Unable to mark notification as read:", error);
        showPowerWatchToast(error.message || "Unable to update notification.");
    }
}

async function markAllNotifsRead() {
    if (!currentResidentProfile) return;
    try {
        const { error } = await supabaseClient.from("notifications")
            .update({ is_read: true })
            .eq("resident_id", currentResidentProfile.id)
            .eq("is_read", false);
        if (error) throw error;
        getNotifications().forEach(notification => {
            notification.unread = false;
        });
        renderNotifications();
        showPowerWatchToast("All notifications marked as read.");
        try {
            await loadPowerWatchData("resident");
            renderNotifications();
        } catch (refreshError) {
            console.error("[PowerWatch] Notifications marked read but refresh failed:", refreshError);
            showPowerWatchToast("Notifications marked as read; the list could not refresh.");
        }
    } catch (error) {
        console.error("[PowerWatch] Unable to mark notifications as read:", error);
        showPowerWatchToast(error.message || "Unable to update notifications.");
    }
}

function updateNotifCounts(count) {
    const bannerBadge = document.getElementById("banner-notif-count");
    const tabBadge = document.getElementById("tab-notif-count");
    const statBadge = document.getElementById("stat-notif-count");

    if (bannerBadge) bannerBadge.innerText = count;
    if (tabBadge) tabBadge.innerText = count;
    if (statBadge) statBadge.innerText = count;
}

// ==========================================
// 6. DASHBOARD OVERVIEW & RECENT ACTIVITY
// ==========================================
function renderRecentActivity() {
    const container = document.getElementById("dashboard-activity-feed");
    if (!container) return;

    const activities = getRecentActivity();
    if (!activities.length) {
        container.innerHTML = `<p style="text-align:center;padding:15px;color:#64748b;font-size:13px;">No recent activity logged yet.</p>`;
        return;
    }

    let html = "";
    activities.slice(0, 5).forEach(act => {
        const activityType = encodeURIComponent(String(act.type || "")).replace(/'/g, "%27");
        const activityTarget = encodeURIComponent(String(act.targetId || "")).replace(/'/g, "%27");
        let icon = "⚡";
        if (act.type === "maintenance") icon = "🛠️";
        if (act.type === "bill") icon = "💳";
        if (act.type === "resident") icon = "👤";

        let badgeClass = "badge-submitted";
        if (act.status === "In Progress" || act.status === "Lineman Dispatched") badgeClass = "badge-in-progress";
        if (act.status === "Resolved" || act.status === "Paid" || act.status === "Active") badgeClass = "badge-resolved";

        html += `
            <div class="activity-feed-item" onclick="handleActivityClick(decodeURIComponent('${activityType}'), decodeURIComponent('${activityTarget}'))">
                <div class="activity-feed-icon">${icon}</div>
                <div class="activity-feed-content">
                    <div class="activity-feed-title">
                        <span>${escapeHTML(act.title)}</span>
                        <span class="badge ${badgeClass}" style="font-size:10px;padding:2px 8px;">${escapeHTML(act.status)}</span>
                    </div>
                    <div class="activity-feed-desc">${escapeHTML(act.desc)}</div>
                </div>
                <div class="activity-feed-time">${escapeHTML(act.time)}</div>
            </div>
        `;
    });

    container.innerHTML = html;
}

function handleActivityClick(type, targetId) {
    if (type === "complaint") {
        switchDashboardTab("track");
        if (targetId) {
            setTimeout(() => {
                const el = document.getElementById("card-" + targetId);
                if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
            }, 100);
        }
    } else if (type === "maintenance") {
        switchDashboardTab("maintenance");
        switchMaintenanceSubTab("list");
    } else if (type === "bill") {
        switchDashboardTab("bills");
    }
}

function renderDashboardOverview() {
    const complaints = getComplaints();
    const submitted = complaints.filter(c => c.status === "Submitted");
    const inProgress = complaints.filter(c => c.status === "In Progress" || c.status === "Lineman Dispatched");
    const resolved = complaints.filter(c => c.status === "Resolved");

    const sumTotal = document.getElementById("sum-total-count");
    const sumSubmitted = document.getElementById("sum-submitted-count");
    const sumProgress = document.getElementById("sum-progress-count");
    const sumResolved = document.getElementById("sum-resolved-count");

    if (sumTotal) sumTotal.innerText = complaints.length;
    if (sumSubmitted) sumSubmitted.innerText = submitted.length;
    if (sumProgress) sumProgress.innerText = inProgress.length;
    if (sumResolved) sumResolved.innerText = resolved.length;

    // Stat cards
    const activeStat = document.getElementById("stat-active-count");
    const resolvedStat = document.getElementById("stat-resolved-count");
    if (activeStat) activeStat.innerText = submitted.length + inProgress.length;
    if (resolvedStat) resolvedStat.innerText = resolved.length;

    renderRecentActivity();
}

// ==========================================
// 7. POWER SAVING & ENERGY EFFICIENCY
// ==========================================
let currentTipFilter = "ALL";
let currentSelectedRating = 5;

function renderPowerSaving() {
    renderPowerHabits();
    renderPowerTips(currentTipFilter);
    calculateSavings();
}

function renderPowerHabits() {
    const container = document.getElementById("power-habits-list");
    if (!container) return;

    const psData = getPowerSavingData();
    const habits = psData.habits || [];
    const checklist = getDailyPowerChecklist();

    let totalSavings = 0;
    let html = "";

    habits.forEach(h => {
        const checked = checklist.checked.includes(h.id);
        if (checked) totalSavings += h.saving;
        html += `
            <label class="habit-item ${checked ? 'checked' : ''}">
                <span class="habit-left">
                    <input type="checkbox" class="habit-checkbox" ${checked ? 'checked' : ''} onchange="toggleHabit('${h.id}')">
                    <span>${h.text}</span>
                </span>
                <span class="habit-saving-tag">
                    Save ~₹${h.saving}/mo
                </span>
            </label>
        `;
    });

    container.innerHTML = html;
    const savingsElem = document.getElementById("habit-total-savings");
    if (savingsElem) savingsElem.innerText = `₹${totalSavings}`;
    const progressElem = document.getElementById("daily-checklist-progress");
    if (progressElem) progressElem.innerText = `${checklist.checked.length} / ${habits.length}`;
    const dateElem = document.getElementById("daily-checklist-date");
    if (dateElem) {
        dateElem.innerText = new Date().toLocaleDateString(undefined, {
            weekday: "long",
            month: "long",
            day: "numeric"
        });
    }
}

function toggleHabit(habitId) {
    const psData = getPowerSavingData();
    const habit = (psData.habits || []).find(item => item.id === habitId);
    if (!habit) return;

    const checklist = getDailyPowerChecklist();
    const index = checklist.checked.indexOf(habitId);
    if (index === -1) {
        checklist.checked.push(habitId);
    } else {
        checklist.checked.splice(index, 1);
    }
    saveDailyPowerChecklist(checklist);
    renderPowerHabits();
}

function getDailyPowerChecklist() {
    const key = "pw_power_saving_daily_checklist";
    const today = getLocalDateKey();
    const saved = localStorage.getItem(key);
    const checklist = saved ? JSON.parse(saved) : null;

    if (checklist && checklist.date === today && Array.isArray(checklist.checked)) {
        return checklist;
    }

    const freshChecklist = { date: today, checked: [] };
    saveDailyPowerChecklist(freshChecklist);
    return freshChecklist;
}

function saveDailyPowerChecklist(checklist) {
    localStorage.setItem("pw_power_saving_daily_checklist", JSON.stringify(checklist));
}

function getLocalDateKey() {
    const today = new Date();
    const month = String(today.getMonth() + 1).padStart(2, "0");
    const day = String(today.getDate()).padStart(2, "0");
    return `${today.getFullYear()}-${month}-${day}`;
}

function clearDailyPowerChecklist() {
    saveDailyPowerChecklist({ date: getLocalDateKey(), checked: [] });
    renderPowerHabits();
    showPowerWatchToast("Today's checklist has been cleared.");
}

function renderPowerTips(filterCat) {
    const container = document.getElementById("power-tips-grid");
    if (!container) return;

    const psData = getPowerSavingData();
    const tips = psData.tips || [];

    const filtered = (filterCat && filterCat !== "ALL") 
        ? tips.filter(t => t.category === filterCat)
        : tips;

    let html = "";
    filtered.forEach(t => {
        html += `
            <div class="power-tip-card">
                <div>
                    <div class="tip-top-row">
                        <span class="tip-icon-box">${t.icon || '💡'}</span>
                        <span class="tip-impact-pill">${t.impact}</span>
                    </div>
                    <div class="tip-title">${t.title}</div>
                    <div class="tip-desc">${t.desc}</div>
                </div>
                <div>
                    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;font-size:12px;color:#15803d;font-weight:700;">
                        <span>Estimated Energy Saving:</span>
                        <span>~${t.monthlySavingUnits} kWh (₹${t.monthlySavingRupees}/mo)</span>
                    </div>
                    <div class="tip-steps">
                        <strong>Action:</strong> ${t.practicalSteps}
                    </div>
                </div>
            </div>
        `;
    });

    container.innerHTML = html;
}

function filterPowerTips(category, btnElem) {
    currentTipFilter = category;
    const buttons = document.querySelectorAll(".tip-filter-btn");
    buttons.forEach(b => b.classList.remove("active"));
    if (btnElem) btnElem.classList.add("active");
    renderPowerTips(category);
}

function updateCalculatorPreset() {
    const select = document.getElementById("calc-appliance-select");
    const slider = document.getElementById("calc-hours-slider");
    if (!select || !slider) return;

    const idx = parseInt(select.value, 10);
    const psData = getPowerSavingData();
    const presets = psData.appliancePresets || [];

    if (presets[idx]) {
        slider.value = presets[idx].defaultHours;
    }
    calculateSavings();
}

function calculateSavings() {
    const select = document.getElementById("calc-appliance-select");
    const slider = document.getElementById("calc-hours-slider");
    const rateInput = document.getElementById("calc-tariff-rate");
    const hoursDisplay = document.getElementById("calc-hours-display");

    if (!select || !slider || !rateInput) return;

    const idx = parseInt(select.value, 10);
    const psData = getPowerSavingData();
    const presets = psData.appliancePresets || [];
    const preset = presets[idx] || { watts: 500, defaultHours: 4 };

    const hours = parseFloat(slider.value) || 4;
    const rate = parseFloat(rateInput.value) || 7.00;

    if (hoursDisplay) hoursDisplay.innerText = `${hours.toFixed(1)} hours / day`;

    // Calculation:
    // Daily kWh = (Watts * hours) / 1000
    const dailyKwh = (preset.watts * hours) / 1000;
    const monthlyKwh = dailyKwh * 30;
    const monthlyRupees = monthlyKwh * rate;
    const annualRupees = monthlyRupees * 12;
    // 1 kWh in India grid ~ 0.82 kg CO2 avoided
    const annualCarbon = monthlyKwh * 12 * 0.82;

    const moneyElem = document.getElementById("calc-res-money");
    const dailyElem = document.getElementById("calc-res-daily");
    const monthlyElem = document.getElementById("calc-res-monthly");
    const annualElem = document.getElementById("calc-res-annual");
    const carbonElem = document.getElementById("calc-res-carbon");

    if (moneyElem) moneyElem.innerText = `₹${monthlyRupees.toFixed(2)}`;
    if (dailyElem) dailyElem.innerText = `${dailyKwh.toFixed(2)} kWh / day`;
    if (monthlyElem) monthlyElem.innerText = `${monthlyKwh.toFixed(1)} kWh / month`;
    if (annualElem) annualElem.innerText = `₹${annualRupees.toLocaleString('en-IN', { maximumFractionDigits: 0 })} / year`;
    if (carbonElem) carbonElem.innerText = `~${annualCarbon.toFixed(0)} kg CO₂`;
}

function applyCalculatedGoal() {
    const money = document.getElementById("calc-res-money").innerText;
    showPowerWatchToast(`Target locked! Aiming for ${money} monthly savings.`);
}

// ==========================================
// 8. RESIDENT FEEDBACK & RATINGS MODAL
// ==========================================
function openFeedbackModal(complaintId) {
    const complaints = getComplaints();
    const c = complaints.find(item => item.id === complaintId);
    if (!c) return;

    document.getElementById("feedback-complaint-id").innerText = c.id;
    document.getElementById("feedback-target-ticket").value = c.id;

    if (c.feedback) {
        setFeedbackRating(c.feedback.rating);
        document.getElementById("feedback-comments").value = c.feedback.comment || "";
    } else {
        setFeedbackRating(5);
        document.getElementById("feedback-comments").value = "";
    }

    document.getElementById("resident-feedback-modal").style.display = "flex";
}

function closeFeedbackModal() {
    document.getElementById("resident-feedback-modal").style.display = "none";
}

function setFeedbackRating(score) {
    currentSelectedRating = score;
    const stars = document.querySelectorAll(".star-rating-box .star-btn");
    stars.forEach((btn, idx) => {
        if (idx < score) {
            btn.classList.add("active");
        } else {
            btn.classList.remove("active");
        }
    });

    const textMap = {
        1: "1 Star - Unsatisfactory Service",
        2: "2 Stars - Needs Improvement",
        3: "3 Stars - Average Service",
        4: "4 Stars - Good & Prompt Resolution",
        5: "5 Stars - Excellent Service!"
    };

    const textElem = document.getElementById("star-rating-text");
    if (textElem) textElem.innerText = textMap[score] || `${score} Stars`;
}

function hoverFeedbackRating(score) {
    const stars = document.querySelectorAll(".star-rating-box .star-btn");
    stars.forEach((btn, idx) => {
        if (idx < score) {
            btn.classList.add("hover");
        } else {
            btn.classList.remove("hover");
        }
    });
}

function resetFeedbackRatingHover() {
    const stars = document.querySelectorAll(".star-rating-box .star-btn");
    stars.forEach(btn => btn.classList.remove("hover"));
}

async function handleFeedbackSubmit(event) {
    event.preventDefault();
    const ticketId = document.getElementById("feedback-target-ticket").value;
    const comment = document.getElementById("feedback-comments").value.trim();

    const catElem = document.querySelector('input[name="feedback-category-choice"]:checked');
    const category = catElem ? catElem.value : "Speedy Resolution";

    if (!ticketId) {
        alert("Invalid ticket selection.");
        return;
    }

    if (!comment) {
        alert("Please enter a short review or comments.");
        return;
    }

    try {
        await saveComplaintFeedback(ticketId, currentSelectedRating, category, comment);
    } catch (error) {
        console.error("[PowerWatch] Feedback submission failed:", error);
        showPowerWatchToast(error.message || "Unable to submit feedback.");
        return;
    }

    closeFeedbackModal();
    showPowerWatchToast(`Thank you! Your ${currentSelectedRating}★ feedback for ${ticketId} has been submitted.`);
    try {
        await loadPowerWatchData("resident");
        renderComplaints();
        renderHistory();
        renderRecentActivity();
        renderNotifications();
    } catch (error) {
        console.error("[PowerWatch] Feedback submitted but dashboard refresh failed:", error);
        showPowerWatchToast("Feedback was submitted, but the dashboard could not refresh.");
    }
}

// ==========================================
// 9. LIVE OUTAGE MAP MODAL CONTROLLER
// ==========================================
let currentMapFilter = "ALL";

function renderLiveOutageMap() {
    const container = document.getElementById("map-zones-cards-container");
    if (!container) return;

    const zones = getMapZones();
    const filtered = (currentMapFilter !== "ALL")
        ? zones.filter(z => z.status === currentMapFilter)
        : zones;

    if (!filtered.length) {
        container.innerHTML = `<p style="grid-column:1/-1;text-align:center;padding:20px;color:#64748b;">No zones match the filter "${currentMapFilter}".</p>`;
        return;
    }

    let html = "";
    filtered.forEach(z => {
        const zoneId = encodeURIComponent(String(z.id)).replace(/'/g, "%27");
        let badgeClass = "normal";
        let statusText = "Operational";

        if (z.status === "Outage") {
            badgeClass = "outage";
            statusText = "⚡ Active Outage";
        } else if (z.status === "Maintenance") {
            badgeClass = "maintenance";
            statusText = "🛠️ Scheduled Maint.";
        } else if (z.status === "Restored") {
            badgeClass = "restored";
            statusText = "✓ Restored";
        } else {
            badgeClass = "normal";
            statusText = "● Fully Operational";
        }

        html += `
            <div class="map-zone-card" id="map-card-${escapeHTML(z.id)}" onclick="selectMapZone(decodeURIComponent('${zoneId}'))">
                <div class="map-zone-header">
                    <span class="map-zone-name">${escapeHTML(z.name)}</span>
                    <span class="map-zone-badge ${badgeClass}">${statusText}</span>
                </div>
                <div class="map-zone-meta">
                    <strong>${escapeHTML(z.feeder)}</strong> &bull; Voltage: <strong>${escapeHTML(z.voltage)}</strong>
                </div>
                <div class="map-zone-meta">
                    Affected Houses: <strong>${escapeHTML(z.affectedHouses)}</strong> &bull; ETA: <span style="color:#15803d;font-weight:700;">${escapeHTML(z.estRestoration)}</span>
                </div>
                <div class="map-zone-note">
                    ${escapeHTML(z.details)}
                </div>
            </div>
        `;
    });

    container.innerHTML = html;
}

function filterMapLocalities(statusFilter, btnElem) {
    currentMapFilter = statusFilter;
    const buttons = document.querySelectorAll(".map-filter-pill");
    buttons.forEach(b => b.classList.remove("active"));
    if (btnElem) btnElem.classList.add("active");
    renderLiveOutageMap();
}

function selectMapZone(zoneId) {
    const zones = getMapZones();
    const z = zones.find(item => item.id === zoneId);
    if (!z) return;

    // Remove active highlight from all cards
    document.querySelectorAll(".map-zone-card").forEach(c => c.classList.remove("selected"));
    const card = document.getElementById("map-card-" + zoneId);
    if (card) {
        card.classList.add("selected");
        card.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }

    showPowerWatchToast(`📍 Selected ${z.name}: ${z.status} (${z.voltage})`);
}

function renderDashboardData() {
    renderDashboardOverview();
    renderComplaints();
    renderBills();
    renderMaintenance();
    renderHistory();
    renderNotifications();
    renderResidentSupportRequests();
    renderPowerSaving();
}

// Modals
function openOutageMapModal() {
    renderLiveOutageMap();
    document.getElementById("map-modal").style.display = "flex";
}

function closeOutageMapModal() {
    document.getElementById("map-modal").style.display = "none";
}

function closeModalOnOverlay(e, modalId) {
    if (e.target.id === modalId) {
        document.getElementById(modalId).style.display = "none";
    }
}

// Initialize on DOM load
document.addEventListener("DOMContentLoaded", function () {
    checkLoginState();
    renderDashboardData();
    displayResearchPapers();
    displaySurveySummary();

    restoreSupabaseResidentSession();

    // Default datetime-local input to now
    const reportTime = document.getElementById("report-time");
    if (reportTime && !reportTime.value) {
        const now = new Date();
        reportTime.value = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    }

    // Explicit Admin Portal navigation wiring
    ["nav-admin-btn", "hero-admin-btn", "login-admin-link", "footer-admin-link"].forEach(btnId => {
        const el = document.getElementById(btnId);
        if (el) {
            el.addEventListener("click", function (e) {
                window.location.href = "admin.html";
            });
        }
    });
});

window.addEventListener("storage", function (event) {
    const sharedDataKeys = [
        "pw_complaints",
        "pw_history",
        "pw_notifications",
        "pw_recent_activity",
        "pw_bills",
        "pw_maintenance",
        "pw_support_requests",
        "pw_power_saving",
        "pw_power_saving_daily_checklist"
    ];

    if (event.key === null || sharedDataKeys.includes(event.key)) {
        renderDashboardData();
    }
});
