---
name: Tutor Dashboard
description: A card box for German-language tutoring, warm in the hand and quiet around the edges.
colors:
  desk: "#f6f6f7"
  sheet: "#ffffff"
  track: "#ececef"
  rule: "#e2e2e6"
  edge: "#8a8d96"
  ink: "#1b1c20"
  soft: "#5c5f68"
  graphite: "#3f4650"
  on-accent: "#ffffff"
  marker: "#f9e6b3"
  alert: "#b3261e"
  pick-blau: "#2457d6"
  pick-tuerkis: "#0b6a72"
  pick-gruen: "#1d6c3d"
  pick-orange: "#a3450b"
  pick-rot: "#b8322f"
  pick-pink: "#ab2a6f"
  pick-lila: "#6b45c6"
  wackelig: "#fbe4dd"
  wackelig-deep: "#8a3a22"
  okay: "#f8edc9"
  okay-deep: "#6b5200"
  sitzt: "#d5ecde"
  sitzt-deep: "#17593f"
typography:
  display:
    fontFamily: "Geist Variable, system-ui, sans-serif"
    fontSize: "2.5rem"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "-0.02em"
  headline:
    fontFamily: "Geist Variable, system-ui, sans-serif"
    fontSize: "clamp(1.5rem, 3vw, 1.875rem)"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "-0.025em"
  title:
    fontFamily: "Geist Variable, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "-0.02em"
  subtitle:
    fontFamily: "Geist Variable, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "-0.01em"
  body:
    fontFamily: "Geist Variable, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Geist Variable, system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 500
    lineHeight: 1.3
rounded:
  tag: "7px"
  control: "9px"
  card: "10px"
  sheet: "12px"
  box: "14px"
  dialog: "16px"
  pill: "99px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "20px"
  2xl: "24px"
  3xl: "28px"
components:
  button-main:
    backgroundColor: "{colors.graphite}"
    textColor: "{colors.on-accent}"
    rounded: "{rounded.control}"
    padding: "8px 16px"
    height: "44px"
  button-line:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "8px 16px"
    height: "44px"
  button-quiet:
    textColor: "{colors.graphite}"
    rounded: "{rounded.control}"
    padding: "8px 12px"
    height: "44px"
  button-alert:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.alert}"
    rounded: "{rounded.control}"
    padding: "8px 16px"
    height: "44px"
  field:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "9px 14px"
    height: "44px"
  sheet:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sheet}"
  tag:
    backgroundColor: "{colors.track}"
    textColor: "{colors.ink}"
    rounded: "{rounded.tag}"
  chip:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "0 16px"
    height: "44px"
  chip-pressed:
    backgroundColor: "{colors.graphite}"
    textColor: "{colors.on-accent}"
  topic-card:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
    rounded: "{rounded.card}"
    padding: "8px 4px 8px 16px"
    height: "64px"
---

# Design System: Tutor Dashboard

## Overview

**Creative North Star: "Die Kartei"**

The product is a card box. Topics are cards, the three ratings are compartments, and progress is a card moving from one compartment to the next. A student picks it up, sorts, and puts it down again.

The character is **warm and playful**. The warmth comes from things that behave like objects (a card that shrinks and tilts under the finger, edges that stack up in a tray, a stamp on a card that moved up), from the colour the student chose, and from short German copy that says "du". It does not come from decorating the page: surfaces stay neutral grey and white with thin borders, so the colour and movement that are there mean something.

The tutor's side is the same system used as a working tool. Its own chrome stays grey; a student's colour appears only around that student's card and pages.

It is not a generic SaaS dashboard (no stat tiles, gradients or charts for their own sake) and never a busy screen with several things competing for attention.

**Key Characteristics:**
- Neutral surfaces, one chosen accent, three rating colours
- Cards and compartments that can be dragged, always with the keyboard as well
- One typeface, Geist, in weights 400 to 600
- Light and dark, chosen per device
- Laid out for 1180x820 and 820x1180 first; phones keep working

## Colors

A grey desk with white paper on it, one colour that belongs to the student, and three soft compartment colours that belong to the ratings.

### Primary
- **The Student's Colour** (`--color-accent`): main buttons, the current tab, focus rings, pressed chips, week ticks, the month strip on exam dates. It is one of seven picks (Blau, Türkis, Grün, Orange, Rot, Pink, Lila) or Graphite.
- **Graphite** (#3f4650): the accent when no colour is chosen ("Grau"), and the tutor's own interface.
- **Note tint** (`--color-note`): the accent mixed into the sheet (8% light, 14% dark). Marks the student's wishes and the header of their card on the tutor's overview.

### Secondary
The compartments, set by `data-rating` as `--slot` (surface) and `--slot-deep` (text, border, stamp).
- **Wackelig Apricot** (#fbe4dd / #8a3a22)
- **Okay Butter** (#f8edc9 / #6b5200)
- **Sitzt Mint** (#d5ecde / #17593f)

### Tertiary
- **Marker** (#f9e6b3): an unpaid lesson, on the tutor side only.
- **Alert** (#b3261e): destructive actions and a wrong PIN.
- The celebration's confetti adds #f2c14e, #ee9a80 and #7cc79b to the accent. They are used nowhere else.

### Neutral
- **Desk** (#f6f6f7): the page behind everything.
- **Sheet** (#ffffff): cards, panels, fields, dialogs.
- **Track** (#ececef): segmented-control troughs, hover fill, untagged labels.
- **Rule** (#e2e2e6): 1px borders and dividers.
- **Edge** (#8a8d96): field borders, the open week tick.
- **Ink** (#1b1c20): text.
- **Soft** (#5c5f68): secondary text.

### Dark
`data-mode="dark"` on `<html>` swaps the same tokens:

| Token | Dark |
|---|---|
| desk / sheet / track | #131417 / #1c1d21 / #2a2c31 |
| rule / edge | #303238 / #747883 |
| ink / soft / on-accent | #ededf0 / #a5a8b1 / #15161a |
| marker / alert | #51421a / #ff9d94 |
| graphite, blau, tuerkis, gruen | #c9ced6, #8fb0ff, #5fcbd2, #74cf95 |
| orange, rot, pink, lila | #f5a368, #f59a94, #f293c2, #b9a1f7 |
| wackelig | #4a2b22 / #f3b19b |
| okay | #453a17 / #e8cd72 |
| sitzt | #1d4031 / #93d7b3 |

### Named Rules
**The Token Rule.** Use the colour tokens, never fixed colours, so both modes work.

**The Compartment Rule.** Apricot, butter and mint mean a rating and nothing else. They always come with the word (wackelig, okay, sitzt) or a screen-reader equivalent.

**The One Accent Rule.** A screen has one accent: the student's. A second brand colour does not exist.

## Typography

**Font:** Geist Variable (with system-ui, sans-serif). One family for everything; hierarchy comes from size and weight.

### Hierarchy
- **Display** (600, 2.5rem): the celebration's heading only.
- **Headline** (600, clamp(1.5rem, 3vw, 1.875rem), 1.2): the student's greeting and the front card's topic.
- **Title** (600, 1.5rem, 1.2, -0.02em): page, section and dialog headings (`.title`).
- **Subtitle** (600, 1.125rem, 1.3): smaller sections and compartment names.
- **Body** (400, 1rem, 1.5): all running text. Secondary text is Soft, not smaller.
- **Label** (500, 0.9375rem, 1.3): the choices in segmented controls, the tutor's rating under a card.

Headings balance their lines. Long words break, and card titles hyphenate. Formulas between `$` signs are set with KaTeX. Counts use tabular numbers.

## Layout

- **Student shell:** centred, at most 1160px, 28px side padding from 700px, 16px below it; safe-area insets respected.
- **Start:** from 700px the card stands beside the stacked compartments (1.12fr / 1fr). Under it, wishes and exams share two equal columns, then the active weeks take the full width. Below 700px everything is one column, with the compartments in a row under the card. 36px between blocks, 28px between columns.
- **Side by side:** headings share one line, and so do the tops of the first boxes under them (`.k-pair`).
- **Themen:** the unsorted cards and the blank card in rows of three, then three compartments side by side. Below 700px the compartments are stacked, and the unsorted cards sit in as many 240px columns as fit, on most phones one.
- **Tutor:** centred, at most 64rem; the lesson form is at most 42rem.
- **Touch targets:** 44px for buttons, fields, chips, tabs and the payment switch.
- **Rhythm:** steps of 4px; 8px inside lists, 12px to 14px between compartments (24px where they are stacked beside the card on Start), 28px between blocks, 36px on Start.

## Elevation & Depth

Mostly flat: a 1px Rule border separates a sheet from the desk. Shadows are kept for things that can be picked up or that float above the page.

### Shadow Vocabulary
- **Resting card** (`0 1px 2px var(--shade)`): a topic card in a compartment.
- **Stack front** (`0 1px 2px var(--shade), 0 6px 18px var(--shade)`): the deck's cards.
- **Lifted** (`0 14px 30px var(--shade)`; deck: `0 2px 4px var(--shade), 0 20px 40px var(--shade)`): while dragging.
- **Dialog** (`0 20px 50px rgb(0 0 0 / 0.22)`): over a 50% black backdrop.

`--shade` is rgb(20 21 26 / 0.1) in light and rgb(0 0 0 / 0.45) in dark.

### Named Rules
**The Pick-Up Rule.** If it casts a shadow, it can be moved or it is above the page. Static panels get a border.

## Shapes

Softly rounded, growing with the size of the object: tags 7px, controls 9px, cards 10px, sheets 12px, compartments 14px, dialogs 16px. Round (99px) is for icon buttons that remove something and for colour swatches. Borders are 1px; a drop target gets a 2.5px inset ring in its compartment's deep colour. The celebration stamp is the one tilted shape.

## Components

### Buttons
Solid, roomy, and they give under the finger (scale 0.97, 140ms).
- **Main:** accent fill. One per task.
- **Line:** sheet fill, border mixed from Edge. Secondary actions.
- **Quiet:** accent text, no border. Header and inline actions.
- **Alert:** alert text and border on sheet. Destructive only, confirmed in a dialog.
- Hover applies only to fine pointers. Disabled is 45% opacity. Focus is a 2px accent outline, offset 2px.

### Chips and segmented controls
- **Chip** (subject choice): bordered sheet; pressed fills with the accent.
- **Pick** (rating, light or dark): options in a Track trough; the checked one turns sheet, or its compartment colour for ratings.
- **Tag** (`Marked`): a topic title on its compartment colour; Track when unrated.

### Identity, pills, switch and action bar
- `.avatar`: the first letter of the nickname on the student's colour, on overview cards and page headers.
- `.pill`: short facts on an overview card. A linked pill takes the note tint.
- `.switch`: payment state. The label stays "Bezahlt"; the knob and colour show on or off.
- `.actionbar`: sticky, translucent bar holding Save on the lesson form; solid with reduced transparency.
- The tutor overview is a two-column grid of student cards, one column on narrow screens. The whole card opens the student; the controls on it keep their own action.

### Cards and containers
- **Sheet:** the default panel. Border, 12px, no shadow. Padding 16px to 24px.
- **Lists:** separate rows (12px radius, 8px apart) for students; one sheet with dividers for the tutor.

### Inputs
Sheet fill, 1px Edge border, 9px radius, 44px minimum, 1rem text so phones do not zoom. Labels sit above, hints below in Soft. The PIN is one real input over six little cards, which shake on a wrong entry.

**Date and time** are tapped, never typed (`ui/pickers.tsx`): a field-like button opens a month calendar, or hours then minutes, right below it.

### Navigation
Every switch between views or states is one segmented control (`.seg`): a track with the current choice raised on the sheet colour. Student: Start, Themen, Stunden. Tutor student page: Vorbereitung, Themen, Stunden, Zugang (the tab is in the URL). Lesson form: Hat stattgefunden, Ist geplant. Tutor: a plain header with quiet buttons above a ruled line.

### The card box (signature)
- **Deck:** one large topic card with the next two behind it, beside the three compartments. Drag the top card into one, or focus it and press 1, 2 or 3. It shrinks to half size while dragged so the compartments stay visible.
- **Compartments:** a coloured front panel with card edges behind it, one per filled slot up to three. Places to drop a card, not buttons: they light up under a card and do nothing when tapped.
- **Box:** all cards in three coloured columns, with arrow buttons on each. Unsorted cards lie above it and show only the topic and the tutor's rating. Every card can be dragged into a column, or sorted with 1, 2 and 3 while it has focus. By touch, swiping up or down scrolls, and holding a card or pulling it sideways picks it up. Only unsorted cards on tablets follow the finger at once.
- **Dock:** a bar with the three compartments. It comes up at the bottom edge during a drag when they are not all in reach, and goes away after the drop.
- **Blank card:** the last place among the unsorted cards, with a dashed border and no shadow. It names its subject ("Neues Thema in Mathe"), and what is written on it becomes an unsorted card. It is always there, also when everything is sorted.
- **Weeks:** one accent tick per active week and an outlined one for a week still open.
- **Celebration:** cards land, get a rating stamp, confetti bursts. Only after a tutor's rating goes up.

### Motion
Motion confirms or explains: presses, dialogs, tab changes, cards moving, the celebration. Movement uses `cubic-bezier(0.23, 1, 0.32, 1)` at 140ms to 340ms; travel into a compartment uses `cubic-bezier(0.77, 0, 0.175, 1)`. With reduced motion, movement is removed and fades remain.

## Do's and Don'ts

### Do:
- **Do** put playfulness into objects the student handles and moments they earned.
- **Do** keep one clear next action per view.
- **Do** make everything that can be dragged work with the keyboard too.
- **Do** use `--slot` and `--slot-deep` for anything that shows a rating.
- **Do** check new work at 1180x820 and 820x1180, in light and dark.

### Don't:
- **Don't** add stat tiles, gradients or charts for their own sake.
- **Don't** let several things compete for attention on one screen.
- **Don't** use fixed colours where a token exists.
- **Don't** give a student's colour to the tutor's own chrome.
- **Don't** celebrate a student's own rating, or show a missed week as a loss.
