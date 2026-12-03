# Contributing

Contributions are accepted under the license of the project: the GNU Affero General Public License version 3 with the
additional terms in [LICENSE](LICENSE).

- Change the engine's behavior from `engine-host/public`. Never modify the Document Server.
- Keep every copyright notice, license statement and attribution to Ascensio System SIA intact.
- A new or changed file in `engine-host` carries the license header of the others, and the change is listed in
  `MODIFICATIONS` (`editor/src/shell/file/legal/notices.ts`), which [NOTICE](NOTICE) and the About dialog show.
- Every change in behavior comes with a unit test.

Before opening a merge request, run `npm run typecheck`, `npm run lint` and `npm run test:unit`.
