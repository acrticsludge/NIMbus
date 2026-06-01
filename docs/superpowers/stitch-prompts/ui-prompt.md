# NIMbus — Google Stitch UI Prompt

## Brand

NIMbus is a keyboard-first, minimalist chat playground for NVIDIA's best language models. The name combines "NIM" (NVIDIA Inference Microservice) + "Nimbus" (cloud/storm — quick, atmospheric, powerful).

Color inspiration: NVIDIA green (#76B900) as the accent, dark mode default, deep tech aesthetic. Think terminal meets premium design tool.

## Visual Direction

- **Vibe:** Arc browser meets Warp terminal. Sparse, dark, glowing green accents.
- **Typography:** Monospace or tech-forward sans-serif for UI. Clean markdown rendering for messages.
- **Dark mode only.** This is a developer tool.
- **Keyboard-first mentality** — every action should be possible without a mouse.

---

## Screen 1: Landing / Model Picker

**Layout:** Full-screen, dark background. Three large cards centered vertically and horizontally, slightly offset like a bento grid (not a symmetrical row). Each card is distinct, not three identical rectangles.

**Header:**
- Top-left: NIMbus logo (text-based, techy font, green accent)
- Top-right: small gear icon (settings/BYOK panel)
- Far bottom-right, subtle: "30 free messages today" in small dim text

**Card design:**
- Large, minimally styled. Dark surface with subtle border.
- **Left side:** Model name in large font. Below it, a one-line "best for" tagline in smaller dim text.
- **Right side:** A colored pill/category badge (e.g., "Chat", "Vision", "Reasoning")
- **Hover:** A faint green glow on the card border. Cursor changes to indicate clickable.
- **Keyboard:** Arrow keys navigate between cards. Enter selects. Cards show a focused ring on keyboard selection.

**Cards (in order of recommendation):**

1. **Llama 3.1 Nemotron** — "Best for complex reasoning and code" — badge: Reasoning
2. **Nemotron Mini** — "Fast responses, small footprint" — badge: Chat
3. **Cosmos Nano Reasoner** — "Vision + language understanding" — badge: Vision

**Footer:** Invisible until hover or scroll: a subtle "Powered by NVIDIA NIM" line.

---

## Screen 2: Chat

**Layout:** Three horizontal zones.

### Zone 1: Model Info Bar (top, ~48px height)
- Left: Current model name + small green dot (status: ready)
- Center: Compact one-liner describing the model
- Right: "Change model" button (small text, subtle — not a primary button)

### Zone 2: Message List (fills remaining space)
- Scrollable. Messages align left (user) and right (NIMbus).
- **User messages:** Right-aligned, dark pill shape, no bubble outline.
- **NIMbus messages:** Left-aligned, slightly lighter surface, markdown rendered (code blocks with syntax highlighting, bullet lists, inline code).
- **Streaming state:** A subtle blinking cursor (green underscore) at the end of the last token. No spinner, no throbber.
- **First visit empty state:** A centered prompt: "Pick a model and start typing. ⌘K to switch."

### Zone 3: Input Bar (bottom, fixed)
- Full-width textarea. Minimal styling — just a dark bar with a faint top border.
- **Left of input:** Small paperclip icon (file upload, only visible for vision models).
- **Inside input:** Placeholder text dim: "Message NIMbus... (⌘K: models, ⌘N: new chat)"
- **Behavior:** Enter sends, Shift+Enter newlines.
- **When rate-limited:** The entire input bar replaces with a centered message: "Free quota reached. [Add your NVIDIA API key] for unlimited access." The button opens the BYOK panel.

### BYOK Nudge Banner
- Appears between messages after every 5th auto-key response.
- Dim banner, dismissable with an X: "Using NIMbus's free quota — 15 left. [Bring your own key →]"
- Clicking opens the BYOK settings panel.

### BYOK Settings Panel (slide-in from right)
- Dark overlay, slides in from right edge, ~380px wide.
- Title: "Your API Key"
- Single input field: "nvapi-..." with a paste-friendly large text area.
- Below: [Get a free key] link pointing to build.nvidia.com.
- "Save" button validates the key (shows spinner → checkmark or error).
- Error state: "That key didn't work — make sure it starts with nvapi-."
- Success: Panel closes, subtle green checkmark appears in header gear icon.

---

## Micro-interactions & Details

- **Send animation:** Message slides up from input bar smoothly (~200ms ease-out).
- **Streaming:** Characters appear one token at a time with a subtle fade. The green cursor blinks at 1Hz.
- **Model switch:** Chat fades out, grid fades in. No jarring transitions.
- **⌘K overlay:** Dark translucent backdrop. Centered search input. Lists all 3 models + "New chat". Keyboard navigable.
- **Error state mid-stream:** An inline note below partial response: "Connection lost — response may be incomplete. [Retry]"
- **Empty state on chat screen (no messages yet):** Centered text: "Ask anything. ⌘K to switch models."
- **Scrolling:** Smooth, momentum-based. Scroll-to-bottom button appears briefly when scrolled up (small circle with down arrow, green tint).
- **Loading state for model cards on landing:** Skeleton cards (animated pulse, same dimensions) while `/api/models` loads.

---

## Color Palette

```
Background (deep):    #0A0A0B
Surface (cards/bars): #141416
Surface hover:        #1C1C1F
Border (subtle):      #242428
Border (focus):       #76B900
Accent (NVIDIA):      #76B900
Accent dim:           #4A7A00
Text (primary):       #E8E8ED
Text (secondary):     #888899
Text (dim):           #555566
Error:                #FF4444
Success:              #76B900
```

---

## Output

Generate two HTML files:
1. **index.html** — The landing page with the model grid
2. **chat.html** — The chat interface

Both should be self-contained, dark mode, and use the color palette above. The pages should feel like a premium developer tool — sparse, fast, and intentional. No excess decoration. Every element should earn its place.
