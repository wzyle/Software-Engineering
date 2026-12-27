import { ROOM_TYPE_LABELS } from "@/lib/roomDetails";
import type { ListingDraft } from "./listingDraft";

type Suggestions = Partial<Omit<ListingDraft, "location">>;

const districts = [
  "Bình Thạnh",
  "Thủ Đức",
  "Gò Vấp",
  "Phú Nhuận",
  "Tân Bình",
  "Tân Phú",
  "Bình Tân",
  "Nhà Bè",
  "Hóc Môn",
  "Củ Chi",
  "Bình Chánh",
  "Cần Giờ",
];

const amenities: [string, RegExp][] = [
  ["Máy lạnh", /\b(?:may lanh|dieu hoa)\b/g],
  ["Gác lửng", /\bgac(?: lung| xep)?\b/g],
  ["WC riêng", /\b(?:wc|toilet|(?:nha )?ve sinh|nvs) (?:khep kin|rieng)\b/g],
  ["Máy nước nóng", /\b(?:may nuoc nong|binh nong lanh|nuoc nong)\b/g],
  ["Bếp riêng", /\b(?:bep rieng|khu bep rieng)\b/g],
  ["Máy giặt", /\bmay giat\b/g],
  ["Wi-Fi", /\b(?:wifi|wi-fi|internet)\b/g],
  ["Giờ giấc tự do", /\b(?:gio(?: giac)? tu do|tu do gio giac)\b/g],
  ["Chỗ để xe", /\b(?:cho de xe|giu xe|bai xe|cho dau xe|ham xe|nha xe)\b/g],
  ["Khóa vân tay", /\b(?:khoa van tay|van tay)\b/g],
];

// Keep offsets into the NFC source so addresses and names retain their accents.
function fold(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/đ/g, "d")
    .replace(/²/g, "2");
}

function readRent(text: string) {
  const amounts =
    /\b(?:(\d{1,3}(?:[.,]\d{1,2})?)\s*(?:trieu|tr)(\d{1,3})?|\d{1,3}(?:[., ]\d{3}){1,2}|\d{6,9}|\d{3,5}\s*k)\s*(?:vnd|dong|d)?\b/g;
  const candidates = new Set<number>();
  for (const match of text.matchAll(amounts)) {
    const before = text.slice(0, match.index);
    if (
      /\b(?:coc|dien|nuoc|phi|gui xe|giu xe|de xe|internet|wifi|mang|dich vu|moi nguoi)\s*(?:la)?\s*[:=]?\s*$/.test(
        before,
      )
    )
      continue;
    const value = match[1]
      ? Math.round(Number(match[1].replace(",", ".")) * 1e6) +
        Number((match[2] ?? "").padEnd(6, "0"))
      : Number(match[0].replace(/\D/g, "")) * (match[0].includes("k") ? 1000 : 1);
    if (value <= 0) continue;
    if (/\b(?:gia(?: thue| phong)?|tien (?:thue|phong))\s*(?:la|chi)?\s*[:=]?\s*$/.test(before))
      return String(value);
    candidates.add(value);
  }
  return candidates.size === 1 ? String([...candidates][0]) : undefined;
}

// "3.800", "3,8k", "100k", "100 nghìn" after a fee word. Returns a whole number of đồng.
function readFee(text: string, words: string) {
  const match = text.match(
    new RegExp(
      `\\b(?:${words})\\s*(?:la|:)?\\s*(mien phi|free|(\\d+(?:[.,]\\d+)*)\\s*(k|nghin|ngan)?)`,
    ),
  );
  if (!match) return undefined;
  if (!match[2]) return "0";
  const raw = match[2];
  const thousands = /[.,]\d{3}$/.test(raw) && !match[3];
  const value = thousands
    ? Number(raw.replace(/[.,]/g, ""))
    : Number(raw.replace(",", ".")) * (match[3] ? 1000 : 1);
  return Number.isFinite(value) ? String(Math.round(value)) : undefined;
}

function readLocation(text: string, original: string, fields: Suggestions) {
  const numbered = text.match(/\b(?:quan|q)\.?\s*(0?[1-9]|1[0-2])\b/);
  const named = districts.find((name) => new RegExp("\\b" + fold(name) + "\\b").test(text));
  if (numbered) fields.district = "Quận " + Number(numbered[1]);
  else if (named) fields.district = named;

  const street = /\b\d{1,4}[a-z]?(?:\/\d+[a-z]?)* +[a-z][a-z0-9 ]{2,}/g;
  for (const match of text.matchAll(street)) {
    const part = match[0].split(
      / +(?:q(?:uan)?\b|p(?:huong)?\b|gia\b|dien tich\b|rong\b|co\b|cho thue\b|lien he\b|thang\b|\d+ *(?:m2|tr)\b)/,
    )[0];
    const line = named ? part.split(" " + fold(named))[0] : part;
    if (
      /^\d+[a-z]? (?:trieu|tr|tr\d+|m2|met|m vuong|thang|phong|nguoi|phut|tang|tieng|nam|ngay|vnd|dong|d)\b/.test(
        line,
      )
    )
      continue;
    if (!/ [a-z]+ +[a-z0-9]+/.test(line) && !/ (?:duong|so) /.test(line)) continue;
    // Keep the ward when it follows the street: "125/4 Tô Hiến Thành, Phường 13".
    const end = match.index + line.length;
    const ward = text.slice(end).match(/^, *(?:phuong|p\.) *[a-z0-9 ]+?(?=,|\.|$)/);
    fields.address = original.slice(match.index, end + (ward?.[0].length ?? 0)).trim();
    break;
  }
}

export function parseListing(description: string): Suggestions {
  const original = description
    .normalize("NFC")
    .trim()
    .replace(/[ \t]+/g, " ");
  const text = fold(original);
  const fields: Suggestions = {};
  const price = readRent(text);
  if (price) fields.price = price;
  const area = text.match(/\b(\d{1,4}(?:[.,]\d{1,2})?)\s*(?:m2|m\^2|m vuong|met vuong)\b/);
  if (area && Number(area[1].replace(",", ".")) > 0) fields.area = area[1].replace(",", ".");
  if (/\b(?:nha )?nguyen can\b/.test(text)) fields.roomType = "NHA_NGUYEN_CAN";
  else if (/\b(?:ky tuc xa|ktx)\b/.test(text)) fields.roomType = "KY_TUC_XA";
  else if (/\b(?:can ho|chung cu|studio)\b/.test(text)) fields.roomType = "CAN_HO";
  else if (/\b(?:phong tro|nha tro|cho thue phong)\b/.test(text)) fields.roomType = "PHONG_TRO";

  readLocation(text, original, fields);
  const fees: [keyof Suggestions, string][] = [
    ["electricity", "dien"],
    ["water", "nuoc"],
    ["internet", "wifi|wi-fi|internet|mang"],
    ["parking", "giu xe|gui xe|de xe"],
  ];
  for (const [key, words] of fees) {
    const value = readFee(text, words);
    if (value !== undefined) fields[key] = value as never;
  }
  const title = text.match(/(?:^|\n)tieu de(?: tin)? *: *([^\n]+)/);
  if (title)
    fields.title = original.slice(
      title.index! + title[0].length - title[1].length,
      title.index! + title[0].length,
    );
  else if (fields.roomType && (fields.area || fields.district)) {
    fields.title = [
      ROOM_TYPE_LABELS[fields.roomType],
      fields.area && fields.area + " m²",
      fields.district,
    ]
      .filter(Boolean)
      .join(" · ");
  }

  const found = amenities
    .filter(([, pattern]) =>
      [...text.matchAll(pattern)].some(
        (match) =>
          !/\b(?:khong|ko|k|chua|cam)(?: co| cho| lap| trang bi)? *$/.test(
            text.slice(0, match.index),
          ),
      ),
    )
    .map(([label]) => label);
  if (found.length) fields.amenities = found;

  const rules = original
    .split(/[,;\n.!]+/)
    .map((line) => line.trim())
    .filter((line) =>
      /^(?:cam |khong (?:duoc |cho |nuoi |hut |on ao|chung chu)|gio dong cua|dong cua luc|chi (?:nhan|cho) )/.test(
        fold(line),
      ),
    );
  if (rules.length) fields.rules = rules.join("\n");

  const zaloLink = original.match(/(?:https?:\/\/)?zalo\.me\/[\w-]+/i);
  if (zaloLink) fields.zalo = zaloLink[0];
  for (const match of text.matchAll(/(?<!\d)(?:0|\+84)[35789](?:[ .-]?\d){8}(?!\d)/g)) {
    const before = text.slice(0, match.index);
    if (before.endsWith("zalo.me/")) continue;
    const number = match[0].replace(/[ .-]/g, "");
    if (/\bzalo *[:-]? *$/.test(before)) fields.zalo ??= number;
    else fields.phone ??= number;
  }
  const contact = text.match(
    /\b(?:lien he|lh|chu tro|ten nguoi lien he) *[:-]? *([a-z]+(?: [a-z]+){0,4})(?= *[,:.\n+0-9-]|$)/,
  );
  if (contact && !/^(?:zalo|sdt|qua |so dien thoai)/.test(contact[1])) {
    const end = contact.index! + contact[0].length;
    fields.name = original.slice(end - contact[1].length, end);
  }
  return fields;
}
