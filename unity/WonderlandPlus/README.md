# Wonderland+

Open `/live/town-plus` on the Rabbit Next.js server to play. The original Wonderland remains at `/live/town` and `/`. Both menu entries use the site's `ALLOW_LIVE` setting. Wonderland+ is shown only on a local server: on the deployed site the menu entry is hidden, the page answers 404, and the files in `public/wonderland-plus/` are not uploaded.

Unity WebGL draws the town in an isolated frame. The browser runs the shared Wonderland simulation, including walking, avatar poses, interiors, the lift and Camino, picking, chat, and wallet interactions. `app/live/town-plus/export.ts` transfers scene geometry, pixels and draw lists to `Assets/Plugins/WebGL/Wonderland.jslib` in memory. The Unity player receives no chat credentials or wallet keys. Wonderland+ shows the town only after the first Unity frame. If the player fails, the page offers a retry and the service directory.

## Rebuild the player

Use Unity Hub to install the Editor version in `ProjectSettings/ProjectVersion.txt` with Web Build Support and activate your license. Close any open Editor window for this project before running the build from the repository root.

```sh
./scripts/build-wonderland-plus.sh
```

Set `UNITY_EDITOR` to the path of the Unity executable for a custom installation. The script creates a scene with the built-in render pipeline and replaces `public/wonderland-plus/Build/` after a successful build. Commit the four player files with changes to the Unity code. No Unity installation is required to serve them. The generated scene has no standalone game content. Use the website to test it.

The town loads models from the same paths as the Three.js game. Keep the optional local packs `jp.bin` and `kip.bin` out of Git and the Unity project. Both tabs also share the existing Jay Chat configuration. Set `AI_PROVIDER=anthropic` with the server's Anthropic key for the Claude Sonnet default. Additional choices follow the server's open-model configuration and viewer permissions. A choice persists across both tabs. Agora agents retain their individual models.
