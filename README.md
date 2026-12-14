# brenovit.github.io

Personal site of Breno Nunes Arantes: [brenovit.github.io](https://brenovit.github.io/)

Plain HTML, CSS and JavaScript, served as is by GitHub Pages. No build step.

- `index.html`: all content (intro, career timeline, projects, arcade)
- `css/site.css`: styles
- `js/site.js`: timeline progress, scroll reveals and the live GitHub dashboard (public API, cached for an hour in the browser)

Run locally with any static server, for example `python3 -m http.server`.

## CV

`cv/index.html` is the printable CV (also viewable at `/cv/`). The site links to `cv/Breno-Nunes-Arantes-CV.pdf`. After editing the CV, regenerate the PDF with `cv/build-pdf.js` (instructions at the top of that file), or open `/cv/` in Chrome and print to PDF with margins set to Default.
