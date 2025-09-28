# Contributing to Bionic Reader Enhanced

Thank you for your interest in contributing to Bionic Reader Enhanced! This document provides guidelines and information for contributors.

## Table of Contents

- [Code of Conduct](#code-of-conduct)
- [Getting Started](#getting-started)
- [Development Setup](#development-setup)
- [Contributing Guidelines](#contributing-guidelines)
- [Pull Request Process](#pull-request-process)
- [Coding Standards](#coding-standards)
- [Testing](#testing)
- [Security](#security)
- [Documentation](#documentation)

## Code of Conduct

This project adheres to a code of conduct that we expect all contributors to follow. Please read and follow our [Code of Conduct](CODE_OF_CONDUCT.md).

## Getting Started

### Prerequisites

- **Node.js**: Version 18.0.0 or higher
- **npm**: Version 8.0.0 or higher
- **Git**: Latest version
- **Chrome/Chromium**: For testing the extension

### Development Environment

1. **Fork the repository**
   ```bash
   # Fork on GitHub, then clone your fork
   git clone https://github.com/YOUR_USERNAME/bionic-reader.git
   cd bionic-reader
   ```

2. **Set up upstream remote**
   ```bash
   git remote add upstream https://github.com/d37atm/bionic-reader.git
   ```

3. **Install dependencies**
   ```bash
   npm install
   ```

4. **Verify setup**
   ```bash
   npm run validate
   ```

## Development Setup

### Building the Extension

```bash
# Development build with watch mode
npm run dev

# Production build
npm run build:prod

# Build with analysis
npm run analyze
```

### Testing the Extension

1. **Load in Chrome**
   - Open `chrome://extensions/`
   - Enable "Developer mode"
   - Click "Load unpacked"
   - Select the `dist` folder

2. **Run automated tests**
   ```bash
   npm test
   npm run test:coverage
   ```

### Development Workflow

```bash
# Create feature branch
git checkout -b feature/your-feature-name

# Make changes and test
npm run dev

# Run quality checks
npm run validate

# Commit changes
git commit -m "feat: add your feature description"

# Push and create PR
git push origin feature/your-feature-name
```

## Contributing Guidelines

### Types of Contributions

We welcome the following types of contributions:

- **Bug fixes**: Fix existing issues
- **Features**: Add new functionality
- **Performance**: Improve speed or efficiency
- **Security**: Enhance security measures
- **Documentation**: Improve or add documentation
- **Tests**: Add or improve test coverage
- **Refactoring**: Improve code structure

### Before You Start

1. **Check existing issues**: Look for existing issues or discussions
2. **Create an issue**: For new features or major changes, create an issue first
3. **Discuss approach**: Get feedback on your proposed approach
4. **Check roadmap**: Ensure your contribution aligns with project goals

### Contribution Process

1. **Issue Creation**
   - Use appropriate issue templates
   - Provide clear description and context
   - Include steps to reproduce (for bugs)
   - Add relevant labels

2. **Development**
   - Follow coding standards
   - Write tests for new functionality
   - Update documentation as needed
   - Ensure security best practices

3. **Testing**
   - Test your changes thoroughly
   - Run the full test suite
   - Test in multiple browsers if applicable
   - Verify no regressions

## Pull Request Process

### PR Requirements

- [ ] **Branch**: Create from `main` branch
- [ ] **Tests**: All tests pass
- [ ] **Linting**: Code passes linting checks
- [ ] **Type checking**: TypeScript compilation succeeds
- [ ] **Documentation**: Updated if needed
- [ ] **Security**: No security vulnerabilities introduced
- [ ] **Performance**: No significant performance regressions

### PR Template

```markdown
## Description
Brief description of changes

## Type of Change
- [ ] Bug fix
- [ ] New feature
- [ ] Performance improvement
- [ ] Security enhancement
- [ ] Documentation update
- [ ] Refactoring

## Testing
- [ ] Unit tests added/updated
- [ ] Manual testing completed
- [ ] Cross-browser testing (if applicable)

## Security
- [ ] No sensitive data exposed
- [ ] Input validation added
- [ ] Security review completed

## Documentation
- [ ] README updated
- [ ] Code comments added
- [ ] API documentation updated

## Checklist
- [ ] Code follows style guidelines
- [ ] Self-review completed
- [ ] Tests pass locally
- [ ] No merge conflicts
```

### Review Process

1. **Automated Checks**: CI/CD pipeline runs automatically
2. **Code Review**: Maintainers review code quality and design
3. **Security Review**: Security implications assessed
4. **Testing**: Functionality tested by reviewers
5. **Approval**: At least one maintainer approval required
6. **Merge**: Squash and merge to main branch

## Coding Standards

### TypeScript Guidelines

```typescript
// Use explicit types
interface UserSettings {
  theme: 'light' | 'dark';
  fontSize: number;
}

// Use const assertions for immutable data
const THEMES = ['light', 'dark'] as const;

// Use proper error handling
try {
  await riskyOperation();
} catch (error) {
  logger.error('Operation failed', error);
  throw new ExtensionError('User-friendly message', ErrorSeverity.HIGH);
}
```

### Code Style

- **Formatting**: Use Prettier (automatic on save)
- **Linting**: Follow ESLint rules
- **Naming**: Use descriptive, camelCase names
- **Comments**: Document complex logic and public APIs
- **Imports**: Use absolute imports for src files

### File Organization

```
src/
├── types/           # TypeScript type definitions
├── utils/           # Utility functions and classes
├── components/      # Reusable components
├── background.ts    # Background script
├── content.ts       # Content script
└── popup/           # Popup UI files
```

### Security Guidelines

- **Input Validation**: Validate all user inputs
- **XSS Prevention**: Use secure DOM manipulation
- **CSP Compliance**: Follow Content Security Policy
- **Permissions**: Request minimal permissions
- **Data Protection**: Encrypt sensitive data

## Testing

### Test Structure

```typescript
// Unit test example
describe('BionicAlgorithm', () => {
  it('should calculate correct highlight length', () => {
    const algorithm = new BionicAlgorithm('- 0 1 1 2 0.4');
    expect(algorithm.calculateHighlightLength('reading')).toBe(3);
  });
});
```

### Testing Guidelines

- **Coverage**: Aim for 90%+ test coverage
- **Unit Tests**: Test individual functions and classes
- **Integration Tests**: Test component interactions
- **E2E Tests**: Test complete user workflows
- **Security Tests**: Test security measures

### Running Tests

```bash
# Run all tests
npm test

# Run with coverage
npm run test:coverage

# Run specific test file
npm test -- algorithm.test.ts

# Run tests in watch mode
npm test -- --watch
```

## Security

### Security First Approach

- **Threat Modeling**: Consider security implications
- **Input Validation**: Validate and sanitize all inputs
- **Output Encoding**: Properly encode outputs
- **Error Handling**: Don't expose sensitive information
- **Dependencies**: Keep dependencies updated

### Security Review Process

1. **Self Review**: Check your code for security issues
2. **Automated Scanning**: CI/CD runs security scans
3. **Manual Review**: Security-focused code review
4. **Testing**: Security testing with various inputs

### Reporting Security Issues

- **Private Disclosure**: Email security@bionicreader.dev
- **No Public Issues**: Don't create public GitHub issues
- **Responsible Disclosure**: Follow our security policy

## Documentation

### Documentation Standards

- **README**: Keep README.md updated
- **Code Comments**: Document complex logic
- **API Documentation**: Document public interfaces
- **Examples**: Provide usage examples
- **Changelog**: Update CHANGELOG.md

### Documentation Types

1. **Code Documentation**
   ```typescript
   /**
    * Processes text using bionic reading algorithm
    * @param text - The text to process
    * @param options - Processing options
    * @returns Processed text with bionic formatting
    */
   public processText(text: string, options: ProcessingOptions): string {
     // Implementation
   }
   ```

2. **User Documentation**
   - Installation guides
   - Usage instructions
   - Troubleshooting guides
   - FAQ sections

3. **Developer Documentation**
   - Architecture overview
   - API reference
   - Contributing guidelines
   - Development setup

## Release Process

### Version Management

- **Semantic Versioning**: Follow semver (MAJOR.MINOR.PATCH)
- **Changelog**: Update CHANGELOG.md for each release
- **Git Tags**: Tag releases in git
- **Release Notes**: Provide detailed release notes

### Release Checklist

- [ ] All tests pass
- [ ] Security scan clean
- [ ] Documentation updated
- [ ] Version bumped
- [ ] Changelog updated
- [ ] Release notes prepared
- [ ] Package signed (for production)

## Getting Help

### Communication Channels

- **GitHub Issues**: Bug reports and feature requests
- **GitHub Discussions**: General questions and ideas
- **Email**: Direct contact for sensitive issues

### Resources

- **Documentation**: [README.md](README.md)
- **Security Policy**: [SECURITY.md](SECURITY.md)
- **Enterprise Guide**: [ENTERPRISE.md](ENTERPRISE.md)
- **Code Examples**: Check the `examples/` directory

## Recognition

### Contributors

We recognize contributors in several ways:

- **Contributors List**: Listed in README.md
- **Release Notes**: Mentioned in release notes
- **GitHub**: Contributor statistics visible
- **Special Recognition**: Outstanding contributions highlighted

### Contribution Types

All contributions are valued, including:

- Code contributions
- Documentation improvements
- Bug reports and testing
- Feature suggestions
- Community support
- Security research

## License

By contributing to Bionic Reader Enhanced, you agree that your contributions will be licensed under the same license as the project (MIT License).

---

Thank you for contributing to Bionic Reader Enhanced! Your contributions help make reading faster and more accessible for everyone.

**Questions?** Feel free to reach out through GitHub issues or discussions.