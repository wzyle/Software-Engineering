import { Router } from "express";
import { z } from "zod";
import { bearerToken, requireAuth } from "../../common/require-auth.js";
import { parseOrThrow } from "../../common/validate.js";
import type { AuthService } from "./auth.service.js";

const email = z.string().trim().toLowerCase().pipe(z.email());
const password = z.string().min(8);
const login = z.object({ email, password: z.string().min(1) });
const registration = z
  .object({
    fullName: z.string().trim().min(1),
    email,
    password,
    passwordConfirmation: z.string(),
    role: z.enum(["ROOM_SEEKER", "LISTING_PROVIDER"]),
  })
  .refine((data) => data.password === data.passwordConfirmation, "Passwords must match");
const change = z
  .object({
    currentPassword: z.string().min(1),
    newPassword: password.regex(/[a-zA-Z]/).regex(/[0-9]/),
    passwordConfirmation: z.string(),
  })
  .refine((data) => data.currentPassword !== data.newPassword, "Choose a different password")
  .refine((data) => data.newPassword === data.passwordConfirmation, "Passwords must match");

export function createAuthRouter(auth: AuthService) {
  const router = Router();
  const guard = requireAuth(auth.resolveSession);
  router.use((_req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  });
  router.post("/register", async (req, res) => {
    res.status(201).json(await auth.register(parseOrThrow(registration, req.body)));
  });
  router.post("/login", async (req, res) => {
    const { email, password } = parseOrThrow(login, req.body);
    res.json(await auth.login(email, password));
  });
  router.post("/logout", guard, async (req, res) => {
    await auth.logout(bearerToken(req) ?? "");
    res.sendStatus(204);
  });
  router.patch("/password", guard, async (req, res) => {
    const { currentPassword, newPassword } = parseOrThrow(change, req.body);
    await auth.changePassword(res.locals.auth.userId, currentPassword, newPassword);
    res.sendStatus(204);
  });
  return router;
}
