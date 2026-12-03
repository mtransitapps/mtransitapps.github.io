mtransitapps.github.io
======================

MonTransit Website

Use `?location=latitude,longitude` to set the initial map center, for example
`https://mtransitapps.github.io/?location=45.5230433,-73.5814131`. Latitude
must be between -90 and 90, and longitude between -180 and 180. Invalid values
are ignored in favor of the usual location lookup and Montreal fallback. The
"Use my location" button can still recenter the map.

<!--
## Local and branch previews

Check out the branch or PR to test, then serve the repository root:

```sh
python3 -m http.server 5500 --bind 127.0.0.1
```

Open http://127.0.0.1:5500/.

Styles, scripts, images, and the module catalogue load from that checkout without CDN caching. Use HTTP rather than opening HTML files directly.

The map still requires a Google Maps API key that permits the preview origin.

These relative asset and catalogue URLs also work under a preview subdirectory.
Preview hosting is not configured by this repository.

Production deployment publishes `master` with commit-pinned CDN URLs.
It automatically rewrites quoted URLs for existing repository CSS, JS, and PNG files, plus the module catalogue. External URLs are left unchanged.

-->
