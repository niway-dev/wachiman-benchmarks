// Usage: node enclosing.cjs <path-for-language> <line> [<line>...] < file-content
// Prints one JSON object per line: {line, start_line, end_line, function}.
// The site is the smallest function-like node that contains the line and spans at
// least MIN lines; a function longer than MAX lines is cut to WINDOW lines centred
// on the hit; with no enclosing function, a window of +-40 lines.
const ts = require(process.env.TS_PATH || "typescript");
const MIN = 8, MAX = 250, WINDOW = 120;
const [path, ...lineArgs] = process.argv.slice(2);
const text = require("fs").readFileSync(0, "utf8");
const total = text.split("\n").length;
const sf = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true,
  path.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
const lineOf = (pos) => sf.getLineAndCharacterOfPosition(pos).line + 1;
const isFn = (n) => ts.isFunctionDeclaration(n) || ts.isMethodDeclaration(n) || ts.isArrowFunction(n) ||
  ts.isFunctionExpression(n) || ts.isConstructorDeclaration(n) || ts.isGetAccessor(n) || ts.isSetAccessor(n);
function nameOf(n) {
  if (n.name && n.name.getText) return n.name.getText(sf);
  const p = n.parent;
  if (p && (ts.isVariableDeclaration(p) || ts.isPropertyAssignment(p) || ts.isPropertyDeclaration(p)) && p.name) return p.name.getText(sf);
  if (p && ts.isJsxExpression(p) && p.parent && ts.isJsxAttribute(p.parent)) return "jsx:" + p.parent.name.getText(sf);
  if (p && ts.isCallExpression(p)) return "callback of " + p.expression.getText(sf).slice(0, 40) + " L" + lineOf(p.getStart(sf));
  return "anonymous L" + lineOf(n.getStart(sf));
}
for (const arg of lineArgs) {
  const line = Number(arg);
  const pos = sf.getPositionOfLineAndCharacter(Math.min(line, total) - 1, 0);
  let best = null;
  const visit = (n) => {
    if (pos < n.getFullStart() || pos > n.getEnd()) return;
    if (isFn(n)) {
      const s = lineOf(n.getStart(sf)), e = lineOf(n.getEnd());
      if (s <= line && line <= e && e - s + 1 >= MIN) best = n; // deeper wins
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
  let out;
  if (best) {
    let s = lineOf(best.getStart(sf)), e = lineOf(best.getEnd());
    if (e - s + 1 > MAX) { s = Math.max(1, line - WINDOW / 2); e = Math.min(total, line + WINDOW / 2); }
    out = { line, start_line: s, end_line: e, function: nameOf(best) };
  } else {
    out = { line, start_line: Math.max(1, line - 40), end_line: Math.min(total, line + 40), function: "window" };
  }
  console.log(JSON.stringify(out));
}
