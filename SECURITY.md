# Security policy

## Reporting a vulnerability

Please report privately. Do not open a public issue for a vulnerability that could expose user data,
authentication, or the deployment.

1. Use GitHub's **Security → Report a vulnerability** flow when it is enabled for this repository.
2. Otherwise, use the contact published by the running deployment at `/.well-known/security.txt`
   (RFC 9116), which is also the address the site footer and About page show.

Include the affected route or procedure, the conditions that trigger the issue, and the smallest
reproduction you can share. Please do not test against another person's account, run denial-of-service
traffic, or access data that is not yours.

## Scope

This policy covers the web app, the API and Better Auth integration, the database schema, and the
repository's build and deployment configuration. Third-party services are out of scope; report those
to their own security teams.
