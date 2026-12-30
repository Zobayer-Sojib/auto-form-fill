// =========================================================================
// popup.js — localStorage primary (Android-safe), chrome.storage mirror
// =========================================================================

const listEl = document.getElementById("profileList");
const formEl = document.getElementById("profileForm");
const LS_PREFIX = "aff_";

function lsGet(key) {
    try {
        const raw = localStorage.getItem(LS_PREFIX + key);
        return raw ? JSON.parse(raw) : undefined;
    } catch (e) { console.warn("lsGet", key, e); return undefined; }
}
function lsSet(key, value) {
    try { localStorage.setItem(LS_PREFIX + key, JSON.stringify(value)); return true; }
    catch (e) { console.warn("lsSet", key, e); return false; }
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
function safeConfirm(msg) {
    try { return confirm(msg); } catch (e) { return true; }
}
function newId() { return "p_" + Date.now() + "_" + Math.random().toString(36).slice(2, 8); }
function escapeHtml(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[c]));
}

// ---------------- profiles ----------------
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
        if (!safeConfirm("আপনি কি এই প্রোফাইল ডিলিট করতে চান?")) return;
        let profiles = getStore("profiles") || [];
        profiles = profiles.filter((p) => p.id !== id);
        setStore({ profiles });
        if (getStore("activeProfileId") === id) setStore({ activeProfileId: null });
        renderProfiles();
    }
});

// ---------------- save/update ----------------
formEl.addEventListener("submit", (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(formEl).entries());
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
});

function cancelEdit() {
    formEl.reset();
    delete formEl.dataset.editId;
    document.getElementById("saveBtn").textContent = "💾 সেভ করুন";
    document.getElementById("cancelEditBtn").style.display = "none";
    renderProfiles();
}
document.getElementById("cancelEditBtn").addEventListener("click", cancelEdit);

// ---------------- fill ----------------
document.getElementById("fillBtn").addEventListener("click", async () => {
    const id = getStore("activeProfileId");
    const profiles = getStore("profiles") || [];
    const activeProfile = profiles.find((p) => p.id === id);
    if (!activeProfile) {
        safeAlert("আগে একটি প্রোফাইল তৈরি ও সিলেক্ট করুন।");
        return;
    }

    try {
        const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
        const tab = tabs && tabs[0];
        if (!tab || !tab.id) {
            safeAlert("No active tab found");
            return;
        }

        const results = await chrome.scripting.executeScript({
            target: { tabId: tab.id, allFrames: true },
            func: async (profile) => {
                if (typeof window.__autofillWithProfile === "function") {
                    return await window.__autofillWithProfile(profile);
                }
                return 0;
            },
            args: [activeProfile],
        });

        // sum filled count across frames
        const total = (results || []).reduce((sum, r) => sum + (typeof r.result === "number" ? r.result : 0), 0);

        safeAlert(`✅ Fill হয়েছে! মোট ফিল্ড: ${total}`);
    } catch (err) {
        console.warn("executeScript error:", err);
        safeAlert("Fill করতে সমস্যা: " + (err?.message || err));
    }
});

// ---------------- custom fields ----------------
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

function renderCustomFieldsList() {
    const customFields = getStore("customFields") || {};
    listContainer.innerHTML = "";
    const entries = Object.entries(customFields);
    if (!entries.length) {
        listContainer.innerHTML = `<p style="font-size:11px;color:#64748b;text-align:center;">কোনো কাস্টম ফিল্ড নেই।</p>`;
        return;
    }
    entries.forEach(([fieldName, keywords]) => {
        const item = document.createElement("div");
        item.style.cssText = "display:flex;justify-content:space-between;align-items:center;padding:6px;border-bottom:1px solid #f1f5f9;font-size:12px;";
        item.innerHTML = `
      <div style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:60%;">
        <strong>${escapeHtml(fieldName)}</strong>
        <span style="font-size:9px;background:#dcfce7;padding:1px 4px;border-radius:4px;color:#166534;">Custom</span><br>
        <small style="color:#64748b;font-size:10px;">${escapeHtml(keywords.slice(0, 3).join(", "))}${keywords.length > 3 ? '...' : ''}</small>
      </div>
      <div>
        <button data-edit="${fieldName}" style="background:#f59e0b;color:#fff;border:none;border-radius:4px;padding:2px 6px;cursor:pointer;font-size:11px;">✏️</button>
        <button data-del="${fieldName}" style="background:#ef4444;color:#fff;border:none;border-radius:4px;padding:2px 6px;cursor:pointer;font-size:11px;">🗑️</button>
      </div>`;
        listContainer.appendChild(item);
    });
    listContainer.querySelectorAll("button[data-edit]").forEach((btn) => {
        btn.addEventListener("click", () => {
            const field = btn.dataset.edit;
            editingFieldName = field;
            document.getElementById("newFieldName").value = field;
            document.getElementById("newFieldName").disabled = true;
            document.getElementById("newFieldKeywords").value = customFields[field].join(", ");
            formTitle.textContent = `"${field}" এডিট`;
            saveBtn.textContent = "আপডেট";
            saveBtn.style.background = "#f59e0b";
        });
    });
    listContainer.querySelectorAll("button[data-del]").forEach((btn) => {
        btn.addEventListener("click", () => {
            const field = btn.dataset.del;
            if (!safeConfirm(`"${field}" ডিলিট করবেন?`)) return;
            let customFields = getStore("customFields") || {};
            delete customFields[field];
            setStore({ customFields });
            const inputEl = formEl.elements[field];
            if (inputEl && inputEl.closest("label")) inputEl.closest("label").remove();
            renderCustomFieldsList();
            if (editingFieldName === field) resetFormArea();
        });
    });
}
saveBtn.addEventListener("click", () => {
    const name = document.getElementById("newFieldName").value.trim();
    const kw = document.getElementById("newFieldKeywords").value.trim();
    if (!name || !kw) { safeAlert("ফিল্ডের নাম এবং কীওয়ার্ড দিন!"); return; }
    const keywords = kw.split(",").map((k) => k.trim().toLowerCase()).filter(Boolean);
    let customFields = getStore("customFields") || {};
    customFields[name] = keywords;
    setStore({ customFields });
    addInputToForm(name);
    safeAlert(editingFieldName ? `✅ "${name}" আপডেট` : `✅ "${name}" যোগ হয়েছে`);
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
    for (const fieldName in customFields) addInputToForm(fieldName);
}

// ---------------- export ----------------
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
        setTimeout(() => { try { URL.revokeObjectURL(url); } catch (e) { } if (a.parentNode) a.remove(); }, 1000);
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
      <textarea id="exportTextArea" readonly style="width:100%;height:160px;font-size:10px;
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

// ---------------- import ----------------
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
        console.warn("File read error:", err);
        safeAlert("❌ ফাইল পড়তে সমস্যা। আবার চেষ্টা করুন।");
    } finally { e.target.value = ""; }
});

// paste-import button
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
    if (data.customFields && typeof data.customFields === "object") {
        const existingCustom = getStore("customFields") || {};
        setStore({ customFields: { ...existingCustom, ...data.customFields } });
        for (const f in data.customFields) addInputToForm(f);
    }
    safeAlert(`✅ ইমপোর্ট সফল!\nনতুন: ${added.length} টি\nমোট: ${combined.length} টি`);
    renderProfiles();
    renderCustomFieldsList();
}

// ---------------- startup ----------------
renderProfiles();
loadCustomFieldsOnStartup();
renderCustomFieldsList();