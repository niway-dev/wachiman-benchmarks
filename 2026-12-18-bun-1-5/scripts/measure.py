#!/usr/bin/env python3
"""Run one command and print: wall_s cpu_s peak_rss_mb peak_tree_rss_mb exit.

cpu_s is user+sys of the command and every child it waited for (getrusage).
peak_rss_mb is the largest single process. peak_tree_rss_mb samples, every
0.25 s, the summed RSS of every process whose command line contains MATCH
(the scratch bin folder), so parallel test workers are counted together.
"""
import os, resource, subprocess, sys, threading, time

match, cwd, log, cmd = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4]
peak = [0]
done = threading.Event()

def sample():
    while not done.is_set():
        try:
            out = subprocess.run(["ps", "-axo", "rss=,args="], capture_output=True, text=True).stdout
            total = sum(int(l.split(None, 1)[0]) for l in out.splitlines() if match in l and "measure.py" not in l)
            peak[0] = max(peak[0], total)
        except Exception:
            pass
        done.wait(0.25)

t = threading.Thread(target=sample, daemon=True)
before = resource.getrusage(resource.RUSAGE_CHILDREN)
start = time.time()
t.start()
with open(log, "w") as f:
    rc = subprocess.run(["bash", "-c", cmd], cwd=cwd, stdout=f, stderr=subprocess.STDOUT).returncode
wall = time.time() - start
done.set(); t.join()
after = resource.getrusage(resource.RUSAGE_CHILDREN)
cpu = (after.ru_utime - before.ru_utime) + (after.ru_stime - before.ru_stime)
rss = after.ru_maxrss / (1024 * 1024 if sys.platform == "darwin" else 1024)
print(f"{wall:.2f}\t{cpu:.2f}\t{rss:.0f}\t{peak[0] / 1024:.0f}\t{rc}")
