import { useState, type CSSProperties, type ReactNode } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Icon } from './ui';
import type { Slot, Vacancy } from './types';
import { SHORT_DAYS } from './utils';

// Adapted for this app from Motion Primitives' AnimatedGroup pattern.
export function RevealGroup({ children, className }: { children: ReactNode[]; className: string }) {
  const reduced = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={reduced ? false : 'hidden'}
      whileInView="visible"
      viewport={{ once: true, amount: 0.08 }}
      variants={{ visible: { transition: { staggerChildren: reduced ? 0 : 0.09 } } }}
    >
      {children.map((child, index) => (
        <motion.div
          className="reveal-item"
          key={index}
          variants={{
            hidden: { opacity: 0, y: 22, filter: 'blur(5px)' },
            visible: { opacity: 1, y: 0, filter: 'blur(0px)', transition: { duration: 0.55 } },
          }}
        >
          {child}
        </motion.div>
      ))}
    </motion.div>
  );
}

// Small, app-specific version of Magic UI's Border Beam.
function BorderBeam() {
  const reduced = useReducedMotion();
  if (reduced) return null;
  return (
    <div className="match-border-beam" aria-hidden="true">
      <motion.span
        className="match-border-beam-light"
        style={{ offsetPath: 'rect(0 auto auto 0 round 30px)' } as CSSProperties}
        animate={{ offsetDistance: ['0%', '100%'] }}
        transition={{ duration: 8, repeat: Infinity, ease: 'linear' }}
      />
    </div>
  );
}

export function MatchScene({
  availability,
  vacancy,
}: {
  availability?: Slot[];
  vacancy?: Vacancy;
}) {
  const personal = availability !== undefined;
  const describe = (slots: Slot[]) =>
    slots.length
      ? slots
          .slice(0, 2)
          .map((s) => `${SHORT_DAYS[s.dayOfWeek - 1]} ${s.start}–${s.end}`)
          .join(' · ') + (slots.length > 2 ? ' …' : '')
      : 'Добавьте свободные часы';
  const personText = personal ? describe(availability) : 'Вт — Чт · 18:00–22:00';
  const jobText = personal
    ? vacancy
      ? describe(vacancy.schedule)
      : 'Откройте подходящую вакансию'
    : 'Вт — Чт · 19:00–21:00';
  const result = personal
    ? !availability.length
      ? 'Нужен ваш график'
      : vacancy?.match?.matched
        ? 'График подходит'
        : vacancy
          ? 'Есть расхождение'
          : 'Начнём с вашего времени'
    : 'График подходит';

  const reduced = useReducedMotion();
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  return (
    <div
      className="match-scene"
      role="img"
      aria-label={`${personal ? 'Ваш график' : 'Пример'}: ${personText}. ${jobText}. ${result}`}
      onPointerMove={(event) => {
        if (reduced || event.pointerType !== 'mouse') return;
        const box = event.currentTarget.getBoundingClientRect();
        setTilt({
          x: ((event.clientY - box.top - box.height / 2) / box.height) * -6,
          y: ((event.clientX - box.left - box.width / 2) / box.width) * 7,
        });
      }}
      onPointerLeave={() => setTilt({ x: 0, y: 0 })}
    >
      <div className="scene-grid" aria-hidden="true" />
      <div className="scene-heading">
        <span className="scene-live" />{' '}
        {personal ? 'ВАШ ГРАФИК / ДАННЫЕ СЕРВИСА' : 'ПРИМЕР СОВПАДЕНИЯ'}
      </div>
      <motion.div
        className="scene-perspective"
        animate={reduced ? undefined : { rotateX: tilt.x, rotateY: tilt.y }}
        transition={{ type: 'spring', stiffness: 90, damping: 18 }}
      >
        <div className="scene-orbit orbit-one" />
        <div className="scene-orbit orbit-two" />
        <motion.div
          className="scene-card scene-card-person"
          initial={reduced ? false : { opacity: 0, x: -55, rotate: -12 }}
          animate={{ opacity: 1, x: 0, rotate: -7 }}
          transition={{ duration: 0.75, ease: 'easeOut' }}
        >
          <div className="scene-card-top">
            <span className="scene-icon scene-icon-person">
              <Icon name="calendar" size={23} />
            </span>
            <span>01 / ВАШЕ ВРЕМЯ</span>
          </div>
          <strong>{personal ? 'Ваше свободное время' : 'Свободен вечером'}</strong>
          <small>{personText}</small>
          <div className="scene-slots">
            <i />
            <i />
            <i />
            <i className="dim" />
            <i className="dim" />
          </div>
        </motion.div>
        <motion.div
          className="scene-card scene-card-job"
          initial={reduced ? false : { opacity: 0, x: 55, rotate: 12 }}
          animate={{ opacity: 1, x: 0, rotate: 7 }}
          transition={{ duration: 0.75, delay: 0.14, ease: 'easeOut' }}
        >
          <div className="scene-card-top">
            <span className="scene-icon scene-icon-job">
              <Icon name="file" size={23} />
            </span>
            <span>02 / ВАКАНСИЯ</span>
          </div>
          <strong>{personal ? vacancy?.title || 'Найдём вашу работу' : 'Смена в кофейне'}</strong>
          <small>{jobText}</small>
          <div className="scene-slots scene-slots-job">
            <i />
            <i />
            <i />
          </div>
        </motion.div>
        <div className="scene-connector">
          <span />
          <span />
        </div>
        <motion.div
          className="scene-match-core"
          initial={reduced ? false : { scale: 0, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 220, damping: 16, delay: 0.75 }}
        >
          <span className="core-halo" />
          <span className="core-glyph">↗</span>
        </motion.div>
        <motion.div
          className="scene-match-result"
          initial={reduced ? false : { opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 1.02, duration: 0.52 }}
        >
          <span className="result-check">
            <Icon
              name={
                personal && (!availability.length || !vacancy?.match?.matched) ? 'info' : 'check'
              }
              size={17}
            />
          </span>
          <div>
            <strong>{result}</strong>
            <small>
              {personal
                ? vacancy
                  ? 'Результат серверной проверки часов'
                  : 'Сохраните график и проверьте вакансии'
                : 'Все часы смены внутри свободного времени'}
            </small>
          </div>
        </motion.div>
      </motion.div>
      <div className="scene-footer">
        <span>ВРЕМЯ → ВАКАНСИЯ → СОВПАДЕНИЕ</span>
        <span>J/M—01</span>
      </div>
      <BorderBeam />
    </div>
  );
}
