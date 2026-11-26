import data from '../../content/textbooks.json'

type Book = {
  subject: string
  edition: string
  volume: string
  pages: Record<string, string>
}
export const books: Record<string, Book> = data.books
export type TextbookTopic = (typeof data.topics)[number]
const byScene = new Map<string, TextbookTopic[]>()
for (const topic of data.topics) {
  const topics = byScene.get(topic.scene) ?? []
  topics.push(topic)
  byScene.set(topic.scene, topics)
}
export const topicsForScene = (scene: string) => byScene.get(scene) ?? []

export function bookLabel(id: string) {
  const book = books[id]
  return [book.edition, book.subject, book.volume].join(' · ')
}
