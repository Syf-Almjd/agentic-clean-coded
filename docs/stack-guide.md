# Stack guide: languages agents are good and fast at

`/start` recommends from this table and **the user confirms**. Agents do best with:
lots of public code (better first attempts), static types (errors caught in seconds, not at runtime),
fast build and test loops (more fix rounds per hour), and one obvious way to do things.

| Layer | Recommended | Why agents do well | Choose instead when |
|---|---|---|---|
| Web | **TypeScript + Next.js** (template default) | Most common web stack. Types shared with backend through contracts. | Static marketing site: Astro. |
| Backend | **TypeScript + Fastify** (template default) | Same language as web, shares Zod contracts directly, fast tests with Vitest. | — |
| Backend, high throughput | **Go** | Fast compiles, small language, one formatting style, strong standard library. | Many concurrent connections, CPU-heavy work, small containers. |
| Backend, AI / data / ML | **Python + FastAPI**, typed with Pydantic and Pyright | Best AI and data libraries by far. | The service calls models, does data processing or ML. |
| Mobile | **Flutter / Dart** (template default) | One codebase for iOS and Android, fast hot reload, strong types. | Team is web-only: **React Native + Expo** in TypeScript shares code and types with web. |
| Database | **PostgreSQL**, plain SQL migrations | SQL is universal and agents write it well. | — |
| Infra | **Terraform, Helm, Docker** (template default) | Most common choice, the most examples to learn from. | — |

## Use with care
| Choice | Cost for agents |
|---|---|
| Rust, Scala, C++ | Slow compiles mean fewer fix rounds. Use only where performance demands it. |
| Niche languages or frameworks | Fewer examples, more invented APIs. Add a short AGENTS.md with real examples. |
| Heavy macros or metaprogramming | Code that doesn't look like what runs. Agents misread it. |
| Untyped JavaScript or Python | Errors show up late. Always add types. |

## Cost of leaving the defaults
The template's `service-kit`, service generator and contract tests are TypeScript. A Go or Python service needs its own small kit
(logs with request IDs, `/health`, `/ready`, error shape, contract validation from `openapi.json`). `/plan` adds that as the first task in that lane.
Record every stack choice as a decision in `docs/decisions/`.
