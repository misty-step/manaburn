/* Older links to the page tuner began at the site root. Send them on before anything paints. */
const tuner = () => { if (/^#kit(?=$|[/?])/.test(location.hash)) location.replace('/tune/' + location.hash) }
tuner()
addEventListener('hashchange', tuner)
