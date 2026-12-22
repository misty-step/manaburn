/* Older links to the page tuner began at the site root. Send them on before anything paints. */
if (/^#kit(?=$|[/?])/.test(location.hash)) location.replace('/tune/' + location.hash)
