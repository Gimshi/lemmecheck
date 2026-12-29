# Design audit 01 — first rendered room

## Verdict

The first pass proved the room, the monitor list, and the rest flow, but the composition hid the window and the lighting flattened the reference's warm-and-green contrast. The highest-impact work was subtraction and reframing: show the window in the opening view, move the lamp into the light, remove doubled UI copy, and let one layer lead at a time.

## Checked scope

- Artifact: `lemmecheck` dev server, rendered at 1440×900, 1024×768, 768×1024, 844×390, 390×844, and 320×700.
- States: landing room, monitor empty, monitor with tasks, history with seeded earlier days, rest setup, rest running, rest paused, rest minimized, rest finished, curtains closed, reduced motion, WebGL fallback.
- Reference: `room_reference.jpg` (warm wood, cream walls, olive bedding, floral duvet, green window, desk under the window).

## Findings and corrections

| Priority | Class | Pattern | Evidence | Harm | Action |
|---|---|---|---|---|---|
| P1 | Quality defect | Hero view cut off the window | First 1440×900 landing render put the window and foliage off the right edge; the monitor was also partly clipped | The room lost its main daylight source and looked like a plain bedroom instead of the reference corner | Moved the camera and widened the hero framing; added a dedicated phone hero framing of desk, lamp, monitor, and window |
| P1 | Slop pattern | Doubled preset copy | Rest setup showed “A proper reset.” inside the selected 15-minute tile and again under the custom row | Restated nearby information and weakened the selection hierarchy | Removed the second preset caption; the line now appears only for a custom duration or a validation error |
| P1 | Quality defect | Chrome competed with open dialogs | Brand, clock, hint, and dock stayed bright under/around the monitor sheet, and the dock still looked active even though it was inert | Split attention between the dialog and background controls | Fade the whole chrome layer to zero while a sheet or rest view is open; returning focus and closing restores it |
| P1 | Quality defect | Phone monitor backdrop was a giant cropped screen | 390×844 monitor sheet sat over a close-up of the 3D monitor with its heading clipped behind the sheet | Duplicated the panel heading at huge scale and looked broken | Reframed the compact monitor camera so the whole 3D monitor sits above the sheet, with the desk and flowers around it |
| P1 | Quality defect | Phone rest backdrop missed the bed | First mobile rest camera centred on a wall and floor gap; bed was at the left edge | The “cozy view” promise was not met | Moved the compact rest camera to frame the pillow, olive blanket, duvet, bookshelf, and wall shelves |
| P2 | Quality defect | Flat orange lighting | Initial exposure, warm sun, and bright wood made walls, desk, and floor read as one orange note; lamp was hidden behind the monitor | Lost material contrast and the cosy, restful mood of the reference | Reduced exposure and fill light, cooled the sun slightly, muted wood multipliers, lifted the ceiling with a warm emissive, and moved the lamp to the return-desk corner where its glow is visible |
| P2 | Quality defect | Window read as dark glass | Foliage clusters were dense and dark enough to turn most panes into dark shapes | Window looked unlit despite daylight | Changed leaves to shaded unlit paper-cut forms, opened a brighter sky gap, added vertex shading, and widened the frame colour from near-black to espresso |
| P2 | Quality defect | Mobile icon targets below 44px | At 320px the icon-only Lamp and Curtains tools measured 34px wide | Harder to tap accurately | Set a 44px minimum width and centred the icon for those two tools below 380px |
| P2 | Quality defect | Pointer drift moved targets under the cursor | Pointer parallax shifted the whole scene while pointing at small targets such as the lamp, and hover picks were not rechecked as the camera settled | A tooltip could describe a different object from the one under the pointer | Cut pointer parallax to a small amount, re-run the hover pick while the camera settles, and raised the frame delta cap so eases converge at low frame rates |
| P3 | Slop pattern | Repeated empty-space weight | Monitor and rest sheets used a fixed full-height frame even when the rest form was short | The rest form looked padded out | Let the rest sheet hug its content on desktop and phones while keeping the monitor sheet full-height for the scrolling list |

## Kept on purpose

- The italic Fraunces lines (“The room is yours.”, “A clear desk.”, “You're rested.”) are part of one editorial voice, used once per surface.
- The window's paper-cut foliage is stylised rather than photographic. It gives clear colour contrast at low GPU cost and avoids fake texture detail.
- The 3D monitor screen repeats the top of the task list. That repetition is the diegetic link between the object clicked and the working list; the sheet is the editing surface.
- The rest deck, dock, and sheets are the only raised surfaces. Inline objects and rows do not get their own cards.

## Remaining unknown

- Real GPU frame time on low-end phones was not measured; the SwiftShader test environment is useful for behaviour, not performance numbers.
- The chime was verified by counting scheduled Web Audio oscillators and checking for page errors. It was not listened to on physical speakers.
- Audio after a long backgrounded tab depends on the browser's autoplay policy; the timer and finished state work regardless.

## Single biggest improvement

Showing the window, desk, and monitor together in the first frame made the room read as the reference corner and gave both main tools a visible home. Every later lighting and UI correction builds on that framing.
