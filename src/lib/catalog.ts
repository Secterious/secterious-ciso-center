/**
 * Fixed catalogs: security domains, regulatory frameworks, protection system categories,
 * service lines. Keys are stored in the database; labels come from here in both languages.
 * Standard acronyms stay in English in the Hebrew labels on purpose.
 */
import type { Language } from "@/db/schema";

type L = { he: string; en: string };

export const DOMAINS: Record<string, L> = {
  governance: { he: "ממשל ומדיניות אבטחת מידע", en: "Governance & Policy" },
  risk: { he: "ניהול סיכונים", en: "Risk Management" },
  network: { he: "אבטחת רשת ותשתיות", en: "Network & Infrastructure" },
  endpoint: { he: "הגנת תחנות קצה", en: "Endpoint Protection" },
  identity: { he: "ניהול זהויות והרשאות", en: "Identity & Access" },
  cloud: { he: "אבטחת ענן", en: "Cloud Security" },
  appsec: { he: "אבטחת יישומים", en: "Application Security" },
  data: { he: "הגנת מידע ופרטיות", en: "Data Protection & Privacy" },
  soc: { he: "ניטור ותגובה לאירועים", en: "Monitoring & Incident Response" },
  bcp: { he: "המשכיות עסקית והתאוששות", en: "Business Continuity & DR" },
  awareness: { he: "הדרכה ומודעות", en: "Awareness & Training" },
  vendor: { he: "ניהול סיכוני ספקים", en: "Third-Party Risk" },
};

export const FRAMEWORKS: Record<string, L> = {
  iso27001: { he: "ISO 27001", en: "ISO 27001" },
  privacy_il: { he: "תקנות הגנת הפרטיות (אבטחת מידע)", en: "Israeli Privacy Protection Regulations" },
  gdpr: { he: "GDPR", en: "GDPR" },
  boi361: { he: "הוראת ניהול בנקאי תקין 361", en: "Bank of Israel Directive 361" },
  cma: { he: "חוזר רשות שוק ההון לניהול סיכוני סייבר", en: "Capital Market Authority cyber circular" },
  incd: { he: "תורת ההגנה של מערך הסייבר הלאומי", en: "INCD Cyber Defense Methodology" },
  soc2: { he: "SOC 2", en: "SOC 2" },
  pci: { he: "PCI DSS", en: "PCI DSS" },
};

export const SYSTEM_CATEGORIES: Record<string, L> = {
  SIEM: { he: "SIEM", en: "SIEM" },
  SOC: { he: "SOC מנוהל", en: "Managed SOC" },
  EDR: { he: "EDR", en: "EDR" },
  XDR: { he: "XDR", en: "XDR" },
  WAF: { he: "WAF", en: "WAF" },
  DLP: { he: "DLP", en: "DLP" },
  MFA: { he: "MFA", en: "MFA" },
  NGFW: { he: "חומת אש (NGFW)", en: "Firewall (NGFW)" },
  EMAIL: { he: "אבטחת דואר אלקטרוני", en: "Email Security" },
  PAM: { he: "ניהול חשבונות מועדפים (PAM)", en: "Privileged Access (PAM)" },
  BACKUP: { he: "גיבוי ושחזור", en: "Backup & Recovery" },
  VM: { he: "ניהול פגיעויות", en: "Vulnerability Management" },
  NAC: { he: "בקרת גישה לרשת (NAC)", en: "Network Access Control (NAC)" },
};

export const SERVICES: Record<string, L> = {
  vciso: { he: "שירותי CISO במיקור חוץ", en: "vCISO retainer" },
  pentest: { he: "מבדק חדירה", en: "Penetration test" },
  risk_survey: { he: "סקר סיכונים", en: "Risk assessment" },
  red_team: { he: "תרגיל Red Team", en: "Red Team exercise" },
  soc: { he: "SOC מנוהל", en: "Managed SOC" },
  compliance: { he: "ליווי רגולציה", en: "Compliance program" },
  awareness: { he: "תוכנית מודעות", en: "Awareness program" },
  ir: { he: "תגובה לאירוע סייבר", en: "Incident response" },
};

export function label(map: Record<string, L>, key: string, lang: Language): string {
  return map[key]?.[lang] ?? key;
}

export function options(map: Record<string, L>, lang: Language) {
  return Object.entries(map).map(([value, l]) => ({ value, label: l[lang] }));
}
