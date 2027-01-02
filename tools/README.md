# Prebuilt AR files

`usdz/<id>.usdz` is what "See in AR" opens on iPhone: the painting at real size with a JPEG texture of about 2 px per mm (1024-4096 px on the long side) and no wall/floor setting (Quick Look's default placement, the quickest). Building these ahead of time makes AR open in a second or two instead of building in the phone's browser.

To rebuild after adding paintings:
1. `python3 tools/save-server.py /some/empty/folder` (serves this repo on 127.0.0.1:8094 and saves what the page posts)
2. Open http://127.0.0.1:8094/tools/make-usdz.html in Chrome and wait for DONE
3. For each file: `python3 tools/repack-usdz.py <in.usdz> usdz/<name>.usdz /tmp/work` (PNG texture -> JPEG, 64-byte aligned)
