# Sylve : conventions pour Claude Code

- Lis d'abord `PROMPT.md` (la vision et le cahier des charges), puis `docs/conception.md` (les décisions prises).
- L'interface et les commentaires sont en **français**. Les textes affichés sont sobres, sans emoji.
- Le site est statique, sans build : des scripts classiques dans `js/`, three.js r128 en UMD. N'introduis ni bundler ni modules ES sans en discuter.
- Les règles économiques se trouvent uniquement dans `js/economy.js`. Après chaque changement, lance :
  - `node tools/simulate.js`
  - `node tools/tables.js`
- Les données écologiques se trouvent dans `js/data.js` : des faits vérifiables uniquement.
- Accessibilité : vrais boutons, `aria-label` sur les icônes, contraste AA, `prefers-reduced-motion` respecté partout, y compris dans `scene.js` (variable `RM`).
- Pour tester en local, lance `python3 -m http.server 8000`, puis vérifie la console, le clavier et le mode « moins d'animations ».
- Aucun secret dans le dépôt : seule la clé `anon` de Supabase peut aller dans `js/config.js`.
