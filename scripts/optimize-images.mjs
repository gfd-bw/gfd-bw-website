import fs from 'fs';
import path from 'path';
import sharp from 'sharp';

const ROOT = process.cwd();
const PUBLIC_DIR = path.join(ROOT, 'public');
const IMAGES_DIR = path.join(PUBLIC_DIR, 'images');
const SRC_DIR = path.join(ROOT, 'src');

function walk(dir, exts) {
  let out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out = out.concat(walk(full, exts));
    } else if (!exts || exts.some((e) => entry.name.toLowerCase().endsWith(e))) {
      out.push(full);
    }
  }
  return out;
}

async function run() {
  const srcFiles = [
    ...walk(SRC_DIR, ['.astro', '.md', '.ts', '.mjs', '.css']),
    path.join(PUBLIC_DIR, 'admin', 'config.yml'),
  ].filter((f) => fs.existsSync(f));

  // 1. Optimize Logo specially (create crisp 520px WebP + slimmed PNG fallback for Schema.org)
  const logoPng = path.join(IMAGES_DIR, 'Logo-GfD-BW--scaled.png');
  const logoWebp = path.join(IMAGES_DIR, 'Logo-GfD-BW.webp');
  if (fs.existsSync(logoPng)) {
    await sharp(logoPng)
      .resize({ width: 520, withoutEnlargement: true })
      .webp({ quality: 86, effort: 6 })
      .toFile(logoWebp);

    const tmpLogo = logoPng + '.tmp';
    await sharp(logoPng)
      .resize({ width: 520, withoutEnlargement: true })
      .png({ compressionLevel: 9, palette: true })
      .toFile(tmpLogo);
    fs.renameSync(tmpLogo, logoPng);
    console.log(
      `Logo optimized -> WebP: ${(fs.statSync(logoWebp).size / 1024).toFixed(1)} KB, PNG: ${(fs.statSync(logoPng).size / 1024).toFixed(1)} KB`
    );
  }

  // 2. Optimize default OG image in-place as standard 1200x630 JPEG (< 100 KB) for maximum social crawler compatibility
  const defaultOg = path.join(IMAGES_DIR, 'Luftaufnahme_vom_Birkenkopf_in_Stuttgart-scaled.jpg');
  if (fs.existsSync(defaultOg)) {
    const tmpOg = defaultOg + '.tmp';
    await sharp(defaultOg)
      .resize({ width: 1200, height: 675, fit: 'cover', withoutEnlargement: true })
      .jpeg({ quality: 78, mozjpeg: true })
      .toFile(tmpOg);
    fs.renameSync(tmpOg, defaultOg);
    console.log(`Default OG image optimized -> ${(fs.statSync(defaultOg).size / 1024).toFixed(1)} KB`);
  }

  // 3. Collect all currently referenced /images/... paths across src/
  const referencedSet = new Set([
    '/images/Logo-GfD-BW--scaled.png',
    '/images/Logo-GfD-BW-320.png',
    '/images/Logo-GfD-BW-466.png',
    '/images/Logo-GfD-BW.webp',
  ]);
  for (const sf of srcFiles) {
    const content = fs.readFileSync(sf, 'utf8');
    const matches = content.matchAll(/\/images\/[^\s"'\)\]>`;,]+/g);
    for (const m of matches) {
      referencedSet.add(m[0]);
    }
  }

  // 4. Convert heavy referenced raster images (> 140 KB) to WebP and update references; optimize smaller ones in-place
  const replacements = new Map();
  let savedBytes = 0;

  for (const relPath of [...referencedSet]) {
    if (
      relPath === '/images/Logo-GfD-BW--scaled.png' ||
      relPath === '/images/Logo-GfD-BW-320.png' ||
      relPath === '/images/Logo-GfD-BW-466.png' ||
      relPath === '/images/Logo-GfD-BW.webp' ||
      relPath === '/images/Luftaufnahme_vom_Birkenkopf_in_Stuttgart-scaled.jpg'
    ) {
      continue;
    }

    const absPath = path.join(PUBLIC_DIR, relPath.replace(/^\//, ''));
    if (!fs.existsSync(absPath)) continue;

    const ext = path.extname(absPath).toLowerCase();
    if (!['.jpg', '.jpeg', '.png', '.webp'].includes(ext)) continue;

    const origSize = fs.statSync(absPath).size;

    if (ext !== '.webp' && origSize > 140 * 1024) {
      const baseName = path.basename(absPath, ext);
      const newRelPath = `/images/${baseName}.webp`;
      const newAbsPath = path.join(IMAGES_DIR, `${baseName}.webp`);

      await sharp(absPath)
        .rotate() // preserve EXIF orientation before stripping metadata
        .resize({ width: 1400, height: 1400, fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 80, effort: 6 })
        .toFile(newAbsPath);

      const newSize = fs.statSync(newAbsPath).size;
      if (newSize < origSize) {
        replacements.set(relPath, newRelPath);
        referencedSet.delete(relPath);
        referencedSet.add(newRelPath);
        fs.unlinkSync(absPath);
        savedBytes += origSize - newSize;
        console.log(
          `Converted ${path.basename(absPath)} (${(origSize / 1024).toFixed(1)} KB) -> ${path.basename(newAbsPath)} (${(newSize / 1024).toFixed(1)} KB)`
        );
      } else if (fs.existsSync(newAbsPath)) {
        fs.unlinkSync(newAbsPath);
      }
    } else if (['.jpg', '.jpeg', '.png'].includes(ext) && origSize > 30 * 1024) {
      // Light in-place optimization (strip EXIF, cap at 1400px)
      const tmp = absPath + '.tmp';
      let pipeline = sharp(absPath)
        .rotate()
        .resize({ width: 1400, height: 1400, fit: 'inside', withoutEnlargement: true });
      if (ext === '.png') {
        pipeline = pipeline.png({ compressionLevel: 9 });
      } else {
        pipeline = pipeline.jpeg({ quality: 82, mozjpeg: true });
      }
      await pipeline.toFile(tmp);
      const newSize = fs.statSync(tmp).size;
      if (newSize < origSize) {
        fs.renameSync(tmp, absPath);
        savedBytes += origSize - newSize;
      } else {
        fs.unlinkSync(tmp);
      }
    }
  }

  // 5. Update references in all src files
  if (replacements.size > 0) {
    for (const sf of srcFiles) {
      let content = fs.readFileSync(sf, 'utf8');
      let changed = false;
      for (const [oldPath, newPath] of replacements.entries()) {
        if (content.includes(oldPath)) {
          content = content.split(oldPath).join(newPath);
          changed = true;
        }
      }
      if (changed) {
        fs.writeFileSync(sf, content, 'utf8');
      }
    }
    console.log(`Updated image paths across source files for ${replacements.size} converted WebP assets.`);
  }

  // 6. Remove completely unreferenced files in public/images/
  let removedCount = 0;
  let removedBytes = 0;
  for (const entry of fs.readdirSync(IMAGES_DIR, { withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const rel = `/images/${entry.name}`;
    if (!referencedSet.has(rel)) {
      const full = path.join(IMAGES_DIR, entry.name);
      removedBytes += fs.statSync(full).size;
      fs.unlinkSync(full);
      removedCount++;
    }
  }

  console.log(`Saved ${(savedBytes / 1024 / 1024).toFixed(2)} MB by compressing active images.`);
  console.log(`Removed ${removedCount} unreferenced files (${(removedBytes / 1024 / 1024).toFixed(2)} MB).`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
