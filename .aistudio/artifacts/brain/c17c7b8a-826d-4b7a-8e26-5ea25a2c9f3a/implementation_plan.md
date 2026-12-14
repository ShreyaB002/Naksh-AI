# Implementation Plan - NAKSH AI Cinematic 3D Universe & RPG Dashboard

## Goal
Deliver a premium, cinematic 3D space-exploration game world and RPG learning dashboard for **NAKSH AI**, closely matching all 10 uploaded reference screenshots (`Screenshot 755` through `Screenshot 764`) while preserving all Firebase authentication, Firestore persistence, Gemini AI mentor routes, dependency-validated roadmaps, and course tracking.

---

## Proposed Steps

### Step 1: Cinematic Cosmic Environment & Procedural Shaders
- Enhance deep space starfields, multi-layered volumetric nebula gas clouds, and spiral galaxy arms in `CosmicUniverseCanvas.tsx` and `CelestialBodies.tsx`.
- Refine shooting star meteor shower system (`ConstellationAndMeteors3D.tsx`) with tapered GLSL plasma ribbons, glowing incandescent heads, and trailing spark particles.
- Polish golden astronomical astrolabe rings (`DomainWorlds3D.tsx`) around solar systems.

### Step 2: Immersive 3D Character & Companion Presentation
- Ensure Bal Hanuman Gatekeeper with golden celestial portal arch (`CharacterAssets3D.tsx`), 5 legendary heroes (Hanuman, Sita, Arjun, Krishna, Shiva), Nova companion, and 3 mythological animals (Garuda, Airavata, Hamsa) render with smooth skeletal animations and high visual fidelity.

### Step 3: Immersive Naksh Lok 3D Universe Explorer
- Upgrade floating learning domain islands (`Code Kingdom`, `Neural Galaxy`, `Cyber Fortress`, `Inventor's Realm`, `Creative Dimension`, `Enterprise Empire`) linked by golden celestial pathways.
- Wire planet/moon selection, star illumination, and constellation unlocking.

### Step 4: Cinematic RPG Dashboard (`LearningDashboard.tsx`)
- Perfect the 6-card dashboard grid matching `Screenshot 764`:
  1. Top split banner (Naksh AI hero Arjun + Nova + Learning Universe floating worlds hub).
  2. Dashboard card (3D character portrait + XP + stat tiles + active quests).
  3. Epic Learning Battle (3D Bug Destroyer boss + inline challenge + Boss Arena trigger).
  4. Personalised Roadmap (stepper + study plan + overall progress SVG donut ring).
  5. Rewards & Achievements (3D golden trophy + XP badges).
  6. Guilds & Community (interactive guild cards syncing to multiplayer hub & Firestore).
  7. Skill Tree & Analytics (radial star skill tree constellation + growth bar chart).

### Step 5: Verification & Build Polish
- Run `compile_applet`, `lint_applet`, and `npx tsx --test tests/aanyaJourney.test.ts` to ensure 100% test pass rate and clean build.
