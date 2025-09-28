#!/bin/bash

# Simplified deployment script for immediate deployment
set -euo pipefail

# Colors
readonly RED='\033[0;31m'
readonly GREEN='\033[0;32m'
readonly YELLOW='\033[1;33m'
readonly BLUE='\033[0;34m'
readonly NC='\033[0m'

log_info() { echo -e "${BLUE}[INFO]${NC} $1"; }
log_success() { echo -e "${GREEN}[SUCCESS]${NC} $1"; }
log_warning() { echo -e "${YELLOW}[WARNING]${NC} $1"; }
log_error() { echo -e "${RED}[ERROR]${NC} $1"; }

echo -e "${BLUE}==== Bionic Reader Enhanced - Quick Deployment ====${NC}"

# Check dependencies
log_info "Installing dependencies..."
npm install
log_success "Dependencies installed"

# Type check
log_info "Type checking..."
npm run type-check
log_success "Type check passed"

# Build
log_info "Building extension..."
npm run build:prod
log_success "Build completed"

# Create package
log_info "Creating package..."
npm run zip
log_success "Package created: bionic-reader-enhanced.zip"

# Show package info
if [[ -f "bionic-reader-enhanced.zip" ]]; then
    size=$(stat -c%s "bionic-reader-enhanced.zip" 2>/dev/null || stat -f%z "bionic-reader-enhanced.zip" 2>/dev/null)
    size_kb=$((size / 1024))
    log_info "Package size: ${size_kb}KB"
fi

echo -e "${GREEN}==== Deployment Complete ====${NC}"
log_success "Extension is ready for installation!"
log_info "To install:"
log_info "1. Open Chrome and go to chrome://extensions/"
log_info "2. Enable 'Developer mode'"
log_info "3. Drag and drop bionic-reader-enhanced.zip"