import { randomBytes, scrypt as _scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import type { PasswordHasher } from "../application/ports.js";

const scrypt = promisify(_scrypt) as (p: string, s: Buffer, n: number) => Promise<Buffer>;

export const scryptHasher: PasswordHasher = {
  async hash(password) {
    const salt = randomBytes(16);
    return `${salt.toString("hex")}:${(await scrypt(password, salt, 64)).toString("hex")}`;
  },
  async verify(password, stored) {
    const [salt, hash] = stored.split(":");
    if (!salt || !hash) return false;
    const expected = Buffer.from(hash, "hex");
    return timingSafeEqual(expected, await scrypt(password, Buffer.from(salt, "hex"), expected.length));
  },
};
