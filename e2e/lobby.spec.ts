import { expect, test, type Page } from '@playwright/test'
import {
  closePlayers,
  gameIdFromUrl,
  importQuiz,
  joinPlayers,
  startGame,
  uniqueQuizName,
} from './fixtures'
import { readStack } from './stack'

test('players join the host lobby without a request loop', async ({ page, browser }) => {
  const quizName = uniqueQuizName()
  await importQuiz(page, quizName)
  let hostPage: Page | undefined
  let players: Awaited<ReturnType<typeof joinPlayers>> = []

  try {
    hostPage = await startGame(page, quizName)
    players = await joinPlayers(browser, gameIdFromUrl(hostPage), 5)

    await expect(hostPage.getByRole('heading', { name: 'Players 5' })).toBeVisible()
    for (const player of players) {
      await expect(
        player.page.getByRole('status').getByText('Waiting for the host to start'),
      ).toBeVisible()
    }

    const { url } = await readStack()
    let supabaseRequestCount = 0
    players[0].page.on('request', (request) => {
      if (request.url().startsWith(url)) supabaseRequestCount += 1
    })

    const measurementEndsAt = Date.now() + 10_000
    await expect
      .poll(() => Date.now() >= measurementEndsAt, { timeout: 11_000, intervals: [250] })
      .toBe(true)

    expect(supabaseRequestCount).toBeLessThanOrEqual(20)
  } finally {
    await closePlayers(players)
    await hostPage?.close()
  }
})
