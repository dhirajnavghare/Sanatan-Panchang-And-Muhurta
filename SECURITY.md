# Security Policy

## Supported Versions

We provide security updates and patches for the current release of Sanatan:

| Version | Supported          |
| ------- | ------------------ |
| 1.0.x   | :white_check_mark: |
| < 1.0.0 | :x:                |

## Reporting a Vulnerability

The safety and privacy of our devotees and users is paramount. All core Panchang, Muhurta, Festival, and Prayer features operate **100% offline with zero user tracking or ad SDKs**. The optional **Project (Updates & Feedback)** tab (`src/services/projectApi.ts`) communicates over HTTPS with `https://dhirajnavghare.com/api/v1/public/*` (using a publishable project key, overridable via `EXPO_PUBLIC_SANATAN_PROJECT_KEY`) only for public changelog, contributors, and user-submitted feedback/bug reports. We take all potential vulnerabilities seriously (including API abuse/rate-limiting, local storage integrity, dependency vulnerabilities, and bundle tampering).

If you discover a potential security vulnerability, please follow these steps:

1. **Do not create a public GitHub issue.**
2. Send an email to the repository owner or use GitHub Private Vulnerability Reporting under the **Security** tab of the repository.
3. Include:
   - Description of the issue
   - Reproduction steps or proof-of-concept
   - Potential impact
4. We will acknowledge receipt within 48 hours and work with you on a coordinated disclosure and patch release.
