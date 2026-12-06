// Callers precompute: for declarations touched by a diff, list their references at head.
// Usage: bun callers.ts <probe-dir> <diff-file> [--tools-ts <dir with node_modules/typescript>]
// Generic by construction: no case-specific rules.
import { createRequire } from "node:module";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

const [probeArg, diffArg] = process.argv.slice(2);
if (!probeArg || !diffArg) throw new Error("usage: callers.ts <probe> <diff>");
const probe = path.resolve(probeArg);
const toolsDir = process.argv.includes("--tools-ts")
  ? path.resolve(process.argv[process.argv.indexOf("--tools-ts") + 1]!)
  : path.join(process.env.HOME!, ".cache/wachiman-bench-tmp/tools");

function loadTs(): any {
  const cands: string[] = [probe];
  const store = path.join(probe, "node_modules/.bun");
  if (existsSync(store)) {
    for (const d of readdirSync(store).filter((d) => d.startsWith("typescript@")).sort().reverse())
      cands.push(path.join(store, d, "node_modules"));
  }
  cands.push(toolsDir);
  for (const c of cands) {
    try {
      const req = createRequire(path.join(c, "x.js"));
      const ts = req("typescript");
      if (typeof ts.createLanguageService === "function") {
        console.error(`typescript ${ts.version} from ${c}`);
        return ts;
      }
    } catch {}
  }
  throw new Error("no usable typescript");
}
const ts = loadTs();

// ---- diff parsing: head-side added lines and head position of removed lines ----
type Changed = { file: string; added: Set<number>; removedAt: Set<number> };
function parseDiff(text: string): Changed[] {
  const out: Changed[] = [];
  let cur: Changed | null = null;
  let n = 0;
  let inHunk = false;
  for (const line of text.split("\n")) {
    if (line.startsWith("diff --git ")) { cur = null; inHunk = false; continue; }
    if (!inHunk && line.startsWith("+++ ")) {
      const p = line.slice(4).trim();
      if (p === "/dev/null") { cur = null; continue; }
      cur = { file: p.replace(/^b\//, ""), added: new Set(), removedAt: new Set() };
      out.push(cur);
      continue;
    }
    const m = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@/.exec(line);
    if (m) { n = Number(m[1]); inHunk = true; continue; }
    if (!cur || !inHunk) continue;
    if (line.startsWith("+")) { cur.added.add(n++); }
    else if (line.startsWith("-")) { cur.removedAt.add(n); }
    else if (line.startsWith("\\")) {}
    else n++;
  }
  return out.filter((c) => /\.(ts|tsx|mts|cts|js|jsx|mjs|cjs)$/.test(c.file));
}

// ---- declarations ----
type Decl = { name: string; node: any; nameNode: any; sf: any };
const isFn = (n: any) => ts.isArrowFunction(n) || ts.isFunctionExpression(n);
function declOf(node: any, sf: any): Decl | null {
  if ((ts.isFunctionDeclaration(node) || ts.isClassDeclaration(node) || ts.isMethodDeclaration(node)) && node.name)
    return { name: node.name.getText(sf), node, nameNode: node.name, sf };
  if (ts.isConstructorDeclaration(node)) {
    const cls = node.parent;
    return { name: `${cls.name?.getText(sf) ?? "class"}.constructor`, node, nameNode: node.getChildren(sf)[0], sf };
  }
  if ((ts.isGetAccessor(node) || ts.isSetAccessor(node)) && node.name)
    return { name: node.name.getText(sf), node, nameNode: node.name, sf };
  if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer) {
    // arrow/function consts anywhere; other initializers only at module level
    let top = true;
    for (let p = node.parent; p; p = p.parent) if (isFn(p) || ts.isFunctionDeclaration(p) || ts.isMethodDeclaration(p)) { top = false; break; }
    if (isFn(node.initializer) || top) return { name: node.name.text, node, nameNode: node.name, sf };
  }
  if ((ts.isPropertyDeclaration(node) || ts.isPropertyAssignment(node)) && node.initializer && isFn(node.initializer) && node.name)
    return { name: node.name.getText(sf), node, nameNode: node.name, sf };
  return null;
}
const lineOf = (sf: any, pos: number) => sf.getLineAndCharacterOfPosition(pos).line + 1;
function qualified(d: Decl): string {
  if (ts.isMethodDeclaration(d.node) || ts.isPropertyDeclaration(d.node) || ts.isGetAccessor(d.node) || ts.isSetAccessor(d.node)) {
    const cls = d.node.parent;
    if (ts.isClassLike(cls) && cls.name) return `${cls.name.text}.${d.name}`;
  }
  return d.name;
}
/** innermost declaration containing a head line */
function innermost(sf: any, line: number): Decl | null {
  let best: Decl | null = null;
  const visit = (node: any) => {
    const s = lineOf(sf, node.getStart(sf)), e = lineOf(sf, node.getEnd());
    if (line < s || line > e) return;
    const d = declOf(node, sf);
    if (d) best = d;
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return best;
}
function inImport(sf: any, pos: number): boolean {
  return sf.statements.some((st: any) => ts.isImportDeclaration(st) && pos >= st.getStart(sf) && pos < st.getEnd());
}
function enclosingName(sf: any, pos: number): string {
  let best = "<module>";
  const visit = (node: any) => {
    if (pos < node.getStart(sf) || pos >= node.getEnd()) return;
    const d = declOf(node, sf);
    if (d) best = qualified(d);
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return best;
}

// ---- language services, one per tsconfig ----
const services = new Map<string, { svc: any; files: Set<string>; versions: Map<string, number> } | null>();
function nearestTsconfig(file: string): string | null {
  let dir = path.dirname(file);
  while (dir.startsWith(probe)) {
    const c = path.join(dir, "tsconfig.json");
    if (existsSync(c)) return c;
    if (dir === probe) break;
    dir = path.dirname(dir);
  }
  return null;
}
function serviceFor(tsconfig: string, extraFile: string) {
  if (services.has(tsconfig)) return services.get(tsconfig)!;
  const cfg = ts.getParsedCommandLineOfConfigFile(tsconfig, {}, { ...ts.sys, onUnRecoverableConfigFileDiagnostic: () => {} });
  if (!cfg) { services.set(tsconfig, null); return null; }
  const files = new Set<string>(cfg.fileNames);
  files.add(extraFile);
  const host = {
    getScriptFileNames: () => [...files],
    getScriptVersion: () => "1",
    getScriptSnapshot: (f: string) => (ts.sys.fileExists(f) ? ts.ScriptSnapshot.fromString(ts.sys.readFile(f)!) : undefined),
    getCurrentDirectory: () => path.dirname(tsconfig),
    getCompilationSettings: () => ({ ...cfg.options, noEmit: true }),
    getDefaultLibFileName: (o: any) => ts.getDefaultLibFilePath(o),
    fileExists: ts.sys.fileExists, readFile: ts.sys.readFile, readDirectory: ts.sys.readDirectory,
    directoryExists: ts.sys.directoryExists, getDirectories: ts.sys.getDirectories, realpath: ts.sys.realpath,
  };
  const s = { svc: ts.createLanguageService(host, ts.createDocumentRegistry()), files, versions: new Map() };
  services.set(tsconfig, s);
  return s;
}

const PER_SYMBOL = 25, TOTAL_LINES = 250;
const rel = (f: string) => path.relative(probe, f);
const diff = readFileSync(path.resolve(diffArg), "utf8");
const lines: string[] = [];
let cutRefs = 0, cutSymbols = 0, noService = 0;
const seen = new Set<string>();

for (const ch of parseDiff(diff)) {
  const abs = path.join(probe, ch.file);
  if (!existsSync(abs)) continue; // deleted at head
  const tsconfig = nearestTsconfig(abs);
  const text = readFileSync(abs, "utf8");
  const sf = ts.createSourceFile(abs, text, ts.ScriptTarget.Latest, true);
  const decls = new Map<string, Decl>();
  for (const l of new Set([...ch.added, ...ch.removedAt])) {
    const d = innermost(sf, Math.min(Math.max(l, 1), sf.getLineStarts().length));
    if (d) decls.set(`${d.nameNode.getStart(sf)}`, d);
  }
  for (const d of [...decls.values()].sort((a, b) => a.nameNode.pos - b.nameNode.pos)) {
    const label = `${qualified(d)} (${ch.file}:${lineOf(sf, d.nameNode.getStart(sf))})`;
    if (seen.has(label)) continue;
    seen.add(label);
    const s = tsconfig ? serviceFor(tsconfig, abs) : null;
    if (!s) { noService++; lines.push(`${label}`, "  (no tsconfig/service: references unavailable)"); continue; }
    let refs: { file: string; pos: number }[] = [];
    try {
      const rs = s.svc.findReferences(abs, d.nameNode.getStart(sf)) ?? [];
      for (const r of rs) for (const ref of r.references) {
        if (ref.isDefinition) continue;
        const f = ref.fileName;
        if (f === abs && ref.textSpan.start === d.nameNode.getStart(sf)) continue;
        if (f.includes("/node_modules/")) continue;
        refs.push({ file: f, pos: ref.textSpan.start });
      }
    } catch (e: any) { lines.push(label, `  (findReferences failed: ${String(e?.message ?? e).slice(0, 80)})`); continue; }
    const uniq = new Map(refs.map((r) => [`${r.file}:${r.pos}`, r]));
    refs = [...uniq.values()].sort((a, b) => a.file.localeCompare(b.file) || a.pos - b.pos);
    lines.push(label);
    refs = refs.filter((r) => { const rsf = s.svc.getProgram()?.getSourceFile(r.file); return rsf && !inImport(rsf, r.pos); });
    if (!refs.length) lines.push("  (no references found outside import lines)");
    const shown = refs.slice(0, PER_SYMBOL);
    for (const r of shown) {
      const rsf = s.svc.getProgram()?.getSourceFile(r.file);
      if (!rsf) continue;
      lines.push(`  ← ${rel(r.file)}:${lineOf(rsf, r.pos)} in ${enclosingName(rsf, r.pos)}`);
    }
    if (refs.length > shown.length) { lines.push(`  … ${refs.length - shown.length} more references cut (cap ${PER_SYMBOL} per symbol)`); cutRefs += refs.length - shown.length; }
  }
}
let out = lines;
if (out.length > TOTAL_LINES) {
  const dropped = out.length - TOTAL_LINES;
  out = [...out.slice(0, TOTAL_LINES), `… ${dropped} more lines cut (cap ${TOTAL_LINES} lines total)`];
}
if (!out.length) out = ["(no declarations at head overlap the changed lines, or none are TypeScript/JavaScript)"];
console.log(out.join("\n"));
