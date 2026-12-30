# Where the themes come from

`data.blood` holds 71 themes as numbers. `tools/gen.sh` makes them from the theme files of
[Pierre Highlights](https://github.com/pierrecomputer/pierre) 0.7.0 at `c31665f` (Apache-2.0, Copyright 2025
Pierre Computer Company). Pierre took them from the pinned sources below, cut them down, and filled gaps
with colors of the same theme from tm-themes 1.12.10 (each theme there under MIT or Apache-2.0).

What we changed: see-through colors are laid over the ground, only the parts our view knows are kept, and
missing parts are mixed from the ground and the text color. Two themes differ on purpose:

- `dracula`: doc comments have the palette's one color for comments. The Zed port has them in the pink of keywords.
- `andromeeda`: added and removed text has its full color. The source has a quarter of it, which is meant for a ground.

All other colors are as their authors chose them, and some are hard to read. The weakest, as WCAG contrast (1 is invisible):

| Theme | What | Contrast |
|---|---|---:|
| `slack-ochin` | hints | 1.05 |
| `pierre-light-soft` | constants | 1.53 |
| `solarized-light` | hints | 1.63 |
| `nord` | comments | 1.69 |
| `min-light` | comments; when selected | 1.76; 1.12 |
| `material-theme-darker`, `material-theme` | comments when selected | 1.05, 1.22 |
| `github-dark` | the selection against the ground | 1.06 |

The license of each source, and of the original theme behind it, was checked on 31 December 2026: with the license
that GitHub finds in the repository at the pinned commit, or by reading the file.

| Themes | Source | License |
|---|---|---|
| `andromeeda` | [ChocolateNao/andromeda-zed `23f6768`](https://github.com/ChocolateNao/andromeda-zed/blob/23f67684252059f46b508ae71964ad6085df552a/themes/andromeda.json) | MIT |
| `aurora` | [iamrajjoshi/aurora `83477d4`](https://github.com/iamrajjoshi/aurora/blob/83477d4b4abc4aeca9465d9b1b56409e2cd6da97/themes/aurora.json) | MIT |
| `ayu-dark`, `ayu-light`, `ayu-mirage` | [Zed Ayu `ce48461`](https://github.com/zed-industries/zed/blob/ce48461eaadd16c65c31f835511ab96bd3b6e746/assets/themes/ayu/ayu.json) | MIT |
| `catppuccin-*` | [catppuccin/zed `b54cb81`](https://github.com/catppuccin/zed/blob/b54cb81708d06912d50e6bb9fd2fd2103b9dda25/themes/catppuccin-mauve.json) | MIT |
| `dark-plus`, `light-plus`, `monokai`, `red`, `solarized-*` | [alanisme/vscode-themes-for-zed `ea65e4d`](https://github.com/alanisme/vscode-themes-for-zed/tree/ea65e4df055035888b6bd0b0c68c6986c3ce4699/themes) | MIT |
| `dracula` | [dracula/zed `92f4605`](https://github.com/dracula/zed/blob/92f46057151693648bd3acac1e0c138696f34433/themes/dracula.json) | MIT |
| `everforest-dark`, `everforest-light` | [albertsko/zed-everforest `1f1c84e`](https://github.com/albertsko/zed-everforest/blob/1f1c84e081f6dcaaac7105812032086608ca7a44/themes/everforest-regular.json) | MIT |
| `github-dark`, `github-light` | [meocoder31099/Github-Classic-Theme-Zed `751146a`](https://github.com/meocoder31099/Github-Classic-Theme-Zed/blob/751146a4387066dd4e2fb7ee4ff91ab089d7c7dd/themes/github-classic.json) | MIT |
| `github-dark-default` | [MordFustang21/zed-github-dark `dbbd661`](https://github.com/MordFustang21/zed-github-dark/blob/dbbd66167753686ff3ff627208e15f7e27a9b1f9/themes/dark-default.json) | Apache-2.0 |
| `github-dark-dimmed`, `github-light-default`, `github-*-high-contrast` | [PyaeSoneAungRgn/github-zed-theme `89ae5f9`](https://github.com/PyaeSoneAungRgn/github-zed-theme/blob/89ae5f92ca0bc5b96b721b69e41db83aa482cfd6/themes/github_theme.json) | MIT |
| `gruvbox-*` | [Zed Gruvbox `ce48461`](https://github.com/zed-industries/zed/blob/ce48461eaadd16c65c31f835511ab96bd3b6e746/assets/themes/gruvbox/gruvbox.json) | MIT |
| `houston` | [rudolfjs/houston-zed `2830d5c`](https://github.com/rudolfjs/houston-zed/blob/2830d5c55d80b2c2bce44b184f2370f814509f1f/themes/houston.json) | MIT |
| `kanagawa-*` | [ethangilmore/zed-kanagawa `45b4295`](https://github.com/ethangilmore/zed-kanagawa/blob/45b4295e708a5720d75514013a20a00917d50cc5/themes/Kanagawa.json) | MIT |
| `material-theme*` | [Codextor/zed-material-theme `e4145b6`](https://github.com/Codextor/zed-material-theme/blob/e4145b69351b773ba8c9c8b0c44e7d89faacbfee/themes/material-theme.json) | Apache-2.0 |
| `min-dark`, `min-light` | [phibr0/zed-min-theme `0efe9ac`](https://github.com/phibr0/zed-min-theme/blob/0efe9ac439bd27ceb19d6506ed4986d9f348e216/themes/min-theme.json) | MIT |
| `night-owl`, `night-owl-light` | [elGusto/night-owlz `29b5fed`](https://github.com/elGusto/night-owlz/blob/29b5fedfee923b2598d97520962215d26d51d67d/themes/NightOwl.json) | MIT |
| `nord` | [mikasius/zed-nord-theme `d0b459c`](https://github.com/mikasius/zed-nord-theme/blob/d0b459c49797aec598622bed992537e4a83688da/themes/nord.json) | MIT |
| `one-dark-pro` | [hadez8877/one-dark-pro-enhanced `0411a00`](https://github.com/hadez8877/one-dark-pro-enhanced/blob/0411a00f702b609746a29c49e2796d6993e9f461/themes/oneDark-Pro.json) | MIT |
| `one-light` | [Stelath/zed-atom-one-theme `ed0513f`](https://github.com/Stelath/zed-atom-one-theme/blob/ed0513f0655ec72ffcfd33e87e31fb0a06c28948/themes/one-light.json) | MIT |
| `plastic` | [ibnuh/zed-plastic-theme `98c34dc`](https://github.com/ibnuh/zed-plastic-theme/blob/98c34dc4b59c65d64a9410aa25e4f66be0918cf8/themes/plastic.json) | MIT |
| `rose-pine*` | [rose-pine/zed `2c7b4ee`](https://github.com/rose-pine/zed/tree/2c7b4ee61c78334f8f1e9960d1d9e44d447ee9ef/themes) | MIT |
| `snazzy-light` | [seyhajin/zed-snazzy-light `1d54608`](https://github.com/seyhajin/zed-snazzy-light/blob/1d54608af795053e47d4151612c56b49aff6ed9b/themes/snazzy-light.json) | MIT |
| `synthwave-84` | [hydepwns/synthwave84-zed `332a002`](https://github.com/hydepwns/synthwave84-zed/blob/332a002eb64bece661585607fd59d3f9b4250acf/themes/synthwave84.json) | MIT |
| `tokyo-night` | [ssaunderss/zed-tokyo-night `6d731d0`](https://github.com/ssaunderss/zed-tokyo-night/blob/6d731d0724a6fa487f9031cbb4f8db0b80769568/themes/tokyo-night.json) | MIT |
| `vesper` | [bdsqqq/vesper-zed `4ae700c`](https://github.com/bdsqqq/vesper-zed/blob/4ae700c4a2a279c722bdd6c63409a701b4a3236e/themes/vesper-dark.json) | MIT |
| `vitesse-black`, `vitesse-dark`, `vitesse-light` | [colinlienard/zed-vitesse-theme-refined `a2b193e`](https://github.com/colinlienard/zed-vitesse-theme-refined/blob/a2b193ec9e5d36a05de4385b127c94597b025b46/themes/vitesse-theme-refined.json) | MIT |
| `dracula-soft`, `laserwave`, `poimandres`, `slack-dark`, `slack-ochin` | [tm-themes 1.12.10](https://github.com/shikijs/textmate-grammars-themes/blob/950dad95387e73a8b2ae36aed2ef19b8a4419f10/packages/tm-themes/index.js) | MIT |
| `pierre-*` | [Pierre `861ce3c`](https://github.com/pierrecomputer/pierre/blob/861ce3c61e1cfeaf283d83e95a3767479e75bfee/packages/theme/zed/themes/pierre.json) | Apache-2.0, built on the MIT theme of GitHub/Primer |

`aurora` is not Aurora X. Pierre ships it under that name, because the real one is under the GPL.

## Left out

| Theme | Why |
|---|---|
| Horizon, Horizon Bright | The repository of the port is gone, and the archive that is left has no license file |
| Pierre Dark Vibrant, Pierre Light Vibrant | Their colors lie outside sRGB, which is all we can show |

## MIT

- Andromeda: Copyright (c) 2017 <eliverlara@gmail.com>; Zed port Copyright (c)
  2025 Andrey L.
- Aurora: Copyright (c) 2026 Raj Joshi
- Ayu: Copyright (c) 2016 Ike Kurghinyan (Zed's copy: Ike Ku)
- Catppuccin: Copyright (c) 2021 Catppuccin
- Dracula: Copyright (c) 2016 Dracula Theme; Zed port Copyright (c) 2023 Dracula
  Theme
- Everforest: Copyright (c) 2020 sainnhe; Zed port Copyright (c) 2025 Albert
  Skonieczny
- GitHub Classic: Copyright (c) 2020 Primer; Zed port Copyright (c) 2021
  Catppuccin
- GitHub Theme: Copyright (c) 2020 Primer; Zed port Copyright (c) 2025 Pyae Sone
  Aung
- Gruvbox: the original palette is by Pavel Pertsev, MIT/X11 by its README;
  VS Code port Copyright (c) 2017 JD. Zed's theme-local MIT license contains the
  unfilled line `Copyright (c) <YEAR> <COPYRIGHT HOLDER>`
- Houston: Copyright (c) 2022 The Astro Technology Company; Copyright (c) 2026
  github.com/rudolfjs
- Kanagawa: Copyright (c) 2021 Tommaso Laurenzi; Copyright (c) 2026 Pierre-Alain Castella; Zed port Copyright (c) 2024
  Ethan Gilmore
- LaserWave: Copyright (c) 2019 Jared Jones
- Min: Copyright (c) 2018-2021 Miguel Solorio; Zed port Copyright (c) 2024
  Phillip
- Night Owl: Copyright (c) 2018 Sarah Drasner
- Nord: Copyright (c) 2016-present Sven Greb <development@svengreb.de>
  (https://www.svengreb.de); Zed port Copyright (c) 2025 Sergei Metlenkin
- One Dark Pro: Copyright (c) 2013-2022 Binaryify; Zed port Copyright (c) 2025
  /devs/hadez
- One Light: Copyright (c) 2015 Mahmoud Ali; Zed port Copyright (c) 2026 Alex
- Plastic: Copyright (c) 2017-present, Will Stone; Zed port Copyright (c) 2026
  Ibnuh
- Poimandres: Copyright (c) 2023 drcmda
- Rosé Pine: Copyright (c) Rosé Pine
- Slack: Copyright (c) 2017 Felipe Mendes
- Snazzy Light: Copyright (c) 2020 Florian Reuschel; Zed port Copyright (c) 2026
  Christophe TES
- Synthwave84: Copyright (c) 2019 Robb Owen; Zed port Copyright (c) 2025 DROO
- TextMate theme collection: Copyright (c) 2021 Pine Wu; Copyright (c) 2023
  Anthony Fu
- Tokyo Night: Copyright (c) 2018-present Enkia; Zed port Copyright (c) 2024
  Austin Saunders
- Vesper: Copyright (c) 2023 Rauno Freiberg; Zed port Copyright (c) 2024 Igor
  Bedesqui
- Vitesse: Copyright (c) 2020 Primer; Copyright (c) 2021 Anthony Fu; Zed port
  Copyright (c) 2024 Colin Lienard
- VS Code Classics: Copyright (c) 2015 - present Microsoft Corporation; Zed port
  Copyright (c) 2026 alanisme

```text
Permission is hereby granted, free of charge, to any person obtaining a copy of
this software and associated documentation files (the "Software"), to deal in
the Software without restriction, including without limitation the rights to
use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of
the Software, and to permit persons to whom the Software is furnished to do so,
subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS
FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR
COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER
IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN
CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
```

## Apache-2.0

`github-dark-default`, the Material themes (Copyright 2017 Mattia Astorino) and the Pierre themes
(Copyright 2025 Pierre Computer Company). The first and the last also derive from the MIT theme of GitHub/Primer
named above. Text of the license: [Apache-2.0.txt](../licenses/Apache-2.0.txt).
