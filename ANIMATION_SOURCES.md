# Анимации JobsMatch

Эта версия адаптирует три открытых подхода к собственной композиции JobsMatch. Компоненты не устанавливаются через CLI: код анимаций находится в `frontend/src/MotionDesign.tsx` и `frontend/src/styles.css`. Физика и последовательность анимации используют зависимость `motion` из npm.

| Источник | Что применено в JobsMatch | Лицензия |
| --- | --- | --- |
| [React Bits — Spotlight Card](https://github.com/DavidHDev/react-bits/tree/main/src/ts-default/Components/SpotlightCard) | Упрощённая подсветка карточек вакансий, следующая за указателем; собственный CSS и обработчик указателя | MIT + Commons Clause; использование в составе сайта разрешено, отдельное распространение компонентов ограничено |
| [Motion Primitives — Animated Group](https://github.com/ibelick/motion-primitives/blob/main/components/core/animated-group.tsx) | Адаптированная последовательная анимация появления результатов и шагов сервиса | MIT |
| [Magic UI — Border Beam](https://github.com/magicuidesign/magicui/blob/main/apps/www/registry/magicui/border-beam.tsx) | Адаптированный световой акцент по границе сцены матчинга | MIT |

Сама объёмная сцена, карточки времени и вакансии, соединение и текст результата разработаны для JobsMatch. Анимация иллюстрирует совпадение графиков; не подменяет расчёт на сервере. Статический пример в сцене: свободно Вт–Чт 18:00–22:00, смена Вт–Чт 19:00–21:00.

Тексты лицензий и уведомления об авторских правах этих трёх проектов сохранены в `frontend/third-party-licenses/`. В React Bits действует дополнительное условие Commons Clause: не продавать и не распространять отдельно сами компоненты, инструменты или экспортированные материалы; использовать в составе сайта можно.
