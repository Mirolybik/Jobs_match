# Фирменные материалы

- Цвета, композиционные принципы и тексты о проекте взяты из предоставленной презентации `JobsMatch(1).pdf`.
- `public/assets/logo.svg` — векторный знак JobsMatch из исходного фирменного SVG проекта.
- `glass-link.png`, `glass-calendar.png`, `glass-check.png` — исходные растровые иллюстрации из SVG-слайдов JobsMatch, извлечённые без перерисовки.
- Rubik Regular / Bold подключены локально. Лицензия SIL Open Font License находится рядом со шрифтами в `public/fonts/Rubik-OFL.txt`.
- Для широких заголовков подключён `HalvarBreitschrift-ExtraBold.woff2`, вариант Halvar Breit t2 ExtraBold из публичного пакета https://s3.t2.ru/ds-site/fonts/halvar-breit.zip. Это конкретный вариант семейства Halvar; его можно заменить вашим файлом Halvar Breitschrift, изменив `@font-face` в `src/styles.css`. Права на Halvar не передаются вместе с кодом.
- Иконки интерфейса — отдельные SVG-компоненты в `src/ui.tsx`; редактируются в коде.

Материалы не загружаются с внешних серверов при открытии сайта. Цвета и шрифты вынесены в начало `src/styles.css`.
