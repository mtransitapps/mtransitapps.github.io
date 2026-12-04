const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { test } = require('node:test');
const vm = require('node:vm');

async function loadMapMarkers(zoom, fontLoaded = true) {
	const markers = [];
	const listeners = {};
	const map = {
		getZoom: () => zoom,
		addListener: (event, listener) => { listeners[event] = listener; }
	};
	const context = vm.createContext({
		URL,
		URLSearchParams,
		console,
		document: { currentScript: { src: 'https://example.com/scripts/map.js' } },
		window: { location: { href: 'https://example.com/', search: '' } },
		fetch: async () => ({
			ok: true,
			json: async () => ['3', '100', '2', 'unknown'].map(type_id => ({
				type_id, store: 'production', lat: '45', lng: '-73', color: '123456'
			}))
		}),
		google: { maps: {
			InfoWindow: function () {},
			LatLng: function () {},
			SymbolPath: { CIRCLE: 'circle' },
			Marker: function (options) {
				Object.assign(this, options);
				this.setIcon = icon => { this.icon = icon; };
				this.setLabel = label => { this.label = label; };
				this.addListener = () => {};
				markers.push(this);
			}
		} }
	});
	vm.runInContext(readFileSync(`${__dirname}/map.js`, 'utf8'), context);
	context.loadMarkerIconFont = () => Promise.resolve(fontLoaded);
	context.loadMarkers(map);
	await new Promise(resolve => setImmediate(resolve));
	return {
		markers,
		setZoom(value) {
			zoom = value;
			listeners.zoom_changed();
		}
	};
}

function assertCompactMarkers(markers) {
	assert.equal(markers.length, 4);
	for (const marker of markers) {
		assert.equal(marker.icon.path, 'circle');
		assert.equal(marker.icon.scale, 6.5);
		assert.equal(marker.icon.fillColor, '#123456');
		assert.equal(marker.icon.fillOpacity, 1);
		assert.equal(marker.icon.strokeColor, '#FFFFFF');
		assert.equal(marker.icon.strokeWeight, 1);
		assert.equal(marker.label, null);
	}
}

test('initial zoom levels of 5 or less use half-size circles without type icons', async () => {
	for (const zoom of [0, 4, 5]) {
		const { markers } = await loadMapMarkers(zoom);
		assertCompactMarkers(markers);
	}
});

test('zooming across 5 hides and restores type icons and full marker size', async () => {
	const { markers, setZoom } = await loadMapMarkers(6);
	const labels = markers.map(marker => marker.label);
	assert.deepEqual(labels.map(label => label && label.text),
		['directions_bus', 'directions_bike', 'directions_railway', null]);
	for (const zoom of [5, 5.1, 4, 6]) {
		setZoom(zoom);
		if (zoom <= 5) {
			assertCompactMarkers(markers);
		} else {
			markers.forEach((marker, index) => {
				assert.equal(marker.icon.scale, 13);
				assert.equal(marker.label, labels[index]);
			});
		}
	}
});

test('markers remain plain when the type icon font is unavailable', async () => {
	const { markers, setZoom } = await loadMapMarkers(5, false);
	assertCompactMarkers(markers);
	setZoom(6);
	for (const marker of markers) {
		assert.equal(marker.icon.scale, 13);
		assert.equal(marker.label, null);
	}
});
