# Kenney Animated Characters Survivors

Selected player: **Survivor Male B**, CC0, pack version 1.1.
Original author: [Kenney](https://kenney.nl/assets/animated-characters-survivors).
See `License.txt` and `manifest.json` for provenance and the archive checksum.

The runtime contains a textured, grounded 1.8 m body baked from the included
idle animation, plus two complete textured arms extracted from the same FBX.
Sleeves, upper arms, elbows, forearms and fingers all use the original mesh and
texture. Original skin weights are retained in `TEXCOORD_1` (upper-arm and forearm
weights; the remainder belongs to the hand). Finger and wrist poses are copied
unchanged from the author's original `idle.fbx`, frame 1. There are no manual
finger curls, thumb rotations or independent wrist Euler rotations.
`FirstPersonArm` blends three rigid bone transforms per vertex; a two-bone IK
solver preserves the original upper-arm and forearm lengths. The hand uses the
same rigid transform as the forearm, preserving the source wrist relationship.
The elbow pole controls the bend direction. Shoulders stay at
the camera's body position and grip/tool motion is limited to reachable poses.

Combat and work timing still follows the game's action system. The full body
does not play skeletal animations. Campaign retains its hidden-body behavior.
First-person actions use independent camera-space grip paths, source-length IK,
and tool sockets. See [animation notes](../../../docs/FIRST_PERSON_ANIMATION.md)
for the reference, action behavior, and recorded runtime review.

The exported arm metadata retains the original source vertex IDs and a rigid
change of basis. `tests/survivor-character.test.js` reverses that basis and checks
every arm vertex against the full character, then verifies identity skinning and
that a rotated grip target cannot bend the wrist independently.

The original archive, including the rig, skins and idle/run/jump animations, is
preserved in `source/` and excluded from production builds. Regenerate the GLBs:

```powershell
& D:/Blender/blender.exe -b --python scripts/prepare-survivor-character.py
```

The character meshes and textures are shared assets owned by `AssetManager`.
