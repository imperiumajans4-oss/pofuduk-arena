#!/usr/bin/env bash
# CrazyGames (ve benzeri web oyun siteleri) için yüklenecek zip'i hazırlar.
# Oyun dosyaları onların sitesinde durur; çok oyunculu sunucu yine Render'daki sunucumuzdur (public/quit.js içindeki POF_SRV).
# Kullanım: bash tools/portal-build.sh  →  dist/pofuduk-arena-web.zip
set -euo pipefail
cd "$(dirname "$0")/.."
OUT=dist/web; rm -rf "$OUT"; mkdir -p "$OUT/vendor/three/build" "$OUT/vendor/three/examples/jsm/loaders" "$OUT/vendor/three/examples/jsm/libs" "$OUT/vendor/three/examples/jsm/utils"
# meyve.html ve savas.* menüde gizli; zip'e koymuyoruz (gerekirse eklenir)
cp -r public/img public/models "$OUT/"
cp public/index.html public/parkur.html public/*.js "$OUT/"
rm -f "$OUT/savas.js"
T=node_modules/three
cp $T/build/three.module.js "$OUT/vendor/three/build/"
cp $T/examples/jsm/loaders/GLTFLoader.js "$OUT/vendor/three/examples/jsm/loaders/"
cp $T/examples/jsm/libs/meshopt_decoder.module.js "$OUT/vendor/three/examples/jsm/libs/"
cp $T/examples/jsm/utils/BufferGeometryUtils.js "$OUT/vendor/three/examples/jsm/utils/"
python3 tools/portal-fonts.py "$OUT"
# CrazyGames SDK'sı her şeyden önce yüklensin: QA aracı SDK'dan önce istenen dosyaları "Missing resource" sayıyor
sed -i 's#<meta charset="utf-8">#<meta charset="utf-8">\n<script src="https://sdk.crazygames.com/crazygames-sdk-v3.js"></script>#' "$OUT/index.html"
grep -q 'crazygames-sdk-v3.js"></script>' "$OUT/index.html" || { echo "HATA: SDK etiketi eklenemedi"; exit 1; }
# kontrol: kök adresle başlayan yol kalmasın
if grep -nE "[\"'(]/(vendor|img|models|quit|pof|rig|parkur|terrain)" "$OUT"/*.html "$OUT"/*.js | grep -v fb.js; then echo "HATA: mutlak yol var"; exit 1; fi
rm -f dist/pofuduk-arena-web.zip; (cd "$OUT" && zip -qr ../pofuduk-arena-web.zip .)
du -sh dist/pofuduk-arena-web.zip; unzip -l dist/pofuduk-arena-web.zip | tail -1
