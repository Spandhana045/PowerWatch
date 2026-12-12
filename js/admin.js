/**
 * PowerWatch - Admin Dashboard Controller
 * Admin operations: Manage Outage Complaints (Submitted, In Progress, Resolved),
 * View Complaint Photos & Details, Manage Maintenance Requests,
 * Resident Support Requests, Residents Directory, Electricity Bills Monitor,
 * and Broadcast Area Notifications.
 */

// ==========================================
// 1. ADMIN AUTHENTICATION & LOGIN
// ==========================================
let adminAuthorizedUser = null;
let adminVerificationPromise = null;

async function isCurrentAdminSession(userId) {
    const { data, error } = await supabaseClient.auth.getSession();
    if (error) throw error;
    return !!(data.session && data.session.user.id === userId);
}

function checkAdminLoginState() {
    const isAdmin = adminAuthorizedUser !== null;
    const loginView = document.getElementById("admin-login-view");
    const dashView = document.getElementById("admin-dashboard-view");
    const badge = document.getElementById("admin-nav-badge");

    if (isAdmin) {
        if (loginView) loginView.style.display = "none";
        if (dashView) dashView.style.display = "block";
        if (badge) badge.style.display = "flex";
        try {
            renderAdminDashboard();
        } catch (err) {
            console.error("Error rendering admin dashboard:", err);
        }
    } else {
        if (loginView) loginView.style.display = "block";
        if (dashView) dashView.style.display = "none";
        if (badge) badge.style.display = "none";
    }
}

function handleAdminLoginSubmit(e) {
    if (e && e.preventDefault) e.preventDefault();
    adminLogin();
    return false;
}

async function adminLogin() {
    const userInput = document.getElementById("admin-username");
    const passInput = document.getElementById("admin-password");
    const msg = document.getElementById("admin-login-msg");
    const submitBtn = document.getElementById("admin-login-submit-btn");

    const rawUser = (userInput ? userInput.value : "").trim();
    const pass = passInput ? passInput.value : "";
    let authenticated = false;

    if (typeof supabaseClient === "undefined") {
        if (msg) {
            msg.style.color = "#dc2626";
            msg.innerText = "Supabase Authentication is not configured. Administrator sign-in is unavailable.";
        }
        return;
    }

    try {
        if (submitBtn) submitBtn.disabled = true;
        if (msg) {
            msg.style.color = "#1765c1";
            msg.innerText = "Verifying administrator credentials...";
        }

        const { data, error } = await supabaseClient.auth.signInWithPassword({
            email: rawUser,
            password: pass
        });
        if (error) throw error;
        if (!data.user) throw new Error("Supabase did not return an authenticated user.");
        authenticated = true;
        const verified = await verifyAdminSession(data.user);
        if (!verified || !adminAuthorizedUser || adminAuthorizedUser.id !== data.user.id) {
            if (msg) {
                msg.style.color = "#dc2626";
                msg.innerText = "Unable to verify the current administrator session. Please sign in again.";
            }
            return;
        }
        if (msg) {
            msg.style.color = "#15803d";
            msg.innerText = "Admin authorization successful! Loading control center...";
        }
        showPowerWatchToast("Logged in as PowerWatch Administrator");
    } catch (err) {
        console.error("Supabase admin login error:", err);
        if (authenticated) {
            try {
                const { error: signOutError } = await supabaseClient.auth.signOut();
                if (signOutError) console.error("Supabase admin cleanup signOut error:", signOutError);
            } catch (signOutError) {
                console.error("Supabase admin cleanup signOut error:", signOutError);
            }
        }
        if (msg) {
            msg.style.color = "#dc2626";
            msg.innerText = err.message === "ADMIN_ACCESS_DENIED"
                ? "Access denied: This account is not an active administrator."
                : "Unable to sign in or verify administrator access. Check your credentials and try again.";
        }
        if (typeof showPowerWatchToast === "function") showPowerWatchToast(msg.innerText);
    } finally {
        if (submitBtn) submitBtn.disabled = false;
    }
}

async function verifyAdminSession(user) {
    if (!user) {
        adminAuthorizedUser = null;
        if (typeof stopPowerWatchRealtime === "function") stopPowerWatchRealtime();
        checkAdminLoginState();
        return false;
    }

    if (adminAuthorizedUser && adminAuthorizedUser.id === user.id) return true;
    if (adminVerificationPromise && adminVerificationPromise.userId === user.id) {
        return adminVerificationPromise.promise;
    }

    const verification = (async function () {
        if (!await isCurrentAdminSession(user.id)) return false;

        const { data: membership, error } = await supabaseClient
            .from("admin_users")
            .select("user_id, is_active")
            .eq("user_id", user.id)
            .eq("is_active", true)
            .maybeSingle();
        if (!await isCurrentAdminSession(user.id)) return false;
        if (error) throw error;
        if (!membership || membership.is_active !== true) {
            adminAuthorizedUser = null;
            const { error: signOutError } = await supabaseClient.auth.signOut();
            if (signOutError) console.error("Supabase rejected-admin signOut error:", signOutError);
            throw new Error("ADMIN_ACCESS_DENIED");
        }

        await loadPowerWatchData("admin");
        if (!await isCurrentAdminSession(user.id)) return false;

        adminAuthorizedUser = user;
        const navName = document.getElementById("admin-nav-name");
        if (navName) navName.innerText = user.email || "Administrator";
        checkAdminLoginState();
        startPowerWatchRealtime(function () {
            if (adminAuthorizedUser) renderAdminDashboard();
        });
        return true;
    })();

    const pendingVerification = { userId: user.id, promise: verification };
    adminVerificationPromise = pendingVerification;
    try {
        return await verification;
    } finally {
        if (adminVerificationPromise === pendingVerification) {
            adminVerificationPromise = null;
        }
    }
}

async function adminLogout() {
    if (typeof supabaseClient !== "undefined") {
        try {
            const { error } = await supabaseClient.auth.signOut();
            if (error) throw error;
        } catch (error) {
            console.error("Supabase admin signOut error:", error);
            const msg = document.getElementById("admin-login-msg");
            if (msg) {
                msg.style.color = "#dc2626";
                msg.innerText = "Unable to complete sign out. Please try again.";
            }
            return;
        }
    }
    adminAuthorizedUser = null;
    if (typeof stopPowerWatchRealtime === "function") stopPowerWatchRealtime();
    if (typeof clearPowerWatchData === "function") clearPowerWatchData();
    const msg = document.getElementById("admin-login-msg");
    if (msg) msg.innerText = "";
    if (typeof showPowerWatchToast === "function") {
        showPowerWatchToast("Admin logged out successfully.");
    }
    checkAdminLoginState();
}

// ==========================================
// ADMIN TAB SWITCHING
// ==========================================
function switchAdminTab(tabKey) {
    const tabs = ['outages', 'maintenance', 'residents', 'bills', 'feedback', 'support', 'broadcast'];
    tabs.forEach(t => {
        const btn = document.getElementById("admin-tab-btn-" + t);
        const panel = document.getElementById("admin-panel-" + t);
        if (btn) btn.classList.remove("active");
        if (panel) panel.classList.remove("active");
    });

    const activeBtn = document.getElementById("admin-tab-btn-" + tabKey);
    const activePanel = document.getElementById("admin-panel-" + tabKey);
    if (activeBtn) activeBtn.classList.add("active");
    if (activePanel) activePanel.classList.add("active");

    try {
        if (tabKey === 'outages') renderAdminOutages();
        if (tabKey === 'maintenance') renderAdminMaintenance();
        if (tabKey === 'residents') renderAdminResidents();
        if (tabKey === 'bills') renderAdminBills();
        if (tabKey === 'feedback') renderAdminFeedback();
        if (tabKey === 'support') renderAdminSupportRequests();
    } catch (e) {
        console.error("Error switching admin tab:", e);
    }
}

function renderAdminSupportRequests() {
    const tbody = document.getElementById("admin-support-requests-body");
    if (!tbody) return;

    const requests = getSupportRequests();
    if (!requests.length) {
        tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;padding:25px;color:#64748b;">No resident support requests have been submitted.</td></tr>`;
        return;
    }

    tbody.innerHTML = requests.map(request => {
        const status = SUPPORT_REQUEST_STATUSES.includes(request.status) ? request.status : "Submitted";
        const ticketId = escapeHTML(request.id);
        const submittedAt = escapeHTML(new Date(request.submittedAt).toLocaleString());
        const options = SUPPORT_REQUEST_STATUSES.map(option =>
            `<option value="${option}" ${status === option ? "selected" : ""}>${option}</option>`
        ).join("");

        return `
            <tr>
                <td><strong>${ticketId}</strong></td>
                <td>${escapeHTML(request.residentName)}</td>
                <td>${escapeHTML(request.residentMobile)}</td>
                <td>${escapeHTML(request.category)}</td>
                <td class="support-admin-message">${escapeHTML(request.message)}</td>
                <td>${submittedAt}</td>
                <td>
                    <select class="form-select support-admin-status"
                        aria-label="Status for support ticket ${ticketId}"
                        onchange="updateAdminSupportRequestStatus('${ticketId}', this.value)">
                        ${options}
                    </select>
                </td>
            </tr>
        `;
    }).join("");
}

async function updateAdminSupportRequestStatus(ticketId, status) {
    if (!adminAuthorizedUser) {
        showPowerWatchToast("Administrator authorization is required to update support requests.");
        return;
    }
    if (!SUPPORT_REQUEST_STATUSES.includes(status)) {
        showPowerWatchToast("Select a valid support request status.");
        renderAdminSupportRequests();
        return;
    }

    const request = getSupportRequests().find(item => item.id === ticketId);
    if (!request) {
        showPowerWatchToast("Support ticket not found. Refresh the list and try again.");
        renderAdminSupportRequests();
        return;
    }

    try {
        const { error } = await supabaseClient
            .from("support_requests")
            .update({ status })
            .eq("id", request.dbId)
            .select("id")
            .single();
        if (error) throw error;
        request.status = status;
        renderAdminSupportRequests();
        showPowerWatchToast(`Support ticket ${ticketId} updated to ${status}.`);
        try {
            await loadPowerWatchData("admin");
            renderAdminSupportRequests();
        } catch (refreshError) {
            console.error("[PowerWatch] Support request updated but refresh failed:", refreshError);
            showPowerWatchToast(`Support ticket ${ticketId} was updated, but the list could not refresh.`);
        }
    } catch (error) {
        console.error("[PowerWatch] Support request update failed:", error);
        showPowerWatchToast(error.message || "Unable to update support request.");
        renderAdminSupportRequests();
    }
}

// ==========================================
// 2. ADMIN DASHBOARD OVERVIEW & COMPLAINT KPIS
// ==========================================
function renderAdminDashboard() {
    const complaints = (typeof getComplaints === "function" ? getComplaints() : []) || [];
    const maintenance = (typeof getMaintenance === "function" ? getMaintenance() : []) || [];
    const residents = (typeof getResidents === "function" ? getResidents() : []) || [];
    const billsData = getBills();

    // 2. Complaint KPI Computations: Total, Pending (Submitted), In Progress, and Resolved
    const totalComplaints = complaints.length;
    const pendingComplaints = complaints.filter(c => getAdminComplaintStatus(c && c.status) === "Submitted").length;
    const progressComplaints = complaints.filter(c => getAdminComplaintStatus(c && c.status) === "In Progress").length;
    const resolvedComplaints = complaints.filter(c => getAdminComplaintStatus(c && c.status) === "Resolved").length;

    const kpiTotal = document.getElementById("kpi-total-complaints");
    const kpiPending = document.getElementById("kpi-pending-complaints");
    const kpiProgress = document.getElementById("kpi-progress-complaints");
    const kpiResolved = document.getElementById("kpi-resolved-complaints");

    if (kpiTotal) kpiTotal.innerText = totalComplaints;
    if (kpiPending) kpiPending.innerText = pendingComplaints;
    if (kpiProgress) kpiProgress.innerText = progressComplaints;
    if (kpiResolved) kpiResolved.innerText = resolvedComplaints;

    // Maintenance KPI
    const activeMaint = maintenance.filter(m => m && m.status !== "Resolved").length;
    const resolvedMaint = maintenance.filter(m => m && m.status === "Resolved").length;
    const kpiMaint = document.getElementById("kpi-maint-val");
    const kpiMaintSub = document.getElementById("kpi-maint-sub");
    if (kpiMaint) kpiMaint.innerText = maintenance.length;
    if (kpiMaintSub) kpiMaintSub.innerText = `${activeMaint} Pending • ${resolvedMaint} Resolved`;

    // Residents KPI
    const kpiResidents = document.getElementById("kpi-residents-val");
    if (kpiResidents) kpiResidents.innerText = residents.length;

    // Billing KPI
    const kpiRevenue = document.getElementById("kpi-revenue-val");
    const kpiRevenueSub = document.getElementById("kpi-revenue-sub");
    const currentBill = billsData && billsData.current;
    const isPaid = currentBill && currentBill.status === "Paid";
    const currTotalAmount = Number(currentBill && currentBill.totalAmount || 0);
    if (kpiRevenue) kpiRevenue.innerText = currentBill
        ? `₹${currTotalAmount.toFixed(2)} ${isPaid ? "recorded" : "pending"}`
        : "No bill";
    if (kpiRevenueSub) kpiRevenueSub.innerText = currentBill
        ? isPaid ? "Marked as paid in records" : "Current bill status is pending"
        : "No billing record available";

    // Render active tab contents safely
    try { renderAdminOutages(); } catch (e) { console.error("renderAdminOutages error:", e); }
    try { renderAdminMaintenance(); } catch (e) { console.error("renderAdminMaintenance error:", e); }
    try { renderAdminResidents(); } catch (e) { console.error("renderAdminResidents error:", e); }
    try { renderAdminBills(); } catch (e) { console.error("renderAdminBills error:", e); }
    try { renderAdminFeedback(); } catch (e) { console.error("renderAdminFeedback error:", e); }
    try { renderAdminSupportRequests(); } catch (e) { console.error("renderAdminSupportRequests error:", e); }
}

function getAdminComplaintStatus(status) {
    if (status === "Lineman Dispatched") return "In Progress";
    return ["Submitted", "In Progress", "Resolved"].includes(status) ? status : "Submitted";
}

function renderAdminFeedback() {
    const tbody = document.getElementById("admin-feedback-body");
    const feedbackEntries = getComplaints().filter(complaint => complaint.feedback);
    const ratings = feedbackEntries.map(complaint => Number(complaint.feedback.rating) || 0);
    const ratingTotal = ratings.reduce((total, rating) => total + rating, 0);
    const average = ratings.length ? ratingTotal / ratings.length : 0;
    const positiveCount = ratings.filter(rating => rating >= 4).length;
    const categories = feedbackEntries.reduce((counts, complaint) => {
        const category = complaint.feedback.category || "Resident Feedback";
        counts[category] = (counts[category] || 0) + 1;
        return counts;
    }, {});
    const topCategory = Object.keys(categories).sort((a, b) => categories[b] - categories[a])[0] || "";

    const averageElem = document.getElementById("admin-feedback-avg");
    const starsElem = document.getElementById("admin-feedback-stars");
    const countElem = document.getElementById("admin-feedback-count");
    const positiveElem = document.getElementById("admin-feedback-positive-rate");
    const topCategoryElem = document.getElementById("admin-feedback-top-category");
    const topCategoryCountElem = document.getElementById("admin-feedback-top-category-count");
    const kpiValueElem = document.getElementById("kpi-feedback-val");
    const kpiCountElem = document.getElementById("kpi-feedback-sub");
    if (averageElem) averageElem.innerText = `${average.toFixed(1)} / 5.0`;
    if (starsElem) {
        const filledStars = Math.round(average);
        starsElem.innerText = "★".repeat(filledStars) + "☆".repeat(5 - filledStars);
    }
    if (countElem) countElem.innerText = String(feedbackEntries.length);
    if (kpiValueElem) kpiValueElem.innerText = `${average.toFixed(1)} / 5.0 ⭐`;
    if (kpiCountElem) kpiCountElem.innerText = `${feedbackEntries.length} Reviews Logged`;
    if (positiveElem) {
        const positiveRate = ratings.length ? Math.round((positiveCount / ratings.length) * 100) : 0;
        positiveElem.innerText = `${positiveRate}% Positive Sentiment`;
    }
    if (topCategoryElem) topCategoryElem.innerText = topCategory ? `⭐ ${topCategory}` : "No ratings yet";
    if (topCategoryCountElem) {
        topCategoryCountElem.innerText = topCategory
            ? `${categories[topCategory]} matching rating${categories[topCategory] === 1 ? "" : "s"}`
            : "Categories appear as residents submit feedback.";
    }
    if (!tbody) return;

    if (!feedbackEntries.length) {
        tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;padding:25px;color:#64748b;">No resident feedback has been submitted yet.</td></tr>`;
        return;
    }

    tbody.innerHTML = feedbackEntries.map(complaint => {
        const feedback = complaint.feedback;
        const rating = Number(feedback.rating) || 0;
        const locality = complaint.locality || complaint.address || "Munnekollal";

        return `
            <tr>
                <td><strong>${escapeHTML(complaint.id)}</strong></td>
                <td>${escapeHTML(complaint.residentName || "Resident")}</td>
                <td>${escapeHTML(locality)}<br><span style="font-size:12px;color:#64748b;">${escapeHTML(complaint.category || "")}</span></td>
                <td><span class="feedback-star-badge">★ ${rating}/5</span></td>
                <td>${escapeHTML(feedback.category || "Resident Feedback")}</td>
                <td>${escapeHTML(feedback.comment || "")}</td>
                <td>${escapeHTML(feedback.submittedAt || "Date not recorded")}</td>
            </tr>
        `;
    }).join("");
}

// ==========================================
// 3. MANAGE ALL RESIDENT COMPLAINTS
// ==========================================
function renderAdminOutages() {
    const tbody = document.getElementById("admin-outages-body");
    if (!tbody) return;

    const complaints = getComplaints();
    if (!complaints.length) {
        tbody.innerHTML = `<tr><td colspan="10" style="text-align:center;padding:25px;color:#64748b;">No complaints found in system.</td></tr>`;
        return;
    }

    let html = "";
    complaints.forEach(c => {
        const status = getAdminComplaintStatus(c.status);
        const badgeClass = status === "In Progress" ? "badge-in-progress" :
            status === "Resolved" ? "badge-resolved" : "badge-submitted";
        const complaintKey = encodeURIComponent(String(c.id)).replace(/'/g, "%27");

        html += `
            <tr>
                <td><strong>⚡ ${escapeHTML(c.id)}</strong></td>
                <td><strong>${escapeHTML(c.residentName || 'Resident')}</strong></td>
                <td>${escapeHTML(c.residentMobile || 'Not provided')}</td>
                <td>
                    <strong>${escapeHTML(c.locality || 'Munnekollal')}</strong><br>
                    <span style="font-size:12px;color:#64748b;">${escapeHTML(c.address || '')}</span>
                </td>
                <td>
                    <span class="badge" style="background:#f1f5f9;color:#334155;border:1px solid #cbd5e1;">${escapeHTML(c.category || 'Not specified')}</span>
                </td>
                <td>
                    ${c.photo ? `
                        <img src="${escapeHTML(c.photo)}" alt="Complaint photo" style="width:44px;height:44px;border-radius:6px;object-fit:cover;cursor:pointer;border:1px solid #cbd5e1;" onclick="openAdminComplaintDetailModal(decodeURIComponent('${complaintKey}'))" title="Click to view full photo and details">
                    ` : `
                        <span style="font-size:11.5px;color:#94a3b8;">No photo</span>
                    `}
                </td>
                <td><span style="font-size:12.5px;">${escapeHTML(c.timeReported || 'Not recorded')}</span></td>
                <td>
                    <span class="badge ${badgeClass}">${status}</span>
                    ${c.feedback ? `
                        <div style="margin-top:4px;">
                            <span class="feedback-star-badge" style="font-size:10.5px;padding:2px 6px;">★ ${escapeHTML(c.feedback.rating)}/5</span>
                        </div>
                    ` : ''}
                </td>
                <td>
                    <strong>${escapeHTML(c.lineman || 'Unassigned')}</strong><br>
                    <span style="font-size:11.5px;color:#15803d;">ETA: ${escapeHTML(c.eta || 'N/A')}</span>
                </td>
                <td>
                    <div style="display:flex;gap:6px;flex-wrap:wrap;">
                        <button class="btn btn-outline btn-sm" onclick="openAdminComplaintDetailModal(decodeURIComponent('${complaintKey}'))" title="View details and photo">
                            👁️ View
                        </button>
                        <button class="btn btn-sm" onclick="openAdminComplaintModal(decodeURIComponent('${complaintKey}'))" title="Update complaint status">
                            ⚙️ Update Status
                        </button>
                    </div>
                </td>
            </tr>
        `;
    });
    tbody.innerHTML = html;
}

function filterAdminOutages() {
    const searchInput = document.getElementById("admin-outage-search");
    const statusInput = document.getElementById("admin-outage-status-filter");
    const tbody = document.getElementById("admin-outages-body");
    if (!searchInput || !statusInput || !tbody) return;

    const query = searchInput.value.trim().toLowerCase();
    const statusFilter = statusInput.value;
    const complaints = getComplaints();

    const filtered = complaints.filter(c => {
        const searchableText = [
            c.id,
            c.residentName,
            c.residentMobile,
            c.category,
            c.locality,
            c.address
        ].filter(Boolean).join(" ").toLowerCase();
        const matchesQuery = searchableText.includes(query);
        const matchesStatus = statusFilter === "ALL" || getAdminComplaintStatus(c.status) === statusFilter;
        return matchesQuery && matchesStatus;
    });

    if (!filtered.length) {
        tbody.innerHTML = `<tr><td colspan="10" style="text-align:center;padding:25px;color:#64748b;">No complaints match filter criteria.</td></tr>`;
        return;
    }

    let html = "";
    filtered.forEach(c => {
        const status = getAdminComplaintStatus(c.status);
        const badgeClass = status === "In Progress" ? "badge-in-progress" :
            status === "Resolved" ? "badge-resolved" : "badge-submitted";
        const complaintKey = encodeURIComponent(String(c.id)).replace(/'/g, "%27");

        html += `
            <tr>
                <td><strong>⚡ ${escapeHTML(c.id)}</strong></td>
                <td><strong>${escapeHTML(c.residentName || 'Resident')}</strong></td>
                <td>${escapeHTML(c.residentMobile || 'Not provided')}</td>
                <td>
                    <strong>${escapeHTML(c.locality || 'Munnekollal')}</strong><br>
                    <span style="font-size:12px;color:#64748b;">${escapeHTML(c.address || '')}</span>
                </td>
                <td>
                    <span class="badge" style="background:#f1f5f9;color:#334155;border:1px solid #cbd5e1;">${escapeHTML(c.category || 'Not specified')}</span>
                </td>
                <td>
                    ${c.photo ? `
                        <img src="${escapeHTML(c.photo)}" alt="Complaint photo" style="width:44px;height:44px;border-radius:6px;object-fit:cover;cursor:pointer;border:1px solid #cbd5e1;" onclick="openAdminComplaintDetailModal(decodeURIComponent('${complaintKey}'))">
                    ` : `
                        <span style="font-size:11.5px;color:#94a3b8;">No photo</span>
                    `}
                </td>
                <td><span style="font-size:12.5px;">${escapeHTML(c.timeReported || 'Not recorded')}</span></td>
                <td>
                    <span class="badge ${badgeClass}">${status}</span>
                    ${c.feedback ? `
                        <div style="margin-top:4px;">
                            <span class="feedback-star-badge" style="font-size:10.5px;padding:2px 6px;">★ ${escapeHTML(c.feedback.rating)}/5</span>
                        </div>
                    ` : ''}
                </td>
                <td>
                    <strong>${escapeHTML(c.lineman || 'Unassigned')}</strong><br>
                    <span style="font-size:11.5px;color:#15803d;">ETA: ${escapeHTML(c.eta || 'N/A')}</span>
                </td>
                <td>
                    <div style="display:flex;gap:6px;">
                        <button class="btn btn-outline btn-sm" onclick="openAdminComplaintDetailModal(decodeURIComponent('${complaintKey}'))">
                            👁️ View
                        </button>
                        <button class="btn btn-sm" onclick="openAdminComplaintModal(decodeURIComponent('${complaintKey}'))">
                            ⚙️ Update Status
                        </button>
                    </div>
                </td>
            </tr>
        `;
    });
    tbody.innerHTML = html;
}

// ==========================================
// 4. VIEW COMPLAINT DETAILS & UPLOADED PHOTO
// ==========================================
function openAdminComplaintDetailModal(id) {
    const complaints = getComplaints();
    const c = complaints.find(item => item.id === id);
    if (!c) return;

    const status = getAdminComplaintStatus(c.status);
    const badgeClass = status === "In Progress" ? "badge-in-progress" :
        status === "Resolved" ? "badge-resolved" : "badge-submitted";

    const content = document.getElementById("admin-complaint-detail-content");
    content.innerHTML = `
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;flex-wrap:wrap;gap:8px;">
            <div style="display:flex;align-items:center;gap:10px;">
                <h3 style="color:#102b55;font-size:22px;margin:0;">⚡ Complaint ${escapeHTML(c.id)}</h3>
                <span class="badge ${badgeClass}" style="font-size:12px;padding:5px 12px;">${status}</span>
            </div>
            <span class="badge" style="background:#f1f5f9;color:#334155;border:1px solid #cbd5e1;">${escapeHTML(c.category || 'Not specified')}</span>
        </div>
        <p style="color:#64748b;font-size:13.5px;margin-bottom:16px;">Detailed Resident Outage Report & Field Operations</p>

        ${c.photo ? `
            <div style="background:#0f172a;border-radius:10px;overflow:hidden;text-align:center;margin-bottom:18px;">
                <img src="${escapeHTML(c.photo)}" alt="Uploaded Outage Photo" style="max-height:280px;width:100%;object-fit:contain;display:block;">
                <div style="background:rgba(0,0,0,0.6);color:#cbd5e1;font-size:12px;padding:6px 10px;">
                    📷 Attached Photo: ${escapeHTML(c.photoName || 'outage_photo.jpg')}
                </div>
            </div>
        ` : `
            <div style="background:#f8fafc;border:1px dashed #cbd5e1;border-radius:8px;padding:14px;text-align:center;color:#64748b;font-size:13px;margin-bottom:18px;">
                ℹ️ No photo was attached to this complaint.
            </div>
        `}

        <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:16px;margin-bottom:16px;font-size:13.5px;">
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:10px;">
                <div>
                    <span style="color:#64748b;font-size:12px;display:block;">Resident Name</span>
                    <strong>${escapeHTML(c.residentName || 'Resident')}</strong>
                </div>
                <div>
                    <span style="color:#64748b;font-size:12px;display:block;">Contact Mobile</span>
                    <strong>📞 ${escapeHTML(c.residentMobile || 'Not provided')}</strong>
                </div>
                <div>
                    <span style="color:#64748b;font-size:12px;display:block;">Locality</span>
                    <strong>${escapeHTML(c.locality || 'Munnekollal')}</strong>
                </div>
                <div>
                    <span style="color:#64748b;font-size:12px;display:block;">Reported At</span>
                    <strong>${escapeHTML(c.timeReported || 'Not recorded')}</strong>
                </div>
            </div>
            <div style="margin-bottom:10px;">
                <span style="color:#64748b;font-size:12px;display:block;">Street Address / Landmark</span>
                <strong>${escapeHTML(c.address || 'Not specified')}</strong>
            </div>
            <div>
                <span style="color:#64748b;font-size:12px;display:block;">Resident Description / Remarks</span>
                <p style="margin:4px 0 0 0;color:#334155;line-height:1.4;">${escapeHTML(c.description || 'Power loss reported.')}</p>
            </div>
        </div>

        <div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:10px;padding:14px;margin-bottom:18px;font-size:13px;">
            <div style="display:flex;justify-content:space-between;margin-bottom:6px;">
                <span>Assigned Field Lineman: <strong>${escapeHTML(c.lineman || 'Unassigned')}</strong></span>
                <span>Restoration ETA: <strong style="color:#15803d;">${escapeHTML(c.eta || 'N/A')}</strong></span>
            </div>
            <div style="color:#1e40af;">
                <strong>Latest Field Note:</strong> ${escapeHTML(c.latestUpdate || 'Technician awaiting dispatch.')}
            </div>
        </div>

        <div style="display:flex;gap:10px;justify-content:flex-end;">
            <button class="btn btn-outline" onclick="closeAdminComplaintDetailModal()">Close Details</button>
            <button class="btn" onclick="closeAdminComplaintDetailModal(); openAdminComplaintModal(decodeURIComponent('${encodeURIComponent(String(c.id)).replace(/'/g, "%27")}'));">
                ⚙️ Update Status
            </button>
        </div>
    `;

    document.getElementById("admin-complaint-detail-modal").style.display = "flex";
}

function closeAdminComplaintDetailModal() {
    document.getElementById("admin-complaint-detail-modal").style.display = "none";
}

// ==========================================
// 5. UPDATE COMPLAINT STATUS (Submitted, In Progress, Resolved)
// ==========================================
let activeAdminComplaintId = null;

function openAdminComplaintModal(id) {
    activeAdminComplaintId = id;
    const complaints = getComplaints();
    const c = complaints.find(item => item.id === id);
    if (!c) return;

    document.getElementById("modal-admin-complaint-id").innerText = c.id;
    document.getElementById("admin-complaint-resident").innerText = `${c.residentName || "Resident"} (${c.residentMobile || "Mobile not recorded"}) - ${c.address || ""}`;
    document.getElementById("admin-complaint-status-select").value = getAdminComplaintStatus(c.status);
    document.getElementById("admin-lineman-name").value = c.lineman || "Ramesh Kumar (Lineman #14)";
    document.getElementById("admin-lineman-phone").value = c.linemanPhone || "+91 98451 22891";
    document.getElementById("admin-complaint-eta").value = c.eta || "Within 30 minutes";
    document.getElementById("admin-complaint-note").value = c.latestUpdate || "Field inspection and repair ongoing.";

    document.getElementById("admin-complaint-modal").style.display = "flex";
}

function closeAdminComplaintModal() {
    document.getElementById("admin-complaint-modal").style.display = "none";
}

// 6. Save Status Changes so Residents see updated status
async function saveAdminComplaintStatus() {
    if (!adminAuthorizedUser) {
        showPowerWatchToast("Administrator authorization is required to update complaint status.");
        return;
    }
    if (!activeAdminComplaintId) return;

    const newStatus = document.getElementById("admin-complaint-status-select").value;
    if (!["Submitted", "In Progress", "Resolved"].includes(newStatus)) {
        showPowerWatchToast("Select a valid complaint status.");
        return;
    }

    const lineman = document.getElementById("admin-lineman-name").value.trim();
    const phone = document.getElementById("admin-lineman-phone").value.trim();
    const eta = document.getElementById("admin-complaint-eta").value.trim();
    const note = document.getElementById("admin-complaint-note").value.trim();

    const complaint = getComplaints().find(item => item.id === activeAdminComplaintId);
    if (!complaint) {
        showPowerWatchToast("Complaint not found. Refresh the dashboard and try again.");
        return;
    }

    try {
        const { error } = await supabaseClient
            .from("outage_reports")
            .update({
                status: newStatus,
                lineman,
                lineman_phone: phone,
                eta,
                latest_update: note
            })
            .eq("id", complaint.dbId)
            .select("id")
            .single();
        if (error) throw error;
        complaint.status = newStatus;
        complaint.lineman = lineman;
        complaint.linemanPhone = phone;
        complaint.eta = eta;
        complaint.latestUpdate = note;
        showPowerWatchToast(`Ticket ${activeAdminComplaintId} updated to ${newStatus}`);
        closeAdminComplaintModal();
        renderAdminDashboard();
        filterAdminOutages();
        try {
            await loadPowerWatchData("admin");
            renderAdminDashboard();
            filterAdminOutages();
        } catch (refreshError) {
            console.error("[PowerWatch] Complaint updated but refresh failed:", refreshError);
            showPowerWatchToast(`Ticket ${activeAdminComplaintId} was updated, but the dashboard could not refresh.`);
        }
    } catch (error) {
        console.error("[PowerWatch] Complaint update failed:", error);
        showPowerWatchToast(error.message || "Unable to update complaint status.");
    }
}

// ==========================================
// 7. MANAGE MAINTENANCE REQUESTS
// ==========================================
function renderAdminMaintenance() {
    const tbody = document.getElementById("admin-maint-body");
    if (!tbody) return;

    const maintList = (typeof getMaintenance === "function" ? getMaintenance() : []) || [];
    if (!maintList.length) {
        tbody.innerHTML = `<tr><td colspan="8" style="text-align:center;padding:25px;color:#64748b;">No maintenance requests found.</td></tr>`;
        return;
    }

    let html = "";
    maintList.forEach(m => {
        const detailId = encodeURIComponent(String(m.id)).replace(/'/g, "%27");
        let badgeClass = "badge-submitted";
        if (m.status === "In Progress") badgeClass = "badge-in-progress";
        if (m.status === "Resolved") badgeClass = "badge-resolved";

        html += `
            <tr>
                <td><strong>🛠️ ${escapeHTML(m.id)}</strong></td>
                <td>
                    ${m.photo
                        ? `<img src="${escapeHTML(m.photo)}" alt="${escapeHTML(m.category)}" style="width:48px;height:48px;border-radius:6px;object-fit:cover;cursor:pointer;border:1px solid #cbd5e1;" onclick="openAdminPhotoModal(decodeURIComponent('${detailId}'))" title="Click to view full photo">`
                        : `<span style="font-size:11px;color:#64748b;">No photo</span>`}
                </td>
                <td><strong>${escapeHTML(m.category)}</strong></td>
                <td>
                    <strong>${escapeHTML(m.residentName || 'Resident')}</strong><br>
                    <span style="font-size:12px;color:#64748b;">📞 ${escapeHTML(m.residentMobile || "Mobile not recorded")}</span>
                </td>
                <td><span style="font-size:12.5px;">${escapeHTML(m.location)}</span></td>
                <td><span class="badge ${badgeClass}">${escapeHTML(m.status)}</span></td>
                <td>
                    <span style="font-size:12.5px;">${escapeHTML(m.assignedCrew || 'Maintenance Team')}</span><br>
                    <span style="font-size:11.5px;color:#64748b;">${m.statusNote ? escapeHTML(m.statusNote.slice(0, 35) + '...') : ''}</span>
                </td>
                <td>
                    <button class="btn btn-sm" onclick="openAdminMaintenanceModal(decodeURIComponent('${detailId}'))">
                        ⚙️ Update
                    </button>
                </td>
            </tr>
        `;
    });
    tbody.innerHTML = html;
}

function filterAdminMaintenance() {
    const searchInput = document.getElementById("admin-maint-search");
    const statusInput = document.getElementById("admin-maint-status-filter");
    const catInput = document.getElementById("admin-maint-cat-filter");
    const query = ((searchInput ? searchInput.value : "") || "").toLowerCase();
    const statusFilter = statusInput ? statusInput.value : "ALL";
    const catFilter = catInput ? catInput.value : "ALL";
    const maintList = (typeof getMaintenance === "function" ? getMaintenance() : []) || [];
    const tbody = document.getElementById("admin-maint-body");
    if (!tbody) return;

    const filtered = maintList.filter(m => {
        const matchesQuery = (m.id || "").toLowerCase().includes(query) ||
            (m.category || "").toLowerCase().includes(query) ||
            (m.location || "").toLowerCase().includes(query) ||
            (m.residentName && m.residentName.toLowerCase().includes(query));

        const matchesStatus = (statusFilter === "ALL") || (m.status === statusFilter);
        const matchesCat = (catFilter === "ALL") || (m.category === catFilter);
        return matchesQuery && matchesStatus && matchesCat;
    });

    if (!filtered.length) {
        tbody.innerHTML = `<tr><td colspan="8" style="text-align:center;padding:25px;color:#64748b;">No maintenance requests match filter.</td></tr>`;
        return;
    }

    let html = "";
    filtered.forEach(m => {
        const detailId = encodeURIComponent(String(m.id)).replace(/'/g, "%27");
        let badgeClass = "badge-submitted";
        if (m.status === "In Progress") badgeClass = "badge-in-progress";
        if (m.status === "Resolved") badgeClass = "badge-resolved";

        html += `
            <tr>
                <td><strong>🛠️ ${escapeHTML(m.id)}</strong></td>
                <td>
                    ${m.photo
                        ? `<img src="${escapeHTML(m.photo)}" alt="${escapeHTML(m.category)}" style="width:48px;height:48px;border-radius:6px;object-fit:cover;cursor:pointer;border:1px solid #cbd5e1;" onclick="openAdminPhotoModal(decodeURIComponent('${detailId}'))">`
                        : `<span style="font-size:11px;color:#64748b;">No photo</span>`}
                </td>
                <td><strong>${escapeHTML(m.category)}</strong></td>
                <td>
                    <strong>${escapeHTML(m.residentName || 'Resident')}</strong><br>
                    <span style="font-size:12px;color:#64748b;">📞 ${escapeHTML(m.residentMobile || "Mobile not recorded")}</span>
                </td>
                <td><span style="font-size:12.5px;">${escapeHTML(m.location)}</span></td>
                <td><span class="badge ${badgeClass}">${escapeHTML(m.status)}</span></td>
                <td>
                    <span style="font-size:12.5px;">${escapeHTML(m.assignedCrew || 'Maintenance Team')}</span>
                </td>
                <td>
                    <button class="btn btn-sm" onclick="openAdminMaintenanceModal(decodeURIComponent('${detailId}'))">
                        ⚙️ Update
                    </button>
                </td>
            </tr>
        `;
    });
    tbody.innerHTML = html;
}

let activeAdminMaintId = null;

function openAdminMaintenanceModal(id) {
    activeAdminMaintId = id;
    const maintList = getMaintenance();
    const m = maintList.find(item => item.id === id);
    if (!m) return;

    document.getElementById("modal-admin-maint-id").innerText = m.id;
    document.getElementById("admin-maint-info").innerText = `${m.category} at ${m.location} (Reported by: ${m.residentName || 'Resident'})`;
    document.getElementById("admin-maint-status-select").value = m.status;
    document.getElementById("admin-maint-crew-name").value = m.assignedCrew || "Munnekollal Electrical Infrastructure Wing #3";
    document.getElementById("admin-maint-crew-phone").value = m.crewPhone || "+91 94812 55019";
    document.getElementById("admin-maint-note").value = m.statusNote || "Maintenance crew dispatched for on-site assessment.";

    document.getElementById("admin-maint-modal").style.display = "flex";
}

function closeAdminMaintenanceModal() {
    document.getElementById("admin-maint-modal").style.display = "none";
}

async function saveAdminMaintenanceStatus() {
    if (!adminAuthorizedUser) {
        showPowerWatchToast("Administrator authorization is required to update maintenance status.");
        return;
    }
    if (!activeAdminMaintId) return;

    const newStatus = document.getElementById("admin-maint-status-select").value;
    if (!["Submitted", "In Progress", "Resolved"].includes(newStatus)) {
        showPowerWatchToast("Select a valid maintenance status.");
        return;
    }
    const crew = document.getElementById("admin-maint-crew-name").value.trim();
    const phone = document.getElementById("admin-maint-crew-phone").value.trim();
    const note = document.getElementById("admin-maint-note").value.trim();

    const request = getMaintenance().find(item => item.id === activeAdminMaintId);
    if (!request) {
        showPowerWatchToast("Maintenance request not found. Refresh the dashboard and try again.");
        return;
    }

    try {
        const { error } = await supabaseClient
            .from("maintenance_requests")
            .update({
                status: newStatus === "Submitted" ? "Pending" : newStatus,
                assigned_crew: crew,
                crew_phone: phone,
                status_note: note
            })
            .eq("id", request.dbId)
            .select("id")
            .single();
        if (error) throw error;
        request.status = newStatus === "Submitted" ? "Submitted" : newStatus;
        request.assignedCrew = crew;
        request.crewPhone = phone;
        request.statusNote = note;
        showPowerWatchToast(`Maintenance ${activeAdminMaintId} updated to ${newStatus}`);
        closeAdminMaintenanceModal();
        renderAdminDashboard();
        try {
            await loadPowerWatchData("admin");
            renderAdminDashboard();
        } catch (refreshError) {
            console.error("[PowerWatch] Maintenance request updated but refresh failed:", refreshError);
            showPowerWatchToast(`Maintenance ${activeAdminMaintId} was updated, but the dashboard could not refresh.`);
        }
    } catch (error) {
        console.error("[PowerWatch] Maintenance request update failed:", error);
        showPowerWatchToast(error.message || "Unable to update maintenance request.");
    }
}

function openAdminPhotoModal(id) {
    const maintList = (typeof getMaintenance === "function" ? getMaintenance() : []) || [];
    const m = maintList.find(item => item && item.id === id);
    if (!m) return;

    const content = document.getElementById("admin-photo-modal-content");
    content.innerHTML = `
        <h4 style="color:#102b55;font-size:18px;margin-bottom:6px;">📷 Photo: Request ${escapeHTML(m.id)} (${escapeHTML(m.category)})</h4>
        <p style="font-size:13px;color:#64748b;margin-bottom:14px;">Location: <strong>${escapeHTML(m.location)}</strong></p>
        ${m.photo
            ? `<img src="${escapeHTML(m.photo)}" alt="${escapeHTML(m.category)}" style="width:100%;max-height:360px;object-fit:contain;background:#0f172a;border-radius:8px;">`
            : `<p style="padding:30px;text-align:center;color:#64748b;">No photo was attached to this request.</p>`}
        <div style="margin-top:16px;text-align:right;">
            <button class="btn btn-outline" onclick="closeAdminPhotoModal()">Close Photo</button>
        </div>
    `;
    document.getElementById("admin-photo-modal").style.display = "flex";
}

function closeAdminPhotoModal() {
    document.getElementById("admin-photo-modal").style.display = "none";
}

// ==========================================
// 8. SHOW RESIDENT ELECTRICITY BILL RECORDS
// ==========================================
function getAdminBillRows() {
    const billsData = getBills();
    if (!billsData) return [];
    return [billsData.current, ...(billsData.history || [])]
        .filter(Boolean)
        .map((bill, index) => Object.assign({}, bill, {
            isCurrent: index === 0,
            month: bill.month || "Billing period not recorded",
            billNo: bill.billNo || "",
            consumerName: bill.consumerName || "Resident",
            consumerId: bill.consumerId || "",
            unitsConsumed: Number(bill.unitsConsumed || 0),
            totalAmount: Number(bill.totalAmount != null ? bill.totalAmount : bill.amount || 0),
            dueDate: bill.dueDate || "Not recorded",
            status: bill.status === "Paid" ? "Paid" : "Pending"
        }));
}

function renderAdminBills() {
    const tbody = document.getElementById("admin-bills-body");
    if (!tbody) return;
    const bills = getAdminBillRows();
    if (!bills.length) {
        tbody.innerHTML = `<tr><td colspan="9" style="text-align:center;padding:25px;color:#64748b;">No billing records found.</td></tr>`;
        return;
    }

    tbody.innerHTML = bills.map(bill => {
        const isPaid = bill.status === "Paid";
        const amount = bill.totalAmount.toLocaleString("en-IN", { minimumFractionDigits: 2 });
        const paymentNote = isPaid
            ? `Manual admin record${bill.paidDate ? ` (${escapeHTML(bill.paidDate)})` : ""}`
            : "No payment recorded";
        return `
            <tr>
                <td><strong>${escapeHTML(bill.month)}</strong></td>
                <td><span style="font-family:monospace;font-weight:700;">${escapeHTML(bill.billNo)}</span></td>
                <td>${escapeHTML(bill.consumerName)}<br><span style="font-size:11.5px;color:#64748b;">${escapeHTML(bill.consumerId)}</span></td>
                <td>${escapeHTML(String(bill.unitsConsumed))} kWh</td>
                <td>₹${amount}</td>
                <td>${escapeHTML(bill.dueDate)}</td>
                <td><span class="badge ${isPaid ? "badge-resolved" : "badge-in-progress"}">${isPaid ? "PAID" : "PENDING"}</span></td>
                <td>${paymentNote}</td>
                <td><button class="btn btn-outline btn-sm" onclick="toggleAdminBill('${escapeHTML(bill.billNo)}')">
                    ${isPaid ? "Record as Unpaid" : "Record as Paid"}
                </button></td>
            </tr>`;
    }).join("");
}

function filterAdminBills() {
    const query = (document.getElementById("admin-bill-search").value || "").toLowerCase();
    const statusFilter = document.getElementById("admin-bill-status-filter").value;
    const tbody = document.getElementById("admin-bills-body");
    if (!tbody) return;
    const filtered = getAdminBillRows().filter(bill => {
        const matchesQuery = [bill.billNo, bill.consumerName, bill.month]
            .some(value => String(value || "").toLowerCase().includes(query));
        return matchesQuery && (statusFilter === "ALL" || bill.status === statusFilter);
    });
    if (!filtered.length) {
        tbody.innerHTML = `<tr><td colspan="9" style="text-align:center;padding:25px;color:#64748b;">No billing records match the filter.</td></tr>`;
        return;
    }
    tbody.innerHTML = filtered.map(bill => {
        const isPaid = bill.status === "Paid";
        const amount = bill.totalAmount.toLocaleString("en-IN", { minimumFractionDigits: 2 });
        const paymentNote = isPaid
            ? `Manual admin record${bill.paidDate ? ` (${escapeHTML(bill.paidDate)})` : ""}`
            : "No payment recorded";
        return `
            <tr${bill.isCurrent ? ' style="background:#eff6ff;"' : ""}>
                <td><strong>${escapeHTML(bill.month)}</strong></td>
                <td><span style="font-family:monospace;font-weight:700;">${escapeHTML(bill.billNo)}</span></td>
                <td>${escapeHTML(bill.consumerName)}<br><span style="font-size:11.5px;color:#64748b;">${escapeHTML(bill.consumerId)}</span></td>
                <td>${escapeHTML(String(bill.unitsConsumed))} kWh</td>
                <td>₹${amount}</td>
                <td>${escapeHTML(bill.dueDate)}</td>
                <td><span class="badge ${isPaid ? "badge-resolved" : "badge-in-progress"}">${isPaid ? "PAID" : "PENDING"}</span></td>
                <td>${paymentNote}</td>
                <td><button class="btn btn-outline btn-sm" onclick="toggleAdminBill('${escapeHTML(bill.billNo)}')">
                    ${isPaid ? "Record as Unpaid" : "Record as Paid"}
                </button></td>
            </tr>`;
    }).join("");
}

async function toggleAdminBill(billNo) {
    if (!adminAuthorizedUser) {
        showPowerWatchToast("Administrator authorization is required to update payment records.");
        return;
    }
    const bill = getAdminBillRows().find(item => item.billNo === billNo);
    if (!bill) {
        showPowerWatchToast("Bill not found. Refresh the dashboard and try again.");
        return;
    }
    const rawBill = [getBills().current, ...(getBills().history || [])]
        .find(item => item && item.billNo === billNo);
    if (!rawBill) {
        showPowerWatchToast("Bill record not found. Refresh the dashboard and try again.");
        return;
    }
    const paymentStatus = bill.status === "Paid" ? "Unpaid" : "Paid";
    if (!window.confirm(`Manually record this bill as ${paymentStatus}? No payment will be processed.`)) return;

    try {
        const { error } = await supabaseClient
            .from("bills")
            .update({
                payment_status: paymentStatus,
                paid_at: paymentStatus === "Paid" ? new Date().toISOString() : null,
                payment_mode: paymentStatus === "Paid" ? "Manual admin record" : null
            })
            .eq("bill_number", billNo)
            .select("id")
            .single();
        if (error) throw error;
        rawBill.status = paymentStatus;
        rawBill.paidDate = paymentStatus === "Paid" ? new Date().toLocaleDateString() : "";
        rawBill.paymentMode = paymentStatus === "Paid" ? "Manual admin record" : "";
        renderAdminDashboard();
        showPowerWatchToast(`Bill ${billNo} manually recorded as ${paymentStatus}. No payment was processed.`);
        try {
            await loadPowerWatchData("admin");
            renderAdminDashboard();
        } catch (refreshError) {
            console.error("[PowerWatch] Bill status updated but refresh failed:", refreshError);
            showPowerWatchToast(`Bill ${billNo} status was updated, but the dashboard could not refresh.`);
        }
    } catch (error) {
        console.error("[PowerWatch] Bill status update failed:", error);
        showPowerWatchToast(error.message || "Unable to update bill status.");
    }
}

// ==========================================
// RESIDENTS DIRECTORY ENROLLMENT
// ==========================================
function renderAdminResidents() {
    const tbody = document.getElementById("admin-residents-body");
    if (!tbody) return;

    const residents = getResidents();
    if (!residents.length) {
        tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;padding:25px;color:#64748b;">No registered residents found.</td></tr>`;
        return;
    }

    let html = "";
    residents.forEach(r => {
        html += `
            <tr>
                <td><strong>${escapeHTML(r.id)}</strong></td>
                <td><strong>${escapeHTML(r.name)}</strong></td>
                <td>${escapeHTML(r.mobile)}</td>
                <td><span style="font-size:12.5px;">${escapeHTML(r.address)}</span></td>
                <td><span style="font-family:monospace;font-weight:600;">${escapeHTML(r.meterNo)}</span></td>
                <td>${escapeHTML(r.load)}</td>
                <td><span class="badge badge-resolved">${escapeHTML(r.status || "Active")}</span></td>
            </tr>
        `;
    });
    tbody.innerHTML = html;
}

function openAddResidentModal() {
    document.getElementById("admin-resident-modal").style.display = "flex";
}

function closeAddResidentModal() {
    document.getElementById("admin-resident-modal").style.display = "none";
}

async function handleAdminAddResident(e) {
    e.preventDefault();
    if (!adminAuthorizedUser) {
        showPowerWatchToast("Administrator authorization is required to add resident profiles.");
        return;
    }
    const name = document.getElementById("new-res-name").value.trim();
    const mobile = document.getElementById("new-res-mobile").value.trim();
    const address = document.getElementById("new-res-address").value.trim();
    const load = document.getElementById("new-res-load").value.trim() || "3.00 kW";

    if (!name || !mobile || !address) {
        alert("Please fill name, mobile number and address.");
        return;
    }

    const meterNo = "MKL-" + Math.floor(1000 + Math.random() * 9000) + "-D";
    const consumerId = "PW-RES-" + Math.floor(1000 + Math.random() * 9000);
    try {
        const { error } = await supabaseClient.from("residents").insert({
            name,
            mobile,
            address,
            locality: "Munnekollal, Ward 85",
            consumer_id: consumerId,
            meter_no: meterNo,
            load,
            role: "resident",
            status: "Active",
            registered_date: new Date().toISOString().slice(0, 10)
        });
        if (error) throw error;
        showPowerWatchToast(`Resident profile for ${name} created. The resident must register or claim this profile to sign in.`);
        closeAddResidentModal();
        document.getElementById("admin-add-resident-form").reset();
        try {
            await loadPowerWatchData("admin");
            renderAdminDashboard();
        } catch (refreshError) {
            console.error("[PowerWatch] Resident profile created but refresh failed:", refreshError);
            showPowerWatchToast(`Resident profile for ${name} was created, but the dashboard could not refresh.`);
        }
    } catch (error) {
        console.error("[PowerWatch] Resident profile creation failed:", error);
        showPowerWatchToast(error.message || "Unable to create resident profile.");
    }
}

// ==========================================
// BROADCAST NOTIFICATION TO RESIDENTS
// ==========================================
async function handleBroadcastNotification(e) {
    e.preventDefault();
    const title = document.getElementById("broadcast-title").value.trim();
    const message = document.getElementById("broadcast-message").value.trim();
    const icon = document.getElementById("broadcast-type").value;

    if (!title || !message) {
        alert("Please fill title and message.");
        return;
    }

    if (!adminAuthorizedUser) {
        showPowerWatchToast("Administrator authorization is required to broadcast notices.");
        return;
    }
    try {
        await broadcastNotification(title, message, icon);
        showPowerWatchToast("Notice saved in the resident portal.");
        document.getElementById("admin-broadcast-form").reset();
        try {
            await loadPowerWatchData("admin");
            renderAdminDashboard();
        } catch (refreshError) {
            console.error("[PowerWatch] Notification broadcast succeeded but refresh failed:", refreshError);
            showPowerWatchToast("Notice was sent, but the dashboard could not refresh.");
        }
    } catch (error) {
        console.error("[PowerWatch] Notification broadcast failed:", error);
        showPowerWatchToast(error.message || "Unable to send notice.");
    }
}

function closeModalOnOverlay(e, modalId) {
    if (e.target.id === modalId) {
        document.getElementById(modalId).style.display = "none";
    }
}

// DOM Ready & Event Listeners
document.addEventListener("DOMContentLoaded", function () {
    // 1. Ensure shared data is initialized
    if (typeof initPowerWatchData === "function") {
        try {
            initPowerWatchData();
        } catch (e) {
            console.error("Error initializing powerwatch data:", e);
        }
    }

    // 2. Wire form submit handler
    const loginForm = document.getElementById("admin-login-form");
    if (loginForm) {
        loginForm.addEventListener("submit", handleAdminLoginSubmit);
    }

    checkAdminLoginState();
    if (typeof supabaseClient === "undefined") {
        console.error("[PowerWatch] Supabase client is not available on the admin page.");
        return;
    }

    supabaseClient.auth.onAuthStateChange(function (event, session) {
        if (event === "SIGNED_OUT") {
            adminAuthorizedUser = null;
            stopPowerWatchRealtime();
            clearPowerWatchData();
            checkAdminLoginState();
            return;
        }

        if ((event === "SIGNED_IN" || event === "TOKEN_REFRESHED") && session) {
            setTimeout(function () {
                verifyAdminSession(session.user).catch(function (error) {
                    console.error("[PowerWatch] Admin session verification failed:", error);
                    adminAuthorizedUser = null;
                    const msg = document.getElementById("admin-login-msg");
                    if (msg) {
                        msg.style.color = "#dc2626";
                        msg.innerText = error.message === "ADMIN_ACCESS_DENIED"
                            ? "Access denied: This account is not an active administrator."
                            : "Unable to verify administrator access. Please sign in again.";
                    }
                    checkAdminLoginState();
                });
            }, 0);
        }
    });

    supabaseClient.auth.getSession().then(function (result) {
        if (result.error) throw result.error;
        if (!result.data.session) {
            checkAdminLoginState();
            return;
        }
        return verifyAdminSession(result.data.session.user);
    }).catch(function (error) {
        console.error("[PowerWatch] Unable to restore the admin session:", error);
        adminAuthorizedUser = null;
        supabaseClient.auth.signOut().then(function (result) {
            if (result.error) console.error("[PowerWatch] Unable to clear unverified admin session:", result.error);
        }).catch(function (signOutError) {
            console.error("[PowerWatch] Unable to clear unverified admin session:", signOutError);
        });
        const msg = document.getElementById("admin-login-msg");
        if (msg) {
            msg.style.color = "#dc2626";
            msg.innerText = error.message === "ADMIN_ACCESS_DENIED"
                ? "Access denied: This account is not an active administrator."
                : "Unable to restore administrator access. Please sign in again.";
        }
        checkAdminLoginState();
    });
});
