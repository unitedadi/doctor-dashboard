import {doctorWorkspaceAccount} from './lib/doctorWorkspace.js';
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

function normalizeDoctorAccountId(accountId) {
  const normalized = String(accountId || "").trim().toLowerCase();
  return DOCTOR_ACCOUNTS[normalized] ? normalized : "";
}

function normalizeDoctorAccountOverride(accountId) {
  const normalized = String(accountId || "").trim().toLowerCase();
  return DOCTOR_ACCOUNTS[normalized] ? normalized : "";
}

const localTest = import.meta.env.DEV && (import.meta.env.VITE_SKIP_CLERK === '1' || import.meta.env.VITE_SKIP_CLERK === 'true');
const unlinked = {accountId:'',doctorId:'',profile:{name:'Doctor',title:'Physician',initials:'',license:''}};
let activeAccount = localTest ? DOCTOR_ACCOUNTS[normalizeDoctorAccountId(DEFAULT_DOCTOR_ACCOUNT_ID)] || unlinked : unlinked;
export let ACTIVE_DOCTOR_ACCOUNT_ID = activeAccount.accountId;
export let DOCTOR_ID = activeAccount.doctorId;

function applyDoctorProfile(account) {
  if (typeof window === "undefined" || !window.DD_DATA) return;
  window.DD_DATA.DOCTOR = {
    ...(window.DD_DATA.DOCTOR || {}),
    ...account.profile,
    accountId: account.accountId,
    doctorId: account.doctorId,
  };
}

// Static account selection is restricted to explicit local test mode.
export function setActiveDoctorAccount(accountId) {
  if (!localTest) return activeAccount;
  const account = DOCTOR_ACCOUNTS[normalizeDoctorAccountId(accountId || DEFAULT_DOCTOR_ACCOUNT_ID)] || unlinked;
  return applyAccount(account);
}
function applyAccount(account) {
  activeAccount = account;
  ACTIVE_DOCTOR_ACCOUNT_ID = account.accountId;
  DOCTOR_ID = account.doctorId;
  applyDoctorProfile(account);
  return account;
}
export function setAuthenticatedDoctorWorkspace(workspace) {
  return applyAccount(doctorWorkspaceAccount(workspace));
}
export function clearDoctorWorkspace() { return applyAccount(unlinked); }
export function getActiveDoctorAccount() { return activeAccount; }
export function resolveDoctorAccountFromLocation(location = window.location) {
  if (!localTest) return '';
  const params = new URLSearchParams(location.search);
  return normalizeDoctorAccountOverride(params.get('account_id') || params.get('doctor_account_id'));
}
export function resolveDoctorAccountFromEmail() { return ''; }

if (!API_BASE) {
  console.error("Missing VITE_API_BASE. Set it in Vercel Environment Variables for production.");
}
