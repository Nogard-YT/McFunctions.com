// Post-build SEO for McFunctions.com. For every prerendered page in dist/ it sets
// the right <title>, adds the canonical link, a meta description, social preview
// tags (Open Graph, Twitter) and structured data, then writes sitemap.xml and
// sitemap.txt. It also creates the pages vite.config.js doesn't prerender.
//
// This lives in its own file, not in vite.config.js or index.html, so that the
// daily merge from upstream (misode.github.io) doesn't run into conflicts.
//
// To give link previews an image, add a 1200x630 PNG at public/og-image.png.
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'fs'
import { createRequire } from 'module'
import { join, relative } from 'path'

const require = createRequire(import.meta.url)
const config = require('../src/config.json')
const English = require('../src/locales/en.json')

const SITE_URL = 'https://mcfunctions.com'
const SITE_NAME = 'McFunctions.com'
const THEME_COLOR = '#088cdb' // --accent-primary in src/styles/global.css
const DIST = 'dist'
const OG_IMAGE = existsSync('public/og-image.png') ? `${SITE_URL}/og-image.png` : undefined

// Same version list the app puts in document.title (see src/app/contexts/Title.tsx)
function versions({ minVersion, maxVersion } = {}) {
	const ids = config.versions.map(v => v.id)
	const min = Math.max(0, ids.indexOf(minVersion))
	const max = ids.indexOf(maxVersion)
	const range = ids.slice(min, max === -1 ? undefined : max + 1)
	return range.filter(v => v.length === 4 || range.length <= 3).slice(-3).join(', ')
}

const title = (text, versionRange) => `${text} - Minecraft ${versions(versionRange)}`
const format = (key, ...args) => args.reduce((s, arg, i) => s.replace(`%${i}%`, arg), English[key])

const HOME = { name: SITE_NAME, path: '/' }
const GENERATORS = { name: English['title.generators'], path: '/generators/' }
const WORLDGEN = { name: English['title.worldgen'], path: '/worldgen/' }
const PARTNERS = { name: English['title.partners'], path: '/partners/' }
const CONVERT = { name: English['title.convert'], path: '/convert/' }
const CONVERT_VERSIONS = { minVersion: '1.20.5' }
const v = versions()

const mods = [...new Set(config.generators.map(g => g.dependency).filter(Boolean))]
	.map(id => English[`partner.${id}`])
	.filter(Boolean)

/**
 * create: vite.config.js doesn't prerender this page, so copy it from index.html
 * canonical: false when src/app/App.tsx sets the canonical link instead
 * @type {{ path: string, file: string, title: string, description: string, parent?: { name: string, path: string }, name?: string, noindex?: boolean, create?: boolean, canonical?: false }[]}
 */
const pages = [
	{
		path: '/',
		file: 'index.html',
		title: title(English['title.home']),
		description: `Free online data pack generators for Minecraft ${v}. Create loot tables, recipes, advancements, worldgen and more in a visual editor.`,
	},
	{
		path: '/generators/',
		title: title(English['title.generators']),
		description: `Every generator on ${SITE_NAME} for Minecraft ${v}: loot tables, recipes, predicates, advancements, tags, resource pack files and more.`,
	},
	{
		path: '/worldgen/',
		title: title(English['title.worldgen']),
		description: `Worldgen generators for Minecraft ${v}. Create custom biomes, noise settings, density functions, structures and features for your data pack.`,
	},
	{
		path: '/partners/',
		title: title(English['title.partners']),
		description: `Data pack generators for Minecraft mods, including ${mods.slice(0, 6).join(', ')} and more.`,
	},
	{
		path: '/sounds/',
		title: title(English['title.sounds']),
		description: 'Browse, play and mix every vanilla Minecraft sound, and copy the matching /playsound commands.',
	},
	{
		path: '/changelog/',
		title: title(English['title.changelog']),
		description: 'A technical changelog of data pack and resource pack changes across Minecraft Java Edition versions.',
	},
	{
		path: '/versions/',
		title: title(English['title.versions']),
		description: 'Explore every Minecraft Java Edition version, with release dates, data pack and resource pack formats, and changes.',
		// This page also serves every /versions/?id=..., each its own canonical page
		canonical: false,
	},
	{
		path: '/guides/',
		title: title(English['title.guides']),
		description: 'Data pack guides for Minecraft, now hosted on the Minecraft Wiki: custom structures, world generation and more.',
	},
	{
		path: '/transformation/',
		title: title(English['title.transformation']),
		description: 'Visualize Minecraft display entity transformations in 3D and see the resulting transformation matrix.',
	},
	{
		path: '/customized/',
		title: title(English['title.customized']),
		description: 'Customize Minecraft world generation without writing JSON: adjust ores, structures and biomes, then download the data pack.',
	},
	{
		path: '/whats-new/',
		title: title(English['title.whats_new']),
		description: English['whats_new.description'],
		create: true,
	},
	{
		path: '/convert/',
		title: title(English['title.convert'], CONVERT_VERSIONS),
		description: `Convert between /give commands, loot tables, item modifiers and recipe outputs for Minecraft ${versions(CONVERT_VERSIONS)}.`,
		create: true,
	},
	...config.generators.map(gen => {
		const name = English[`generator.${gen.id}`] ?? gen.id
		const genVersions = versions(gen)
		const tags = gen.tags ?? []
		const mod = English[`partner.${gen.dependency}`]
		return {
			path: `/${gen.url}/`,
			name: format('title.generator', name),
			title: title(format('title.generator', name), gen),
			parent: tags.includes('partners') ? PARTNERS : tags.includes('worldgen') ? WORLDGEN : GENERATORS,
			description: tags.includes('partners') && mod
				? `Free online ${name} generator for the ${mod} mod. Create ${mod} JSON files in a visual editor with built-in error checking.`
				: tags.includes('assets')
					? `Free online ${name} generator for Minecraft ${genVersions}. Build resource pack ${name} JSON in a visual editor with built-in error checking.`
					: tags.includes('worldgen')
						? `Free online ${name} generator for Minecraft ${genVersions}. Build custom world generation for your data pack in a visual editor with error checking.`
						: `Free online ${name} generator for Minecraft ${genVersions}. Build data pack ${name} JSON in a visual editor with built-in error checking.`,
		}
	}),
	...['give-command', 'loot-table', 'item-modifier', 'recipe-output'].flatMap((from, _, formats) => formats
		.filter(to => to !== from)
		.map(to => {
			const label = (id) => id === 'give-command' ? '/give command' : English[`convert.format.${id}`]
			const name = format('title.convert.formats', English[`convert.format.${from}`], English[`convert.format.${to}`])
			return {
				path: `/convert/${from}-to-${to}/`,
				name,
				title: title(name, CONVERT_VERSIONS),
				parent: CONVERT,
				description: `Convert a Minecraft ${label(from)} to ${/^[aeiou]/i.test(label(to)) ? 'an' : 'a'} ${label(to)} instantly. Free online converter for Minecraft ${versions(CONVERT_VERSIONS)}.`,
			}
		})),
	// These only link to the Minecraft Wiki, where the guides moved
	...config.legacyGuides.map(guide => ({
		path: `/guides/${guide.id}/`,
		title: title(guide.title),
		description: `The "${guide.title}" guide has moved to the Minecraft Wiki.`,
		noindex: true,
	})),
	{
		path: null,
		file: '404.html',
		title: '404',
		description: English['not_found.description'],
		noindex: true,
	},
]

const escape = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

function structuredData(page) {
	if (page.path === '/') {
		return {
			'@context': 'https://schema.org',
			'@type': 'WebSite',
			name: SITE_NAME,
			alternateName: 'McFunctions',
			url: `${SITE_URL}/`,
		}
	}
	if (page.noindex || !page.path) return undefined
	const trail = [HOME, page.parent, { name: page.name ?? page.title.replace(/ - Minecraft .*$/, ''), path: page.path }]
		.filter(Boolean)
	return {
		'@context': 'https://schema.org',
		'@type': 'BreadcrumbList',
		itemListElement: trail.map((crumb, i) => ({
			'@type': 'ListItem',
			position: i + 1,
			name: crumb.name,
			item: `${SITE_URL}${crumb.path}`,
		})),
	}
}

function headTags(page) {
	const url = page.path ? `${SITE_URL}${page.path}` : undefined
	const tags = url && page.canonical !== false ? [`\t<link rel="canonical" href="${url}">`] : []
	const meta = [
		['name', 'description', page.description],
		page.noindex && ['name', 'robots', 'noindex'],
		['name', 'theme-color', THEME_COLOR],
		['property', 'og:type', 'website'],
		['property', 'og:site_name', SITE_NAME],
		['property', 'og:title', page.title],
		['property', 'og:description', page.description],
		url && ['property', 'og:url', url],
		OG_IMAGE && ['property', 'og:image', OG_IMAGE],
		['name', 'twitter:card', OG_IMAGE ? 'summary_large_image' : 'summary'],
	].filter(Boolean)
	tags.push(...meta.map(([attr, key, value]) => `\t<meta ${attr}="${key}" content="${escape(value)}">`))
	const data = structuredData(page)
	if (data) {
		// Escape "<" so the JSON can never close the script tag
		tags.push(`\t<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`)
	}
	return tags.join('\n') + '\n'
}

function findHtmlFiles(dir) {
	return readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
		const path = join(dir, entry.name)
		if (entry.isDirectory()) return findHtmlFiles(path)
		return entry.name.endsWith('.html') ? [relative(DIST, path).replace(/\\/g, '/')] : []
	})
}

// The version pages are listed in the sitemap but share /versions/index.html
async function versionPaths() {
	try {
		const res = await fetch('https://raw.githubusercontent.com/misode/mcmeta/summary/versions/data.min.json')
		if (!res.ok) throw new Error(`HTTP ${res.status}`)
		const versions = await res.json()
		return versions.map(v => `/versions/?id=${encodeURIComponent(v.id)}`)
	} catch (e) {
		console.warn(`⚠️  SEO: couldn't fetch the version list, so the sitemap won't include version pages (${e.message})`)
		return []
	}
}

const fileOf = (page) => page.file ?? `${page.path.slice(1)}index.html`

// Copy before index.html itself gets the home page's tags below
for (const page of pages.filter(page => page.create && !existsSync(join(DIST, fileOf(page))))) {
	mkdirSync(join(DIST, page.path), { recursive: true })
	copyFileSync(join(DIST, 'index.html'), join(DIST, fileOf(page)))
}

const pageByFile = new Map(pages.map(page => [fileOf(page), page]))
for (const file of findHtmlFiles(DIST)) {
	const page = pageByFile.get(file)
	if (!page) {
		console.warn(`⚠️  SEO: no metadata for dist/${file}, add it to scripts/seo.js`)
		continue
	}
	page.done = true
	const path = join(DIST, file)
	let html = readFileSync(path, 'utf8')
	if (html.includes('<meta name="description"')) continue
	html = html.replace(/<title>.*?<\/title>/, `<title>${escape(page.title)}</title>`)
	html = html.replace(/[ \t]*<link rel="canonical"[^>]*>\r?\n?/g, '')
	html = html.replace('</head>', `${headTags(page)}</head>`)
	writeFileSync(path, html)
}

const missing = pages.filter(page => !page.done)
if (missing.length > 0) {
	console.error(`❌ SEO: pages missing from dist/: ${missing.map(fileOf).join(', ')}`)
	process.exit(1)
}

const urls = [
	...pages.filter(page => page.path && !page.noindex).map(page => page.path),
	...await versionPaths(),
].map(path => `${SITE_URL}${path}`)
const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(url => `  <url><loc>${escape(url)}</loc></url>`).join('\n')}
</urlset>
`
writeFileSync(join(DIST, 'sitemap.xml'), xml)
writeFileSync(join(DIST, 'sitemap.txt'), urls.join('\n') + '\n')

console.log(`✅ SEO tags added to ${pages.length} pages, sitemap has ${urls.length} URLs`)
