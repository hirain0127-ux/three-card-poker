// Bundled URLs for the original games' public/ assets. Standalone,
// the repos served these from public/cards and public/fonts; inside
// the club they are imported so the bundler emits them with the page.
// The files themselves are Hirain's originals, byte for byte.
import jackOfClubs from "./assets/cards/English_pattern_jack_of_clubs.svg";
import jackOfDiamonds from "./assets/cards/English_pattern_jack_of_diamonds.svg";
import jackOfHearts from "./assets/cards/English_pattern_jack_of_hearts.svg";
import jackOfSpades from "./assets/cards/English_pattern_jack_of_spades.svg";
import kingOfClubs from "./assets/cards/English_pattern_king_of_clubs.svg";
import kingOfDiamonds from "./assets/cards/English_pattern_king_of_diamonds.svg";
import kingOfHearts from "./assets/cards/English_pattern_king_of_hearts.svg";
import kingOfSpades from "./assets/cards/English_pattern_king_of_spades.svg";
import queenOfClubs from "./assets/cards/English_pattern_queen_of_clubs.svg";
import queenOfDiamonds from "./assets/cards/English_pattern_queen_of_diamonds.svg";
import queenOfHearts from "./assets/cards/English_pattern_queen_of_hearts.svg";
import queenOfSpades from "./assets/cards/English_pattern_queen_of_spades.svg";
import ryeFont from "./assets/Rye-Regular.ttf";

/** Court-card SVG by the filename cardFaces.ts asks for. */
export const COURT_SVG_URLS: Record<string, string> = {
  "English_pattern_jack_of_clubs.svg": jackOfClubs,
  "English_pattern_jack_of_diamonds.svg": jackOfDiamonds,
  "English_pattern_jack_of_hearts.svg": jackOfHearts,
  "English_pattern_jack_of_spades.svg": jackOfSpades,
  "English_pattern_king_of_clubs.svg": kingOfClubs,
  "English_pattern_king_of_diamonds.svg": kingOfDiamonds,
  "English_pattern_king_of_hearts.svg": kingOfHearts,
  "English_pattern_king_of_spades.svg": kingOfSpades,
  "English_pattern_queen_of_clubs.svg": queenOfClubs,
  "English_pattern_queen_of_diamonds.svg": queenOfDiamonds,
  "English_pattern_queen_of_hearts.svg": queenOfHearts,
  "English_pattern_queen_of_spades.svg": queenOfSpades,
};

export const RYE_FONT_URL: string = ryeFont;
