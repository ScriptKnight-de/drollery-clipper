import test from "node:test";
import assert from "node:assert/strict";
import { createPublicKey, generateKeyPairSync, verify } from "node:crypto";
import { readFileSync, existsSync, statSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { packCrx, extensionId, crxIdBytes, loadOrMakeKey } from "../scripts/crx.mjs";

// a small reader for the protobuf the header is made of (length-delimited fields only)
function fields(buf) {
  const out = [];
  let i = 0;
  const varint = () => { let n = 0, shift = 0, b; do { b = buf[i++]; n += (b & 0x7f) * 2 ** shift; shift += 7; } while (b & 0x80); return n; };
  while (i < buf.length) { const tag = varint(), len = varint(); out.push({ number: tag / 8 | 0, wire: tag & 7, bytes: buf.subarray(i, i + len) }); i += len; }
  return out;
}

const zip = readFileSync(new URL("./english.mjs", import.meta.url));          // any bytes will do: a .crx wraps the zip without looking inside
const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const pem = privateKey.export({ type: "pkcs8", format: "pem" });

test("a .crx has the Chrome header, a valid signature of its own zip and the id of the key", () => {
  const { crx, id } = packCrx(zip, pem);
  assert.equal(crx.subarray(0, 4).toString(), "Cr24");
  assert.equal(crx.readUInt32LE(4), 3);
  const headerLength = crx.readUInt32LE(8);
  const header = crx.subarray(12, 12 + headerLength);
  assert.deepEqual(crx.subarray(12 + headerLength), zip);                                   // the zip follows the header untouched

  const [proofField, signedDataField] = fields(header);
  assert.equal(proofField.number, 2); assert.equal(signedDataField.number, 10000);
  const [publicKey, signature] = fields(proofField.bytes);
  assert.equal(publicKey.number, 1); assert.equal(signature.number, 2);
  const signedHeader = signedDataField.bytes;
  const lengthPrefix = Buffer.alloc(4); lengthPrefix.writeUInt32LE(signedHeader.length);
  const signed = Buffer.concat([Buffer.from("CRX3 SignedData\0"), lengthPrefix, signedHeader, zip]);
  assert.ok(verify("sha256", signed, createPublicKey({ key: publicKey.bytes, format: "der", type: "spki" }), signature.bytes), "the signature does not check out");

  const [crxId] = fields(signedHeader);
  assert.deepEqual(crxId.bytes, crxIdBytes(publicKey.bytes));
  assert.equal(id, extensionId(publicKey.bytes)); assert.match(id, /^[a-p]{32}$/);
});

test("a changed zip no longer matches the signature", () => {
  const { crx } = packCrx(zip, pem);
  crx[crx.length - 1] ^= 1;
  const header = crx.subarray(12, 12 + crx.readUInt32LE(8));
  const [proof, signedData] = fields(header);
  const [publicKey, signature] = fields(proof.bytes);
  const lengthPrefix = Buffer.alloc(4); lengthPrefix.writeUInt32LE(signedData.bytes.length);
  const signed = Buffer.concat([Buffer.from("CRX3 SignedData\0"), lengthPrefix, signedData.bytes, crx.subarray(12 + crx.readUInt32LE(8))]);
  assert.ok(!verify("sha256", signed, createPublicKey({ key: publicKey.bytes, format: "der", type: "spki" }), signature.bytes));
});

test("the same key always gives the same extension id, and a new key is made once and kept private", () => {
  assert.equal(packCrx(zip, pem).id, packCrx(Buffer.from("other"), pem).id);
  const path = join(tmpdir(), `clipper-key-test-${process.pid}.pem`);
  rmSync(path, { force: true });
  const first = loadOrMakeKey(path);
  assert.ok(existsSync(path)); assert.equal(statSync(path).mode & 0o077, 0);                // only the owner can read it
  assert.equal(loadOrMakeKey(path), first);
  rmSync(path);
});
