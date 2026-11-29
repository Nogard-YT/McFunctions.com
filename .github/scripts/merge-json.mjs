// Three-way merge of JSON files, key by key, for resolving upstream sync conflicts.
//
// Usage: node merge-json.mjs <base.json> <ours.json> <theirs.json> > merged.json
//
// A value changed on only one side takes that side's change, so keys the fork
// added or customized survive alongside upstream's additions. Key order follows
// upstream, with fork-only keys kept after the same neighbour as in the fork.
// Exits 1 (printing the paths) if both sides changed the same value differently.
import { readFileSync } from 'node:fs'

const [basePath, oursPath, theirsPath] = process.argv.slice(2)
if (!theirsPath) {
	console.error('Usage: node merge-json.mjs <base.json> <ours.json> <theirs.json>')
	process.exit(2)
}

const theirsText = readFileSync(theirsPath, 'utf8')
const base = JSON.parse(readFileSync(basePath, 'utf8'))
const ours = JSON.parse(readFileSync(oursPath, 'utf8'))
const theirs = JSON.parse(theirsText)

const conflicts = []
const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
const get = (obj, key) => isObject(obj) && Object.hasOwn(obj, key) ? obj[key] : undefined

// undefined stands for "key absent", so deletions merge like any other change
function merge(b, o, t, path) {
	if (isObject(o) && isObject(t)) {
		const result = {}
		for (const key of keyOrder(o, t)) {
			const value = merge(get(b, key), get(o, key), get(t, key), [...path, key])
			if (value !== undefined) result[key] = value
		}
		return result
	}
	if (same(o, t) || same(t, b)) return o
	if (same(o, b)) return t
	conflicts.push(path.join('.'))
	return o
}

function keyOrder(o, t) {
	const keys = Object.keys(t)
	let prev = -1
	for (const key of Object.keys(o)) {
		const i = keys.indexOf(key)
		if (i >= 0) {
			prev = i
		} else {
			keys.splice(++prev, 0, key)
		}
	}
	return keys
}

const merged = merge(base, ours, theirs, [])
if (conflicts.length > 0) {
	console.error(`Both sides changed: ${conflicts.join(', ')}`)
	process.exit(1)
}

const indent = theirsText.match(/^([ \t]+)"/m)?.[1] ?? '  '
process.stdout.write(JSON.stringify(merged, null, indent) + (theirsText.endsWith('\n') ? '\n' : ''))
