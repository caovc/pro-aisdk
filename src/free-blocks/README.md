# Free block source bundles

Each `free-<slug>` route lists its source files, attribution, prerequisites, download, and shadcn installation preview. The static site serves installable registry JSON. Run application code in a compatible local project. Changes to the independent interactive demos belong in their own source directories.

## Evidence and refresh

On 2026-12-02 the public catalog marked these 30 blocks Free. The terms cover free patterns under MIT. Each bundle installs its own copyright and license notice. The index in `items.json` records the public pattern page, exact source URL, SHA-256 of the retrieved body, redistributed files, and installation scope. [Upstream license](https://www.aisdkagents.com/terms)

25 inputs came from public, unauthenticated JSON registry responses. Five Workflow DevKit registry requests returned 404. Their public pattern pages exposed the code and identified the pattern as free. The SHA-256 for each of those five items identifies the retrieved HTML page. When refreshing, confirm the current Free designation and current terms before reading source. Preserve actual upstream spellings in IDs and URLs.

The source collection includes 13 adapted Next.js packages, five tool server packages, four audio server-action packages, five workflow modules and three chat fixture pages. The chat pages use local layout and upstream MIT reply fixtures. Audio, tool and workflow subsets identify the server files available to integrate with a separately supplied UI. Downloadable source excludes upstream branding, media and premium UI registry dependencies. Review file targets before installing into an existing project.

## Validation

The CI registry test matches every package to the public inventory, checks target paths, attribution and source URLs, and parses every TypeScript source file.

All 30 JSON files passed `shadcn@4.23.1 add <file> --dry-run` in a clean, configured Next.js fixture. Each plan included all of the package's advertised file targets and its MIT notice. Three adapted chat pages were also mounted in Next.js 16.4.6 and exercised in Chromium. Each rendered, accepted a typed message and displayed its local reply. The six basic text and object downloads also passed strict TypeScript checks and real HTTP model calls from six separate Next.js hosts. The two streaming checks verified partial rendering before releasing the final response. [Basics registry acceptance](../../docs/visual/free-basics-packages.md) Provider-backed behavior and Workflow DevKit execution require separate integration checks. Runtime key names are taken from the upstream registry metadata. Keep values on the server.

The five Workflow DevKit previews support deterministic browser execution on Pages and a loopback SQLite worker in a local checkout. Start `node server/workflow-runs.mjs` and `npm run dev` in separate terminals, then use **Self-hosted workflow worker** in any of the five previews. The worker records stage visits and original input, keeps running when tabs close and accepts recovery by run link or ID. [Worker setup, test commands and hosted-runtime gaps](../../docs/visual/free-workflows.md)

The five search/extraction previews can import a saved HTML document with its public base address. Run `npm run dev:api` with the Vite development server for the HTTP panel, Cheerio and the optional reader/search adapters. The Exa registry download includes the licensed server helper imported by its route. [Provider contracts, setup and live acceptance](../../docs/visual/free-web.md)

Six text and menu previews also exercise the shared local HTTP service. Their individual runtime results and the installable packages’ SDK compatibility checks appear in [Basic text and object generation](previews/BASICS.md).
