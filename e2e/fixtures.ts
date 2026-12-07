import { expect, type Browser, type Page } from '@playwright/test'
import { randomUUID } from 'node:crypto'
import quizFixture from './quiz-fixture.json'

export const BASE_URL = 'http://localhost:3000'
export const QUESTION_CORRECT = quizFixture.quizzes[0].questions.map(
  (question) => question.correct,
)

export type Player = { name: string; page: Page }

export function uniqueQuizName(): string {
  return `E2E quiz ${Date.now()}-${randomUUID()}`
}

export async function importQuiz(page: Page, name: string): Promise<void> {
  await page.goto('/host/dashboard/quizzes/import')

  const quiz = {
    ...quizFixture.quizzes[0],
    name,
  }
  await page.getByTestId('import-file').setInputFiles({
    name: 'quiz-fixture.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ quizzes: [quiz] })),
  })
  await expect(page.getByTestId('import-summary')).toHaveText('1 quiz, 3 questions')
  await page.getByRole('button', { name: 'Import', exact: true }).click()
  await expect(page).toHaveURL(/\/host\/dashboard\/quizzes$/)
  await expect(page.getByRole('heading', { name, exact: true })).toBeVisible()
}

export async function startGame(page: Page, name: string): Promise<Page> {
  await page.goto('/host/dashboard')
  const quizCard = page
    .locator('.card')
    .filter({ has: page.getByRole('heading', { name, exact: true }) })
  const popupPromise = page.waitForEvent('popup')
  await quizCard.getByRole('button', { name: 'Start Game', exact: true }).click()
  const hostPage = await popupPromise
  await expect(hostPage.getByRole('heading', { name: /^Players\s+\d+$/ })).toBeVisible()
  return hostPage
}

export function gameIdFromUrl(page: Page): string {
  const match = page.url().match(/\/host\/game\/([^/?#]+)/)
  if (!match) throw new Error(`Could not read a game ID from ${page.url()}`)
  return match[1]
}

export async function joinPlayers(
  browser: Browser,
  gameId: string,
  n: number,
): Promise<Player[]> {
  const players: Player[] = []
  const batchSize = 5

  try {
    for (let offset = 0; offset < n; offset += batchSize) {
      const batch = await Promise.all(
        Array.from({ length: Math.min(batchSize, n - offset) }, async (_, index) => {
          const name = `sim-${offset + index + 1}`
          // Empty storage state: the host project's saved login is otherwise applied to every new context, and all players would share the host's user
          const context = await browser.newContext({
            baseURL: BASE_URL,
            storageState: { cookies: [], origins: [] },
          })
          return { name, page: await context.newPage() }
        }),
      )
      players.push(...batch)

      await Promise.all(
        batch.map(async (player) => {
          await player.page.goto(`/game/${gameId}`)
          await player.page.locator('#nickname').fill(player.name)
          await player.page.getByRole('button', { name: 'Join', exact: true }).click()
          await expect(
            player.page.getByRole('status').getByText('Waiting for the host to start'),
          ).toBeVisible()
        }),
      )
    }
  } catch (error) {
    await closePlayers(players)
    throw error
  }

  return players
}

export async function closePlayers(players: Player[]): Promise<void> {
  await Promise.all(players.map(({ page }) => page.context().close()))
}
