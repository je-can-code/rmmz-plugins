# Keep multi-code-point emoji whole in J-Message's glyph pipeline

## Source

- `src/plugins/message/core/services/MessageGlyphRunSplitter.js` (`split`, the `[ ...run ]` spread)
- `src/plugins/message/core/windows/Window_Message.js` (`flushTextStateAsGlyphs`, `emitMessageGlyphRun`), and
  vanilla `Window_Message.prototype.canBreakHere` / `updateMessage` in `rmmz_windows.js`, which J-Message does not
  override today
- `test/plugins/message/core/services/message-glyph-run-splitter.test.js`

## Context

Found on 2026-12-16 while writing Silver & Kayla's lines into Chef Adventure. Two of Jeremy's emoji broke in the
message window, and every other emoji he used drew fine:

- ❤️‍🔥 (heart on fire) is four code points: U+2764 U+FE0F U+200D U+1F525.
- ♨️ (hot springs) is two: U+2668 U+FE0F.

Each drew as its pieces. The bare U+2764 and U+2668 have no colour glyph of their own without the U+FE0F selector
after them, so they fell back to a text font (DejaVu Sans) and drew as white outlines, with the fire as a separate
glyph. The bubble was sized for the pieces, so a line ending in ❤️‍🔥 clipped. Single-code-point emoji (💘 💕 🐻 💥 😳)
are one code point, or one surrogate pair, and were never split.

Two layers split a cluster, and both need the fix:

1. **The reveal loop flushes between code points.** At normal speed, vanilla `updateMessage` processes a character,
   then breaks for the frame whenever `canBreakHere` allows it, and flushes what it has. `canBreakHere` refuses to
   break only before a low surrogate, so a surrogate pair stays together while a variation selector, a zero-width
   joiner and the code point after it each arrive in their own flush. The splitter never sees the cluster whole.
2. **The splitter spreads by code point.** `[ ...run ]` keeps an astral character as one glyph, which is what its
   comment promises, but a grapheme cluster is still several entries. Even a whole run (show-fast, or a line with
   no reveal break inside the cluster) becomes one glyph per code point.

Chef Adventure leaves those two emoji out of its dialogue until this lands. Any other ZWJ sequence, skin-tone
modifier, keycap or flag would break the same way.

## Work

- Split runs by grapheme cluster: `Intl.Segmenter` with `granularity: 'grapheme'` in place of the spread. A
  segmenter is reusable and stateless between calls, so it can be a `static #` field on the splitter. NW.js in the
  project is 155.0.8059.40, so `Intl.Segmenter` is available. The prefix measurement stays as it is; only the unit
  it grows by changes.
- Stop the reveal loop breaking inside a cluster. The boundaries come from the same segmentation of the whole
  message text, computed once when the text state is built, in an explicit hook rather than inside `canBreakHere`
  (a query must not compute or cache anything). Then a J-Message `canBreakHere` refuses to break at any index that is
  not a cluster boundary, the way vanilla already refuses for a low surrogate.
- Check what else counts per character and now sees a cluster as one: `textState.glyphIndex` feeds
  `MessageEffectRegistry` (wave and jitter phase) and `MessageVoiceSelector` (voice stride and pitch), and
  `MessagePacing.extraFramesFor` reads each revealed character. A cluster should be one glyph, one index and at most
  one voice blip.

## Definition of done

- [ ] Splitter tests cover a ZWJ sequence (❤️‍🔥), a variation-selector pair (♨️), a skin-tone modifier and a flag,
      each as exactly one glyph, beside a near-miss sibling: a plain astral emoji and plain letters in the same run
      that must still come out one glyph per character, with unchanged positions
- [ ] A test proves the reveal never breaks inside a cluster, and still breaks between ordinary letters
- [ ] In Chef Adventure, a line ending in ❤️‍🔥 draws in colour and its bubble fits it
- [ ] `bun run hotfix` green and coverage still 100%

## Notes

- The colour glyph for ❤️‍🔥 depends on the player's emoji font knowing that sequence (Emoji 13.1). An older font
  draws ❤️ and 🔥 side by side, which is still colour and still one advance's worth of measured width, so no fallback
  is needed in the plugin.
- After this lands, the emoji can go back into Silver & Kayla's lines in Chef Adventure: ❤️‍🔥 on four of them and
  ♨️ on two.