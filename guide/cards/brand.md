# Brand kit

Read [the contract](../../brand/brand.json) and [writing guide](../../brand/BRAND.md). DTCG color groups hold OKLCH components, alpha and sRGB fallback. Type roles hold ordered font families. The io.mistystep.manaburn extension owns versioned choices. Resolve paths relative to brand.json. Pick logos by resolved theme. Pass canvas options plus a product tone function to mountPrint. Use createCadenceMark for cadence. Treat a null sRef as unapproved. Keep generator keys and raw output outside the app.
