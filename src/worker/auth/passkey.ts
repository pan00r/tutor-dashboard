import {
  generateAuthenticationOptions, generateRegistrationOptions, verifyAuthenticationResponse, verifyRegistrationResponse,
  type AuthenticationResponseJSON, type RegistrationResponseJSON,
} from "@simplewebauthn/server";
import { and, eq, gt, isNull, lte } from "drizzle-orm";
import { Hono } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { z } from "zod";
import { challenges, passkeys, recoveryCodes, tutors } from "../db/schema";
import { type App, body, type Ctx, fail, getDb, run, type Statement } from "../http";
import { fromBase64Url, hmac, randomToken, sameHash, toBase64Url } from "./crypto";
import { currentUser, endSession, startSession } from "./session";

const FIVE_MINUTES = 300_000;
const CHALLENGE = "passkey_challenge";
type Kind = "register" | "login";

const INVALID = "Ungültige Eingabe.";
const input = <T extends z.ZodRawShape>(shape: T) => z.object(shape, INVALID);
const setupCode = z.string(INVALID).max(200).optional();
/** Only the outline is checked here. The WebAuthn library verifies the rest. */
const credential = <T>() => z.custom<T>((v) => typeof v === "object" && v !== null && "id" in v && typeof v.id === "string", INVALID);

const registerOptions = input({ setupCode });
const registerResponse = input({ setupCode, response: credential<RegistrationResponseJSON>() });
const loginResponse = input({ response: credential<AuthenticationResponseJSON>() });
const recovery = input({ code: z.string(INVALID).max(100) });

const site = (c: Ctx) => {
  const url = new URL(c.req.url);
  return { origin: url.origin, rpID: url.hostname };
};

async function saveChallenge(c: Ctx, kind: Kind, challenge: string) {
  const db = getDb(c.env);
  const id = randomToken();
  await db.batch([
    db.delete(challenges).where(lte(challenges.expiresAt, Date.now())),
    db.insert(challenges).values({ id, challenge, kind, expiresAt: Date.now() + FIVE_MINUTES }),
  ]);
  setCookie(c, CHALLENGE, id, {
    httpOnly: true, sameSite: "Strict", path: "/api/auth", maxAge: 300, secure: new URL(c.req.url).protocol === "https:",
  });
}

/** Challenges are single use: reading one deletes it. */
async function takeChallenge(c: Ctx, kind: Kind) {
  const id = getCookie(c, CHALLENGE);
  deleteCookie(c, CHALLENGE, { path: "/api/auth" });
  const row = id && (await getDb(c.env).delete(challenges)
    .where(and(eq(challenges.id, id), eq(challenges.kind, kind), gt(challenges.expiresAt, Date.now()))).returning().get());
  if (!row) throw fail(400, "Das hat zu lange gedauert. Bitte versuch es noch einmal.");
  return row.challenge;
}

const hasPasskey = async (c: Ctx) => Boolean(await getDb(c.env).select({ id: passkeys.id }).from(passkeys).limit(1).get());

/** The first passkey needs the setup code; later ones need a signed-in tutor. */
async function mayRegister(c: Ctx, setupCode: string | undefined) {
  if (await hasPasskey(c)) {
    if (!(await currentUser(c, "tutor"))) throw fail(403, "Melde dich zuerst an, um einen weiteren Passkey anzulegen.");
    return;
  }
  const secret = c.env.HMAC_SECRET;
  const ok = c.env.SETUP_CODE && setupCode !== undefined
    && sameHash(await hmac(secret, "setup", setupCode.trim()), await hmac(secret, "setup", c.env.SETUP_CODE));
  if (!ok) throw fail(403, "Der Einrichtungscode stimmt nicht.");
}

const normalizeCode = (code: string) => code.toLowerCase().replace(/[^a-z0-9]/g, "");
/** 20 hex digits in groups of five. */
const recoveryCode = () =>
  [...crypto.getRandomValues(new Uint8Array(10))].map((b) => b.toString(16).padStart(2, "0")).join("").replace(/(.{5})(?=.)/g, "$1-");

export const auth = new Hono<App>()
  .get("/status", async (c) => c.json({ signedIn: Boolean(await currentUser(c, "tutor")), configured: await hasPasskey(c) }))

  .post("/register/options", async (c) => {
    const { setupCode } = await body(c, registerOptions);
    await mayRegister(c, setupCode);
    const existing = await getDb(c.env).select().from(passkeys);
    const options = await generateRegistrationOptions({
      rpName: "Nachhilfe", rpID: site(c).rpID, userName: "Nachhilfe",
      excludeCredentials: existing.map((p) => ({ id: p.id, transports: p.transports ?? undefined })),
      authenticatorSelection: { residentKey: "required", userVerification: "required" },
    });
    await saveChallenge(c, "register", options.challenge);
    return c.json(options);
  })

  .post("/register/verify", async (c) => {
    const { setupCode, response } = await body(c, registerResponse);
    await mayRegister(c, setupCode);
    const { origin, rpID } = site(c);
    const result = await verifyRegistrationResponse({
      response, expectedChallenge: await takeChallenge(c, "register"), expectedOrigin: origin, expectedRPID: rpID, requireUserVerification: true,
    }).catch(() => null);
    if (!result?.verified) throw fail(400, "Der Passkey konnte nicht geprüft werden.");

    const db = getDb(c.env);
    const { credential: verified } = result.registrationInfo;
    const first = !(await hasPasskey(c));
    const existing = (await currentUser(c, "tutor")) ?? (await db.select().from(tutors).limit(1).get())?.id;
    const tutorId = existing ?? crypto.randomUUID();
    const codes = first ? Array.from({ length: 8 }, recoveryCode) : [];
    const hashed = await Promise.all(codes.map(async (code) => ({
      codeHash: await hmac(c.env.HMAC_SECRET, "recovery", normalizeCode(code)), tutorId,
    })));

    // One transaction: an account can never end up with a passkey but no recovery codes.
    const statements: Statement[] = [];
    if (!existing) statements.push(db.insert(tutors).values({ id: tutorId }));
    statements.push(db.insert(passkeys).values({
      id: verified.id, tutorId, publicKey: toBase64Url(verified.publicKey), counter: verified.counter, transports: verified.transports ?? null,
    }));
    if (hashed.length) statements.push(db.insert(recoveryCodes).values(hashed));
    await run(db, statements);
    await startSession(c, "tutor", tutorId);
    return c.json({ recoveryCodes: codes });
  })

  .post("/login/options", async (c) => {
    const options = await generateAuthenticationOptions({ rpID: site(c).rpID, userVerification: "required" });
    await saveChallenge(c, "login", options.challenge);
    return c.json(options);
  })

  .post("/login/verify", async (c) => {
    const { response } = await body(c, loginResponse);
    const db = getDb(c.env);
    const challenge = await takeChallenge(c, "login");
    const passkey = await db.select().from(passkeys).where(eq(passkeys.id, response.id)).get();
    if (!passkey) throw fail(401, "Dieser Passkey ist hier nicht bekannt.");
    const { origin, rpID } = site(c);
    const result = await verifyAuthenticationResponse({
      response, expectedChallenge: challenge, expectedOrigin: origin, expectedRPID: rpID, requireUserVerification: true,
      credential: { id: passkey.id, publicKey: fromBase64Url(passkey.publicKey), counter: passkey.counter, transports: passkey.transports ?? undefined },
    }).catch(() => null);
    if (!result?.verified) throw fail(401, "Die Anmeldung hat nicht geklappt.");
    await db.update(passkeys).set({ counter: result.authenticationInfo.newCounter }).where(eq(passkeys.id, passkey.id));
    await startSession(c, "tutor", passkey.tutorId);
    return c.json({ ok: true });
  })

  .post("/recovery", async (c) => {
    const { code } = await body(c, recovery);
    const codeHash = await hmac(c.env.HMAC_SECRET, "recovery", normalizeCode(code));
    const used = await getDb(c.env).update(recoveryCodes).set({ usedAt: Date.now() })
      .where(and(eq(recoveryCodes.codeHash, codeHash), isNull(recoveryCodes.usedAt))).returning().get();
    if (!used) throw fail(401, "Dieser Code ist ungültig oder schon benutzt.");
    await startSession(c, "tutor", used.tutorId);
    return c.json({ ok: true });
  })

  .post("/logout", async (c) => {
    await endSession(c, "tutor");
    return c.json({ ok: true });
  });
