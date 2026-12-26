# Diagrams

Seven editable Mermaid diagrams, prepared 15 Dec 2026 from `v1.2-development` at `94ad82e`. Each `.mmd` file is the source; `rendered/*.svg` are generated previews and can be regenerated. Every diagram was validated with the Mermaid 11 parser on 15 Dec.

| File | Shows | Built from |
| --- | --- | --- |
| `01-product-ecosystem.mmd` | Users, evidence sources, app, storage; deferred modules dashed | Config, stages, owner decision 3 |
| `02-user-journey.mmd` | Landing to report, quota and identity branches, My audits, expiry | Routes and components |
| `03-evidence-pipeline.mmd` | The 11 audit stages in order | `lib/audit/job.ts` STAGE_ORDER |
| `04-module-relationships.mmd` | How modules feed the perception gap, opportunity and action | Direction A (owner decision 2) |
| `05-technical-architecture.mmd` | Browser, Vercel functions, Redis, Gemini, Tavily, YouTube; safe fetcher pending | Code and config |
| `06-recommendation-overclaim.mmd` | How a drafted fix is kept, reworded or dropped | `lib/audit/stages/synthesis.ts`, `lib/evidence/overclaim.ts` |
| `07-roadmap-dependencies.mmd` | Release gate, PR dependencies, F1 to F6, deferred work | Owner decisions of 15 Dec; Claude recommendations |

GitHub renders `.mmd` content when it is placed in a fenced `mermaid` block inside Markdown; the files can also be opened in mermaid.live.
