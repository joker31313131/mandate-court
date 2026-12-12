# Mandate Court — video pipeline (Remotion)

Komposisi `MandateCourt`: 1080×1920, 30fps, 42 detik (1260 frame).
Storyboard: hook 0–4 · mandat 4–10 · happy 10–20 · dispute 20–34 · bukti 34–40 · outro 40–42.

Render persiapan memakai screenshot UI placeholder (`public/ui-preview.png`,
label "PREVIEW · WAITING FOR LIVE PROOF" tampil di layar) dan tx placeholder
di konstanta `PROOF` (`src/MandateCourt.tsx`).

## Render ulang dengan data asli (coordinator)

1. Isi `../evidence/proof.json` data live, screenshot ulang UI ke
   `public/ui-preview.png` (Playwright, viewport 1280×1600 fullPage).
2. Isi `PROOF.happyTx`, `PROOF.disputeTx`, `PROOF.courtAddress` di
   `src/MandateCourt.tsx` dengan hash/alamat asli; hapus `PreviewChip`
   bila bukti sudah live.
3. Render:

```bash
cd ~/workspace/mandate-court/video
npm_config_cache=~/workspace/tools/npm-cache TMPDIR=~/workspace/tools/tmpdir \
  npx remotion render MandateCourt ../out/mandate-court-demo.mp4 \
  --license-key=free-license --is-production=false
```

Logo di `public/` = salinan dari `../web/logos/` (sumber: `../web/logos/SOURCES.md`).
