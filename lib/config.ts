// تنظیمات توسعه پذیر سیستم برچسب شاپینکا
// جنس یا رنگ یا فونت جدید فقط با اضافه کردن یک خط به این لیست ها فعال می شود

export const FONTS = [
  { id: "nastaliq", label: "نستعلیق", file: "IranNastaliq" },
  { id: "shekasteh", label: "شکسته", file: "Shekasteh" },
  { id: "dastnevis", label: "دست نویس", file: "Dastnevis" },
  { id: "sarvenaz", label: "سروناز", file: "DigiSarvenaz" },
  { id: "morvarid", label: "مروارید", file: "BMORVARD" },
  { id: "titr", label: "تیتر", file: "BTITRBD" },
  { id: "jadid", label: "جدید", file: "FarJadid" },
  { id: "shabnam", label: "شبنم", file: "Shabnam" },
] as const;

export const FONT_BASE = "/fonts/";

// رنگ ها با نام و کد دقیق اسکریپت فروشگاه
export const COLORS = [
  { label: "سفید", hex: "#ffffff" },
  { label: "مشکی", hex: "#000001" },
  { label: "طلایی", hex: "#f7b731" },
] as const;

// ترکیب های فعال: جنس و رنگ و نوع سطح
export const VARIANTS = [
  { material: "روز رنگ", color: "سفید", finish: "براق", coefficient: 1, active: true },
  { material: "روز رنگ", color: "مشکی", finish: "براق", coefficient: 1, active: true },
  { material: "روز رنگ", color: "مشکی", finish: "مات", coefficient: 1, active: true },
  { material: "روز رنگ", color: "طلایی", finish: "براق", coefficient: 1.5, active: false },
  { material: "شب رنگ", color: "مشکی", finish: "براق", coefficient: 1, active: false },
  { material: "شب تاب", color: "سفید", finish: "براق", coefficient: 1, active: false },
  { material: "هفت رنگ", color: "سفید", finish: "براق", coefficient: 1, active: false },
] as const;

export const SIZES_CM = [20, 30] as const;
export const FIXED_FEE = 50000;
export const AREA_RATE = 500;

export function priceFor(lengthCm: number, aspect: number, coefficient = 1) {
  const height = lengthCm / aspect;
  const raw = (FIXED_FEE + lengthCm * height * AREA_RATE) * coefficient;
  return Math.round(raw / 5000) * 5000;
}

export const ATTRS = [
  { key: "جنس", title: "جنس", label: "جنس", name: "جنس", value: "وینیل ضد آب" },
  { key: "برش", title: "برش", label: "برش", name: "برش", value: "کاتر پلاتر بدون پس زمینه" },
  { key: "ماندگاری", title: "ماندگاری", label: "ماندگاری", name: "ماندگاری", value: "چند ساله" },
];
