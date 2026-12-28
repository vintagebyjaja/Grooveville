# Groove Future

The theme runs in the browser and uses regular static assets; it has no Worker dependency. `groove-future.js` initializes the saved theme before paint and keeps the migration pause enabled. `groove-future.css` contains both sets of tokens and reusable components. All listings, forms, routes and purchase flows still use the existing portal modules.

The two original, text-free WebP hero backgrounds are optimized for the web. Dark mode is the default; light mode persists under `grooveville.theme` in localStorage. The public Entertainment and Rentals use shared components and real portal data. Rental category shortcuts are derived from available listings.

The previously paused Music/Media, Watch Live, TV, Reads and Guide remain hidden. To restore them, coordinate the existing Worker migration flags and the `paused` flag in groove-future.js after storage and APIs are ready.

This change does not migrate Cloudflare-specific backend bindings to Render. The static UI works on any regular static host; API endpoints still require a working backend and credentials.
