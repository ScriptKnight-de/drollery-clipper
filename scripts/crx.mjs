// Packs a zip of an extension into a Chrome .crx (format 3) signed with your own key, with nothing but Node.
// A .crx is: "Cr24", the version 3, the length of a header, the header (a protobuf: the public key, the signature of the zip and
// the extension's id), and then the zip itself. The same key always gives the same extension id, so keep the key (it is made once
// and lives outside the project, see keyPath()).
import { createHash, createPrivateKey, createPublicKey, generateKeyPairSync, sign } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";

/** Where the signing key lives: CLIPPER_CRX_KEY, or a folder in your home directory (never in the repository). */
export function keyPath() {
  return process.env.CLIPPER_CRX_KEY || join(homedir(), ".chrome-extension-keys", "drollery-clipper", "key.pem");
}

/** The private key at keyPath(); made (RSA 2048, readable by you only) when there is none yet. */
export function loadOrMakeKey(path = keyPath()) {
  if (!existsSync(path)) {
    mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
    const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
    writeFileSync(path, privateKey.export({ type: "pkcs8", format: "pem" }), { mode: 0o600 });
  }
  return readFileSync(path, "utf8");
}

const varint = (n) => { const out = []; while (n > 0x7f) { out.push((n & 0x7f) | 0x80); n = Math.floor(n / 128); } out.push(n); return Buffer.from(out); };
const field = (number, bytes) => Buffer.concat([varint(number * 8 + 2), varint(bytes.length), bytes]);       // wire type 2: length-delimited
const u32 = (n) => { const b = Buffer.alloc(4); b.writeUInt32LE(n); return b; };

/** The 16 bytes that identify the extension: the start of the SHA-256 of its public key. */
export function crxIdBytes(publicKeyDer) { return createHash("sha256").update(publicKeyDer).digest().subarray(0, 16); }

/** The id as the browser shows it (32 letters a to p). */
export function extensionId(publicKeyDer) { return [...crxIdBytes(publicKeyDer)].map((b) => String.fromCharCode(97 + (b >> 4)) + String.fromCharCode(97 + (b & 15))).join(""); }

export function packCrx(zip, privateKeyPem) {
  const privateKey = createPrivateKey(privateKeyPem);
  const publicDer = createPublicKey(privateKey).export({ type: "spki", format: "der" });
  const signedHeader = field(1, crxIdBytes(publicDer));                                    // SignedData { crx_id }
  const signedPayload = Buffer.concat([Buffer.from("CRX3 SignedData\0"), u32(signedHeader.length), signedHeader, zip]);
  const signature = sign("sha256", signedPayload, privateKey);                              // RSA PKCS#1 v1.5 with SHA-256
  const proof = Buffer.concat([field(1, publicDer), field(2, signature)]);                  // AsymmetricKeyProof { public_key, signature }
  const header = Buffer.concat([field(2, proof), field(10000, signedHeader)]);              // CrxFileHeader { sha256_with_rsa, signed_header_data }
  return { crx: Buffer.concat([Buffer.from("Cr24"), u32(3), u32(header.length), header, zip]), id: extensionId(publicDer) };
}
