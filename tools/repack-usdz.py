import zipfile, sys, os, subprocess, re, struct, zlib
src, dst, work = sys.argv[1], sys.argv[2], sys.argv[3]
z = zipfile.ZipFile(src); files = {}
for n in z.namelist():
    d = z.read(n)
    if n.endswith(".png"):
        p = os.path.join(work, "t.png"); j = os.path.join(work, "t.jpg"); open(p, "wb").write(d)
        subprocess.run(["sips", "-s", "format", "jpeg", "-s", "formatOptions", "85", p, "--out", j], check=True, capture_output=True)
        files[n[:-4] + ".jpg"] = open(j, "rb").read()
    else: files[n] = d
for n in list(files):
    if n.endswith(".usda"):
        t = files[n].replace(b".png@", b".jpg@")
        # No placement setting: Quick Look's default, which starts quickest.
        t = b"\n".join(l for l in t.split(b"\n") if b"preliminary:anchoring" not in l and b"preliminary:planeAnchoring" not in l)
        files[n] = t
# USDZ: stored (no compression), each file's data 64-byte aligned, model.usda first
out = open(dst, "wb"); central = []; order = ["model.usda"] + [n for n in files if n != "model.usda"]
for n in order:
    d = files[n]; name = n.encode(); off = out.tell(); crc = zlib.crc32(d)
    pad = (64 - (off + 30 + len(name)) % 64) % 64
    extra = struct.pack("<HH", 0x1986, pad - 4) + b"\0" * (pad - 4) if pad >= 4 else b""
    if 0 < pad < 4:   # need at least 4 bytes for an extra header: push to the next 64
        pad += 64; extra = struct.pack("<HH", 0x1986, pad - 4) + b"\0" * (pad - 4)
    out.write(struct.pack("<IHHHHHIIIHH", 0x04034b50, 20, 0, 0, 0, 0, crc, len(d), len(d), len(name), len(extra)) + name + extra)
    assert out.tell() % 64 == 0; out.write(d); central.append((name, crc, len(d), off, extra))
cd = out.tell()
for name, crc, size, off, extra in central:
    out.write(struct.pack("<IHHHHHHIIIHHHHHII", 0x02014b50, 20, 20, 0, 0, 0, 0, crc, size, size, len(name), 0, 0, 0, 0, 0, off) + name)
end = out.tell(); out.write(struct.pack("<IHHHHIIH", 0x06054b50, 0, 0, len(central), len(central), end - cd, cd, 0)); out.close()
zipfile.ZipFile(dst).testzip()
