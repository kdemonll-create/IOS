# AEGIS Field Companion — PRD

## Original Problem Statement
User uploaded a native iOS SwiftUI app ("AEGIS Field Companion") and asked to "Load and set this app" — i.e. faithfully port it to the Expo React Native + FastAPI + MongoDB stack.

## User Choices
- Faithful **1:1 port** of the original iOS app (design + behavior).
- **Full JWT auth** (username/password + invite-code redemption).
- **Local-first + full FastAPI/MongoDB backend** (people, incidents, EAPs) with an offline outbox.
- **react-native-maps** for the map.
- **All features** in the first version.

## App Purpose & Personas
A tactical personal-safety / field-worker tool. Field agents perform "proof of life" check-ins, report incidents, share location, and trigger an emergency SOS. A covert **duress code-word** mechanism raises a silent alert while showing an ordinary check-in on screen.
- Persona: humanitarian / security / field personnel operating in low-connectivity, high-risk environments.
- Persona: watch officer / Guardian server that receives synced records.

## Architecture
- **Backend** `/app/backend/server.py`: FastAPI, JWT (bcrypt via passlib, pyjwt), MongoDB (motor). Auth: `/api/auth/login`, `/api/auth/register`, `/api/status`, `/api/auth/me`. Records: `/api/records/{gd_people|gd_incidents|gd_eaps}` CRUD (Bearer-gated, `_id` stripped). Admin: `/api/invites`. Seeds admin/agent users, `AEGIS-WELCOME` invite, 3 EAPs. Epoch-ms timestamps.
- **Frontend** Expo Router. Pure domain core ported from Swift `FieldCompanionCore` (`src/core/*`: statusEngine, duress, checkInComposer, incidentFactory, format). Local-first `src/data/store.ts` (in-memory + persisted mirror + outbox) over `src/data/api.ts`. Orchestration in `src/state/AppModel.tsx`. Tactical dark theme (`src/theme.ts`) with Rajdhani + JetBrains Mono.
- Screens: `onboarding`, tabs (`index`=Check-In, `report`, `map`, `me`), plus SOS + Beacon modals.

## Implemented (2026-06)
- JWT auth: sign-in, invite redemption, "Continue on this device" local identity, sign out. Backend 22/22 tests pass.
- Check-In: countdown status ring, segmented status, note, attach-location, duress-neutral code word, history with beacon view.
- Report: type chips, severity, GPS capture, photo attach, recent reports.
- Map: react-native-maps (native) + web fallback, incidents/team markers, ping, live tracking + persistent LIVE banner.
- Me: identity picker/enroll, privacy toggles, code words, export (web-safe), clear local data.
- SOS: hold-to-confirm ring with haptics + honest outcome states. Distress beacon modal (map + accuracy ring + open-in-maps).
- Offline outbox with sync-on-reconnect; flash toasts.

## Backlog / Remaining
- P1: Live/background location on locked screen requires a native build (not testable in Expo Go).
- P1: Google Maps Android may need an API key for full tiles in production builds.
- P2: Richer team roster map (real-time positions), incident detail/checklist screen.
- P2: Admin invite-management UI in-app.

## Next Tasks
- Validate on a physical device build for GPS, live tracking, camera/photo, and map tiles.
- Optionally add server-side push to notify watch officers of SOS/duress (on request).

## Test Credentials
admin/admin123 (admin), agent/agent123 (field), invite `AEGIS-WELCOME`.
