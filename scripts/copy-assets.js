import { copyFile, mkdir, readdir, stat } from 'fs/promises';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const projectRoot = join(__dirname, '..');

async function ensureDir(dir) {
  try {
    await mkdir(dir, { recursive: true });
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
  }
}

async function copyAssets() {
  const distDir = join(projectRoot, 'dist');
  
  // Copy manifest
  await copyFile(
    join(projectRoot, 'src/manifest.json'),
    join(distDir, 'manifest.json')
  );
  
  // Copy popup HTML and CSS
  await ensureDir(join(distDir, 'popup'));
  await copyFile(
    join(projectRoot, 'src/popup/popup.html'),
    join(distDir, 'popup/popup.html')
  );
  await copyFile(
    join(projectRoot, 'src/popup/styles.css'),
    join(distDir, 'popup/styles.css')
  );
  
  // Copy icons
  await ensureDir(join(distDir, 'icons'));
  const iconsDir = join(projectRoot, 'src/icons');
  const iconFiles = await readdir(iconsDir);
  
  for (const file of iconFiles) {
    await copyFile(
      join(iconsDir, file),
      join(distDir, 'icons', file)
    );
  }
  
  console.log('Assets copied successfully!');
}

copyAssets().catch(console.error);