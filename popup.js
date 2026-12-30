
const listEl = document.getElementById("profileList");
const formEl = document.getElementById("profileForm");
const LS_PREFIX = "aff_";

// ---------------- Storage ----------------
function lsGet(key) {
    try {
        const raw = localStorage.getItem(LS_PREFIX + key);
        return raw ? JSON.parse(raw) : undefined;
    } catch (e) { return undefined; }
}
function lsSet(key, value) {
    try { localStorage.setItem(LS_PREFIX + key, JSON.stringify(value)); return true; }
    catch (e) { return false; }
}
function mirrorToChrome(key, value) {
    try {
        if (typeof chrome !== "undefined" && chrome.storage?.local) {
            chrome.storage.local.set({ [key]: value }, () => { void chrome.runtime.lastError; });
        }
    } catch (e) { }
}
function getStore(key) {
    let v = lsGet(key);
    if (v === undefined) {
        try {
            if (typeof chrome !== "undefined" && chrome.storage?.local) {
                chrome.storage.local.get([key], (d) => {
                    if (!chrome.runtime.lastError && d && d[key] !== undefined) {
                        lsSet(key, d[key]);
                        if (key === "profiles") renderProfiles();
                    }
                });
            }
        } catch (e) { }
    }
    return v;
}
function setStore(obj) {
    for (const k in obj) { lsSet(k, obj[k]); mirrorToChrome(k, obj[k]); }
    return Promise.resolve();
}
function newId() { return "p_" + Date.now() + "_" + Math.random().toString(36).slice(2, 8); }
function escapeHtml(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[c]));
}

// ---------------- Non-blocking Toast ----------------
function safeAlert(msg) {
    const old = document.getElementById("affToast");
    if (old) old.remove();
    const t = document.createElement("div");
    t.id = "affToast";
    t.textContent = msg;
    t.style.cssText = `position:fixed;left:10px;right:10px;bottom:10px;background:#111827;color:#fff;
        padding:10px 12px;border-radius:8px;font-size:12px;z-index:999999;text-align:center;
        white-space:pre-line;box-shadow:0 4px 12px rgba(0,0,0,.3)`;
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 2500);
}

// ---------------- Android-safe Confirm Modal ----------------
function safeConfirm(message, onYes) {
    const old = document.getElementById("affConfirmBox");
    if (old) old.remove();

    const box = document.createElement("div");
    box.id = "affConfirmBox";
    box.style.cssText = `position:fixed;inset:0;background:rgba(0,0,0,.6);z-index:1000000;
        display:flex;align-items:center;justify-content:center;padding:16px;box-sizing:border-box;`;
    box.innerHTML = `
        <div style="background:#fff;border-radius:10px;padding:14px;width:100%;max-width:300px;box-shadow:0 8px 24px rgba(0,0,0,.3);">
            <p style="margin:0 0 12px 0;font-size:13px;color:#1e293b;text-align:center;white-space:pre-line;">${escapeHtml(message)}</p>
            <div style="display:flex;gap:8px;">
                <button id="affConfirmYes" style="flex:1;background:#ef4444;color:#fff;border:none;padding:8px;border-radius:6px;cursor:pointer;font-size:13px;font-weight:600;">হ্যাঁ</button>
                <button id="affConfirmNo" style="flex:1;background:#64748b;color:#fff;border:none;padding:8px;border-radius:6px;cursor:pointer;font-size:13px;">না</button>
            </div>
        </div>`;
    document.body.appendChild(box);

    document.getElementById("affConfirmYes").addEventListener("click", () => {
        box.remove();
        if (typeof onYes === "function") onYes();
    });
    document.getElementById("affConfirmNo").addEventListener("click", () => box.remove());
}

// ---------------- Profile List ----------------
function renderProfiles() {
    const profiles = getStore("profiles") || [];
    const activeId = getStore("activeProfileId");
    listEl.innerHTML = "";
    if (!profiles.length) {
        listEl.innerHTML = `<p style="font-size:12px;color:#64748b">কোনো প্রোফাইল নেই। নিচে তৈরি করুন।</p>`;
        return;
    }
    profiles.forEach((p) => {
        const card = document.createElement("div");
        card.className = "profile-card" + (p.id === activeId ? " active" : "");
        card.innerHTML = `
            <div>
                <strong style="font-size:13px">${escapeHtml(p.applicantNameBn || p.applicantNameEn || "Unnamed")}</strong><br/>
                <small style="color:#64748b">${escapeHtml(p.mobile || p.email || "")}</small>
            </div>
            <div>
                <button data-act="use" data-id="${p.id}">✅ Use</button>
                <button data-act="edit" data-id="${p.id}">✏️</button>
                <button data-act="del" data-id="${p.id}">🗑️</button>
            </div>`;
        listEl.appendChild(card);
    });
}

listEl.addEventListener("click", (e) => {
    const btn = e.target.closest("button");
    if (!btn) return;
    const id = btn.dataset.id;

    if (btn.dataset.act === "use") {
        setStore({ activeProfileId: id });
        renderProfiles();
    }

    if (btn.dataset.act === "edit") {
        const profiles = getStore("profiles") || [];
        const p = profiles.find((x) => x.id === id);
        if (!p) return;
        for (const key in p) {
            if (formEl.elements[key]) formEl.elements[key].value = p[key] ?? "";
        }
        formEl.dataset.editId = id;
        document.getElementById("saveBtn").textContent = "🔄 আপডেট করুন";
        document.getElementById("cancelEditBtn").style.display = "block";
        formEl.closest("details").open = true;
        try { formEl.scrollIntoView({ behavior: "smooth" }); } catch (e) { }
    }

    if (btn.dataset.act === "del") {
        safeConfirm("আপনি কি এই প্রোফাইলটি ডিলিট করতে চান?", () => {
            let profiles = getStore("profiles") || [];
            profiles = profiles.filter((p) => p.id !== id);
            setStore({ profiles });
            if (getStore("activeProfileId") === id) setStore({ activeProfileId: null });
            renderProfiles();
            safeAlert("✅ প্রোফাইল ডিলিট হয়েছে!");
        });
    }
});

//  Save / Update Profile
function saveProfile() {
    const data = {};
    // FormData এর বদলে elements থেকে ম্যানুয়ালি সংগ্রহ (Android safe)
    for (let i = 0; i < formEl.elements.length; i++) {
        const el = formEl.elements[i];
        if (!el.name) continue;
        if (el.type === "submit" || el.type === "button") continue;
        data[el.name] = el.value;
    }

    let profiles = getStore("profiles") || [];
    const editId = formEl.dataset.editId;

    if (editId) {
        const idx = profiles.findIndex((p) => p.id === editId);
        if (idx !== -1) profiles[idx] = { ...profiles[idx], ...data };
        setStore({ profiles });
        safeAlert("✅ প্রোফাইল আপডেট হয়েছে!");
    } else {
        data.id = newId();
        profiles.push(data);
        setStore({ profiles, activeProfileId: data.id });
        safeAlert("✅ নতুন প্রোফাইল সেভ হয়েছে!");
    }
    cancelEdit();
}

// form submit ব্লক করি, কিন্তু saveProfile নিজে কল করি
formEl.addEventListener("submit", (e) => {
    e.preventDefault();
    e.stopPropagation();
    saveProfile();
    return false;
});

// Save বাটনে সরাসরি ক্লিক হ্যান্ডলার (submit bypass করে — Android safe)
document.getElementById("saveBtn").addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();
    saveProfile();
    return false;
});

function cancelEdit() {
    formEl.reset();
    delete formEl.dataset.editId;
    document.getElementById("saveBtn").textContent = "💾 সেভ করুন";
    document.getElementById("cancelEditBtn").style.display = "none";
    renderProfiles();
}
document.getElementById("cancelEditBtn").addEventListener("click", cancelEdit);

// ---------------- Fill Button (with edited rules sync + count) ----------------
document.getElementById("fillBtn").addEventListener("click", async () => {
    const id = getStore("activeProfileId");
    const profiles = getStore("profiles") || [];
    const activeProfile = profiles.find((p) => p.id === id);
    if (!activeProfile) {
        safeAlert("আগে একটি প্রোফাইল তৈরি ও সিলেক্ট করুন।");
        return;
    }

    // Merge edited default/custom keyword rules and send to content.js
    const customFields = getStore("customFields") || {};
    const profileWithRules = { ...activeProfile, __customRules: customFields };

    try {
        const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
        const tab = tabs && tabs[0];
        if (!tab || !tab.id) { safeAlert("No active tab found"); return; }

        const results = await chrome.scripting.executeScript({
            target: { tabId: tab.id, allFrames: true },
            func: async (profile) => {
                if (typeof window.__autofillWithProfile === "function") {
                    return await window.__autofillWithProfile(profile);
                }
                return 0;
            },
            args: [profileWithRules],
        });

        const total = (results || []).reduce(
            (sum, r) => sum + (typeof r.result === "number" ? r.result : 0), 0
        );
        safeAlert(`✅ Fill হয়েছে! মোট ফিল্ড: ${total}`);
    } catch (err) {
        console.warn("executeScript error:", err);
        safeAlert("Fill করতে সমস্যা: " + (err?.message || err));
    }
});

// ---------------- Custom & Default Field Management ----------------
const manageBtn = document.getElementById("manageCustomFieldBtn");
const modal = document.getElementById("customFieldModal");
const saveBtn = document.getElementById("saveCustomFieldBtn");
const resetBtn = document.getElementById("resetFieldFormBtn");
const listContainer = document.getElementById("customFieldsList");
const formTitle = document.getElementById("fieldFormTitle");
let editingFieldName = null;

manageBtn.addEventListener("click", () => {
    modal.style.display = modal.style.display === "none" ? "block" : "none";
    if (modal.style.display === "block") renderCustomFieldsList();
});

function resetFormArea() {
    editingFieldName = null;
    document.getElementById("newFieldName").value = "";
    document.getElementById("newFieldKeywords").value = "";
    document.getElementById("newFieldName").disabled = false;
    formTitle.textContent = "নতুন ফিল্ড যোগ করুন";
    saveBtn.textContent = "সেভ";
    saveBtn.style.background = "#2563eb";
}
resetBtn.addEventListener("click", resetFormArea);

// Default Rules (same keys as content.js)
const DEFAULT_RULES = {
    applicantNameBn: ["আবেদনকারীর নাম", "applicant name (বাংলা", "applicantnamebn"],
    applicantNameEn: ["applicant's name", "applicant name", "name (english"],
    fatherNameBn: ["পিতার নাম", "father name (বাংলা", "fathernamebn"],
    fatherNameEn: ["father's name", "father name", "fathername"],
    motherNameBn: ["মাতার নাম", "mother name (বাংলা", "mothernamebn"],
    motherNameEn: ["mother's name", "mother name", "mothername"],
    dob: ["date of birth", "জন্ম তারিখ", "dob", "birthdate"],
    nationality: ["nationality", "জাতীয়তা"],
    religion: ["religion", "ধর্ম"],
    gender: ["gender", "লিঙ্গ"],
    nid: ["national id", "nid", "জাতীয় পরিচয়পত্র", "nationalid"],
    birthReg: ["birth registration", "জন্ম নিবন্ধন", "birthreg"],
    passport: ["passport", "পাসপোর্ট"],
    marital: ["marital", "বৈবাহিক"],
    mobile: ["mobile number", "mobile", "মোবাইল", "phone"],
    mobileConfirm: ["confirm mobile", "confirm mobile number", "মোবাইল নিশ্চিত"],
    email: ["email", "ইমেইল", "e-mail"],
    quota: ["quota", "কোটা"],
    deptStatus: ["departmental status", "departmental", "বিভাগীয়"],

    presentCareOfBn: ["care of", "careof", "present_careof", "presentcareof"],
    presentCareOfEn: ["present care of"],
    presentVillageBn: ["village", "road", "house", "flat", "গ্রাম", "রোড", "present_village"],
    presentVillageEn: ["present house", "present road", "present village"],
    presentPostOfficeBn: ["ডাকঘর", "post office", "present_post"],
    presentPostOfficeEn: ["present post office"],
    presentUpazilaBn: ["উপজেলা", "থানা", "present_upazila"],
    presentUpazilaEn: ["present upazila", "present p.s"],
    presentDistrictBn: ["জেলা", "present_district"],
    presentDistrictEn: ["present district"],
    presentPostCode: ["পোস্ট কোড", "post code", "postcode", "present_postcode"],

    permanentCareOfBn: ["care of", "careof", "permanent_careof", "permanentcareof"],
    permanentCareOfEn: ["permanent care of"],
    permanentVillageBn: ["village", "road", "house", "flat", "গ্রাম", "রোড", "permanent_village"],
    permanentVillageEn: ["permanent house", "permanent road", "permanent village"],
    permanentPostOfficeBn: ["ডাকঘর", "post office", "permanent_post"],
    permanentPostOfficeEn: ["permanent post office"],
    permanentUpazilaBn: ["উপজেলা", "থানা", "permanent_upazila"],
    permanentUpazilaEn: ["permanent upazila", "permanent p.s"],
    permanentDistrictBn: ["জেলা", "permanent_district"],
    permanentDistrictEn: ["permanent district"],
    permanentPostCode: ["পোস্ট কোড", "post code", "postcode", "permanent_postcode"],

    sscExam: ["ssc examination", "ssc exam"],
    sscRoll: ["ssc roll", "ssc roll no", "roll no"],
    sscRegNo: ["ssc reg", "ssc registration", "ssc reg no"],
    sscGroup: ["ssc group", "group/subject"],
    sscBoard: ["ssc board", "board"],
    sscResult: ["ssc result", "result"],
    sscYear: ["ssc passing", "passing year"],

    hscExam: ["hsc examination", "hsc exam", "diploma"],
    hscRoll: ["hsc roll", "hsc roll no"],
    hscRegNo: ["hsc reg", "hsc registration", "hsc reg no"],
    hscGroup: ["hsc group", "group/subject"],
    hscBoard: ["hsc board", "board"],
    hscResult: ["hsc result", "result"],
    hscYear: ["hsc passing", "passing year"],

    gradExam: ["graduation examination", "graduation exam", "gra_exam", "b.sc"],
    gradSubject: ["subject/degree", "graduation subject", "gra_subject", "degree"],
    gradUniversity: ["university", "institution", "gra_institute", "inst"],
    gradResult: ["graduation result", "cgpa", "gra_result", "result"],
    gradYear: ["graduation passing", "gra_year", "passing year"],
    gradDuration: ["course duration", "gra_duration", "duration"]
};

// Render ALL fields (Default + Custom) with editable keywords
function renderCustomFieldsList() {
    const customFields = getStore("customFields") || {};
    const allFields = { ...DEFAULT_RULES, ...customFields };
    listContainer.innerHTML = "";

    if (Object.keys(allFields).length === 0) {
        listContainer.innerHTML = `<p style="font-size:11px;color:#64748b;text-align:center;">কোনো ফিল্ড নেই।</p>`;
        return;
    }

    for (const [fieldName, keywords] of Object.entries(allFields)) {
        const isDefault = Object.prototype.hasOwnProperty.call(DEFAULT_RULES, fieldName);
        const isEdited = Object.prototype.hasOwnProperty.call(customFields, fieldName);
        const kwList = Array.isArray(keywords) ? keywords : [];

        const item = document.createElement("div");
        item.style.cssText = "display:flex;justify-content:space-between;align-items:center;padding:6px;border-bottom:1px solid #f1f5f9;font-size:12px;gap:4px;";
        item.innerHTML = `
            <div style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1;cursor:pointer;" data-edit="${fieldName}" title="এডিট করতে ক্লিক করুন">
                <strong>${escapeHtml(fieldName)}</strong>
                ${isDefault ? '<span style="font-size:9px;background:#e2e8f0;padding:1px 4px;border-radius:4px;color:#475569;">Default</span>' : '<span style="font-size:9px;background:#dcfce7;padding:1px 4px;border-radius:4px;color:#166534;">Custom</span>'}
                ${isEdited ? '<span style="font-size:9px;background:#fef08a;padding:1px 4px;border-radius:4px;color:#854d0e;">Edited</span>' : ''}
                <br>
                <small style="color:#64748b;font-size:10px;">${escapeHtml(kwList.slice(0, 3).join(", "))}${kwList.length > 3 ? '...' : ''}</small>
            </div>
            <div style="display:flex;gap:2px;">
                <button data-edit="${fieldName}" style="background:#f59e0b;color:#fff;border:none;border-radius:4px;padding:3px 6px;cursor:pointer;font-size:11px;" title="এডিট">✏️</button>
                ${isEdited ? `<button data-reset="${fieldName}" style="background:#3b82f6;color:#fff;border:none;border-radius:4px;padding:3px 6px;cursor:pointer;font-size:11px;" title="ডিফল্টে ফেরত">↩️</button>` : ''}
                ${!isDefault ? `<button data-del="${fieldName}" style="background:#ef4444;color:#fff;border:none;border-radius:4px;padding:3px 6px;cursor:pointer;font-size:11px;" title="ডিলিট">🗑️</button>` : ''}
            </div>`;
        listContainer.appendChild(item);
    }

    // Edit handler (works on both the text div AND the ✏️ button)
    listContainer.querySelectorAll('[data-edit]').forEach((el) => {
        el.addEventListener("click", () => {
            const field = el.dataset.edit;
            if (!field) return;
            editingFieldName = field;
            document.getElementById("newFieldName").value = field;
            document.getElementById("newFieldName").disabled = true;
            document.getElementById("newFieldKeywords").value = (allFields[field] || []).join(", ");
            formTitle.textContent = `"${field}" ফিল্ডের কীওয়ার্ড এডিট`;
            saveBtn.textContent = "আপডেট";
            saveBtn.style.background = "#f59e0b";
            document.getElementById("newFieldKeywords").focus();
        });
    });

    // Reset handler (restore default keywords)
    listContainer.querySelectorAll("button[data-reset]").forEach((btn) => {
        btn.addEventListener("click", (ev) => {
            ev.stopPropagation();
            const field = btn.dataset.reset;
            safeConfirm(`"${field}" ফিল্ডটি ডিফল্ট কীওয়ার্ডে ফিরিয়ে নিতে চান?`, () => {
                let customFields = getStore("customFields") || {};
                delete customFields[field];
                setStore({ customFields });
                renderCustomFieldsList();
                if (editingFieldName === field) resetFormArea();
                safeAlert(`✅ "${field}" ডিফল্টে ফেরত এসেছে!`);
            });
        });
    });

    // Delete handler (custom fields only)
    listContainer.querySelectorAll("button[data-del]").forEach((btn) => {
        btn.addEventListener("click", (ev) => {
            ev.stopPropagation();
            const field = btn.dataset.del;
            safeConfirm(`"${field}" কাস্টম ফিল্ডটি ডিলিট করতে চান?`, () => {
                let customFields = getStore("customFields") || {};
                delete customFields[field];
                setStore({ customFields });
                const inputEl = formEl.elements[field];
                if (inputEl && inputEl.closest("label")) inputEl.closest("label").remove();
                renderCustomFieldsList();
                if (editingFieldName === field) resetFormArea();
                safeAlert(`✅ "${field}" ডিলিট হয়েছে!`);
            });
        });
    });
}

// Save/Update field keywords
saveBtn.addEventListener("click", () => {
    const name = document.getElementById("newFieldName").value.trim();
    const kw = document.getElementById("newFieldKeywords").value.trim();
    if (!name || !kw) {
        safeAlert("ফিল্ডের নাম এবং অন্তত একটি কীওয়ার্ড দিন!");
        return;
    }
    const keywords = kw.split(",").map((k) => k.trim().toLowerCase()).filter(Boolean);
    if (!keywords.length) {
        safeAlert("অন্তত একটি বৈধ কীওয়ার্ড দিন!");
        return;
    }
    let customFields = getStore("customFields") || {};
    customFields[name] = keywords;
    setStore({ customFields });

    // If it's a brand-new custom field (not default), add input to profile form
    if (!DEFAULT_RULES[name] && !formEl.elements[name]) {
        addInputToForm(name);
    }

    safeAlert(editingFieldName ? `✅ "${name}" কীওয়ার্ড আপডেট হয়েছে!` : `✅ "${name}" সেভ হয়েছে!`);
    renderCustomFieldsList();
    resetFormArea();
});

function addInputToForm(fieldName, displayName = null) {
    if (formEl.elements[fieldName]) return;
    const label = document.createElement("label");
    const labelText = displayName || fieldName.replace(/([A-Z])/g, " $1").replace(/^./, (s) => s.toUpperCase());
    label.innerHTML = `${labelText} <input name="${fieldName}" />`;
    formEl.insertBefore(label, formEl.querySelector('button[type="submit"]').parentElement);
}

function loadCustomFieldsOnStartup() {
    const customFields = getStore("customFields") || {};
    for (const fieldName in customFields) {
        if (!DEFAULT_RULES[fieldName]) addInputToForm(fieldName);
    }
}

// ---------------- Export ----------------
document.getElementById("exportBtn").addEventListener("click", () => {
    const profiles = getStore("profiles") || [];
    const customFields = getStore("customFields") || {};
    const exportData = { profiles, customFields, exportedAt: new Date().toISOString() };
    const jsonStr = JSON.stringify(exportData, null, 2);
    const fileName = `form_filler_backup_${Date.now()}.json`;

    try {
        const blob = new Blob([jsonStr], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url; a.download = fileName; a.style.display = "none";
        document.body.appendChild(a); a.click();
        setTimeout(() => {
            try { URL.revokeObjectURL(url); } catch (e) { }
            if (a.parentNode) a.remove();
        }, 1000);
    } catch (err) { console.warn("Blob export failed", err); }

    showExportFallback(jsonStr, fileName);
});

function showExportFallback(jsonStr, fileName) {
    const old = document.getElementById("exportFallbackBox");
    if (old) old.remove();
    const box = document.createElement("div");
    box.id = "exportFallbackBox";
    box.style.cssText = `position:fixed;inset:0;background:rgba(0,0,0,.55);z-index:99999;
        display:flex;align-items:center;justify-content:center;padding:12px;box-sizing:border-box;`;
    box.innerHTML = `
        <div style="background:#fff;border-radius:10px;padding:12px;width:100%;max-width:340px;max-height:85vh;overflow:auto;">
            <h4 style="margin:0 0 8px 0;font-size:13px;">📤 Export Backup</h4>
            <p style="font-size:11px;color:#475569;margin:0 0 8px 0;">
                ফাইল ডাউনলোড না হলে নিচের টেক্সট কপি করে <b>${escapeHtml(fileName)}</b> নামে সেভ করুন:
            </p>
            <textarea id="exportTextArea" readonly style="width:100%;height:150px;font-size:10px;
                box-sizing:border-box;border:1px solid #cbd5e1;border-radius:6px;padding:6px;">${escapeHtml(jsonStr)}</textarea>
            <div style="display:flex;gap:6px;margin-top:8px;">
                <button id="copyExportBtn" style="flex:1;background:#2563eb;color:#fff;border:none;
                    padding:8px;border-radius:6px;cursor:pointer;font-size:12px;">📋 Copy</button>
                <button id="closeExportBtn" style="flex:1;background:#64748b;color:#fff;border:none;
                    padding:8px;border-radius:6px;cursor:pointer;font-size:12px;">বন্ধ</button>
            </div>
        </div>`;
    document.body.appendChild(box);

    document.getElementById("copyExportBtn").addEventListener("click", () => {
        const ta = document.getElementById("exportTextArea");
        ta.focus(); ta.select();
        try { ta.setSelectionRange(0, 999999); } catch (e) { }
        let copied = false;
        try { copied = document.execCommand("copy"); } catch (e) { }
        if (copied) safeAlert("✅ কপি হয়েছে!");
        else if (navigator.clipboard?.writeText) {
            navigator.clipboard.writeText(ta.value)
                .then(() => safeAlert("✅ কপি হয়েছে!"))
                .catch(() => safeAlert("⚠️ ম্যানুয়ালি কপি করুন"));
        } else safeAlert("⚠️ ম্যানুয়ালি কপি করুন");
    });
    document.getElementById("closeExportBtn").addEventListener("click", () => box.remove());
}

// ---------------- Import ----------------
document.getElementById("importBtn").addEventListener("click", () => {
    const input = document.getElementById("importFile");
    try { input.click(); } catch (e) { input.style.display = "block"; }
});

document.getElementById("importFile").addEventListener("change", async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    try {
        let text;
        if (typeof file.text === "function") text = await file.text();
        else text = await new Promise((resolve, reject) => {
            const r = new FileReader();
            r.onload = (ev) => resolve(ev.target.result);
            r.onerror = () => reject(new Error("FileReader error"));
            r.readAsText(file);
        });
        processImport(text);
    } catch (err) {
        safeAlert("❌ ফাইল পড়তে সমস্যা। আবার চেষ্টা করুন।");
    } finally { e.target.value = ""; }
});

// Paste Import button
document.addEventListener("DOMContentLoaded", () => {
    const importBtnEl = document.getElementById("importBtn");
    if (importBtnEl && !document.getElementById("pasteImportBtn")) {
        const pasteBtn = document.createElement("button");
        pasteBtn.id = "pasteImportBtn";
        pasteBtn.type = "button";
        pasteBtn.textContent = "📋 Paste Import";
        pasteBtn.style.cssText = "flex:1;background:#0ea5e9;color:#fff;border:none;padding:8px;border-radius:6px;cursor:pointer;margin-left:4px;";
        importBtnEl.parentNode.appendChild(pasteBtn);
        pasteBtn.addEventListener("click", showPasteImportModal);
    }
});

function showPasteImportModal() {
    const old = document.getElementById("pasteImportBox");
    if (old) old.remove();
    const box = document.createElement("div");
    box.id = "pasteImportBox";
    box.style.cssText = `position:fixed;inset:0;background:rgba(0,0,0,.55);z-index:99999;
        display:flex;align-items:center;justify-content:center;padding:12px;box-sizing:border-box;`;
    box.innerHTML = `
        <div style="background:#fff;border-radius:10px;padding:12px;width:100%;max-width:340px;">
            <h4 style="margin:0 0 8px 0;font-size:13px;">📥 Paste Import</h4>
            <p style="font-size:11px;color:#475569;margin:0 0 8px 0;">Export করা JSON এখানে পেস্ট করুন:</p>
            <textarea id="pasteImportArea" placeholder='{"profiles":[...]}' style="width:100%;height:140px;
                font-size:10px;box-sizing:border-box;border:1px solid #cbd5e1;border-radius:6px;padding:6px;"></textarea>
            <div style="display:flex;gap:6px;margin-top:8px;">
                <button id="doPasteImportBtn" style="flex:1;background:#2563eb;color:#fff;border:none;
                    padding:8px;border-radius:6px;cursor:pointer;font-size:12px;">Import</button>
                <button id="closePasteImportBtn" style="flex:1;background:#64748b;color:#fff;border:none;
                    padding:8px;border-radius:6px;cursor:pointer;font-size:12px;">বন্ধ</button>
            </div>
        </div>`;
    document.body.appendChild(box);

    document.getElementById("doPasteImportBtn").addEventListener("click", () => {
        const txt = document.getElementById("pasteImportArea").value;
        if (!txt.trim()) { safeAlert("কিছু পেস্ট করুন!"); return; }
        processImport(txt);
        box.remove();
    });
    document.getElementById("closePasteImportBtn").addEventListener("click", () => box.remove());
}

function processImport(text) {
    let data;
    try { data = JSON.parse(text); }
    catch (e) { safeAlert("❌ ভুল ফাইল ফরম্যাট!"); return; }
    if (!data || (!data.profiles && !data.customFields)) {
        safeAlert("❌ ফাইলে কোনো প্রোফাইল বা কাস্টম ফিল্ড নেই।"); return;
    }

    // Existing profiles + ALWAYS NEW IDs for imported profiles
    const existing = getStore("profiles") || [];
    const imported = Array.isArray(data.profiles) ? data.profiles : [];
    const existingIds = new Set(existing.map((p) => p.id));
    const added = imported.map((p) => {
        let id = p.id;
        if (!id || existingIds.has(id)) id = newId();
        existingIds.add(id);
        return { ...p, id };
    });
    const combined = [...existing, ...added];
    setStore({ profiles: combined });

    // Merge custom fields (imported rules win for overlapping keys)
    if (data.customFields && typeof data.customFields === "object") {
        const existingCustom = getStore("customFields") || {};
        const merged = { ...existingCustom, ...data.customFields };
        setStore({ customFields: merged });
        for (const f in merged) {
            if (!DEFAULT_RULES[f]) addInputToForm(f);
        }
    }

    safeAlert(`✅ ইমপোর্ট সফল!\nনতুন প্রোফাইল: ${added.length} টি\nমোট: ${combined.length} টি`);
    renderProfiles();
    renderCustomFieldsList();
}

// ---------------- Startup ----------------
renderProfiles();
loadCustomFieldsOnStartup();
renderCustomFieldsList();