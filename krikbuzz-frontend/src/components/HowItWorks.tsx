// A short numbered explanation, so a new visitor understands the page without guessing.
export function HowItWorks({ title = "How it works", steps }: { title?: string; steps: { title: string; text: string }[] }) {
  return (
    <section className="how" aria-label={title}>
      <h2>{title}</h2>
      <ol>
        {steps.map((step, index) => (
          <li key={step.title}>
            <span className="how-number" aria-hidden="true">
              {index + 1}
            </span>
            <div>
              <strong>{step.title}</strong>
              <p>{step.text}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
