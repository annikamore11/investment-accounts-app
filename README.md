# Monjoy

A guided, step-by-step journey that takes a beginner from "I should probably invest" to having an emergency fund, a retirement plan and a brokerage account actually set up.

## Stack

- [Next.js 16](https://nextjs.org) (App Router) + React 19, Tailwind CSS 4
- [Convex](https://convex.dev) for email verification codes, Google sign-in, and saved journey progress
- Recharts (budget charts)

## Getting started

```bash
npm install
cp .env.example .env.local
npx convex dev   # first run: log in, create/link a Convex project, prints NEXT_PUBLIC_CONVEX_URL
```

```bash
npm run dev
```

Open <http://localhost:3000> to start a plan without signing in. Preview the public landing page at <http://localhost:3000/about>. Sign in with Google or request an email verification code. Any progress previously saved as a guest moves to Convex at sign-in. If the account already has progress, the app asks which copy to keep.

## App and marketing domains

Connect both `monjoy.com` and `about.monjoy.com` to the same Vercel project and deployment. Use the DNS records shown for each domain in Vercel. The main domain opens the app. The About subdomain serves the landing page and sends sign-in and budget actions back to the main domain. Local and preview builds keep both pages on the same host.

Guest answers are stored in the browser for the app origin. Sign in on the original host before switching domains to carry a saved guest plan over through the same Convex deployment.

## Sign-in

For email sign-in, set `RESEND_API_KEY` and `SENDER_EMAIL` on the Convex deployment. The sender must be on a domain verified in Resend. Users copy the one-time code into the same browser where they requested it. It expires after 10 minutes.

Existing passkey users can sign in at `/login?method=passkey`. For a hosted app, set `PASSKEY_RP_ID` to the app's domain and `PASSKEY_ORIGIN` to its exact HTTPS origin in the Convex deployment. For a different local port, set `PASSKEY_ORIGIN` to the matching localhost origin. Use a comma-separated list to accept multiple origins under the same relying party ID.

For [Google sign-in](https://docs.convex.dev/auth/convex-auth/methods/oauth), set `AUTH_GOOGLE_CLIENT_ID` and `AUTH_GOOGLE_CLIENT_SECRET` on the Convex deployment and register its `https://<deployment>.convex.site/oauth/google/callback` redirect URI in Google Cloud. Set `SITE_URL` to the public app origin for a hosted environment. Local Google sign-in uses the configured passkey origins when `SITE_URL` is unset.

## How the journey is structured

```
src/components/journey/
├── JourneyFlow.jsx        # state, navigation, load/save
├── JourneySidebar.jsx     # section/step list + progress
└── sections/
    ├── index.js           # SECTION_CONFIGS + INITIAL_JOURNEY_DATA
    ├── Welcome/
    ├── About/
    ├── BudgetIncome/
    ├── EmergencyFund/
    ├── Retirement/
    └── Investing/
```

Each section exports a config with `getSteps(journeyData)` returning `[{ name, Component }]`. Steps are computed from the user's answers, so earlier answers can add or remove later steps (e.g. the 401(k) questions only appear for people employed at a company).

Step components receive:

| prop | purpose |
|---|---|
| `journeyData` | all answers so far |
| `updateJourneyData(key, value)` | save an answer (persisted automatically, debounced) |
| `nextStep()` / `prevStep()` | navigate; safe to call right after `updateJourneyData` |
| `goToSection(id, stepIndex?)` | jump elsewhere |

Shared building blocks live in `src/components/ui/` (`StepContainer`, `StepNavigation`, `OptionGrid`, `DollarInput`, `InfoBox`, `GlossaryTerm`) and `useStepTransition` handles the exit animation.

## Backend

```
convex/
├── schema.ts         # users and their saved journeys
├── journey.ts        # get / save / remove for the authenticated user
├── auth.ts           # passkey registration, sign-in, and session functions
└── auth.config.ts    # trusts the deployment's Convex Auth tokens
```

`src/utils/JourneyStorage.jsx` wraps these behind the same three functions the rest of the app already calls (`saveJourneyToDatabase`, `loadJourneyFromDatabase`, `deleteJourneyFromDatabase`), so `JourneyFlow.jsx` and `useJourneySave.jsx` don't need to know Convex is underneath.

## Scripts

- `npm run dev` — dev server
- `npm run build` / `npm start` — production
- `npm run lint`
