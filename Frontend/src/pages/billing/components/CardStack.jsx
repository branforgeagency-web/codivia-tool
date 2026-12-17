// Renders config card entries ([{ key, label, icon, tone }]) with the matching component from
// `registry`; every card gets `card` plus the shared props. Unknown keys are skipped.
export function CardStack({ cards, registry, ...props }) {
  return cards.map((c) => {
    const Card = registry[c.key];
    return Card ? <Card key={c.key} card={c} {...props} /> : null;
  });
}
