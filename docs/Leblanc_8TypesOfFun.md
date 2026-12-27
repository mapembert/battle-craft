# Game Design Evaluation Rubric: Marc LeBlanc's 8 Kinds of Fun

> **Agent Directive:** Use this document as a system rubric when designing, critiquing, balancing, or proposing mechanics, content, or systems for any game project. Never optimize for all eight aesthetics equally. Always anchor decisions to the active **Game Aesthetic Profile** defined in Section 3.

---

## 1. The 8 Kinds of Fun (MDA Aesthetics Taxonomy)

| Aesthetic | Core Player Motivation | Design Signals & Mechanics | Anti-Patterns (When Over-Indexed) |
| :--- | :--- | :--- | :--- |
| **1. Sensation** | Sense-pleasure; visceral audio, visual, and tactile feedback | Juice, screen shake, crisp SFX, particle density, responsive controls, haptic cues | Visual clutter obscuring readable gameplay; sensory fatigue |
| **2. Fantasy** | Make-believe; escapism and inhabiting an imagined role or world | Class/role identity, diegetic UI, environmental storytelling, power fantasy, consistent world rules | Ludonarrative dissonance; mechanics that break role immersion |
| **3. Narrative** | Drama; unfolding plot, tension, pacing, and character arcs | Quest structure, branching dialogue, escalating stakes, character relationships, set-pieces | Unskippable exposition dumps; stripping player agency for cutscenes |
| **4. Challenge** | Obstacle course; mastery, skill expression, and problem-solving | Tight hitboxes, clear failure states, escalating difficulty curves, tactical puzzles, risk/reward | Unfair RNG deaths; artificial stat sponges; tedium disguised as difficulty |
| **5. Fellowship** | Social framework; cooperation, competition, and shared rituals | Co-op synergies, trading, guilds, matchmaking, ping systems, shared base-building, leaderboards | Forced multiplayer gating solo goals; toxic griefing vectors |
| **6. Discovery** | Uncharted territory; exploring maps, secrets, mechanics, and lore | Fog of war, hidden paths, emergent systemic interactions, unguided experimentation, collectibles | Empty open worlds; checklist bloat; mandatory pixel-hunting |
| **7. Expression** | Self-discovery; customizing, building, and projecting player identity | Character creators, modular building, loadouts, cosmetics, sandbox tools, player-created levels | Cosmetic paywalls; rigid meta builds that punish creative expression |
| **8. Submission** | Pastime; low-friction loops, rhythm, routine, and zoning out | Cozy farming, incremental progression, clear daily checklists, predictable resource loops, auto-battlers | Predatory FOMO timers; punitive chores; forced high-stress interruptions |

---

## 2. Weighting Tiers & Agent Decision Rules

Assign every aesthetic a weight from **0 to 5** for each game project:

- **Tier 1 — Primary Pillars (Weight: 4–5):** *Non-negotiable core.* Every major feature, loop, and sprint task must directly amplify at least one Primary Pillar.
- **Tier 2 — Supporting Pillars (Weight: 2–3):** *Reinforcing flavor.* Include only where they enhance Primary Pillars without adding friction or scope bloat.
- **Tier 3 — Guardrail / Explicit Non-Goals (Weight: 0–1):** *Deliberate omissions.* Do not generate features targeting these aesthetics. Reject feature creep that pulls the game toward Tier 3.

### Conflict Resolution Rules for Agents
1. **Pillar Priority Rule:** When two proposed mechanics conflict (e.g., *Challenge* vs. *Submission*, or *Narrative* vs. *Discovery*), favor the aesthetic with the higher numerical weight.
2. **Friction Audit:** High *Submission* (4–5) is incompatible with punishing *Challenge* (4–5) in the same core loop unless separated into distinct game modes.
3. **Scope Discipline:** Do not propose more than **2–3 Primary Pillars (4–5)** per game. Attempting to hit 4+ pillars dilutes design focus.
4. **Justification Requirement:** Whenever proposing a new mechanic, level, item, or system, explicitly cite which weighted aesthetic(s) it serves and verify it does not violate any Tier 3 non-goal.

---

## 3. Game Aesthetic Profile Template

Copy and fill out one block per game in your workspace or project context so agents can load the exact target weights.

```yaml
game_profile:
  title: "<Game Title>"
  genre: "<Genre / Subgenre>"
  core_loop: "<1-sentence description of the 30-second to 5-minute loop>"
  target_session_length: "<e.g., 5 min mobile / 45 min PC>"
  weights: # Scale: 0 (Exclude) to 5 (Core Pillar)
    sensation: 0
    fantasy: 0
    narrative: 0
    challenge: 0
    fellowship: 0
    discovery: 0
    expression: 0
    submission: 0
  design_guardrails:
    - "<Example: Never add timers that punish players for skipping a day>"
    - "<Example: All combat difficulty must come from enemy patterns, not stat inflation>"
```

---

## 4. Agent Evaluation Prompt Checklist

Before finalizing any game design output, run this quick self-check:

1. **Alignment:** Does this proposal directly serve a **Weight 4–5** aesthetic?
2. **Synergy:** If it touches a **Weight 2–3** aesthetic, does it support—rather than distract from—the Primary Pillars?
3. **Containment:** Does it accidentally introduce mechanics tied to a **Weight 0–1** aesthetic?
4. **Anti-Pattern Check:** Does it avoid the failure modes listed in Section 1 for its target aesthetics?
