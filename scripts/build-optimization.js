import { readFile, writeFile, readdir, stat } from 'fs/promises';
import { join, extname } from 'path';
import { gzipSync } from 'zlib';

/**
 * Build optimization script for production builds
 * Analyzes bundle sizes, optimizes assets, and generates reports
 */

const DIST_DIR = 'dist';
const MAX_FILE_SIZE = 1024 * 1024; // 1MB
const MAX_TOTAL_SIZE = 5 * 1024 * 1024; // 5MB

async function analyzeBundleSize() {
  console.log('📊 Analyzing bundle sizes...');
  
  const files = await getFilesRecursively(DIST_DIR);
  const analysis = {
    files: [],
    totalSize: 0,
    totalGzipSize: 0,
    warnings: [],
  };

  for (const file of files) {
    const content = await readFile(file);
    const size = content.length;
    const gzipSize = gzipSync(content).length;
    
    const fileInfo = {
      path: file.replace(DIST_DIR + '/', ''),
      size,
      gzipSize,
      compression: ((size - gzipSize) / size * 100).toFixed(1),
    };
    
    analysis.files.push(fileInfo);
    analysis.totalSize += size;
    analysis.totalGzipSize += gzipSize;
    
    // Check for oversized files
    if (size > MAX_FILE_SIZE) {
      analysis.warnings.push(`Large file: ${fileInfo.path} (${formatBytes(size)})`);
    }
  }
  
  // Check total size
  if (analysis.totalSize > MAX_TOTAL_SIZE) {
    analysis.warnings.push(`Total bundle size exceeds limit: ${formatBytes(analysis.totalSize)}`);
  }
  
  return analysis;
}

async function getFilesRecursively(dir) {
  const files = [];
  const items = await readdir(dir);
  
  for (const item of items) {
    const fullPath = join(dir, item);
    const stats = await stat(fullPath);
    
    if (stats.isDirectory()) {
      files.push(...await getFilesRecursively(fullPath));
    } else {
      files.push(fullPath);
    }
  }
  
  return files;
}

function formatBytes(bytes) {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

async function optimizeManifest() {
  console.log('🔧 Optimizing manifest.json...');
  
  const manifestPath = join(DIST_DIR, 'manifest.json');
  const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
  
  // Remove development-only fields
  delete manifest.key;
  delete manifest.update_url;
  
  // Optimize permissions (remove unused ones)
  if (manifest.optional_permissions) {
    manifest.optional_permissions = manifest.optional_permissions.filter(perm => 
      ['tabs', 'notifications'].includes(perm)
    );
  }
  
  // Add build metadata
  manifest.version_name = `${manifest.version} (${new Date().toISOString().split('T')[0]})`;
  
  await writeFile(manifestPath, JSON.stringify(manifest, null, 2));
  console.log('✅ Manifest optimized');
}

async function generateBuildReport(analysis) {
  console.log('📋 Generating build report...');
  
  const report = {
    buildTime: new Date().toISOString(),
    environment: process.env.NODE_ENV || 'development',
    version: process.env.npm_package_version || '1.0.0',
    bundle: {
      totalFiles: analysis.files.length,
      totalSize: analysis.totalSize,
      totalGzipSize: analysis.totalGzipSize,
      compressionRatio: ((analysis.totalSize - analysis.totalGzipSize) / analysis.totalSize * 100).toFixed(1) + '%',
    },
    files: analysis.files.sort((a, b) => b.size - a.size),
    warnings: analysis.warnings,
    performance: {
      loadTime: estimateLoadTime(analysis.totalGzipSize),
      memoryUsage: estimateMemoryUsage(analysis.totalSize),
    },
  };
  
  await writeFile('build-report.json', JSON.stringify(report, null, 2));
  
  // Console output
  console.log('\n📊 Build Report:');
  console.log(`Total files: ${report.bundle.totalFiles}`);
  console.log(`Total size: ${formatBytes(report.bundle.totalSize)}`);
  console.log(`Gzipped size: ${formatBytes(report.bundle.totalGzipSize)}`);
  console.log(`Compression: ${report.bundle.compressionRatio}`);
  
  if (analysis.warnings.length > 0) {
    console.log('\n⚠️  Warnings:');
    analysis.warnings.forEach(warning => console.log(`  - ${warning}`));
  }
  
  console.log('\n🏆 Top 5 largest files:');
  report.files.slice(0, 5).forEach(file => {
    console.log(`  ${file.path}: ${formatBytes(file.size)} (${file.compression}% compression)`);
  });
}

function estimateLoadTime(gzipSize) {
  // Estimate based on average connection speed (10 Mbps)
  const bitsPerSecond = 10 * 1024 * 1024;
  const bytesPerSecond = bitsPerSecond / 8;
  return Math.ceil((gzipSize / bytesPerSecond) * 1000); // in milliseconds
}

function estimateMemoryUsage(totalSize) {
  // Rough estimate: 2-3x the file size for runtime memory
  return Math.ceil(totalSize * 2.5);
}

async function validateBuild() {
  console.log('✅ Validating build...');
  
  const requiredFiles = [
    'manifest.json',
    'background.js',
    'content.js',
    'popup.js',
    'popup/popup.html',
    'popup/styles.css',
  ];
  
  const missingFiles = [];
  
  for (const file of requiredFiles) {
    try {
      await stat(join(DIST_DIR, file));
    } catch {
      missingFiles.push(file);
    }
  }
  
  if (missingFiles.length > 0) {
    throw new Error(`Missing required files: ${missingFiles.join(', ')}`);
  }
  
  // Validate manifest
  const manifest = JSON.parse(await readFile(join(DIST_DIR, 'manifest.json'), 'utf8'));
  if (manifest.manifest_version !== 3) {
    throw new Error('Invalid manifest version');
  }
  
  console.log('✅ Build validation passed');
}

async function main() {
  try {
    console.log('🚀 Starting build optimization...\n');
    
    // Validate build first
    await validateBuild();
    
    // Analyze bundle
    const analysis = await analyzeBundleSize();
    
    // Optimize manifest
    await optimizeManifest();
    
    // Generate report
    await generateBuildReport(analysis);
    
    console.log('\n🎉 Build optimization completed successfully!');
    
    // Exit with error if there are critical warnings
    const criticalWarnings = analysis.warnings.filter(w => 
      w.includes('exceeds limit') || w.includes('Large file')
    );
    
    if (criticalWarnings.length > 0 && process.env.NODE_ENV === 'production') {
      console.error('\n❌ Critical warnings found in production build');
      process.exit(1);
    }
    
  } catch (error) {
    console.error('❌ Build optimization failed:', error.message);
    process.exit(1);
  }
}

main();