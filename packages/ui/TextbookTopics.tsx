import { books, bookLabel, topicsForScene } from '../engine/textbooks'

export function TextbookTopics({ scene }: { scene: string }) {
  const topics = topicsForScene(scene)
  if (!topics.length) return null
  return (
    <section className="textbook-topics" aria-label="教材补充">
      <h3>教材补充</h3>
      {topics.map((topic) => (
        <article key={topic.title}>
          <h4>{topic.title}</h4>
          <p>{topic.explanation}</p>
          <p><b>想一想　</b>{topic.question}</p>
          <details><summary>查看解析</summary><p>{topic.answer}</p></details>
          <details>
            <summary>对照教材目录（{topic.sources.length}）</summary>
            <ul>
              {topic.sources.map((source) => (
                <li key={source.book}>
                  <a href={books[source.book].pages[source.page]} target="_blank" rel="noreferrer">
                    {bookLabel(source.book)} · {source.section}
                  </a>
                </li>
              ))}
            </ul>
          </details>
        </article>
      ))}
    </section>
  )
}
