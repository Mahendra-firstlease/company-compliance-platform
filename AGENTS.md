<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# Project Authentication & Environment Variable Rules

1. **Authentication Secret**:
   - The required and standard environment variable name is `NEXT_AUTH_SECRET` (fallback `AUTH_SECRET`).
   - NEVER add, reintroduce, or reference `NEXTAUTH_SECRET`.

2. **No NEXTAUTH_URL**:
   - DO NOT add, reintroduce, or reference `NEXTAUTH_URL` in code, configuration, or environment files.
   - Base domain and origin resolution are handled dynamically via request headers (`host`, `x-forwarded-proto`), canonical domain (`https://complianceportalindia.com`), or `NEXT_AUTH_URL`.

