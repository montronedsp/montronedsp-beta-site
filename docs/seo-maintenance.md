# Website generation and SEO checks

GitHub Pages serves static HTML, CSS, images, and small browser scripts. The existing Pages workflow runs qualification on pull requests and publishes an artifact only from main. The generated tree is the deployable website.

## Edit and qualify

- Edit product page copy and imagery in site-src/products/. The five product presentations share the shell and studio header. The home and catalogue share the same collection cards.
- Edit paths, metadata, translations eligible for indexing, and verified product facts in site-src/routes.mjs. Edit Italian body and interface strings in locales/it.json. English content comes from the authored HTML. Keep the product heading, descriptions, structured data and visible purchase and download information in agreement.
- Keep external product identifiers intact even where the public brand changed. The MX2 store SKU and SoundCloud playlist still use their original identifiers.
- Check every change locally with Node 24, Python 3, and Bash using the command below. It checks the BUILD mount, can install the locked parser and Chromium test runner in its project directory, generates twice, compares every output byte, and runs structural and browser checks. Set SITE_TOOLING and PLAYWRIGHT_BROWSERS_PATH to reuse the locked tooling from BUILD. Local results are under /run/media/deck/BUILD/MontroneDSP-Web-SEO/site/.

    bash scripts/qualify-seo.sh

The static checker verifies the exact canonical inventory, parsed HTML, crawl rules, reciprocal alternates, static links and media, and product schema. The Chromium suite uses a local HTTP server. Its third-party fixtures exercise embed loading and checkout markup without paying, downloading, activating a license, or submitting a form. Run Lighthouse separately when changing CSS, image loading or third-party integrations.

## Canonicals and historical links

The default language is English. Only complete Italian pages have an Italian canonical, reciprocal hreflang, and an English x-default. Italian product links are ordinary static links. A manual language choice follows paired links, including when leaving an English-only resource. Browsers do not choose a route based on their language. Existing lang parameters are accepted on incoming links, and other query parameters and recognized anchors survive migration.

Both / and /products.html accept the original product fragments. GitHub Pages does not receive the fragment in the request, so the browser uses location.replace. A direct static /products/martello/ compatibility page also links to MX2 in HTML, including with JavaScript off. /products.html itself is the catalogue. The production host serves both ALS Converter forms with HTTP 200. Its preferred URL is /alsconverter.html, and that is the only one in the sitemap.

The build emits sitemap.xml from the eligible canonical registry. Update lastmod when a page’s content, structured data or links have materially changed. Use a verified date and omit it when unknown. Keep noindex pages accessible to crawlers so they can read their directives.

## Media

The Adriatica and Montrone Mono faces have Latin WOFF2 subsets for English and Italian. Their original faces remain available for other characters. For a licensed replacement, use FontTools pyftsubset and its Brotli dependency on BUILD, use the Unicode ranges in the stylesheets, preserve OpenType layout features and license records, and keep the original faces as fallbacks. Compare real rendered text before shipping a replacement.

Product social cards are 1200 × 630 JPEGs. SWARA XT, MX2 and Aura Shimmer cards use real product imagery. LAYA and Membrana cards use the existing wordmarks. Keep LAYA’s seven named capture slots in its template. When owner-approved images arrive, keep each slot’s data attribute, give the image an accurate English and Italian text alternative, and use WebP variants at or below the source dimensions with srcset, sizes, width and height. Only the main image should receive high fetch priority. For a new hero update its screenshot and social image metadata in the registry, and keep the preview status until the owner confirms a release. Load the SoundCloud player as the audio section approaches the viewport. Keep the direct playlist link and the noscript player.

## After an authorized deployment

1. Confirm the deployment marker is the approved commit. Open the production sitemap, robots.txt and every path below over HTTPS. Check successful responses, source canonicals, language and robots. Spot-check non-www and HTTP redirects, the ALS Converter alias, and both sets of fragment bookmarks with a campaign parameter.
2. In Google Search Console, select the existing verified property covering https://www.montronedsp.com/. If the property is missing, use the authorized owner account and select the HTTPS www URL-prefix property. Use an existing verification method. If none is available, arrange a separate owner-approved ownership verification. [Google Search Console](https://search.google.com/search-console) · [Google’s ownership steps](https://support.google.com/webmasters/answer/9008080)
3. Open **Sitemaps**, submit https://www.montronedsp.com/sitemap.xml, and later confirm **Success** and the discovered URL count. In Bing Webmaster Tools, select the verified site or import the verified Google Search Console property, then open **Sitemaps**, submit the same URL, and review its status. [Bing Webmaster Tools](https://www.bing.com/webmasters/)
4. In Google’s **URL Inspection**, enter each full URL from the list below. Choose **Test live URL**. Check crawl permissions, rendered HTML and screenshot, accessible assets and the declared canonical. Open the normal inspection result separately for the indexed version and Google-selected canonical. For a few high-priority pages, use **Request indexing** after a successful live test. Repeat index coverage and canonical checks in Bing **URL Inspection**.
5. Run the Rich Results Test and Schema Markup Validator separately. Product breadcrumb markup can be tested after deploy. Google currently requires a qualifying rating or review for its software-app rich result. These pages do not assert ratings or qualifying reviews. [Rich Results Test](https://search.google.com/test/rich-results) · [Schema Markup Validator](https://validator.schema.org/) · [Google software application requirements](https://developers.google.com/search/docs/appearance/structured-data/software-app)
6. Monitor **Page indexing**, **Core Web Vitals** and **Performance**. Filter the Performance report by each canonical URL and by query. Record crawler access, technical indexability, sitemap or inspection submission, indexed status, impressions and query ranking as separate observations.

| Product | English | Italian |
| --- | --- | --- |
| SWARA XT | /products/swara-xt/ | /it/products/swara-xt/ |
| MX2 | /products/mx2/ | /it/products/mx2/ |
| Aura Shimmer | /products/aura-shimmer/ | /it/products/aura-shimmer/ |
| LAYA | /products/laya/ | /it/products/laya/ |
| Membrana | /products/membrana/ | /it/products/membrana/ |

Before merge, abandon the PR to leave the existing deployment intact. After merge, revert the merge or its squashed equivalent with a reviewed revert PR, let the existing main workflow publish it, and verify the resulting deployment marker. Use the same change approval process for either direction.
