import{GLYPH_FORMS,mountGlyph}from'/src/glyphs.mjs';for(const f of GLYPH_FORMS){const c=document.createElement('canvas');grid.append(c);mountGlyph(c,{form:f})}
