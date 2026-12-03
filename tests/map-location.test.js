const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const script = fs.readFileSync('scripts/map.js', 'utf8');

async function initialize(search, options = {}) {
	const requests = [];
	const warnings = [];
	let click;
	let map;
	let permissionQueries = 0;
	let deviceRequests = 0;
	function LatLng(lat, lng) {
		this.lat = lat;
		this.lng = lng;
	}
	function Map(element, mapOptions) {
		this.center = mapOptions.center;
		this.setCenter = center => { this.center = center; };
		map = this;
	}
	const context = {
		URL,
		URLSearchParams,
		Promise,
		Number,
		console: { warn: (...args) => warnings.push(args), info() {}, error() {} },
		window: { location: { href: 'https://example.com/', search } },
		document: {
			currentScript: { src: 'https://example.com/scripts/map.js' },
			readyState: 'complete',
			getElementById(id) {
				if (id === 'my-location-btn') {
					return { addEventListener(event, handler) { click = handler; } };
				}
				return null;
			}
		},
		navigator: {
			permissions: {
				query() {
					permissionQueries++;
					return Promise.resolve({ state: options.permission || 'prompt' });
				}
			},
			geolocation: {
				getCurrentPosition(success) {
					deviceRequests++;
					success({ coords: { latitude: 10, longitude: 20 } });
				}
			}
		},
		google: { maps: { LatLng, Map, InfoWindow: function () {} } },
		fetch(url) {
			requests.push(url);
			if (url === 'https://ipwho.is/') {
				return Promise.resolve(options.ipFails
					? { ok: false, status: 500 }
					: { ok: true, json: () => Promise.resolve({ success: true, latitude: 30, longitude: 40 }) });
			}
			return Promise.resolve({ ok: true, json: () => Promise.resolve([]) });
		}
	};
	vm.runInNewContext(script, context);
	context.window.initMap();
	await new Promise(resolve => setImmediate(resolve));
	return {
		map, requests, warnings, click,
		get permissionQueries() { return permissionQueries; },
		get deviceRequests() { return deviceRequests; }
	};
}

function assertCenter(map, lat, lng) {
	assert.equal(map.center.lat, lat);
	assert.equal(map.center.lng, lng);
}

test('valid location sets the initial center without automatic location lookup', async () => {
	for (const [search, lat, lng] of [
		['?location=45.5230433,-73.5814131', 45.5230433, -73.5814131],
		['?beta=true&location=%20-90%20%2C%2B180%20', -90, 180],
		['?location=0,0', 0, 0]
	]) {
		const result = await initialize(search, { permission: 'granted' });
		assertCenter(result.map, lat, lng);
		assert.equal(result.permissionQueries, 0);
		assert.equal(result.deviceRequests, 0);
		assert.ok(!result.requests.includes('https://ipwho.is/'));
	}
});

test('the location button still explicitly requests device location', async () => {
	const result = await initialize('?location=1,2');
	result.click();
	assertCenter(result.map, 10, 20);
	assert.equal(result.deviceRequests, 1);
});

test('absent or invalid locations use existing automatic location and fallback', async () => {
	for (const value of ['', '1', '1,', ',2', '1,2,3', '91,0', '-90,-181', 'NaN,2', '1foo,2', '0x10,2', '1e2,2']) {
		const result = await initialize('?location=' + encodeURIComponent(value));
		assertCenter(result.map, 30, 40);
		assert.ok(result.requests.includes('https://ipwho.is/'));
		assert.ok(result.warnings.some(args => args[0] === 'Invalid location URL parameter:'));
	}
	const granted = await initialize('', { permission: 'granted' });
	assertCenter(granted.map, 10, 20);
	assert.ok(!granted.requests.includes('https://ipwho.is/'));

	const fallback = await initialize('?location=invalid', { ipFails: true });
	assertCenter(fallback.map, 45.5230433, -73.5814131);
});
