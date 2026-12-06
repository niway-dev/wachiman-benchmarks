// Prints the top-level func, method and type declarations of Go files as JSON lines (one object per file).
// Usage: go run decls.go <file.go>...   Generic helper for callers_go.py; no case-specific rules.
package main

import (
	"encoding/json"
	"fmt"
	"go/ast"
	"go/parser"
	"go/token"
	"os"
)

type Decl struct {
	Name  string `json:"name"`  // Type.Method or Func or Type
	Kind  string `json:"kind"`  // func | method | type
	Line  int    `json:"line"`  // line of the name
	Col   int    `json:"col"`   // 1-based byte column of the name
	Start int    `json:"start"` // first line of the declaration (without doc comment)
	End   int    `json:"end"`
}

func recvName(e ast.Expr) string {
	switch t := e.(type) {
	case *ast.StarExpr:
		return recvName(t.X)
	case *ast.Ident:
		return t.Name
	case *ast.IndexExpr:
		return recvName(t.X)
	case *ast.IndexListExpr:
		return recvName(t.X)
	}
	return "?"
}

func main() {
	out := map[string][]Decl{}
	for _, f := range os.Args[1:] {
		fset := token.NewFileSet()
		file, err := parser.ParseFile(fset, f, nil, parser.SkipObjectResolution)
		if file == nil {
			out[f] = nil
			_ = err
			continue
		}
		ds := []Decl{}
		for _, d := range file.Decls {
			switch n := d.(type) {
			case *ast.FuncDecl:
				p := fset.Position(n.Name.Pos())
				name, kind := n.Name.Name, "func"
				if n.Recv != nil && len(n.Recv.List) > 0 {
					name, kind = recvName(n.Recv.List[0].Type)+"."+n.Name.Name, "method"
				}
				ds = append(ds, Decl{name, kind, p.Line, p.Column, fset.Position(n.Pos()).Line, fset.Position(n.End()).Line})
			case *ast.GenDecl:
				if n.Tok != token.TYPE {
					continue
				}
				for _, s := range n.Specs {
					ts := s.(*ast.TypeSpec)
					p := fset.Position(ts.Name.Pos())
					start := fset.Position(ts.Pos()).Line
					if len(n.Specs) == 1 {
						start = fset.Position(n.Pos()).Line
					}
					ds = append(ds, Decl{ts.Name.Name, "type", p.Line, p.Column, start, fset.Position(ts.End()).Line})
				}
			}
		}
		out[f] = ds
	}
	b, _ := json.Marshal(out)
	fmt.Println(string(b))
}
