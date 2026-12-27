import { z } from "zod";
import { ExternalServiceError, fetchJson, type FetchFn } from "../../common/http.js";
import type { PhotoReference } from "./listing.schemas.js";

export interface CloudinaryConfig {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
}

export interface ListingPhotos {
  upload(data: Buffer, mime: string): Promise<PhotoReference>;
}

const cloudinaryImage = z.object({
  public_id: z.string().min(1),
  secure_url: z.url({ protocol: /^https$/ }),
});

export function isListingPhoto(data: Buffer, mime: string): boolean {
  switch (mime) {
    case "image/jpeg":
      return data.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]));
    case "image/png":
      return data.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    case "image/webp":
      return data.toString("ascii", 0, 4) === "RIFF" && data.toString("ascii", 8, 12) === "WEBP";
    default:
      return false;
  }
}

export class CloudinaryListingPhotos implements ListingPhotos {
  constructor(
    private readonly config: CloudinaryConfig,
    private readonly fetchFn: FetchFn = fetch,
  ) {}

  async upload(file: Buffer, mime: string): Promise<PhotoReference> {
    const { cloudName, apiKey, apiSecret } = this.config;
    const data = new FormData();
    data.set("file", new Blob([new Uint8Array(file)], { type: mime }));
    data.set("allowed_formats", "jpg,png,webp");
    const url = `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`;
    const result = cloudinaryImage.safeParse(
      await fetchJson(
        "cloudinary",
        this.fetchFn,
        url,
        {
          method: "POST",
          headers: {
            Authorization: `Basic ${Buffer.from(`${apiKey}:${apiSecret}`).toString("base64")}`,
          },
          body: data,
          redirect: "error",
        },
        20_000,
      ),
    );
    if (!result.success) throw new ExternalServiceError("cloudinary", "unexpected upload response");
    return { publicId: result.data.public_id, url: result.data.secure_url };
  }
}
