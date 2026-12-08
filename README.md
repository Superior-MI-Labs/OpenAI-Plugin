# Superior MI · ChatGPT integration

**One conversation. Connected tools. User-controlled access.**

[Project website](https://superior-mi-labs.github.io/OpenAI-Plugin/) · [Architecture](docs/ARCHITECTURE.md) · [Hosted staging](docs/HOSTED-PUBLIC.md) · [Bridge coordination](docs/BRIDGE.md) · [Security](SECURITY.md) · [Platform release program](https://github.com/Superior-MI-Labs/.github/blob/main/docs/architecture/PLATFORM-RELEASE-PROGRAM.md)

Independent development project by Superior MI Labs; not endorsed, approved or published by OpenAI.

## Current qualified scope

The authenticated hosted Streamable HTTP staging service exposes ten fixed, reviewed tools: diagnostic, four Nexus public research operations and five Visual Atlas public catalog operations. PR #18 was deployed and all ten were qualified through actual ChatGPT invocations after tool metadata refresh; see [hosted evidence](docs/HOSTED-PUBLIC.md). Public catalog access does not require the Browser Extension or a personal tunnel. This is a single-operator staging integration, not a public multi-user release.

The browser bridge is disconnected. The existing transport-independent gateway/admission/ticket modules and pinned companion tests qualify synthetic sessions, not real device authentication, enrollment, pairing or remote browser operations. No private application data, browser actions, native access or generic executor is exposed.

## Development

Node 22+.

```sh
npm ci --ignore-scripts
npm run audit
npm run check
npm test
npm start
```

The last command starts a local stdio MCP server, not a web server. The optional [private tunnel runbook](docs/PRIVATE-TEST.md) remains a developer-only historical/test route. GitHub Pages is documentation, not an MCP endpoint.

For local public Nexus tools, obtain a trusted reviewed checkout of [Nexus (Backyard-Theorists)](https://github.com/Superior-MI-Labs/Backyard-Theorists), build its catalog using its documented pipeline and set SMI_NEXUS_ROOT to the absolute checkout path in the server process environment. For Atlas, follow [Atlas public tools](docs/ATLAS-PUBLIC.md) using trusted source and independently verified catalog digest. Never accept source paths or expected digests from tool arguments. Restart to update the catalog.

Hosted staging uses the existing protected HTTP adapter, WorkOS token verification/introspection and a build-local pinned public bundle. See [hosted staging](docs/HOSTED-PUBLIC.md) for configuration and refresh; missing required authorization/catalog configuration fails closed. Do not provision new services or expand grants for routine qualification.

## Agent continuation

Follow the [organization release program](https://github.com/Superior-MI-Labs/.github/blob/main/docs/architecture/PLATFORM-RELEASE-PROGRAM.md) and [coordination issue #2](https://github.com/Superior-MI-Labs/.github/issues/2), then the [local coordination issue](https://github.com/Superior-MI-Labs/OpenAI-Plugin/issues/2). The plugin is a thin AI-specific projection over application-owned capabilities; the hosted gateway owns account/device transport only. Preserve the local Bridge Core as grant/routing authority. P0: reconcile exact qualification pins and release docs; P1: prove shared resource/relationship contracts using real Atlas and Nexus consumers; P2: isolate provider-neutral gateway interfaces only where evidence supports it; P3: live account/device proof, pairing and transport. Do not infer a public release or a live local bridge from successful fixture tests.

## Shared gateway dependency

The provider-neutral echo pilot is consumed from the private [Superior MI Platform](https://github.com/Superior-MI-Labs/Superior-MI-Platform) package pinned to an exact commit in package.json and package-lock.json. npm ci installs it from the reviewed Git source; no registry publication or new hosted service. Platform owns the original unit suites; this repository checks installed source parity and actual companion integration. This migration does not enable live enrollment or transport.
