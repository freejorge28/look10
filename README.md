# PSL Atelier (vanilla)

Lookmaxing progress tracker — análisis facial sincero con Gemini + plan diario de hábitos (sin productos).

**Solo 3 archivos principales:**

- `index.html`
- `analizar.js`
- `styles.css`

Compatible con **GitHub Pages** y **Google AI Studio** (API Key de Gemini).

---

## Cómo usarlo

1. Sube esta carpeta a un repo de GitHub.
2. Activa **GitHub Pages** (Settings → Pages → Deploy from branch → root).
3. Abre la web.
4. Ve a **Ajustes** y pega tu API Key de [Google AI Studio](https://aistudio.google.com/apikey).

No hace falta `npm install` ni build.

---

## Funciones

- Subida de fotos: **Frente / Lado izquierdo / Lado derecho**
- Historial por días (guardado en `localStorage`)
- Análisis sincero con Gemini 2.0 Flash
- Plan diario: mewing, bone massing, postura, sueño/respiración
- **Cero recomendaciones de productos**

---

## Privacidad

Las fotos solo se envían a la API de Google Gemini en el momento del análisis.  
El historial vive en tu navegador.

---

## Paleta

| Nombre      | Hex       |
|-------------|-----------|
| Ink         | `#100e0c` |
| Bone        | `#f4efe6` |
| Brass       | `#d4b072` |
| Dried Rose  | `#c46a55` |
