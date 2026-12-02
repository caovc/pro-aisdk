# Search and extraction Blocks

Chromium rendered each public directory image and the local result panel. The reference cards show expanded text results on white backgrounds, with nested lists, source URLs and short notes. Each Fieldwork route works against three original, linked studio documents served with the site. The search and parsing interactions run in the browser. Opening the downloadable MIT registry package gives the original integration and its server requirements.

| Local ID | Public frame and local behavior | Remaining scope |
| --- | --- | --- |
| [free-basics-tool-search-exa](https://caovc.github.io/pro-aisdk/#free-basics-tool-search-exa) | Dated, linked results and text excerpts. Search ranks the local corpus by title and body and handles no matches. | Live Exa retrieval and ranking. |
| [free-basics-tool-search-firecrawl](https://caovc.github.io/pro-aisdk/#free-basics-tool-search-firecrawl) | Research findings above source notes. Search, narrow the source and open relevant extracts. | Firecrawl search, crawling and model synthesis. |
| [free-basics-tool-scrape-cheerio](https://caovc.github.io/pro-aisdk/#free-basics-tool-scrape-cheerio) | Separate lists of linked documents and image URLs. Select a document or extract links and image references from pasted HTML. | Parsing here uses the browser DOM. Server-side fetching and Cheerio are available through the source package. |
| [free-basics-tool-scrape-jina](https://caovc.github.io/pro-aisdk/#free-basics-tool-scrape-jina) | A nested reading outline with supporting source links. Changing or pasting a document rebuilds its sections and facts. | Jina Reader, rendering remote sites and model-written summaries. |
| [free-basics-tool-scrape-markdown-new](https://caovc.github.io/pro-aisdk/#free-basics-tool-scrape-markdown-new) | A readable document with headings, lists and sources. The Markdown view and clipboard use the same extracted content. | Remote Markdown.new conversion, full HTML-to-Markdown fidelity and PDF ingestion. |

The browser regression selects a source, exercises a no-match search, pastes a fresh document through all three parsers, checks the resulting links or hierarchy and restores the original. It also checks the registry download on every free Block. [Browser test](../../tests/registry-blocks.mjs)
