// Тонкая стильная лента вместо громоздкого баннера.
// Текст обязателен: это то, что отличает учебный проект от поддельного букмекера.
export default function DemoBanner() {
  return (
    <div role="alert" className="demo-ribbon">
      <span className="demo-pill">DEMO</span>
      Демо-режим. Ставки не принимаются. Только для обучения.
    </div>
  );
}
