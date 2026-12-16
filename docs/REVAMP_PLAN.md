# Revamp plan and delta (December 2026)

## What changed from the old site
| Area | Old (React 16, Create React App) | New |
|---|---|---|
| Stack | CRA, styled-components, react-bootstrap, Chart.js | Static HTML/CSS/JS, about 20 KB of code |
| Look | Theme-switcher resume template | One continuous scroll film built around a cartoon avatar of Aditya who walks, grabs a roller blind and pulls the next scene down |
| Current job | SDE-I at Zenalyst.ai (present) | Applied AI Engineer at Calance; Zenalyst moved to 2025 to 2026 |
| Projects | Generic product list | Iris, Delligen, Netra Color, MedEvidences, Comeback, Roksi, Geetika Fash |
| Security | None | Bug bounty section (HackerOne, Intigriti), no findings or numbers |
| Stack list | 3 skill groups | 8 groups: languages, backends, AI, data, frontend, cloud, integrations, security |
| SEO | Meta in a React Helmet, AdSense and GA3 scripts | Canonical URL, OG and Twitter cards, JSON-LD Person/WebSite/ProfilePage, sitemap, robots, semantic headings, all text in HTML |
| Removed | GitHub PR/issue charts, ads, phone number, 3 theme palettes | n/a |

## How the film works
- **Images:** every background plane and the avatar's reference art come from `gemini-nano-banana-3`, always passed explicitly.
- **Motion:** the avatar moves because of video, not drawings. Nano Banana 3 makes images, not motion, so three short green-screen clips (walk, pull, wave) were generated with `gemini-omni-1.2-flash` (the Gemini API's image-to-video model, about 1.5 USD in total), starting from Nano Banana 3 frames of the avatar. They are keyed to transparent WebP frames in `site/assets/avatar/v/`.
- **Walk:** a 31-frame seamless loop, played in real time at 24 fps while the page is moving and held when it stops.
- **Pull:** 192 frames scrubbed by scroll. He grips a real rope and goes hand over hand down it. The rope is extended to the top of the screen as a pulley cord. The blind's rail rides down with his hands, then falls smoothly when he lets go.
- **Wave:** 72 frames scrubbed by scroll in the finale.
- Playback speed is capped at 0.9 chapters per second, so a hard flick still plays like film.
- Backgrounds are separate transparent planes (scene, mid, near) that drift at different speeds.
- Tools (kept outside git in `work/video_kit/`): green-screen keying, seamless-loop finder, and the clip prompts.

## Chapters
1. Cover: giant name between the window and the desk, figure on the desk edge.
2. Calance: agents for enterprise teams (studio, figure explaining).
3. Products: the lane of shopfronts (Iris, Delligen, Netra Color, MedEvidences, stores).
4. Comeback: dawn hill, monument, figure as hiker.
5. Security: locksmith bench, figure inspecting a key.
6. Contact: open doorway at first light, figure waving.

## Privacy choices
- Client names, internal URLs, server details and findings stay off the site. Calance work is described by industry only.
- Everything Calance-related is labelled demo and pilot work, because that is what the repos show.

## Needs the owner's confirmation
- Job title wording and start date at Calance (not found in files; "2026 to present" is inferred).
- Zenalyst end date.
- Whether MedEvidences is live and how it should be credited.
- Bug bounty: platforms are HackerOne and Intigriti (from the request). Add counts, rewards or hall-of-fame links only if real.
- Whether Bugcrowd, certifications or handles should appear.
- Roksi and Geetika Fash descriptions are inferred from the code (PHP, PayU, Shiprocket). Edit if they are wrong.
- Remove the Gmail address from the page if spam is a worry.
