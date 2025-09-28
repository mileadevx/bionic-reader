import { createWriteStream } from 'fs';
import { readdir, stat } from 'fs/promises';
import { join } from 'path';
import archiver from 'archiver';

async function zipExtension() {
  const output = createWriteStream('bionic-reader-enhanced.zip');
  const archive = archiver('zip', { zlib: { level: 9 } });

  output.on('close', () => {
    console.log(`Extension packaged: ${archive.pointer()} total bytes`);
    console.log('bionic-reader-enhanced.zip created successfully!');
  });

  archive.on('error', (err) => {
    throw err;
  });

  archive.pipe(output);

  // Add dist folder contents
  const distPath = 'dist';
  
  try {
    const files = await readdir(distPath);
    
    for (const file of files) {
      const filePath = join(distPath, file);
      const fileStat = await stat(filePath);
      
      if (fileStat.isDirectory()) {
        archive.directory(filePath, file);
      } else {
        archive.file(filePath, { name: file });
      }
    }
    
    await archive.finalize();
  } catch (error) {
    console.error('Error creating zip:', error);
    process.exit(1);
  }
}

zipExtension();