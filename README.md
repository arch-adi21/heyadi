# heyadi.com

Portfolio of Aditya Siddharth Jyoti. A static, scroll-driven 2.5D site: plain HTML, CSS and JS, no framework, no build tooling beyond a copy step.

- `site/` the whole website (open `site/index.html` through any static server)
- `site/assets/layers/` 4K and 1920px WebP depth layers (scene, mid, near) for six chapters
- `site/assets/avatar/v/` the avatar as transparent video frames (walk loop, pull, wave) and `site/assets/bar.webp`, the blind's rail
- `docs/REVAMP_PLAN.md` what changed, the plan, and what still needs the owner's confirmation

```
npm start        # preview at http://localhost:8124
npm run build    # copies site/ to build/
npm run deploy   # publishes build/ to the gh-pages branch (CNAME heyadi.com)
```

QA hooks: `?p=0.58` jumps to a scroll position, `?screenshot=1` disables smoothing, `?reducedMotion=1` turns off pointer parallax.

Background planes were made with Gemini Nano Banana 3 (layered RGBA planes); the avatar's motion clips with Gemini Omni 1.2 Flash. The site makes no runtime API calls and holds no keys. Sound is synthesised in the browser and starts only after the visitor taps the sound button.
