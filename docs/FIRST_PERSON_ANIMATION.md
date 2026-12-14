# First-person action animation

Reference: the official **The Forest** trailer on its [Steam page](https://store.steampowered.com/app/242760/The_Forest/).
The reference was reviewed as a sequence, especially the tree chopping and bow shots.
The implementation uses original keyframes, the game's existing tools, and the
Kenney survivor's original arm geometry. No Forest meshes or animation files are used.

The visible changes are low side carry, independent left/right hand paths,
distinct preparation/contact/follow-through/recovery, and a free hand that stays
clear of one-handed attacks. Pickaxes use two grip positions; the spear chambers
at the hip before thrusting. Bow drawing keeps the left hand forward while the
right hand pulls back; release separates the string from the drawing hand.

Work actions have separate paths for pickup, building, crafting, repairing,
cooking, eating, drinking, fishing, hook casting/pulling, salvage, and swimming.
Eating/drinking display a held item and keep the hand outside the camera near
plane. Swimming alternates the hands. Releasing held work blends back toward
the equipped stance. Tools are attached to a computed grip point on the source
hand instead of moving independently from it. The viewmodel uses a 90-degree
vertical lens and subdued movement bob.

`src/characters/FirstPersonMotion.js` defines the hand targets in camera-space
metres. Attack contact keys use `CombatConfig`'s actual impact clock. Gameplay
damage, harvesting timing, ranges, and inventory effects are preserved.
`FirstPersonArm` solves the elbow with fixed source bone lengths, and pronates
the complete forearm/hand together. It does not flex the wrist independently or
stretch the original mesh. Finger poses remain those of the source idle FBX;
this is not a new set of skeletal finger animations.

## Hand size and head pitch

The user's [gameplay reference near 7:53](https://www.youtube.com/watch?v=UEPTdq9f0k4&t=472s)
shows the carried hands/forearms while looking down, followed by a drinking
action. At [8:56](https://www.youtube.com/watch?v=UEPTdq9f0k4&t=536s), forward
carry mostly leaves the hand below the frame and shows the axe head/shaft.
These are visual framing references; the footage does not expose its FOV settings.

`FirstPersonFraming.js` moves the whole viewmodel 0.20 m farther from the lens
and lowers idle carry by 0.27 m. A bounded partial inverse head pitch reveals
the forearms when looking down and lowers them out of view when looking up.
The rendered pitch comes from the live camera, including mouse sensitivity and
inverted-look settings. Action poses blend upward and follow the view more
closely so attacks, bow drawing, and mouth gestures stay visible when aiming up.
The transform applies equally to the source arms, held props, and tool sockets;
it does not resize individual hands, stretch bones, or alter the gameplay aim.

[Head pitch review](images/first-person-look-pitch.mp4) shows forward, down, and
up carry. The browser framing test measures projected source-hand bounds at
16:9 and 16:10, verifies carry visibility, source bone lengths, camera pitch
integration, and grip/socket alignment during actions at three look angles.

## Review and verification

[Runtime motion review](images/first-person-actions-review.mp4) shows complete
action cycles captured at 20 fps. Its captions identify each action. Regenerate
the frame sequences using:

```powershell
$env:PLAYWRIGHT_CHANNEL='chrome'
$env:PLAYWRIGHT_GPU='native'
npx playwright test tests/browser/first-person-motion.spec.js
```

The browser test checks finite deformed vertices, fixed upper-arm/forearm
lengths, tool socket attachment, reachable hand targets, loaded held props,
and runtime exceptions across all frames. Frames and measurements are written
to `.cache/motion-review/`. Unit tests cover the actual impact clock, handedness,
bow release continuity, alternating swim loops, work cancellation, and camera
clearance for mouth gestures. Source fidelity remains covered by
`tests/survivor-character.test.js`.
