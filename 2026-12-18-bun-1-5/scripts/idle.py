#!/usr/bin/env python3
"""Idle CPU of a Bun.serve app, as in the Bun 1.5 post: load 20 s, wait 60 s,
then measure the server's CPU time over 120 idle seconds with a health check
every 10 s. Prints: requests idle_cpu_ms rss_mb. Usage: idle.py BUN DIR"""
import subprocess, sys, time, urllib.request
bun, d = sys.argv[1], sys.argv[2]
def cpu_ms(pid):
    t = subprocess.run(["ps", "-o", "time=", "-p", str(pid)], capture_output=True, text=True).stdout.strip()
    parts = t.replace("-", ":").split(":")
    secs = 0.0
    for p in parts: secs = secs * 60 + float(p)
    return secs * 1000
def cpu_ms_linux(pid):
    f = open(f"/proc/{pid}/stat").read().rsplit(")", 1)[1].split()
    return (int(f[11]) + int(f[12])) * 10.0
srv = subprocess.Popen([bun, f"{d}/server.js"], stdout=subprocess.PIPE, text=True)
port = srv.stdout.readline().strip()
reqs = subprocess.run([bun, f"{d}/load.js", port, "20"], capture_output=True, text=True).stdout.strip()
time.sleep(60)
get = cpu_ms_linux if sys.platform.startswith("linux") else cpu_ms
c0 = get(srv.pid)
for _ in range(12):
    urllib.request.urlopen(f"http://127.0.0.1:{port}/").read(); time.sleep(10)
c1 = get(srv.pid)
rss = int(subprocess.run(["ps", "-o", "rss=", "-p", str(srv.pid)], capture_output=True, text=True).stdout.strip()) / 1024
srv.kill()
print(f"{reqs}\t{c1 - c0:.0f}\t{rss:.0f}")
