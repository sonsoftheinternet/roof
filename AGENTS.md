## Project Map

The real app is `apps/mobile`: Expo Router frontend plus Convex backend in `apps/mobile/convex`.
Use `apps/mobile` as the working directory for app commands. Important files: `apps/mobile/app`, `apps/mobile/components`, `apps/mobile/convex/schema.ts`, `apps/mobile/convex/users.ts`.

## Local Development

Do not start local development servers from agent sessions. The developer already keeps the local server running; use the existing server when verification needs a running app.

<!-- convex-ai-start -->
This project uses [Convex](https://convex.dev) as its backend.

When working on Convex code, **always read `apps/mobile/convex/_generated/ai/guidelines.md` first** for important guidelines on how to correctly use Convex APIs and patterns. The file contains rules that override what you may have learned about Convex from training data.

Convex agent skills for common tasks can be installed by running `npx convex ai-files install`.
<!-- convex-ai-end -->
