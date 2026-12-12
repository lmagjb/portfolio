# Portfolio site

A static resume and certificates site. No build step and no server code.

## How certificates work
The site does **not** store any certificate files. Every time someone opens the page, it:

1. Lists the files in your GitHub repo `lmagjb/certificates` (PDF, PNG, JPG).
2. Shows each one straight from GitHub, with a preview of the first page.
3. Fills in the title, issuer, date and verify link by reading the PDF itself.

So to add a certificate, upload it to the `certificates` repo. The site shows it within about 5 minutes. You don't need to redeploy or change this folder.

Change which repo, branch or folder it reads in `data/resume.js` under `certificateSource`.

### Optional: nicer details
New files get their details from the PDF text. Category is guessed from the title, and there are no skill tags. To set those yourself, use either:
- `data/certificate-details.js` in this site, keyed by file name, or
- a `certificates.json` file in the certificates repo with the same shape, for example:

```json
{
  "Coursera 2BE43OUHQ6LU.pdf": {
    "title": "Laravel From Scratch",
    "category": "Web Development",
    "skills": ["PHP", "Laravel", "MVC"]
  }
}
```
Anything in `certificates.json` in the repo wins over this site's file.

## View it locally
Double-click `index.html`. It needs an internet connection to reach GitHub.

## Deploy with GitHub Pages (free)
1. Create a new repo on GitHub, for example `portfolio` (or `lmagjb.github.io` for the shorter address).
2. Upload everything in this folder to that repo (Add file > Upload files, drag the folder contents in, Commit).
3. In that repo go to Settings > Pages. Under "Build and deployment", pick "Deploy from a branch", choose `main` and `/ (root)`, then Save.
4. After a minute the site is live at `https://lmagjb.github.io/portfolio/` (or `https://lmagjb.github.io/`).

Keep the `certificates` repo **public**, because visitors' browsers read from it directly.

## Other content
- **Your details:** `data/resume.js`.
- **Resume PDF:** in Canva, Share > Download > PDF, then save it as `assets/resume.pdf`.
- **Photo:** save a square photo as `assets/photo.jpg`. It appears above your name once the file is there.
- **Colors:** the variables at the top of `assets/style.css`.

## Pages
| Page | What's on it |
|---|---|
| `index.html` | Home: short intro, core tech, 3 featured projects, 3 latest certificates |
| `about.html` | About text (paragraphs in `about`), all skills, research, education |
| `projects.html` | Every project, with search and filters by type or tech |
| `project.html?id=...` | One page per project (overview, what I built, role, tech, links) |
| `certificates.html` | All certificates, live from GitHub, with search, filters and a viewer |
| `contact.html` | Email, GitHub, location, resume download |

## Interactive parts (v12)
- **Home terminal:** after the intro types out, visitors can type commands: `help`, `about`, `projects`, `open hakbang`, `skills`, `certs`, `contact`, `email` (copies your address), `resume`, `github`, `clear`. Up/Down recalls earlier commands and Tab completes. The buttons under the terminal run the common ones for phone visitors. Try `sudo hire-me`.
- **Site search:** the Search button in the header, or Ctrl K (Cmd K on Mac) or `/`, opens a search box for pages, projects, skills, certificates, and quick actions like copying your email.
- **Clickable skills:** a skill tag that matches a project's tech links to the projects that use it (`projects.html?tech=SwiftUI`). On the About page the small number shows how many projects use it. Matching uses the `tags` on each project in `data/resume.js`.
- **Search boxes** on the Projects and Certificates pages.
- **Certificate viewer:** Previous/Next buttons and the Left/Right arrow keys.
- Scroll progress line under the header, a back-to-top button, a "Copy" button for your email, and a glow that follows the mouse on cards.
- Visitors who turn on "reduce motion" in their system settings get no typing, rain, tilt or name animation.

## Look (v14)
Light "paper and ink" design with one blue accent. Headings use Bricolage Grotesque, text uses Instrument Sans, and the terminal uses JetBrains Mono. Colors are the variables at the top of `assets/style.css`.
The home page opens with a layered diagram of what you build (mobile, web, APIs, databases). Edit its layers in `stack` in `data/resume.js`; the projects for each layer come from the project `tags`.
The only page-load animation is the diagram settling into place. The background rain, cursor effects and boot screen from v13 were removed to make the site fast again.

## Logo and layer diagram (v19)
- Logo: three stacked layers with the top one in blue, the same idea as the home page diagram. It's drawn in the header by `assets/site.js` and used as the browser tab icon from `assets/logo.svg`. The layers spread apart when you point at it.
- Home page diagram: pointing at a layer previews its projects, clicking keeps it selected, and Up/Down arrows move between layers. Projects show as small cards with the tools from that layer they use.

## Live background (v18)
`assets/bg.js` draws moving contour lines, like a topographic map, over soft blue and yellow color. It runs on the graphics card (WebGL). Moving the mouse raises a hill in the map, and the lines bend and glow around the pointer.
It draws at reduced resolution (about 0.9 megapixels at most), runs at about 30 frames a second, and stops when the tab is hidden. With "reduce motion" on (on Windows: Settings > Accessibility > Visual effects > Animation effects off), it moves at a third of the speed.
If a browser has no WebGL, the CSS color fields ("Live background" in `assets/style.css`) show instead.
To tune it, edit the numbers in the shader in `bg.js`: `h * 16.0` sets how many lines there are, and `mix(0.13, 0.30, major)` sets how strong they are.

## Folder layout
```
*.html                         the six pages
assets/style.css               look and feel
assets/site.js                 header, footer and the content of every page
assets/bg.js                   the moving background
assets/logo.svg                logo, used as the browser tab icon
assets/certificates-live.js    reads certificates from GitHub
assets/vendor/                 pdf.js (draws PDF previews in the browser)
data/resume.js                 ALL your text: profile, skills, projects, research, education
data/certificate-details.js    optional extra details per certificate
```

## Adding a project
Add an entry to `projects` in `data/resume.js` with a unique `id`. It gets its own page automatically.
Set `featured: true` to show it on the home page (the first three featured ones are shown).
Add `links` for a live site or public code, for example
`links: [{ label: "Visit live site", url: "https://..." }]`.

## Limits worth knowing
- GitHub allows each visitor 60 repo listings per hour without a key. The site saves the list for 5 minutes, so normal visitors never reach that. If it ever fails, the page falls back to the last list it saw.
- Details read from a PDF work well for Coursera certificates. Other formats may only get the file name as the title. Add an entry to `certificates.json` for those.
