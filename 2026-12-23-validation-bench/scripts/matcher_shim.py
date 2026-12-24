#!/usr/bin/env python3
"""Anthropic Messages endpoint backed by `claude -p`, so the unmodified grader can run on a Claude subscription.

usage: CLAUDE_CONFIG_DIR=... python3 -I matcher_shim.py --log calls.jsonl [--port 8791] [--concurrency 3]
then:  ANTHROPIC_BASE_URL=http://127.0.0.1:8791 ANTHROPIC_API_KEY=unused python3 -I grade.py <label> --jobs 1

Kept from the grader's request: the model, the prompt, the effort and the output schema. Changed: the call goes through
Claude Code, with no tools, settings or MCP servers and a one-line system prompt where the API call has none.
"""
import argparse
import json
import os
import subprocess
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ap = argparse.ArgumentParser()
ap.add_argument("--log", required=True)
ap.add_argument("--port", type=int, default=8791)
ap.add_argument("--concurrency", type=int, default=3)
A = ap.parse_args()
slots, lock = threading.BoundedSemaphore(A.concurrency), threading.Lock()
CWD = Path(A.log).resolve().parent
ENV = {k: v for k, v in os.environ.items() if k not in ("ANTHROPIC_API_KEY", "ANTHROPIC_BASE_URL", "CLAUDECODE")}


def ask(body):
    out = body["output_config"]
    p = subprocess.run([str(Path.home() / ".local/bin/claude"), "-p", "--model", body["model"], "--effort", out["effort"],
                        "--system-prompt", "Answer the request.", "--json-schema", json.dumps(out["format"]["schema"]),
                        "--tools", "", "--setting-sources", "", "--strict-mcp-config", "--mcp-config", '{"mcpServers":{}}',
                        "--no-session-persistence", "--output-format", "json"],
                       input=body["messages"][0]["content"], capture_output=True, text=True, env=ENV, cwd=CWD, timeout=60)
    r = json.loads(p.stdout)
    if r.get("is_error") or not isinstance(r.get("structured_output"), dict):
        raise RuntimeError(str(r.get("result") or p.stderr)[-300:])
    return r


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_POST(self):
        body = json.loads(self.rfile.read(int(self.headers["content-length"])))
        start, rec = time.time(), {"at": time.strftime("%FT%T%z"), "model": body["model"]}
        try:
            with slots:
                rec["queued_s"] = round(time.time() - start, 1)
                r = ask(body)
            rec.update(answer=r["structured_output"], cost_usd=r.get("total_cost_usd"), usage=r.get("modelUsage"))
            code, reply = 200, {"content": [{"type": "text", "text": json.dumps(r["structured_output"])}]}
        except Exception as x:
            rec["error"] = f"{type(x).__name__}: {x}"[:400]
            code, reply = 500, {"error": rec["error"]}
        rec["took_s"] = round(time.time() - start, 1)
        with lock, open(A.log, "a") as f:
            f.write(json.dumps(rec) + "\n")
        data = json.dumps(reply).encode()
        try:
            self.send_response(code)
            self.send_header("content-type", "application/json")
            self.send_header("content-length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)
        except BrokenPipeError:
            pass  # the grader gave up waiting and will ask again


ThreadingHTTPServer(("127.0.0.1", A.port), Handler).serve_forever()
