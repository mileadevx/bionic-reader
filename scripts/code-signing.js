import { readFile, writeFile, access } from 'fs/promises';
import { createHash, createSign, createVerify } from 'crypto';
import { execSync } from 'child_process';
import { join } from 'path';

/**
 * Code signing and verification utilities for enterprise deployment
 * Provides integrity verification and authenticity validation
 */

const PRIVATE_KEY_PATH = 'private-key.pem';
const PUBLIC_KEY_PATH = 'public-key.pem';
const PACKAGE_PATH = 'bionic-reader-enhanced.zip';

class CodeSigner {
  constructor() {
    this.algorithm = 'RSA-SHA256';
    this.hashAlgorithm = 'sha256';
  }

  /**
   * Generate RSA key pair for signing
   */
  async generateKeyPair() {
    console.log('🔐 Generating RSA key pair...');
    
    try {
      // Generate private key
      execSync(`openssl genrsa -out ${PRIVATE_KEY_PATH} 2048`, { stdio: 'pipe' });
      
      // Generate public key
      execSync(`openssl rsa -in ${PRIVATE_KEY_PATH} -pubout -out ${PUBLIC_KEY_PATH}`, { stdio: 'pipe' });
      
      console.log('✅ Key pair generated successfully');
      console.log(`Private key: ${PRIVATE_KEY_PATH}`);
      console.log(`Public key: ${PUBLIC_KEY_PATH}`);
      
      // Set secure permissions
      execSync(`chmod 600 ${PRIVATE_KEY_PATH}`);
      execSync(`chmod 644 ${PUBLIC_KEY_PATH}`);
      
    } catch (error) {
      throw new Error(`Failed to generate key pair: ${error.message}`);
    }
  }

  /**
   * Check if signing keys exist
   */
  async hasSigningKeys() {
    try {
      await access(PRIVATE_KEY_PATH);
      await access(PUBLIC_KEY_PATH);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Calculate file hash
   */
  async calculateHash(filePath) {
    const content = await readFile(filePath);
    return createHash(this.hashAlgorithm).update(content).digest('hex');
  }

  /**
   * Sign a file
   */
  async signFile(filePath) {
    console.log(`🔏 Signing file: ${filePath}`);
    
    try {
      const privateKey = await readFile(PRIVATE_KEY_PATH, 'utf8');
      const fileContent = await readFile(filePath);
      
      // Create signature
      const sign = createSign(this.algorithm);
      sign.update(fileContent);
      const signature = sign.sign(privateKey, 'base64');
      
      // Calculate hash
      const hash = createHash(this.hashAlgorithm).update(fileContent).digest('hex');
      
      // Create signature file
      const signatureData = {
        file: filePath,
        algorithm: this.algorithm,
        hashAlgorithm: this.hashAlgorithm,
        hash,
        signature,
        timestamp: new Date().toISOString(),
        signer: 'Bionic Reader Enhanced Build System',
      };
      
      const signatureFile = `${filePath}.sig`;
      await writeFile(signatureFile, JSON.stringify(signatureData, null, 2));
      
      console.log(`✅ File signed: ${signatureFile}`);
      return signatureData;
      
    } catch (error) {
      throw new Error(`Failed to sign file: ${error.message}`);
    }
  }

  /**
   * Verify a signed file
   */
  async verifyFile(filePath, signatureFile = null) {
    console.log(`🔍 Verifying file: ${filePath}`);
    
    try {
      const sigFile = signatureFile || `${filePath}.sig`;
      
      // Read signature data
      const signatureData = JSON.parse(await readFile(sigFile, 'utf8'));
      const publicKey = await readFile(PUBLIC_KEY_PATH, 'utf8');
      const fileContent = await readFile(filePath);
      
      // Verify hash
      const currentHash = createHash(signatureData.hashAlgorithm).update(fileContent).digest('hex');
      if (currentHash !== signatureData.hash) {
        throw new Error('File hash mismatch - file may have been tampered with');
      }
      
      // Verify signature
      const verify = createVerify(signatureData.algorithm);
      verify.update(fileContent);
      const isValid = verify.verify(publicKey, signatureData.signature, 'base64');
      
      if (!isValid) {
        throw new Error('Invalid signature - file authenticity cannot be verified');
      }
      
      console.log('✅ File verification successful');
      return {
        valid: true,
        hash: currentHash,
        timestamp: signatureData.timestamp,
        signer: signatureData.signer,
      };
      
    } catch (error) {
      console.error('❌ File verification failed:', error.message);
      return {
        valid: false,
        error: error.message,
      };
    }
  }

  /**
   * Create comprehensive integrity manifest
   */
  async createIntegrityManifest() {
    console.log('📋 Creating integrity manifest...');
    
    const manifest = {
      version: '1.0.0',
      created: new Date().toISOString(),
      algorithm: this.algorithm,
      hashAlgorithm: this.hashAlgorithm,
      files: {},
    };
    
    // Get all files in dist directory
    const { execSync } = await import('child_process');
    const files = execSync('find dist -type f', { encoding: 'utf8' })
      .trim()
      .split('\n')
      .filter(f => f);
    
    // Calculate hash for each file
    for (const file of files) {
      const hash = await this.calculateHash(file);
      const relativePath = file.replace('dist/', '');
      manifest.files[relativePath] = {
        hash,
        size: (await readFile(file)).length,
      };
    }
    
    // Add package hash if it exists
    try {
      await access(PACKAGE_PATH);
      manifest.package = {
        file: PACKAGE_PATH,
        hash: await this.calculateHash(PACKAGE_PATH),
        size: (await readFile(PACKAGE_PATH)).length,
      };
    } catch {
      // Package doesn't exist yet
    }
    
    await writeFile('integrity-manifest.json', JSON.stringify(manifest, null, 2));
    console.log('✅ Integrity manifest created');
    
    return manifest;
  }

  /**
   * Verify integrity manifest
   */
  async verifyIntegrityManifest(manifestPath = 'integrity-manifest.json') {
    console.log('🔍 Verifying integrity manifest...');
    
    try {
      const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
      const results = {
        valid: true,
        files: {},
        errors: [],
      };
      
      // Verify each file
      for (const [relativePath, fileInfo] of Object.entries(manifest.files)) {
        const fullPath = join('dist', relativePath);
        
        try {
          const currentHash = await this.calculateHash(fullPath);
          const valid = currentHash === fileInfo.hash;
          
          results.files[relativePath] = {
            valid,
            expectedHash: fileInfo.hash,
            currentHash,
          };
          
          if (!valid) {
            results.valid = false;
            results.errors.push(`Hash mismatch for ${relativePath}`);
          }
        } catch (error) {
          results.valid = false;
          results.errors.push(`Cannot verify ${relativePath}: ${error.message}`);
        }
      }
      
      // Verify package if specified
      if (manifest.package) {
        try {
          const currentHash = await this.calculateHash(manifest.package.file);
          const valid = currentHash === manifest.package.hash;
          
          results.package = {
            valid,
            expectedHash: manifest.package.hash,
            currentHash,
          };
          
          if (!valid) {
            results.valid = false;
            results.errors.push(`Package hash mismatch`);
          }
        } catch (error) {
          results.valid = false;
          results.errors.push(`Cannot verify package: ${error.message}`);
        }
      }
      
      if (results.valid) {
        console.log('✅ Integrity verification successful');
      } else {
        console.error('❌ Integrity verification failed');
        results.errors.forEach(error => console.error(`  - ${error}`));
      }
      
      return results;
      
    } catch (error) {
      throw new Error(`Failed to verify integrity manifest: ${error.message}`);
    }
  }

  /**
   * Create signed release package
   */
  async createSignedRelease() {
    console.log('📦 Creating signed release package...');
    
    // Check if package exists
    try {
      await access(PACKAGE_PATH);
    } catch {
      throw new Error(`Package not found: ${PACKAGE_PATH}`);
    }
    
    // Create integrity manifest
    const manifest = await this.createIntegrityManifest();
    
    // Sign the package
    const packageSignature = await this.signFile(PACKAGE_PATH);
    
    // Sign the manifest
    const manifestSignature = await this.signFile('integrity-manifest.json');
    
    // Create release metadata
    const releaseMetadata = {
      version: process.env.npm_package_version || '1.0.0',
      buildTime: new Date().toISOString(),
      package: {
        file: PACKAGE_PATH,
        hash: packageSignature.hash,
        signature: packageSignature.signature,
      },
      manifest: {
        file: 'integrity-manifest.json',
        hash: manifestSignature.hash,
        signature: manifestSignature.signature,
      },
      verification: {
        algorithm: this.algorithm,
        hashAlgorithm: this.hashAlgorithm,
        publicKey: PUBLIC_KEY_PATH,
      },
    };
    
    await writeFile('release-metadata.json', JSON.stringify(releaseMetadata, null, 2));
    
    console.log('✅ Signed release package created');
    console.log('Files created:');
    console.log(`  - ${PACKAGE_PATH}.sig`);
    console.log(`  - integrity-manifest.json`);
    console.log(`  - integrity-manifest.json.sig`);
    console.log(`  - release-metadata.json`);
    
    return releaseMetadata;
  }

  /**
   * Verify a complete signed release
   */
  async verifySignedRelease(metadataPath = 'release-metadata.json') {
    console.log('🔍 Verifying signed release...');
    
    try {
      const metadata = JSON.parse(await readFile(metadataPath, 'utf8'));
      const results = {
        valid: true,
        package: null,
        manifest: null,
        integrity: null,
        errors: [],
      };
      
      // Verify package signature
      results.package = await this.verifyFile(metadata.package.file);
      if (!results.package.valid) {
        results.valid = false;
        results.errors.push('Package signature verification failed');
      }
      
      // Verify manifest signature
      results.manifest = await this.verifyFile(metadata.manifest.file);
      if (!results.manifest.valid) {
        results.valid = false;
        results.errors.push('Manifest signature verification failed');
      }
      
      // Verify integrity
      results.integrity = await this.verifyIntegrityManifest(metadata.manifest.file);
      if (!results.integrity.valid) {
        results.valid = false;
        results.errors.push('Integrity verification failed');
      }
      
      if (results.valid) {
        console.log('✅ Signed release verification successful');
        console.log(`Package: ${metadata.package.file}`);
        console.log(`Version: ${metadata.version}`);
        console.log(`Build time: ${metadata.buildTime}`);
      } else {
        console.error('❌ Signed release verification failed');
        results.errors.forEach(error => console.error(`  - ${error}`));
      }
      
      return results;
      
    } catch (error) {
      throw new Error(`Failed to verify signed release: ${error.message}`);
    }
  }
}

// CLI interface
async function main() {
  const signer = new CodeSigner();
  const command = process.argv[2];
  
  try {
    switch (command) {
      case 'generate-keys':
        await signer.generateKeyPair();
        break;
        
      case 'sign':
        const filePath = process.argv[3];
        if (!filePath) {
          throw new Error('File path required');
        }
        await signer.signFile(filePath);
        break;
        
      case 'verify':
        const verifyPath = process.argv[3];
        if (!verifyPath) {
          throw new Error('File path required');
        }
        await signer.verifyFile(verifyPath);
        break;
        
      case 'create-manifest':
        await signer.createIntegrityManifest();
        break;
        
      case 'verify-manifest':
        await signer.verifyIntegrityManifest();
        break;
        
      case 'create-release':
        if (!(await signer.hasSigningKeys())) {
          console.log('⚠️  No signing keys found. Generating new key pair...');
          await signer.generateKeyPair();
        }
        await signer.createSignedRelease();
        break;
        
      case 'verify-release':
        await signer.verifySignedRelease();
        break;
        
      default:
        console.log('Usage: node code-signing.js <command>');
        console.log('Commands:');
        console.log('  generate-keys     Generate RSA key pair');
        console.log('  sign <file>       Sign a file');
        console.log('  verify <file>     Verify a signed file');
        console.log('  create-manifest   Create integrity manifest');
        console.log('  verify-manifest   Verify integrity manifest');
        console.log('  create-release    Create signed release package');
        console.log('  verify-release    Verify signed release package');
        process.exit(1);
    }
  } catch (error) {
    console.error('❌ Error:', error.message);
    process.exit(1);
  }
}

// Run if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
  main();
}

export { CodeSigner };