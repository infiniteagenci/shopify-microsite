<h1>AgenceX Landing page</h1>

A simple landing page for a digital agency

![AgenceX light Theme](./screens/demoLight.webp)
![AgenceX Dark Theme](./screens/demoDark.webp)


## Tools
- TailwindCSS v4
- AstroJs v5


## 🚀 Project Structure

Inside of your Astro project, you'll see the following folders and files:

```
/
├── public/
│   ├── images/
│   ├── logos/*
│   └── favicon.svg
├── src/
│   ├── components/
│   │   ├── blocks/*
│   │   ├── cards/*
│   │   ├── elements/*
│   │   ├── sections/*
│   │   ├── shared/*
│   ├── layouts/
│   │   └── Layout.astro
│   └── pages/
│       └── index.astro
│   └── styles/
│       └── global.css
└── package.json
```


## 🧞 Commands

All commands are run from the root of the project, from a terminal:

| Command                | Action                                           |
| :--------------------- | :----------------------------------------------- |
| `npm install`          | Installs dependencies                            |
| `npm run dev`          | Starts local dev server at `localhost:4321`      |
| `npm run build`        | Build your production site to `./dist/`          |
| `npm run preview`      | Preview your build locally, before deploying     |
| `npm run astro ...`    | Run CLI commands like `astro add`, `astro check` |
| `npm run astro --help` | Get help using the Astro CLI                     |



## API Worker (`worker/`)

The contact form and the free Shopify audit (`/api/*`) run in a separate Cloudflare Worker, `shopify-audits-api`. The Pages site reaches it through the `API` service binding in `wrangler.toml`; it has no public URL of its own.

Local development (from `worker/`):

```bash
npm install
npm run migrate:local   # create the local D1 tables
npm run dev             # http://localhost:8787
npm run types           # regenerate Env types after changing wrangler.jsonc (needed before typecheck)
npm run typecheck
npm test
```

D1, R2, the browser and email are local (emails are printed and saved under `.wrangler/`). Workers AI is always remote, so report tests use the account's daily neurons. To run the site and API together, build the site, then run from the repo root: `npx wrangler pages dev` with `npm run dev` running in `worker/`.

Deploy, in this order:

1. Onboard `xsquads.store` for Email Sending and make sure `vince@xsquads.ai` is a verified destination address. Emailing reports to members of the public needs the Workers Paid plan.
2. `cd worker && npx wrangler d1 migrations apply shopify-audits --remote`
3. `cd worker && npx wrangler deploy`
4. Deploy the Pages project (it fails if the Worker doesn't exist yet).

Leads are in the D1 tables `contacts`, `audits` and `reports`; report PDFs are in the private R2 bucket `shopify-audit-reports`.
