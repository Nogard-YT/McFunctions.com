import type { RouterOnChangeArgs } from 'preact-router'
import { Router } from 'preact-router'
import '../styles/global.css'
import '../styles/nodes.css'
import { Analytics } from './Analytics.js'
import { Header } from './components/index.js'
import { Changelog, Convert, Customized, Generator, Generators, Guide, Guides, Home, LegacyPartners, Partners, Sounds, Transformation, Versions, WhatsNew, Worldgen } from './pages/index.js'
import { cleanUrl } from './Utils.js'

const SITE_URL = 'https://mcfunctions.com'

// Query strings (presets, tabs, shared links) don't make a separate page, so
// they're left out, except ?id= on /versions/, which shows one version each.
// This matches the canonical links scripts/seo.js puts in the static pages.
function updateCanonical(url: string) {
	const [pathname, query] = url.split('?')
	const path = cleanUrl(pathname)
	const versionId = path === '/versions/' ? new URLSearchParams(query).get('id') : null
	let link = document.querySelector('link[rel="canonical"]') as HTMLLinkElement
	if (!link) {
		link = document.createElement('link')
		link.rel = 'canonical'
		document.head.appendChild(link)
	}
	link.href = `${SITE_URL}${path}${versionId ? `?id=${encodeURIComponent(versionId)}` : ''}`
}

export function App() {
	const changeRoute = (e: RouterOnChangeArgs) => {
		window.dispatchEvent(new CustomEvent('replacestate'))
		updateCanonical(e.url)
		const path = cleanUrl(e.url)
		// Needs a timeout to ensure the title is set correctly
		setTimeout(() => Analytics.pageview(path))
	}

	return <>
		<Header />
		<Router onChange={changeRoute}>
			<Home path="/" />
			<Generators path="/generators" />
			<Worldgen path="/worldgen" />
			<Partners path="/partners" />
			<LegacyPartners path="/partners/:id" />
			<Sounds path="/sounds" />
			<Changelog path="/changelog" />
			<Versions path="/versions" />
			<Transformation path="/transformation" />
			<Customized path="/customized" />
			<Convert path="/convert" />
			<Convert path="/convert/:formats" />
			<WhatsNew path="/whats-new" />
			<Guides path="/guides" />
			<Guide path="/guides/:id" />
			<Generator default />
		</Router>
	</>
}
