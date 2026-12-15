import type { CSSProperties } from "react";

// Milestone 53: every hider-seeker table draws each row as the puzzle-dungeon
// lobby's match card (LobbyPage.tsx cardStyle): a bordered, rounded block.
// The table keeps its rows and cells; CSS stacks a row's cells one per line
// inside its card, so a row never needs more than a phone's width.
export const CARD_STYLE: CSSProperties = {
  border: "1px solid #444",
  borderRadius: "4px",
  padding: "0.75rem",
  marginBottom: "0.5rem",
};

// The <table>: a plain block as wide as the page.
export const CARD_TABLE_STYLE: CSSProperties = { display: "block", width: "100%" };

// The header row: the column names on one line, above the cards.
export const CARD_HEAD_ROW_STYLE: CSSProperties = { display: "block", marginBottom: "0.25rem" };
export const CARD_HEAD_CELL_STYLE: CSSProperties = { display: "inline", marginRight: "0.5rem", textAlign: "left" };

// A body row is one card; each of its cells is one line inside it.
export const CARD_ROW_STYLE: CSSProperties = { ...CARD_STYLE, display: "block", overflowWrap: "anywhere" };
export const CARD_CELL_STYLE: CSSProperties = { display: "block", padding: 0 };
