
(function () {
    if (window.__autofillLoaded) return;
    window.__autofillLoaded = true;

    const log = (...a) => console.log("[AutoFill]", ...a);
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

    const norm = (s) =>
        (s == null ? "" : String(s)).toLowerCase().replace(/[\u00A0]/g, " ").replace(/\s+/g, " ").trim();

    const normLoose = (s) =>
        norm(s).replace(/[^a-z0-9\u0980-\u09FF]+/g, " ").replace(/\s+/g, " ").trim();

    const setNativeValue = (el, value) => {
        try {
            const proto = el instanceof HTMLTextAreaElement
                ? HTMLTextAreaElement.prototype
                : HTMLInputElement.prototype;
            const setter = Object.getOwnPropertyDescriptor(proto, "value").set;
            setter.call(el, value);
        } catch (e) {
            try { el.value = value; } catch (_) { }
        }
        el.dispatchEvent(new Event("input", { bubbles: true }));
        el.dispatchEvent(new Event("change", { bubbles: true }));
        el.dispatchEvent(new Event("blur", { bubbles: true }));
    };

    const toDateInputValue = (v) => {
        if (!v) return "";
        const s = String(v).trim();
        let m = s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/);
        if (m) return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
        m = s.match(/^(\d{4})[\/\-.](\d{1,2})[\/\-.](\d{1,2})$/);
        if (m) return `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`;
        return s;
    };

    const parseDurationNum = (v) => {
        const m = String(v || "").match(/\d+/);
        return m ? parseInt(m[0], 10) : null;
    };

    // ---------- EXACT name/id ----------
    const EXACT = {
        applicantNameBn: ["applicantNameBn", "applicant_name_bn", "name_bn"],
        applicantNameEn: ["applicantNameEn", "applicant_name_en", "name_en"],
        fatherNameBn: ["fatherNameBn", "father_name_bn"],
        fatherNameEn: ["fatherNameEn", "father_name_en"],
        motherNameBn: ["motherNameBn", "mother_name_bn"],
        motherNameEn: ["motherNameEn", "mother_name_en"],
        dob: ["dob", "date_of_birth", "dateofbirth", "dateOfBirth", "birth_date", "birthdate", "birthDate"],
        nationality: ["nationality"],
        religion: ["religion"],
        gender: ["gender", "sex"],
        nid: ["nid", "national_id", "nationalid", "nid_no"],
        birthReg: ["birthReg", "birth_reg", "birth_registration", "birthreg"],
        passport: ["passport", "passport_no"],
        marital: ["marital", "marital_status"],
        mobile: ["mobile", "mobile_no", "phone", "phone_no"],
        mobileConfirm: ["mobileConfirm", "mobile_confirm", "confirm_mobile"],
        email: ["email", "email_address"],
        quota: ["quota"],
        deptStatus: ["deptStatus", "departmental_status", "departmental"],

        presentCareOfBn: ["present_careof_bn", "presentCareOfBn", "present_care_of_bn", "present_careof"],
        presentCareOfEn: ["present_careof_en", "presentCareOfEn", "present_care_of_en"],
        presentVillageBn: ["present_village_bn", "presentVillageBn", "present_village", "present_address_bn"],
        presentVillageEn: ["present_village_en", "presentVillageEn", "present_address_en"],
        presentDistrictBn: ["present_district_bn", "presentDistrictBn"],
        presentDistrictEn: ["present_district_en", "presentDistrictEn", "present_district"],
        presentUpazilaBn: ["present_upazila_bn", "presentUpazilaBn", "present_thana_bn"],
        presentUpazilaEn: ["present_upazila_en", "presentUpazilaEn", "present_thana_en", "present_upazila"],
        presentPostOfficeBn: ["present_postoffice_bn", "presentPostOfficeBn", "present_post_office_bn", "present_post_office"],
        presentPostOfficeEn: ["present_postoffice_en", "presentPostOfficeEn", "present_post_office_en", "present_post_office"],
        presentPostCode: ["present_postcode", "presentPostCode", "present_post_code"],

        permanentCareOfBn: ["permanent_careof_bn", "permanentCareOfBn", "permanent_care_of_bn", "permanent_careof"],
        permanentCareOfEn: ["permanent_careof_en", "permanentCareOfEn", "permanent_care_of_en"],
        permanentVillageBn: ["permanent_village_bn", "permanentVillageBn", "permanent_village", "permanent_address_bn"],
        permanentVillageEn: ["permanent_village_en", "permanentVillageEn", "permanent_address_en"],
        permanentDistrictBn: ["permanent_district_bn", "permanentDistrictBn"],
        permanentDistrictEn: ["permanent_district_en", "permanentDistrictEn", "permanent_district"],
        permanentUpazilaBn: ["permanent_upazila_bn", "permanentUpazilaBn", "permanent_thana_bn"],
        permanentUpazilaEn: ["permanent_upazila_en", "permanentUpazilaEn", "permanent_thana_en", "permanent_upazila"],
        permanentPostOfficeBn: ["permanent_postoffice_bn", "permanentPostOfficeBn", "permanent_post_office_bn", "permanent_post_office"],
        permanentPostOfficeEn: ["permanent_postoffice_en", "permanentPostOfficeEn", "permanent_post_office_en", "permanent_post_office"],
        permanentPostCode: ["permanent_postcode", "permanentPostCode", "permanent_post_code"],

        sscExam: ["ssc_exam", "sscExam", "ssc_examination"],
        sscRoll: ["ssc_roll", "sscRoll", "ssc_roll_no"],
        sscRegNo: ["ssc_regno", "ssc_reg_no", "sscRegNo", "ssc_registration"],
        sscGroup: ["ssc_group", "sscGroup"],
        sscBoard: ["ssc_board", "sscBoard"],
        sscResult: ["ssc_result", "sscResult"],
        sscYear: ["ssc_year", "sscYear", "ssc_passing_year"],

        hscExam: ["hsc_exam", "hscExam", "hsc_examination"],
        hscRoll: ["hsc_roll", "hscRoll", "hsc_roll_no"],
        hscRegNo: ["hsc_regno", "hsc_reg_no", "hscRegNo", "hsc_registration"],
        hscGroup: ["hsc_group", "hscGroup"],
        hscBoard: ["hsc_board", "hscBoard"],
        hscResult: ["hsc_result", "hscResult"],
        hscYear: ["hsc_year", "hscYear", "hsc_passing_year"],

        gradExam: ["gra_exam", "gradExam", "grad_exam", "graduation_exam"],
        gradSubject: ["gra_subject", "gradSubject", "grad_subject", "graduation_subject"],
        gradSubjectOther: ["gra_subject_other", "gradSubjectOther"],
        gradUniversity: ["gra_institute", "gradUniversity", "grad_institute", "graduation_institute"],
        gradUniversityOther: ["gra_institute_other", "gradUniversityOther"],
        gradResult: ["gra_result", "gradResult", "grad_result", "graduation_result"],
        gradYear: ["gra_year", "gradYear", "grad_year", "graduation_year", "graduation_passing_year"],
        gradDuration: ["gra_duration", "gradDuration", "grad_duration", "course_duration"]
    };

    // ---------- find exact element by name/id (case-insensitive) ----------
    function getExact(names) {
        for (const n of names) {
            const key = norm(n);
            const el = document.querySelector(`[name="${CSS.escape(key)}"]`);
            if (el) return el;
            const el2 = document.querySelector(`[id="${CSS.escape(key)}"]`);
            if (el2) return el2;
        }
        return null;
    }

    // ---------- fill text/date ----------
    function fillText(el, value) {
        if (!el || value == null || value === "") return false;
        if (el.tagName === "INPUT" || el.tagName === "TEXTAREA") {
            const type = (el.type || "").toLowerCase();
            if (type === "date") setNativeValue(el, toDateInputValue(value));
            else setNativeValue(el, String(value));
            return true;
        }
        return false;
    }

    // ---------- select option ----------
    function selectOption(selectEl, value, opts = {}) {
        if (!selectEl || value == null || value === "") return false;
        const options = Array.from(selectEl.options);
        if (!options.length) return false;

        if (opts.duration) {
            const n = parseDurationNum(value);
            if (n != null) {
                for (const o of options) {
                    if (parseDurationNum(o.textContent) === n || parseDurationNum(o.value) === n) {
                        selectEl.value = o.value;
                        selectEl.dispatchEvent(new Event("input", { bubbles: true }));
                        selectEl.dispatchEvent(new Event("change", { bubbles: true }));
                        selectEl.dispatchEvent(new Event("blur", { bubbles: true }));
                        return true;
                    }
                }
            }
        }

        const target = normLoose(value);
        if (!target) return false;
        const scored = [];
        for (const o of options) {
            const v = normLoose(o.value);
            const t = normLoose(o.textContent);
            let s = 0;
            if (v === target || t === target) s = 1200;
            else if (t.startsWith(target) || v.startsWith(target)) s = 900;
            else if (t.includes(target) || v.includes(target)) s = 700;
            else if (target.includes(v) && v.length > 2) s = 500;
            if (o.value && o.value !== "0" && !/^select/i.test(o.value)) s += 10;
            scored.push({ o, s });
        }
        scored.sort((a, b) => b.s - a.s);
        if (!scored[0] || scored[0].s < 500) return false;
        selectEl.value = scored[0].o.value;
        selectEl.dispatchEvent(new Event("input", { bubbles: true }));
        selectEl.dispatchEvent(new Event("change", { bubbles: true }));
        selectEl.dispatchEvent(new Event("blur", { bubbles: true }));
        log("select", value, "=>", scored[0].o.textContent);
        return true;
    }

    function hasOtherOption(sel) {
        return sel && Array.from(sel.options).some(
            (o) => /other/i.test(o.value) || /other/i.test(o.textContent)
        );
    }

    // ---------- wait for AJAX options (short, non-blocking) ----------
    async function waitForOptions(selectEl, timeout = 2500) {
        if (!selectEl) return false;
        const start = Date.now();
        while (Date.now() - start < timeout) {
            const opts = Array.from(selectEl.options).filter(
                (o) => o.value && o.value !== "0" && !/^select/i.test(o.value) && !/^select/i.test(o.textContent)
            );
            if (opts.length > 0) return true;
            await sleep(120);
        }
        return false;
    }

    // ---------- section detection ----------
    const SECTIONS = {
        present: ["present address", "বর্তমান ঠিকানা", "present_address", "present"],
        permanent: ["permanent address", "স্থায়ী ঠিকানা", "permanent_address", "permanent"],
        ssc: ["ssc", "secondary school certificate"],
        hsc: ["hsc", "higher secondary certificate"],
        grad: ["graduation", "equivalent level", "graduate"]
    };

    function detectSection(el) {
        let node = el;
        let depth = 0;
        while (node && depth < 10) {
            if (node.querySelectorAll) {
                const heads = node.querySelectorAll("h1,h2,h3,h4,h5,h6,legend,.section-title,summary,.title,.heading,caption");
                for (const h of heads) {
                    const t = norm(h.textContent);
                    for (const [sec, anchors] of Object.entries(SECTIONS)) {
                        if (anchors.some((a) => t.includes(a))) return sec;
                    }
                }
            }
            const cls = norm(node.className || "") + " " + norm(node.id || "");
            for (const [sec, anchors] of Object.entries(SECTIONS)) {
                if (anchors.some((a) => cls.includes(a.replace(/\s+/g, "_")) || cls.includes(a))) return sec;
            }
            node = node.parentElement;
            depth++;
        }
        return null;
    }

    // ---------- single field label ----------
    function fieldLabel(el) {
        if (el.id) {
            const l = document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
            if (l) return norm(l.textContent);
        }
        const lab = el.closest("label");
        if (lab) {
            const c = lab.cloneNode(true);
            c.querySelectorAll("input,select,textarea").forEach((n) => n.remove());
            const t = norm(c.textContent);
            if (t) return t;
        }
        const td = el.closest("td");
        if (td) {
            const prev = td.previousElementSibling;
            if (prev) {
                const t = norm(prev.textContent);
                if (t && t.length < 120) return t;
            }
        }
        let sib = el.previousElementSibling;
        let guard = 0;
        while (sib && guard < 4) {
            const t = norm(sib.textContent);
            if (t && t.length < 120 && !/^select$/i.test(t)) return t;
            sib = sib.previousElementSibling;
            guard++;
        }
        const row = el.closest("tr, .form-group, .field, .row, li");
        if (row) {
            const c = row.cloneNode(true);
            c.querySelectorAll("input,select,textarea").forEach((n) => n.remove());
            const t = norm(c.textContent);
            if (t && t.length < 160) return t;
        }
        return norm(el.getAttribute("placeholder") || "");
    }

    // ---------- cascading block ----------
    async function fillCascadingBlock(prefix, profile) {
        const isPresent = prefix === "present";

        const districtNames = isPresent
            ? [...EXACT.presentDistrictEn, ...EXACT.presentDistrictBn, "present_district"]
            : [...EXACT.permanentDistrictEn, ...EXACT.permanentDistrictBn, "permanent_district"];
        const upazilaNames = isPresent
            ? [...EXACT.presentUpazilaEn, ...EXACT.presentUpazilaBn, "present_upazila"]
            : [...EXACT.permanentUpazilaEn, ...EXACT.permanentUpazilaBn, "permanent_upazila"];
        const postOfficeNames = isPresent
            ? [...EXACT.presentPostOfficeEn, ...EXACT.presentPostOfficeBn, "present_post_office", "present_postoffice"]
            : [...EXACT.permanentPostOfficeEn, ...EXACT.permanentPostOfficeBn, "permanent_post_office", "permanent_postoffice"];

        const districtEl = getExact(districtNames);
        const upazilaEl = getExact(upazilaNames);
        const postOfficeEl = getExact(postOfficeNames);

        const districtVal =
            profile[isPresent ? "presentDistrictEn" : "permanentDistrictEn"] ||
            profile[isPresent ? "presentDistrictBn" : "permanentDistrictBn"] || "";
        const upazilaVal =
            profile[isPresent ? "presentUpazilaEn" : "permanentUpazilaEn"] ||
            profile[isPresent ? "presentUpazilaBn" : "permanentUpazilaBn"] || "";
        const postOfficeVal =
            profile[isPresent ? "presentPostOfficeEn" : "permanentPostOfficeEn"] ||
            profile[isPresent ? "presentPostOfficeBn" : "permanentPostOfficeBn"] || "";

        let count = 0;

        if (districtEl && districtVal) {
            if (districtEl.tagName === "SELECT") {
                await waitForOptions(districtEl, 2000);
                if (selectOption(districtEl, districtVal)) count++;
                await sleep(250);
            } else {
                if (fillText(districtEl, districtVal)) count++;
            }
        }

        if (upazilaEl && upazilaVal) {
            if (upazilaEl.tagName === "SELECT") {
                await waitForOptions(upazilaEl, 3000);
                if (selectOption(upazilaEl, upazilaVal)) count++;
                await sleep(250);
            } else {
                if (fillText(upazilaEl, upazilaVal)) count++;
            }
        }

        if (postOfficeEl && postOfficeVal) {
            if (postOfficeEl.tagName === "SELECT") {
                await waitForOptions(postOfficeEl, 3000);
                if (selectOption(postOfficeEl, postOfficeVal)) count++;
                await sleep(200);
            } else {
                if (fillText(postOfficeEl, postOfficeVal)) count++;
            }
        }

        const pcNames = isPresent ? EXACT.presentPostCode : EXACT.permanentPostCode;
        const pcEl = getExact(pcNames);
        const pcVal = profile[isPresent ? "presentPostCode" : "permanentPostCode"] || "";
        if (pcEl && pcVal && fillText(pcEl, pcVal)) count++;

        return count;
    }

    // ---------- exact simple (skip cascading) ----------
    function fillExactSimple(profile) {
        let count = 0;
        const skip = new Set([
            "presentDistrictBn", "presentDistrictEn", "presentUpazilaBn", "presentUpazilaEn",
            "presentPostOfficeBn", "presentPostOfficeEn",
            "permanentDistrictBn", "permanentDistrictEn", "permanentUpazilaBn", "permanentUpazilaEn",
            "permanentPostOfficeBn", "permanentPostOfficeEn"
        ]);

        for (const [key, names] of Object.entries(EXACT)) {
            if (skip.has(key)) continue;
            const val = profile[key];
            if (val == null || val === "") continue;

            const el = getExact(names);
            if (!el) continue;

            if (el.tagName === "SELECT") {
                const isDur = /duration/i.test(key);
                const ok = selectOption(el, val, { duration: isDur });
                if (ok) { count++; continue; }
                if (hasOtherOption(el) && !key.endsWith("Other")) {
                    selectOption(el, "Other");
                    const otherKey = key + "Other";
                    if (profile[otherKey]) {
                        const otherEl = getExact(EXACT[otherKey] || []);
                        if (otherEl && fillText(otherEl, profile[otherKey])) count++;
                    }
                    count++;
                }
            } else {
                if (fillText(el, val)) count++;
            }
        }
        return count;
    }

    // ---------- label fallback (section guarded) ----------
    function fillByLabels(profile) {
        const custom = profile.__customRules || {};
        const rules = {
            applicantNameBn: ["আবেদনকারীর নাম"],
            applicantNameEn: ["applicant's name", "applicant name (english"],
            fatherNameBn: ["পিতার নাম"],
            fatherNameEn: ["father's name"],
            motherNameBn: ["মাতার নাম"],
            motherNameEn: ["mother's name"],
            dob: ["date of birth", "জন্ম তারিখ"],
            nationality: ["nationality", "জাতীয়তা"],
            religion: ["religion", "ধর্ম"],
            gender: ["gender", "লিঙ্গ"],
            nid: ["national id", "nid", "জাতীয় পরিচয়পত্র"],
            birthReg: ["birth registration", "জন্ম নিবন্ধন"],
            passport: ["passport", "পাসপোর্ট"],
            marital: ["marital status", "বৈবাহিক"],
            mobile: ["mobile number", "মোবাইল", "phone"],
            mobileConfirm: ["confirm mobile", "মোবাইল নিশ্চিত"],
            email: ["email", "ইমেইল"],
            quota: ["quota", "কোটা"],
            deptStatus: ["departmental status", "বিভাগীয়"],

            presentCareOfBn: ["care of", "careof"],
            presentCareOfEn: ["care of (english)", "care of english"],
            presentVillageBn: ["village/ road/ house/ flat", "village / road", "গ্রাম", "বাসা"],
            presentVillageEn: ["village/ road/ house/ flat (english)", "house/road/village"],
            presentPostOfficeBn: ["post office", "ডাকঘর"],
            presentPostOfficeEn: ["post office (english)"],
            presentUpazilaBn: ["upazila/p.s", "upazila / p.s", "উপজেলা", "থানা"],
            presentUpazilaEn: ["upazila/p.s (english)", "upazila english"],
            presentDistrictBn: ["district", "জেলা"],
            presentDistrictEn: ["district (english)"],
            presentPostCode: ["post code", "postcode", "পোস্ট কোড"],

            permanentCareOfBn: ["care of", "careof"],
            permanentCareOfEn: ["care of (english)", "care of english"],
            permanentVillageBn: ["village/ road/ house/ flat", "village / road", "গ্রাম", "বাসা"],
            permanentVillageEn: ["village/ road/ house/ flat (english)", "house/road/village"],
            permanentPostOfficeBn: ["post office", "ডাকঘর"],
            permanentPostOfficeEn: ["post office (english)"],
            permanentUpazilaBn: ["upazila/p.s", "upazila / p.s", "উপজেলা", "থানা"],
            permanentUpazilaEn: ["upazila/p.s (english)", "upazila english"],
            permanentDistrictBn: ["district", "জেলা"],
            permanentDistrictEn: ["district (english)"],
            permanentPostCode: ["post code", "postcode", "পোস্ট কোড"],

            sscExam: ["ssc examination", "ssc exam"],
            sscRoll: ["ssc roll", "roll no"],
            sscRegNo: ["ssc reg", "registration"],
            sscGroup: ["ssc group", "group/subject"],
            sscBoard: ["ssc board", "board"],
            sscResult: ["ssc result"],
            sscYear: ["ssc passing", "passing year"],

            hscExam: ["hsc examination", "hsc exam"],
            hscRoll: ["hsc roll", "roll no"],
            hscRegNo: ["hsc reg", "registration"],
            hscGroup: ["hsc group", "group/subject"],
            hscBoard: ["hsc board", "board"],
            hscResult: ["hsc result"],
            hscYear: ["hsc passing", "passing year"],

            gradExam: ["graduation examination", "examination", "exam"],
            gradSubject: ["graduation subject", "subject/degree", "subject / degree"],
            gradUniversity: ["university/inst", "university / inst", "university", "institute"],
            gradResult: ["graduation result"],
            gradYear: ["graduation passing year", "passing year"],
            gradDuration: ["course duration", "duration"]
        };

        const FIELD_SECTION = {};
        Object.keys(rules).forEach((k) => {
            if (k.startsWith("present")) FIELD_SECTION[k] = "present";
            else if (k.startsWith("permanent")) FIELD_SECTION[k] = "permanent";
            else if (k.startsWith("ssc")) FIELD_SECTION[k] = "ssc";
            else if (k.startsWith("hsc")) FIELD_SECTION[k] = "hsc";
            else if (k.startsWith("grad")) FIELD_SECTION[k] = "grad";
            else FIELD_SECTION[k] = null;
        });

        const all = Array.from(document.querySelectorAll("input, select, textarea")).filter((el) => {
            if (el.disabled) return false;
            const t = (el.type || "").toLowerCase();
            if (["hidden", "submit", "button", "reset", "file", "image", "checkbox", "radio"].includes(t)) return false;
            return true;
        });

        let count = 0;
        const filled = new Set();

        for (const el of all) {
            if (filled.has(el)) continue;
            if (el.value && el.value.trim() !== "" && !/^select/i.test(el.value)) continue;

            const label = fieldLabel(el);
            if (!label) continue;
            const elSection = detectSection(el);

            for (const [key, kws] of Object.entries(rules)) {
                const val = profile[key];
                if (val == null || val === "") continue;
                const needSec = FIELD_SECTION[key];
                if (needSec && elSection !== needSec) continue;
                const matched = kws.some((kw) => kw.length >= 3 && label.includes(norm(kw)));
                if (!matched) continue;

                if (el.tagName === "SELECT") {
                    const isDur = /duration/i.test(key);
                    if (selectOption(el, val, { duration: isDur })) {
                        filled.add(el); count++; break;
                    }
                    if (hasOtherOption(el)) {
                        selectOption(el, "Other");
                        const otherKey = key + "Other";
                        if (profile[otherKey]) {
                            const otherEl = getExact(EXACT[otherKey] || []);
                            if (otherEl && fillText(otherEl, profile[otherKey])) count++;
                        }
                        filled.add(el); count++; break;
                    }
                } else {
                    if (fillText(el, val)) { filled.add(el); count++; break; }
                }
            }
        }
        return count;
    }

    // ---------- MAIN ----------
    window.__autofillWithProfile = async function (profile) {
        try {
            let count = 0;
            count += fillExactSimple(profile);
            count += await fillCascadingBlock("present", profile);
            count += await fillCascadingBlock("permanent", profile);
            count += fillByLabels(profile);
            log("Total filled:", count);
            return count;
        } catch (e) {
            console.error("[AutoFill] error", e);
            return 0;
        }
    };

    if (typeof chrome !== "undefined" && chrome.runtime?.onMessage) {
        chrome.runtime.onMessage.addListener((msg, _s, sendResponse) => {
            if (msg?.type === "AUTOFILL" && msg.profile) {
                window.__autofillWithProfile(msg.profile).then((n) => sendResponse({ filled: n }));
                return true;
            }
        });
    }
})();