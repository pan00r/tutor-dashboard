// Creates .dev.vars with random local secrets on first run.
import { randomBytes } from "node:crypto";
import { existsSync, writeFileSync } from "node:fs";

if (!existsSync(".dev.vars")) {
  const setup = randomBytes(12).toString("hex");
  writeFileSync(".dev.vars", `HMAC_SECRET=${randomBytes(32).toString("hex")}\nSETUP_CODE=${setup}\n`, { mode: 0o600 });
  console.log(`\n  Einrichtungscode für deinen ersten Passkey: ${setup}\n  (steht auch in .dev.vars)\n`);
}
