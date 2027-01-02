// E13 universal interaction grammar (ArchetypeAI-k936, step 05 UI). A read-only map of what can be saved, undone, paused,
// inspected or returned to in each core area. It is generated from the pure E13 registry, so it cannot drift from it.
import React from 'react';
import { useApp } from '../../app.jsx';
import { assessmentFree, predict } from '../../elevation/e13-grammar.ts';

const PATHS = ['assessment', 'map', 'coach', 'booking'];
const PRIMITIVES = ['save', 'undo', 'pause', 'inspect', 'return'];

const COPY = {
  en: {
    kicker: 'What you can save or undo',
    ask: 'The same controls work the same way in each area. This is a plain map of where each one is available.',
    paths: { assessment: 'Assessment', map: 'Your map', coach: 'Coach', booking: 'Booking' },
    primitives: { save: 'Save', undo: 'Undo', pause: 'Pause', inspect: 'Look at what is saved', return: 'Go back' },
    yes: 'Yes',
    no: 'No',
    free: 'Support without an assessment',
  },
  ru: {
    kicker: 'Что можно сохранить или отменить',
    ask: 'Одни и те же действия работают одинаково в каждом разделе. Здесь показано, где что доступно.',
    paths: { assessment: 'Тест', map: 'Ваша карта', coach: 'ИИ-коуч', booking: 'Запись' },
    primitives: { save: 'Сохранить', undo: 'Отменить', pause: 'Пауза', inspect: 'Посмотреть сохранённое', return: 'Вернуться' },
    yes: 'Да',
    no: 'Нет',
    free: 'Поддержка без теста',
  },
};

export function GrammarPanel() {
  const { lang } = useApp() ?? {};
  const copy = COPY[lang === 'ru' ? 'ru' : 'en'];
  return (
    <section className="card flat mt16" aria-labelledby="e13-title">
      <div className="kicker" id="e13-title">{copy.kicker}</div>
      <p className="sub mt8" style={{ fontSize: 13 }}>{copy.ask}</p>
      {/* Actions down the side and the four areas across: that is the way round that fits a phone. */}
      <table className="grammar-table mt8">
        <thead>
          <tr>
            <td />
            {PATHS.map((path) => <th key={path} scope="col">{copy.paths[path]}</th>)}
          </tr>
        </thead>
        <tbody>
          {PRIMITIVES.map((primitive) => (
            <tr key={primitive}>
              <th scope="row" style={{ textAlign: 'left' }}>{copy.primitives[primitive]}</th>
              {PATHS.map((path) => <td key={path}>{predict(path, primitive).supported ? copy.yes : copy.no}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="faint mt8" style={{ fontSize: 12 }}>
        {copy.free}: {PATHS.filter((path) => assessmentFree(path)).map((path) => copy.paths[path]).join(', ')}
      </p>
    </section>
  );
}
