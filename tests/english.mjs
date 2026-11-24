// There is no browser to ask for words in Node: the helpers fall back to the English messages, which are read here.
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { useMessages } from "../src/lib/i18n.js";

export const en = JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), "../src/_locales/en/messages.json"), "utf8"));
useMessages(en);
