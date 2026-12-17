import { createHash, randomBytes } from "node:crypto";
import { AppError } from "../../common/errors.js";
import type { ResolveSession } from "../../common/require-auth.js";
import type {
  Account,
  AccountRepository,
} from "../../infrastructure/repositories/account.repository.js";
import { hashPassword, matchesPassword } from "./password.js";

export interface Session {
  accessToken: string;
  expiresAt: string;
  user: Pick<Account, "fullName" | "email" | "role"> & { id: string };
}

const SESSION_MS = 24 * 60 * 60 * 1000;
const tokenHash = (token: string) => createHash("sha256").update(token).digest("hex");

export class AuthService {
  constructor(
    private accounts: AccountRepository,
    private newId: () => string,
    private now: () => Date,
  ) {}

  private async issue(user: Account): Promise<Session> {
    const accessToken = randomBytes(32).toString("base64url");
    const expiresAt = new Date(this.now().getTime() + SESSION_MS);
    const { _id: id, fullName, email, role, version } = user;
    await this.accounts.addSession({
      userId: id,
      version,
      tokenHash: tokenHash(accessToken),
      expiresAt,
      revokedAt: null,
    });
    return { accessToken, expiresAt: expiresAt.toISOString(), user: { id, fullName, email, role } };
  }

  async register(input: Pick<Account, "fullName" | "email" | "role"> & { password: string }) {
    const { fullName, email, role, password } = input;
    const user: Account = {
      _id: this.newId(),
      fullName,
      email,
      role,
      version: 0,
      passwordHash: await hashPassword(password),
      createdAt: this.now(),
    };
    if (!(await this.accounts.create(user)))
      throw new AppError(409, "EMAIL_IN_USE", "Email already in use");
    return this.issue(user);
  }

  async login(email: string, password: string) {
    const user = await this.accounts.byEmail(email);
    if (!(await matchesPassword(password, user?.passwordHash)) || !user)
      throw new AppError(401, "INVALID_CREDENTIALS", "Invalid email or password");
    return this.issue(user);
  }

  resolveSession: ResolveSession = async (token) => {
    const session = await this.accounts.session(tokenHash(token));
    if (!session || session.revokedAt || session.expiresAt <= this.now()) return null;
    const user = await this.accounts.byId(session.userId);
    if (!user || user.version !== session.version) return null;
    return { userId: user._id, role: user.role };
  };

  logout(token: string) {
    return this.accounts.revoke(tokenHash(token), this.now());
  }

  async changePassword(userId: string, current: string, next: string) {
    const user = await this.accounts.byId(userId);
    if (!user || !(await matchesPassword(current, user.passwordHash)))
      throw AppError.validation("Incorrect current password");
    if (!(await this.accounts.changePassword(user, await hashPassword(next), this.now())))
      throw new AppError(401, "UNAUTHENTICATED", "Session expired");
  }
}
