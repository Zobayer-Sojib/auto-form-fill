// 1. Storage Helpers (Android-safe)

const listEl = document.getElementById("profileList");
const formEl = document.getElementById("profileForm");

// chrome.storage.local callback-based; Android WebView এ иногда fail করে।
// তাই Promise wrapper + fallback localStorage (popup page er jonno)
function getStore(key) {
    return new Promise((resolve) => {
        try {
            chrome.storage.local.get([key], (d) => {
                if (chrome.runtime.lastError) {
                    console.warn("storage.get error:", chrome.runtime.lastError);
                    resolve(safeLocalGet(key));
                } else {
                    resolve(d ? d[key] : undefined);
                }
            });
        } catch (e) {
            console.warn("storage.get throw:", e);
            resolve(safeLocalGet(key));
        }
    });
}

function setStore(obj) {
    return new Promise((resolve) => {
        try {
            chrome.storage.local.set(obj, () => {
                if (chrome.runtime.lastError) {
                    console.warn("storage.set error:", chrome.runtime.lastError);
                    safeLocalSet(obj);
                }
                resolve();
            });
        } catch (e) {
            console.warn("storage.set throw:", e);
            safeLocalSet(obj);
            resolve();
        }
    });
}

// Fallback: popup-er localStorage (Android e chrome.storage fail korle)
function safeLocalGet(key) {
    try {
        const raw = localStorage.getItem("aff_" + key);
        return raw ? JSON.parse(raw) : undefined;
    } catch (e) { return undefined; }
}
function safeLocalSet(obj) {
    try {
        for (const k in obj) {
            localStorage.setItem("aff_" + k, JSON.stringify(obj[k]));
        }
    } catch (e) { console.warn("localStorage fallback failed", e); }
}

// Safe alert/confirm (Android WebView e block holeo crash na kore)
function safeAlert(msg) {
    try { alert(msg); } catch (e) { console.log("[ALERT]", msg); }
}
function safeConfirm(msg) {
    try { return confirm(msg); } catch (e) { console.log("[CONFIRM]", msg); return true; }
}

// Unique ID generator
function newId() {
    return "p_" + Date.now() + "_" + Math.random().toString(36).slice(2, 8);
}

// 2. Profile List Rendering

async function renderProfiles() {
    const profiles = (await getStore("profiles")) || [];
    const activeId = await getStore("activeProfileId");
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
      </div>
    `;
        listEl.appendChild(card);
    });
}

function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[c]));
}

listEl.addEventListener("click", async (e) => {
    const btn = e.target.closest("button");
    if (!btn) return;
    const id = btn.dataset.id;

    if (btn.dataset.act === "use") {
        await setStore({ activeProfileId: id });
        renderProfiles();
    }

    if (btn.dataset.act === "edit") {
        const profiles = (await getStore("profiles")) || [];
        const p = profiles.find((x) => x.id === id);
        if (!p) return;

        for (const key in p) {
            if (formEl.elements[key]) {
                formEl.elements[key].value = p[key] ?? "";
            }
        }

        formEl.dataset.editId = id;
        document.getElementById("saveBtn").textContent = "🔄 আপডেট করুন";
        document.getElementById("cancelEditBtn").style.display = "block";

        formEl.closest("details").open = true;
        formEl.scrollIntoView({ behavior: "smooth" });
    }

    if (btn.dataset.act === "del") {
        if (!safeConfirm("আপনি কি এই প্রোফাইল ডিলিট করতে চান?")) return;
        let profiles = (await getStore("profiles")) || [];
        profiles = profiles.filter((p) => p.id !== id);
        await setStore({ profiles });
        const act = await getStore("activeProfileId");
        if (act === id) await setStore({ activeProfileId: null });
        renderProfiles();
    }
});

// 3. Profile Form Submit

formEl.addEventListener("submit", async (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(formEl).entries());

    let profiles = (await getStore("profiles")) || [];
    const editId = formEl.dataset.editId;

    if (editId) {
        const index = profiles.findIndex((p) => p.id === editId);
        if (index !== -1) {
            profiles[index] = { ...profiles[index], ...data };
        }
        await setStore({ profiles });
        safeAlert("✅ প্রোফাইল আপডেট হয়েছে!");
    } else {
        data.id = newId();
        profiles.push(data);
        await setStore({ profiles, activeProfileId: data.id });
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

// 4. Fill Button


document.getElementById("fillBtn").addEventListener("click", async () => {
    const id = await getStore("activeProfileId");
    const profiles = (await getStore("profiles")) || [];
    const activeProfile = profiles.find((p) => p.id === id);

    if (!activeProfile) {
        safeAlert("আগে একটি প্রোফাইল তৈরি ও সিলেক্ট করুন।");
        return;
    }

    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab || !tab.id) {
        safeAlert("No active tab found");
        return;
    }

    try {
        await chrome.scripting.executeScript({
            target: { tabId: tab.id, allFrames: true },
            func: (profile) => {
                if (typeof window.__autofillWithProfile === "function") {
                    window.__autofillWithProfile(profile);
                }
            },
            args: [activeProfile],
        });
    } catch (err) {
        console.warn("executeScript error:", err);
        safeAlert("Fill করতে সমস্যা হয়েছে: " + err.message);
    }
});


// 5. Custom Field Management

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
    gradExam: ["graduation examination", "graduation exam", "b.sc"],
    gradSubject: ["subject/degree", "graduation subject", "degree"],
    gradUniversity: ["university", "institution", "inst"],
    gradResult: ["graduation result", "cgpa", "result"],
    gradYear: ["graduation passing", "passing year"],
    gradDuration: ["course duration", "duration"]
};

async function renderCustomFieldsList() {
    const customFields = (await getStore("customFields")) || {};
    const allFields = { ...DEFAULT_RULES, ...customFields };
    listContainer.innerHTML = "";

    if (Object.keys(allFields).length === 0) {
        listContainer.innerHTML = `<p style="font-size:11px; color:#64748b; text-align:center;">কোনো ফিল্ড নেই।</p>`;
        return;
    }

    for (const [fieldName, keywords] of Object.entries(allFields)) {
        const isDefault = DEFAULT_RULES.hasOwnProperty(fieldName);
        const isEdited = customFields.hasOwnProperty(fieldName);

        const item = document.createElement("div");
        item.style.cssText = "display:flex; justify-content:space-between; align-items:center; padding: 6px; border-bottom: 1px solid #f1f5f9; font-size: 12px;";

        item.innerHTML = `
      <div style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap; max-width: 60%;">
        <strong>${fieldName}</strong> 
        ${isDefault ? '<span style="font-size:9px; background:#e2e8f0; padding:1px 4px; border-radius:4px; color:#475569;">Default</span>' : '<span style="font-size:9px; background:#dcfce7; padding:1px 4px; border-radius:4px; color:#166534;">Custom</span>'}
        ${isEdited ? '<span style="font-size:9px; background:#fef08a; padding:1px 4px; border-radius:4px; color:#854d0e;">Edited</span>' : ''}
        <br>
        <small style="color:#64748b; font-size:10px;">${keywords.slice(0, 3).join(", ")}${keywords.length > 3 ? '...' : ''}</small>
      </div>
      <div>
        <button data-edit="${fieldName}" style="background:#f59e0b; color:white; border:none; border-radius:4px; padding:2px 6px; cursor:pointer; font-size:11px;">✏️</button>
        ${isEdited ? `<button data-reset="${fieldName}" style="background:#3b82f6; color:white; border:none; border-radius:4px; padding:2px 6px; cursor:pointer; font-size:11px;" title="ডিফল্টে ফিরে যান">↩️</button>` : ''}
        ${!isDefault ? `<button data-del="${fieldName}" style="background:#ef4444; color:white; border:none; border-radius:4px; padding:2px 6px; cursor:pointer; font-size:11px;">🗑️</button>` : ''}
      </div>
    `;
        listContainer.appendChild(item);
    }

    listContainer.querySelectorAll("button[data-edit]").forEach(btn => {
        btn.addEventListener("click", () => {
            const field = btn.dataset.edit;
            editingFieldName = field;
            document.getElementById("newFieldName").value = field;
            document.getElementById("newFieldName").disabled = true;
            document.getElementById("newFieldKeywords").value = allFields[field].join(", ");
            formTitle.textContent = `"${field}" ফিল্ডের কীওয়ার্ড এডিট করুন`;
            saveBtn.textContent = "আপডেট";
            saveBtn.style.background = "#f59e0b";
        });
    });

    listContainer.querySelectorAll("button[data-del]").forEach(btn => {
        btn.addEventListener("click", async () => {
            const field = btn.dataset.del;
            if (!safeConfirm(`আপনি কি "${field}" ফিল্ডটি ডিলিট করতে চান?`)) return;
            let customFields = (await getStore("customFields")) || {};
            delete customFields[field];
            await setStore({ customFields });
            const inputEl = formEl.elements[field];
            if (inputEl && inputEl.closest('label')) inputEl.closest('label').remove();
            renderCustomFieldsList();
            if (editingFieldName === field) resetFormArea();
        });
    });

    listContainer.querySelectorAll("button[data-reset]").forEach(btn => {
        btn.addEventListener("click", async () => {
            const field = btn.dataset.reset;
            if (!safeConfirm(`আপনি কি "${field}" ফিল্ডটি ডিফল্ট কীওয়ার্ডে ফিরিয়ে নিতে চান?`)) return;
            let customFields = (await getStore("customFields")) || {};
            delete customFields[field];
            await setStore({ customFields });
            renderCustomFieldsList();
            if (editingFieldName === field) resetFormArea();
        });
    });
}

saveBtn.addEventListener("click", async () => {
    const name = document.getElementById("newFieldName").value.trim();
    const keywordsStr = document.getElementById("newFieldKeywords").value.trim();
    if (!name || !keywordsStr) {
        safeAlert("ফিল্ডের নাম এবং অন্তত একটি কীওয়ার্ড দিতে হবে!");
        return;
    }
    const keywords = keywordsStr.split(",").map((k) => k.trim().toLowerCase()).filter(Boolean);
    let customFields = (await getStore("customFields")) || {};
    customFields[name] = keywords;
    await setStore({ customFields });
    addInputToForm(name);
    safeAlert(editingFieldName ? `✅ "${name}" ফিল্ডটি আপডেট হয়েছে!` : `✅ "${name}" ফিল্ডটি সফলভাবে যোগ হয়েছে!`);
    renderCustomFieldsList();
    resetFormArea();
});

function addInputToForm(fieldName, displayName = null) {
    if (formEl.elements[fieldName]) return;
    const label = document.createElement("label");
    const labelText = displayName || fieldName.replace(/([A-Z])/g, ' $1').replace(/^./, str => str.toUpperCase());
    label.innerHTML = `${labelText} <input name="${fieldName}" />`;
    formEl.insertBefore(label, formEl.querySelector('button[type="submit"]').parentElement);
}

async function loadCustomFieldsOnStartup() {
    const allDefaultFields = { "sscRegNo": "SSC Reg No", "hscRegNo": "HSC Reg No" };
    for (const [key, label] of Object.entries(allDefaultFields)) addInputToForm(key, label);
    const customFields = (await getStore("customFields")) || {};
    for (const fieldName in customFields) addInputToForm(fieldName);
}


// 6. Export / Import — Android-safe (Blob + fallback textarea)

document.getElementById("exportBtn").addEventListener("click", async () => {
    const profiles = (await getStore("profiles")) || [];
    const customFields = (await getStore("customFields")) || {};
    const exportData = { profiles, customFields, exportedAt: new Date().toISOString() };
    const jsonStr = JSON.stringify(exportData, null, 2);
    const fileName = `form_filler_backup_${Date.now()}.json`;

    // Android-safe export: Blob URL + <a download> with fallback to textarea copy
    try {
        const blob = new Blob([jsonStr], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = fileName;
        a.style.display = "none";
        document.body.appendChild(a);
        a.click();
        setTimeout(() => {
            URL.revokeObjectURL(url);
            a.remove();
        }, 1000);

        // Android WebView e download block holeo user ke text dekhabo
        showExportFallback(jsonStr, fileName);
    } catch (err) {
        console.warn("Blob export failed, fallback to textarea", err);
        showExportFallback(jsonStr, fileName);
    }
});

function showExportFallback(jsonStr, fileName) {
    // Purono fallback modal remove
    const old = document.getElementById("exportFallbackBox");
    if (old) old.remove();

    const box = document.createElement("div");
    box.id = "exportFallbackBox";
    box.style.cssText = `
      position: fixed; inset: 0; background: rgba(0,0,0,0.55);
      z-index: 99999; display: flex; align-items: center; justify-content: center;
      padding: 12px; box-sizing: border-box;
    `;
    box.innerHTML = `
      <div style="background:#fff; border-radius:10px; padding:12px; width:100%; max-width:340px; max-height:85vh; overflow:auto;">
        <h4 style="margin:0 0 8px 0; font-size:13px;">📤 Export Backup</h4>
        <p style="font-size:11px; color:#475569; margin:0 0 8px 0;">
          যদি ফাইল ডাউনলোড না হয় (Android browser), নিচের টেক্সট কপি করে ফাইল হিসেবে সেভ করুন:<br>
          <b>${fileName}</b>
        </p>
        <textarea id="exportTextArea" readonly style="width:100%; height:160px; font-size:10px; box-sizing:border-box; border:1px solid #cbd5e1; border-radius:6px; padding:6px;">${jsonStr}</textarea>
        <div style="display:flex; gap:6px; margin-top:8px;">
          <button id="copyExportBtn" style="flex:1; background:#2563eb; color:#fff; border:none; padding:8px; border-radius:6px; cursor:pointer; font-size:12px;">📋 Copy</button>
          <button id="closeExportBtn" style="flex:1; background:#64748b; color:#fff; border:none; padding:8px; border-radius:6px; cursor:pointer; font-size:12px;">বন্ধ</button>
        </div>
      </div>
    `;
    document.body.appendChild(box);

    document.getElementById("copyExportBtn").addEventListener("click", async () => {
        const ta = document.getElementById("exportTextArea");
        ta.select();
        ta.setSelectionRange(0, 999999);
        try {
            if (navigator.clipboard && navigator.clipboard.writeText) {
                await navigator.clipboard.writeText(ta.value);
                safeAlert("✅ কপি হয়েছে! এখন ফাইল হিসেবে সেভ করুন।");
            } else {
                document.execCommand("copy");
                safeAlert("✅ কপি হয়েছে!");
            }
        } catch (e) {
            document.execCommand("copy");
            safeAlert("✅ কপি হয়েছে!");
        }
    });

    document.getElementById("closeExportBtn").addEventListener("click", () => box.remove());
}

// ---------- IMPORT (FIXED: always creates NEW profiles, never overwrites) ----------

document.getElementById("importBtn").addEventListener("click", () => {
    document.getElementById("importFile").click();
});

document.getElementById("importFile").addEventListener("change", async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;

    // Android e FileReader sometimes fails silently; use try/catch + text()
    try {
        let text;
        if (file.text) {
            text = await file.text();
        } else {
            text = await new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = (ev) => resolve(ev.target.result);
                reader.onerror = () => reject(new Error("FileReader error"));
                reader.readAsText(file);
            });
        }
        await processImport(text);
    } catch (err) {
        console.warn("File read error:", err);
        safeAlert("❌ ফাইল পড়তে সমস্যা হয়েছে। আবার চেষ্টা করুন।");
    } finally {
        // reset input so same file can be re-imported
        e.target.value = "";
    }
});

async function processImport(text) {
    let importedData;
    try {
        importedData = JSON.parse(text);
    } catch (err) {
        safeAlert("❌ ভুল ফাইল ফরম্যাট! JSON ফাইল দিন।");
        return;
    }

    if (!importedData || (!importedData.profiles && !importedData.customFields)) {
        safeAlert("❌ ফাইলে কোনো প্রোফাইল বা কাস্টম ফিল্ড পাওয়া যায়নি।");
        return;
    }

    const existingProfiles = (await getStore("profiles")) || [];
    const importedProfiles = Array.isArray(importedData.profiles) ? importedData.profiles : [];

    // ✅ FIX: Imported প্রতিটি প্রোফাইলের জন্য নতুন ID তৈরি করি
    // যাতে কখনোই existing প্রোফাইল overwrite না হয়
    const existingIds = new Set(existingProfiles.map((p) => p.id));
    const newProfiles = importedProfiles.map((p) => {
        let id = p.id;
        // যদি ID conflict করে বা missing হয় → নতুন ID
        if (!id || existingIds.has(id)) {
            id = newId();
        }
        existingIds.add(id);
        return { ...p, id };
    });

    // পুরনো + নতুন = combined (পুরনো কখনোই মুছবে না)
    const combinedProfiles = [...existingProfiles, ...newProfiles];
    await setStore({ profiles: combinedProfiles });

    // customFields merge (imported overwrite করবে custom field এর ক্ষেত্রে, এটা ঠিক আছে)
    if (importedData.customFields && typeof importedData.customFields === "object") {
        const existingCustom = (await getStore("customFields")) || {};
        const mergedCustom = { ...existingCustom, ...importedData.customFields };
        await setStore({ customFields: mergedCustom });
        for (const fieldName in importedData.customFields) addInputToForm(fieldName);
    }

    const addedCount = newProfiles.length;
    const totalCount = combinedProfiles.length;
    safeAlert(`✅ ইমপোর্ট সফল!\nনতুন প্রোফাইল যোগ হয়েছে: ${addedCount} টি\nমোট প্রোফাইল: ${totalCount} টি`);
    renderProfiles();
    renderCustomFieldsList();
}


// 7. Startup

renderProfiles();
loadCustomFieldsOnStartup();
renderCustomFieldsList();