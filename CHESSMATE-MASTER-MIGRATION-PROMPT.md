# CHESSMATE — COMPLETE NATIVE REACT RESTORATION & PREMIUM UPGRADE

## PROJECT OBJECTIVE

Rebuild the complete ChessMate application using React 19 + Vite as its native frontend architecture.

Use `migration-source/legacy-public/` and the original backend/source files as the primary source of truth for the original application, features, game logic, assets, visual effects, UI behavior, and backend integration.

This is a COMPLETE MIGRATION AND RESTORATION, not a simplified dashboard, iframe wrapper, or partial redesign.

The final application must run natively in React. Do not open the legacy application in another tab or embed it in an iframe.

## 1. RESTORE THE COMPLETE CHESSMATE EXPERIENCE

Inspect the original source and restore every existing feature, including:

- Home dashboard and game mode selection
- Play vs Computer
- AI opponent roster and difficulty levels
- Stockfish integration
- Play with Friends
- Room creation and joining
- Ranked matchmaking
- Two Players mode
- Analysis Board
- Leaderboard
- Match History
- Player Profile
- Clans, clan creation, joining, and clan leaderboard
- Clan Tournament and championship bracket
- Diamond Shop and transaction history
- Profile avatars and board cosmetics
- Exclusive Deals
- Admin Dashboard
- PWA installation and update notifications

Do not remove original functionality simply because it is difficult to migrate.

## 2. PREMIUM CHESSBOARD REDESIGN

Upgrade the ChessMate board into a premium, modern chess experience.

Design requirements:

- High-quality chessboard with refined square textures.
- Premium-looking chess pieces with consistent proportions.
- Smooth piece movement and capture animations.
- Responsive drag-and-drop and mobile touch controls.
- Legal move indicators and selected-square highlighting.
- Check and checkmate visual indicators.
- Promotion interface.
- Premove support.
- Smooth transitions without affecting chess logic.
- Proper scaling on mobile, tablet, and desktop.
- Clear player information, clocks, captured pieces, and notation.
- Elegant board coordinates and evaluation bar.

The board must look polished, professional, and visually distinctive.

Do not sacrifice performance or gameplay accuracy for visual effects.

## 3. RESTORE AND UPGRADE EXCLUSIVE DEALS EFFECTS

Restore the actual Exclusive Deals system from the original source.

Inspect and preserve the original functionality in:

- `public/app.js` (now preserved under `migration-source/legacy-public/app.js`)
- `public/js/themes.js`
- `public/js/mate-fx.js`
- `public/js/pixi-fx.js`
- `public/js/admin-royal-fx.js`
- Original theme artwork, sound assets, and CSS.

Migrate the effects and their triggers into React-compatible components and modules.

### Sapphire

- Blue lightning effects.
- Thunder sound.
- Board flash and shake.
- Enhanced lightning animation.
- Preserve PixiJS rendering and Canvas fallback where appropriate.

### Obsidian Royale

- Golden embers.
- Royal glow.
- Premium gold particles.
- Elegant dark-and-gold visual presentation.

### Aurora

- Ice particles.
- Crystalline effects.
- Northern-lights-inspired glow.
- Smooth blue and violet atmosphere.

### Forest

- Falling leaves.
- Fireflies.
- Natural glowing particles.
- Smooth forest-inspired animations.

### Exclusive Deals functionality

- Preserve exclusive cosmetic cards.
- Preserve previews and equipped-board behavior.
- Preserve ownership and purchase behavior.
- Preserve server-side pricing and access validation.
- Preserve Owner/Admin free-access rules where supported by the original backend.
- Preserve profile effects associated with equipped Exclusive boards.

Do not merely restore the Exclusive Deals section or add decorative CSS glow. Restore the actual animations, rendering, event triggers, and associated assets.

## 4. UPGRADE THE CHECKMATE FINALE

Make the Checkmate Finale one of ChessMate's signature visual experiences.

Preserve the original theme-specific finales and improve their presentation.

### Theme-specific finales

**Obsidian Royale**
- Dramatic golden particle burst.
- Rising royal glow.
- Premium gold rays and embers.
- Deep royal sound presentation.

**Aurora**
- Expanding crystalline animation.
- Floating ice particles.
- Aurora light waves.
- Elegant atmospheric sound.

**Forest**
- Leaves and glowing fireflies.
- Natural particle burst.
- Warm forest lighting.
- Appropriate theme sound.

**Rosewood**
- Preserve its original visual identity and sound.
- Improve the finale presentation without changing its theme.

**Sapphire**
- Dramatic lightning strike.
- Thunder and board impact.
- Enhanced blue energy burst.

### Finale presentation upgrade

- Large cinematic CHECKMATE announcement.
- Smooth fade-in and transition.
- Better particle timing and layering.
- Strong visual focus on the defeated King.
- Theme-matching background and lighting.
- Smooth transition to the game result.
- Mobile-compatible animations.
- Proper cleanup after each finale.
- Prevent duplicate finale playback.

The finale must only trigger when the game actually ends in checkmate. Do not trigger it for resignation, draw, or ordinary game completion unless the original behavior explicitly requires it.

Preserve the original result logic and winner determination.

## 5. RESTORE ADMIN DASHBOARD

Restore the original Admin Dashboard and its working panels:

- Announcement Panel.
- Dynamic announcement author and role badge.
- Owner/Admin identification.
- Event Panel.
- Raining Tacos event controls.
- Update & Release Panel.
- Admin Royal Board.
- Admin Royal Board preview.
- Admin Royal animation replay.
- Admin-only controls and permissions.

Preserve server-side authorization. Never rely on hiding a button in React as the only security check.

The Admin Royal Board must retain its special visual identity and checkmate finale.

## 6. RESTORE THE DIAMOND SHOP

Preserve:

- Diamond balance.
- Top-up requests.
- Diamond transaction history.
- Exclusive Deals.
- Standard cosmetics.
- Board ownership.
- Avatar ownership.
- Equip and unequip functionality.
- Cosmetic previews.
- Tournament rewards.
- Owner/Admin access rules.

All purchases, ownership, balances, and permissions must remain validated by the backend.

## 7. PRESERVE ORIGINAL GAMEPLAY AND AI

Maintain the original chess rules and functionality:

- Legal chess moves.
- Check and checkmate detection.
- Castling, en passant, and promotion.
- AI opponent difficulty levels.
- Stockfish engine integration.
- Move evaluation.
- Move classifications such as Brilliant, Great, and Best.
- AI Coach.
- Game Review.
- Premove.
- Resignation and result handling.
- Player avatars and AI reactions.

Visual upgrades must never interfere with game state or engine calculations.

## 8. BACKEND AND DATA COMPATIBILITY

Preserve the existing backend architecture and integrations.

Do not casually change:

- API endpoints.
- Authentication.
- JWT handling.
- PostgreSQL schema.
- User permissions.
- Economy endpoints.
- Cosmetic ownership.
- Multiplayer communication.
- Matchmaking.
- Clan and tournament APIs.
- Announcement and event endpoints.

Inspect the original source before changing any integration.

Do not replace working backend functionality with mock data or hardcoded sample users.

## 9. REACT ARCHITECTURE

Build reusable React components and organize the application into maintainable modules.

Suggested structure:

- `components/`
- `components/board/`
- `components/game/`
- `components/shop/`
- `components/admin/`
- `components/profile/`
- `components/effects/`
- `pages/`
- `hooks/`
- `services/`
- `contexts/`
- `styles/`
- `assets/`

Use React state and lifecycle management appropriately.

Avoid direct DOM manipulation for normal UI rendering. Use dedicated rendering or canvas/PixiJS integration only where technically appropriate for board rendering and visual effects.

Do not create one enormous App.jsx file containing the entire application.

## 10. STRICT MIGRATION RULES

1. Inspect the complete original source before implementation.
2. Create a feature inventory and map each legacy feature to its React implementation.
3. Reuse original assets wherever appropriate.
4. Preserve original behavior before introducing new designs.
5. Do not delete existing features to simplify development.
6. Do not use an iframe or legacy-app redirect as a substitute for React migration.
7. Do not invent backend endpoints.
8. Do not claim a feature is complete until it has been implemented and tested.
9. Do not push to GitHub or deploy without explicit approval.
10. Keep the existing Under Maintenance behavior until the complete migration is ready for testing and release.

## 11. TESTING AND ACCEPTANCE CRITERIA

Before declaring the migration complete:

- Build successfully using Vite.
- Verify all React routes and screens.
- Test authentication and account loading.
- Test every game mode.
- Test board interactions on mobile and desktop.
- Test Stockfish.
- Test Exclusive Deals previews and effects.
- Test each theme's checkmate finale.
- Test Admin Dashboard permissions and panels.
- Test Diamond Shop and cosmetic ownership.
- Test multiplayer and backend integrations.
- Test PWA installation and update behavior.
- Check browser console for errors.
- Check for missing assets and broken imports.
- Verify that no original feature has been silently removed.

Create a completion checklist showing:

- Fully implemented.
- Partially implemented.
- Not yet implemented.
- Tested and verified.

## FINAL GOAL

Deliver a complete, native React/Vite ChessMate application that preserves the original application's functionality while upgrading its design, chessboard, Exclusive Deals effects, and Checkmate Finale.

The result should feel like a premium, modern chess platform — not a simplified replacement for the original ChessMate.

**Preserve the original ChessMate identity. Restore everything. Upgrade the experience.**
