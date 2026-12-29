import { validatePortalEndpoints } from './lib/nonProductionEndpoints.js';
validatePortalEndpoints(import.meta.env, import.meta.env.DEV || import.meta.env.MODE === 'test');

export const API_BASE = import.meta.env.VITE_API_BASE || (import.meta.env.DEV ? "/api" : "");
export const LOCAL_PREVIEW = import.meta.env.DEV && import.meta.env.VITE_LOCAL_PREVIEW_DATA !== "false" && (
  import.meta.env.VITE_SKIP_CLERK === "1" || import.meta.env.VITE_SKIP_CLERK === "true"
);
export const LAB_CATALOG_API_BASE = import.meta.env.VITE_LAB_CATALOG_API_BASE || "";
export const LAB_CATALOG_SELLER_ID = import.meta.env.VITE_LAB_CATALOG_SELLER_ID || "seller_655656ac86b8";
export const CLERK_PUBLISHABLE_KEY =
  import.meta.env.VITE_CLERK_PUBLISHABLE_KEY ||
  import.meta.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY ||
  "";
export const DEFAULT_DOCTOR_ACCOUNT_ID = import.meta.env.VITE_DEFAULT_DOCTOR_ACCOUNT_ID || "mp_sami";
export const SUPPLEMENT_SELLER_ID = import.meta.env.VITE_SUPPLEMENT_SELLER_ID || "seller_655656ac86b8";
export const NEEDLES_PRODUCT_ID = import.meta.env.VITE_NEEDLES_PRODUCT_ID || "product_76351c184fac";

export const DOCTOR_ACCOUNTS = {
  ...(import.meta.env.MODE === "development" ? {mp_engineer_dev: {
    accountId: "mp_engineer_dev", doctorId: "engineer_dev_doctor",
    profile: {name: "Dr. Engineer Test (dev)", email: "doctor-engineer@example.com", title: "Synthetic test doctor", initials: "ET", license: "SYNTHETIC-NOT-A-LICENSE"},
  }} : {}),
  mp_sami: {
    accountId: "mp_sami",
    doctorId: import.meta.env.VITE_DOCTOR_ID || "doctor_sami_dev",
    profile: {
      name: "Dr. Sami",
      email: "dr.sami@dardoc.com",
      title: "GLP-1 & Peptide Specialist",
      initials: "S",
      license: "MOH-DXB-29871",
    },
  },
  mp_marwa: {
    accountId: "mp_marwa",
    doctorId: "doctor_marwa",
    profile: {
      name: "Dr. Marwa",
      email: "dr.marwa@dardoc.com",
      title: "Staff Physician",
      initials: "M",
      license: "",
    },
  },
};

const DOCTOR_ACCOUNT_EMAILS = {
  "dr.sami@dardoc.com": "mp_sami",
  "sami@dardoc.com": "mp_sami",
  "aditya.yadav@dardoc.com": "mp_sami",
  "samarth.narula@dardoc.com": "mp_sami",
  "keswin@dardoc.com": "mp_sami",
  "dr.marwa@dardoc.com": "mp_marwa",
};

function normalizeDoctorAccountId(accountId) {
  const normalized = String(accountId || "").trim().toLowerCase();
  return DOCTOR_ACCOUNTS[normalized] ? normalized : DEFAULT_DOCTOR_ACCOUNT_ID;
}

function normalizeDoctorAccountOverride(accountId) {
  const normalized = String(accountId || "").trim().toLowerCase();
  return DOCTOR_ACCOUNTS[normalized] ? normalized : "";
}

export let ACTIVE_DOCTOR_ACCOUNT_ID = normalizeDoctorAccountId(DEFAULT_DOCTOR_ACCOUNT_ID);
export let DOCTOR_ID = DOCTOR_ACCOUNTS[ACTIVE_DOCTOR_ACCOUNT_ID].doctorId;

function applyDoctorProfile(account) {
  if (typeof window === "undefined" || !window.DD_DATA) return;
  window.DD_DATA.DOCTOR = {
    ...(window.DD_DATA.DOCTOR || {}),
    ...account.profile,
    accountId: account.accountId,
    doctorId: account.doctorId,
  };
}

export function setActiveDoctorAccount(accountId) {
  ACTIVE_DOCTOR_ACCOUNT_ID = normalizeDoctorAccountId(accountId);
  const account = DOCTOR_ACCOUNTS[ACTIVE_DOCTOR_ACCOUNT_ID];
  DOCTOR_ID = account.doctorId;
  applyDoctorProfile(account);
  return account;
}

export function getActiveDoctorAccount() {
  return DOCTOR_ACCOUNTS[ACTIVE_DOCTOR_ACCOUNT_ID];
}

export function resolveDoctorAccountFromLocation(location = window.location) {
  const params = new URLSearchParams(location.search);
  return normalizeDoctorAccountOverride(params.get("account_id") || params.get("doctor_account_id"));
}

export function resolveDoctorAccountFromEmail(email) {
  const normalized = String(email || "").trim().toLowerCase();
  return DOCTOR_ACCOUNT_EMAILS[normalized] || "";
}

if (!API_BASE) {
  console.error("Missing VITE_API_BASE. Set it in Vercel Environment Variables for production.");
}
