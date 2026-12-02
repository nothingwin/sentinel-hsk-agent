// Compile all contracts with solc-js -> build/<Name>.json { abi, bytecode }
import { readFileSync, writeFileSync, mkdirSync } from "fs";
import path from "path";
import { fileURLToPath } from "url";
import solc from "solc";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const NAMES = ["AgentVault", "MockToken", "MockDEX"];

const sources = {};
for (const n of NAMES) {
  sources[`${n}.sol`] = { content: readFileSync(path.join(ROOT, "contracts", `${n}.sol`), "utf8") };
}

const input = {
  language: "Solidity",
  sources,
  settings: {
    optimizer: { enabled: true, runs: 200 },
    outputSelection: { "*": { "*": ["abi", "evm.bytecode.object"] } },
  },
};

const out = JSON.parse(solc.compile(JSON.stringify(input)));
const errors = (out.errors || []).filter((e) => e.severity === "error");
if (errors.length) {
  for (const e of errors) console.error(e.formattedMessage);
  process.exit(1);
}
for (const e of out.errors || []) if (e.severity === "warning") console.warn("[warn]", e.message);

mkdirSync(path.join(ROOT, "build"), { recursive: true });
for (const n of NAMES) {
  const c = out.contracts[`${n}.sol`][n];
  writeFileSync(
    path.join(ROOT, "build", `${n}.json`),
    JSON.stringify({ abi: c.abi, bytecode: "0x" + c.evm.bytecode.object }, null, 2)
  );
  console.log(`compiled ${n}: bytecode ${(c.evm.bytecode.object.length / 2)} bytes`);
}
console.log("solc version:", solc.version());
