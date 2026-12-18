#!/usr/bin/python3
"""Read-only Linux metrics, invoked once per poll by sshd."""
import json
import os
import time
from pathlib import Path


def read(path):
    return Path(path).read_text(encoding="ascii").strip()


def numbers(path):
    return {key.rstrip(":"): int(value) for key, value, *_ in
            (line.split() for line in read(path).splitlines())}


def cpu():
    # Ignore guest and guest_nice, already counted in user and nice.
    stats = list(map(int, read("/proc/stat").splitlines()[0].split()[1:9]))
    return sum(stats), stats[3] + stats[4]


def sample():
    mem = numbers("/proc/meminfo")
    total = mem["MemTotal"] * 1024
    used = total - mem["MemAvailable"] * 1024
    disk = os.statvfs("/")
    total_disk = disk.f_blocks * disk.f_frsize
    cg = Path("/sys/fs/cgroup")
    # Use the container root, not the SSH user's systemd session cgroup.
    if (cg / "memory.max").is_file():
        limit = read(cg / "memory.max")
        if limit.isdecimal() and 0 < int(limit) <= total:
            total = int(limit)
            current = int(read(cg / "memory.current"))
            used = current - numbers(cg / "memory.stat").get("inactive_file", 0)
    quota = (cg / "cpu.max")
    if quota.is_file() and (cg / "cpu.stat").is_file():
        cap, period = read(quota).split()
        cores = len(os.sched_getaffinity(0))
        if cap != "max":
            cores = min(cores, int(cap) / int(period))
        start = time.monotonic()
        first = numbers(cg / "cpu.stat")["usage_usec"]
        time.sleep(1)
        elapsed = numbers(cg / "cpu.stat")["usage_usec"] - first
        fraction = elapsed / ((time.monotonic() - start) * 1e6 * cores)
    else:
        first, idle = cpu()
        time.sleep(1)
        last, idle2 = cpu()
        fraction = 1 - (idle2 - idle) / max(1, last - first)
    return dict(cpu=round(min(100, max(0, fraction * 100)), 1),
                ram_used=min(total, max(0, used)), ram_total=total,
                disk_used=total_disk - disk.f_bfree * disk.f_frsize,
                disk_total=total_disk, uptime=int(float(read("/proc/uptime").split()[0])))


if __name__ == "__main__":
    print(json.dumps(sample()))
