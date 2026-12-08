
//  Auto Form Filler — content.js (Ultimate Final Version)


const DIRECT_MAPPING = {
    // Present Address
    "present_careof": "presentCareOfEn",
    "present_village": "presentVillageEn",
    "present_district": "presentDistrictEn",
    "present_upazila": "presentUpazilaEn",
    "present_post": "presentPostOfficeEn",
    "present_postcode": "presentPostCode",

    // Permanent Address
    "permanent_careof": "permanentCareOfEn",
    "permanent_village": "permanentVillageEn",
    "permanent_district": "permanentDistrictEn",
    "permanent_upazila": "permanentUpazilaEn",
    "permanent_post": "permanentPostOfficeEn",
    "permanent_postcode": "permanentPostCode",

    // Basic Info
    "name_bn": "applicantNameBn",
    "applicant_name_bn": "applicantNameBn",
    "applicant_name": "applicantNameEn",
    "father_name_bn": "fatherNameBn",
    "father_name": "fatherNameEn",
    "mother_name_bn": "motherNameBn",
    "mother_name": "motherNameEn",
    "date_of_birth": "dob",
    "dob": "dob",
    "mobile_no": "mobile",
    "mobile": "mobile",
    "confirm_mobile": "mobileConfirm",
    "email": "email",
    "national_id": "nid",
    "nid": "nid",
    "nid_no": "nid",
    "birth_registration": "birthReg",
    "birth_registration_no": "birthReg",
    "passport_no": "passport",
    "passport": "passport",
    "marital_status": "marital",
    "religion": "religion",
    "gender": "gender",
    "quota": "quota",
    "departmental_status": "deptStatus",
    "departmental": "deptStatus",

    // SSC
    "ssc_exam": "sscExam",
    "ssc_roll": "sscRoll",
    "ssc_roll_no": "sscRoll",
    "ssc_reg": "sscRegNo",
    "ssc_registration": "sscRegNo",
    "ssc_group": "sscGroup",
    "ssc_board": "sscBoard",
    "ssc_result": "sscResult",
    "ssc_passing_year": "sscYear",
    "ssc_year": "sscYear",
    "ssc_pass_year": "sscYear",

    // HSC
    "hsc_exam": "hscExam",
    "hsc_roll": "hscRoll",
    "hsc_roll_no": "hscRoll",
    "hsc_reg": "hscRegNo",
    "hsc_registration": "hscRegNo",
    "hsc_group": "hscGroup",
    "hsc_board": "hscBoard",
    "hsc_result": "hscResult",
    "hsc_passing_year": "hscYear",
    "hsc_year": "hscYear",
    "hsc_pass_year": "hscYear",

    // Graduation
    "grad_exam": "gradExam",
    "graduation_exam": "gradExam",
    "grad_subject": "gradSubject",
    "graduation_subject": "gradSubject",
    "grad_university": "gradUniversity",
    "university": "gradUniversity",
    "grad_result": "gradResult",
    "graduation_result": "gradResult",
    "grad_passing_year": "gradYear",
    "graduation_passing_year": "gradYear",
    "grad_duration": "gradDuration",
    "course_duration": "gradDuration",
};

const FIELD_MAPPING = {
    "applicant name (বাংলা": "applicantNameBn",
    "applicant's name": "applicantNameEn",
    "পিতার নাম (বাংলা": "fatherNameBn",
    "father's name": "fatherNameEn",
    "মাতার নাম (বাংলা": "motherNameBn",
    "mother's name": "motherNameEn",
    "care of": "presentCareOfEn",
    "village": "presentVillageEn",
    "post office": "presentPostOfficeEn",
    "district": "presentDistrictEn",
    "upazila": "presentUpazilaEn",
    "post code": "presentPostCode",
    "birth registration": "birthReg",
    "passport": "passport",
    "departmental": "deptStatus",
    "ssc examination": "sscExam",
    "ssc roll": "sscRoll",
    "ssc reg": "sscRegNo",
    "ssc group": "sscGroup",
    "ssc board": "sscBoard",
    "ssc result": "sscResult",
    "ssc passing": "sscYear",
    "hsc examination": "hscExam",
    "hsc roll": "hscRoll",
    "hsc reg": "hscRegNo",
    "hsc group": "hscGroup",
    "hsc board": "hscBoard",
    "hsc result": "hscResult",
    "hsc passing": "hscYear",
    "graduation examination": "gradExam",
    "graduation exam": "gradExam",
    "subject/degree": "gradSubject",
    "university": "gradUniversity",
    "graduation result": "gradResult",
    "graduation passing": "gradYear",
    "course duration": "gradDuration",
};

function normalizeStr(s) {
    return (s || "").toString().toLowerCase().replace(/[\s\-_:*()/"'”]/g, "").trim();
}

function getSmartKey(el) {
    if (DIRECT_MAPPING[el.name]) return DIRECT_MAPPING[el.name];
    if (DIRECT_MAPPING[el.id]) return DIRECT_MAPPING[el.id];

    let labelText = "";
    if (el.id) {
        const lbl = document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
        if (lbl) labelText += " " + lbl.innerText;
    }
    if (el.closest("label")) labelText += " " + el.closest("label").innerText;
    const tr = el.closest("tr");
    if (tr) labelText += " " + tr.innerText;

    labelText = normalizeStr(labelText);

    if (labelText.includes("আবেদনকারীর নাম") && labelText.includes("বাংলা")) return "applicantNameBn";

    for (const [pattern, key] of Object.entries(FIELD_MAPPING)) {
        let p = normalizeStr(pattern);
        if (labelText.includes(p)) return key;
    }

    const parentBox = el.closest("fieldset, form");
    const isPermanent = parentBox && (parentBox.innerText.includes("স্থায়ী") || parentBox.innerText.toLowerCase().includes("permanent"));

    let elName = normalizeStr(el.name);
    let elId = normalizeStr(el.id);

    if (elName.includes("careof") || elId.includes("careof")) return isPermanent ? "permanentCareOfEn" : "presentCareOfEn";
    if (elName.includes("village") || elId.includes("village")) return isPermanent ? "permanentVillageEn" : "presentVillageEn";
    if (elName.includes("postcode") || elId.includes("postcode")) return isPermanent ? "permanentPostCode" : "presentPostCode";
    if (elName.includes("post") || elId.includes("post")) return isPermanent ? "permanentPostOfficeEn" : "presentPostOfficeEn";

    return null;
}

function setInputValue(el, value) {
    const proto = el.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, "value").set;
    setter.call(el, value);
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
    el.dispatchEvent(new Event("blur", { bubbles: true }));
}

function setSelectValue(el, value) {
    if (!value) return false;
    let matched = false;
    const v = normalizeStr(value);

    for (const opt of el.options) {
        const ov = normalizeStr(opt.value);
        const ot = normalizeStr(opt.textContent);

        if (!ov || ov === "select" || ov === "") continue;

        if (ov === v || ot === v || ot.includes(v) || v.includes(ot)) {
            el.value = opt.value;
            matched = true;
            break;
        }
    }
    if (matched) {
        el.dispatchEvent(new Event("input", { bubbles: true }));
        el.dispatchEvent(new Event("change", { bubbles: true }));
    }
    return matched;
}

function formatDate(str) {
    if (!str) return str;
    if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
    const m1 = str.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    if (m1) return `${m1[3]}-${m1[2]}-${m1[1]}`;
    return str;
}
async function autofillWithProfile(profile) {
    let filled = 0;

    // 🎯 ১. National ID এবং Birth Registration-এর Yes/No লজিক

    const handleYesNo = (selectName, inputName, profileKey) => {
        const selectEl = document.querySelector(`select[name="${selectName}"]`);
        if (selectEl) {
            // যদি প্রোফাইলে NID বা Birth Reg নম্বর থাকে, তবে Yes সিলেক্ট করব
            if (profile[profileKey] && profile[profileKey].trim() !== "") {

                // ১. Yes সিলেক্ট করা
                setSelectValue(selectEl, "Yes");

                // ২. টেলিটকের onChange ফাংশন ট্রিগার করা (যাতে ইনপুট বক্সটি দেখায়)
                selectEl.dispatchEvent(new Event('change', { bubbles: true }));

                // ৩. ৫০০ মিলিসেকেন্ড (০.৫ সেকেন্ড) অপেক্ষা করে ইনপুট বক্সে ডেটা বসানো
                setTimeout(() => {
                    const inputEl = document.querySelector(`input[name="${inputName}"]`);
                    if (inputEl) {
                        setInputValue(inputEl, profile[profileKey]);
                        filled++;
                    }
                }, 500); // দেরি করে দিলাম যাতে টেলিটকের ফর্ম ইনপুট বক্স তৈরি করতে পারে

            } else {
                // নম্বর না থাকলে No সিলেক্ট করব
                setSelectValue(selectEl, "No");
                selectEl.dispatchEvent(new Event('change', { bubbles: true }));
            }
            filled++;
        }
    };

    // ফাংশন কল করা (nid এর জন্য)
    handleYesNo("nid", "nid_no", "nid");
    // ফাংশন কল করা (birth registration এর জন্য - আপনার ফর্মে নাম ভিন্ন হলে বদলে নিবেন)
    handleYesNo("birth_registration", "birth_registration_no", "birthReg");



    // 🎯 ২. বাকি টেক্সট ইনপুট ফিল করা

    document.querySelectorAll("input, textarea").forEach((el) => {
        if (el.type === "hidden" || el.disabled || el.readOnly || el.type === "password") return;

        // nid_no এবং birth_registration_no আগেই ফিল করা হয়েছে, তাই স্কিপ করব
        if (el.name === "nid_no" || el.name === "birth_registration_no") return;

        const key = getSmartKey(el);
        if (!key) return;

        let value = profile[key];
        if (!value) return;

        if (key === "dob") value = formatDate(value);
        if (key === "mobileConfirm" && !profile.mobileConfirm) value = profile.mobile;

        setInputValue(el, value);
        filled++;
    });



    // 🎯 ৩. District সিলেক্ট করা

    document.querySelectorAll("select").forEach((el) => {
        const key = getSmartKey(el);
        if (key && key.toLowerCase().includes("district")) {
            let value = profile[key];
            if (value) setSelectValue(el, value);
        }
    });



    // 🎯 ৪. ২ সেকেন্ড অপেক্ষা করা (Upazila লোড হওয়ার জন্য)

    await new Promise(resolve => setTimeout(resolve, 2000));



    // 🎯 ৫. Upazila এবং বাকি সব সিলেক্ট ফিল করা

    document.querySelectorAll("select").forEach((el) => {
        const key = getSmartKey(el);
        if (!key) return;
        if (key.toLowerCase().includes("district")) return;
        if (el.name === "nid" || el.name === "birth_registration") return; // এগুলো আগেই ফিল করেছি

        let value = profile[key];
        if (value) {
            if (setSelectValue(el, value)) filled++;
        }
    });



    // 🎯 ৬. টোস্ট মেসেজ দেখানো

    const toast = document.createElement("div");
    toast.textContent = `✅ ${filled} টি ফিল্ড অটো-ফিল হয়েছে`;
    Object.assign(toast.style, {
        position: "fixed", bottom: "20px", right: "20px", zIndex: 999999,
        background: "#2563eb", color: "#fff", padding: "10px 16px",
        borderRadius: "8px", fontFamily: "sans-serif", fontSize: "14px",
        boxShadow: "0 4px 12px rgba(0,0,0,.25)",
    });
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 3000);

    return filled;
}

window.__autofillWithProfile = autofillWithProfile;

chrome.storage.local.get(["profiles", "activeProfileId"], (d) => {
    const p = (d.profiles || []).find((x) => x.id === d.activeProfileId);
    if (p) {
        setTimeout(() => autofillWithProfile(p), 1500);
    }
});