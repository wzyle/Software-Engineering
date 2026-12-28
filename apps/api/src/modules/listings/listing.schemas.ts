import { z } from "zod";

export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const text = z.string().trim();
const required = text.min(1);
const amount = z.number().nonnegative().nullable();
const fee = amount.default(null);

export const photoReference = z.strictObject({
  url: z.url({ protocol: /^https$/ }),
  publicId: required,
});

export const listingInput = z.strictObject({
  title: required,
  address: required,
  district: required,
  price: z.number().positive(),
  area: z.number().positive(),
  roomType: z.enum(["PHONG_TRO", "CAN_HO", "NHA_NGUYEN_CAN", "KY_TUC_XA"]),
  amenities: z.array(required).default([]),
  rules: z.array(required).default([]),
  images: z
    .array(photoReference)
    .min(1)
    .refine(
      (photos) => new Set(photos.map((photo) => photo.publicId)).size === photos.length,
      "Each photo can appear only once.",
    ),
  host: z
    .strictObject({
      name: required,
      phone: text.nullish().transform((value) => value || ""),
      zalo: text.nullish().transform((value) => value || ""),
    })
    .refine(({ phone, zalo }) => Boolean(phone || zalo), "Provide a phone number or Zalo."),
  location: z
    .strictObject({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) })
    .optional(),
  /** Link to the original post (UI Design 4.9). Stored as source.url. */
  sourceUrl: z.url({ protocol: /^https?$/ }).optional(),
  dimensions: text.default(""),
  pros: text.default(""),
  cons: text.default(""),
  depositMonths: z.number().nonnegative().default(0),
  fees: z.strictObject({ electricity: fee, water: fee, internet: fee, parking: fee }).prefault({}),
});

/**
 * PATCH body: any subset of ListingInput plus AVAILABLE or RENTED. REMOVED is rejected here,
 * removal goes through DELETE. Zod still fills defaults, so the route keeps only the keys sent.
 * `fees` is merged key by key, so it has no defaults here. `location: null` drops the pin.
 */
export const listingPatch = z
  .strictObject({
    ...listingInput.shape,
    sourceUrl: listingInput.shape.sourceUrl.unwrap().nullable(),
    status: z.enum(["AVAILABLE", "RENTED"]),
    fees: z
      .strictObject({ electricity: amount, water: amount, internet: amount, parking: amount })
      .partial(),
    location: listingInput.shape.location.unwrap().nullable(),
  })
  .partial();

export type ListingInput = z.input<typeof listingInput>;
export type ListingPatch = z.input<typeof listingPatch>;
export type ValidatedListingInput = z.output<typeof listingInput>;
export type ValidatedListingPatch = z.output<typeof listingPatch>;
export type PhotoReference = z.output<typeof photoReference>;
