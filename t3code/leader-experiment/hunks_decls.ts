// v5: list declarations (name, start, end line) of TS/JS files at head, for {{HUNKS}} enclosing names.
// Usage: bun hunks_decls.ts <probe-dir> <file>...   -> JSON {file: [{name,start,end}]}
// Declaration rules copied from callers.ts (declOf/qualified), parse only, no language service.
import { createRequire } from "node:module";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

const [probeArg, ...files] = process.argv.slice(2);
const probe = path.resolve(probeArg!);
const toolsDir = path.join(process.env.HOME!, ".cache/wachiman-bench-tmp/tools");
function loadTs(): any {
  const cands: string[] = [probe];
  const store = path.join(probe, "node_modules/.bun");
  if (existsSync(store))
    for (const d of readdirSync(store).filter((d) => d.startsWith("typescript@")).sort().reverse()) cands.push(path.join(store, d, "node_modules"));
  cands.push(toolsDir);
  for (const c of cands) {
    try { const ts = createRequire(path.join(c, "x.js"))("typescript"); if (typeof ts.createSourceFile === "function") return ts; } catch {}
  }
  throw new Error("no usable typescript");
}
const ts = loadTs();
const isFn = (n: any) => ts.isArrowFunction(n) || ts.isFunctionExpression(n);
function declOf(node: any, sf: any): { name: string } | null {
  if ((ts.isFunctionDeclaration(node) || ts.isClassDeclaration(node) || ts.isMethodDeclaration(node)) && node.name) {
    let name = node.name.getText(sf);
    if (ts.isMethodDeclaration(node) && ts.isClassLike(node.parent) && node.parent.name) name = `${node.parent.name.text}.${name}`;
    return { name };
  }
  if (ts.isConstructorDeclaration(node)) return { name: `${node.parent.name?.getText(sf) ?? "class"}.constructor` };
  if ((ts.isGetAccessor(node) || ts.isSetAccessor(node)) && node.name) {
    const n = node.name.getText(sf);
    return { name: ts.isClassLike(node.parent) && node.parent.name ? `${node.parent.name.text}.${n}` : n };
  }
  if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer) {
    let top = true;
    for (let p = node.parent; p; p = p.parent) if (isFn(p) || ts.isFunctionDeclaration(p) || ts.isMethodDeclaration(p)) { top = false; break; }
    if (isFn(node.initializer) || top) return { name: node.name.text };
  }
  if ((ts.isPropertyDeclaration(node) || ts.isPropertyAssignment(node)) && node.initializer && isFn(node.initializer) && node.name) {
    const n = node.name.getText(sf);
    return { name: ts.isPropertyDeclaration(node) && ts.isClassLike(node.parent) && node.parent.name ? `${node.parent.name.text}.${n}` : n };
  }
  if (ts.isInterfaceDeclaration(node) || ts.isTypeAliasDeclaration(node) || ts.isEnumDeclaration(node)) return { name: node.name.text };
  return null;
}
const out: Record<string, any[]> = {};
for (const f of files) {
  const abs = path.join(probe, f);
  if (!existsSync(abs)) { out[f] = []; continue; }
  const sf = ts.createSourceFile(abs, readFileSync(abs, "utf8"), ts.ScriptTarget.Latest, true);
  const list: any[] = [];
  const visit = (node: any) => {
    const d = declOf(node, sf);
    if (d) list.push({ name: d.name, start: sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1, end: sf.getLineAndCharacterOfPosition(node.getEnd()).line + 1 });
    ts.forEachChild(node, visit);
  };
  visit(sf);
  out[f] = list;
}
console.log(JSON.stringify(out));
