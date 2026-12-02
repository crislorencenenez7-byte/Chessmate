# ChessMate 4.1.2 — Board-linked piece appearance

## Implemented in this package
- The equipped board theme now determines the piece visual treatment in the React chessboard.
- Classic, Sapphire, Obsidian, Aurora, Forest, and Admin Royal board themes each select a matching piece finish.
- The existing chess piece SVG artwork and gameplay rendering remain intact.
- No separate piece equip control was introduced: changing the equipped board changes the matching piece treatment automatically.

## Important scope notes
- This is a safe front-end theme integration, not a claim that every item in the broader full-upgrade wishlist is complete.
- The project currently contains one shared set of piece SVGs. The matching finishes are CSS treatments, not newly commissioned independent 3D/art sets.
- Existing account cosmetics ownership, backend APIs, database schema, release/deployment workflow, and production data were not modified.
- No database migrations, production deployment, Git push, or release action was run.

## Verification
Run from the repository root:
- `npm test`
- `npm run check:jsx`
- `npm run build`
