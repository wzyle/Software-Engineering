import { Router, type RequestHandler } from "express";
import multer from "multer";
import { AppError } from "../../common/errors.js";
import { parseOrThrow } from "../../common/validate.js";
import { isListingPhoto } from "./listing-photos.js";
import { z } from "zod";
import { listingInput, listingPatch, MAX_PHOTO_BYTES } from "./listing.schemas.js";
import type { ListingService } from "./listing.service.js";

// Allow the exact contract limit regardless of the parser's inclusive/exclusive boundary.
const singlePhoto = multer({
  limits: { files: 1, fields: 0, fileSize: MAX_PHOTO_BYTES + 1 },
}).single("file");

const parsePhoto: RequestHandler = (request, response, next) => {
  singlePhoto(request, response, (error: unknown) => {
    if (error instanceof multer.MulterError && error.code === "LIMIT_FILE_SIZE") {
      next(new AppError(413, "UPLOAD_TOO_LARGE", "Images must be 5 MiB or smaller."));
      return;
    }
    if (error) {
      next(AppError.validation("Send one multipart file in the file field."));
      return;
    }
    next();
  });
};

const roomParams = z.object({ roomId: z.string().min(1).max(100) });

export function createListingRouter(listings: ListingService, provider: RequestHandler): Router {
  const router = Router();
  router.post("/listings", provider, async (request, response) => {
    const input = parseOrThrow(listingInput, request.body);
    const room = await listings.create(input, response.locals.auth.userId);
    response.status(201).json({ room });
  });
  router.get("/me/listings/:roomId", provider, async (request, response) => {
    const { roomId } = parseOrThrow(roomParams, request.params);
    response.json(await listings.getOwn(roomId, response.locals.auth.userId));
  });
  router.patch("/listings/:roomId", provider, async (request, response) => {
    const { roomId } = parseOrThrow(roomParams, request.params);
    const parsed = parseOrThrow(listingPatch, request.body);
    // Keep only the keys the client sent so omitted fields stay as they are.
    const sent = new Set(Object.keys(request.body as object));
    if (sent.size === 0) throw AppError.validation("Send at least one field to change.");
    const changes = Object.fromEntries(Object.entries(parsed).filter(([key]) => sent.has(key)));
    const room = await listings.update(roomId, response.locals.auth.userId, changes);
    response.json({ room });
  });
  router.post("/uploads", provider, parsePhoto, async (request, response) => {
    const file = request.file;
    if (!file) throw AppError.validation("Send one multipart file in the file field.");
    if (file.size > MAX_PHOTO_BYTES) {
      throw new AppError(413, "UPLOAD_TOO_LARGE", "Images must be 5 MiB or smaller.");
    }
    if (!isListingPhoto(file.buffer, file.mimetype)) {
      throw new AppError(415, "UNSUPPORTED_MEDIA_TYPE", "Send a valid JPEG, PNG or WebP image.");
    }
    const photo = await listings.upload(response.locals.auth.userId, file.buffer, file.mimetype);
    response.status(201).json(photo);
  });
  return router;
}
