import { expect, test, type Page } from '@playwright/test'
import {
  closePlayers,
  gameIdFromUrl,
  importQuiz,
  joinPlayers,
  QUESTION_CORRECT,
  startGame,
  uniqueQuizName,
} from './fixtures'

test('full game', async ({ page, browser }) => {
  test.setTimeout(240_000)

  const quizName = uniqueQuizName()
  await importQuiz(page, quizName)
  let hostPage: Page | undefined
  let players: Awaited<ReturnType<typeof joinPlayers>> = []

  try {
    hostPage = await startGame(page, quizName)
    await hostPage.emulateMedia({ reducedMotion: 'no-preference' })
    players = await joinPlayers(browser, gameIdFromUrl(hostPage), 5)

    await expect(hostPage.getByRole('heading', { name: 'Players 5' })).toBeVisible()
    await hostPage.getByRole('button', { name: 'Start game', exact: true }).click()

    const lobbyMessage = () =>
      players.map((player) =>
        player.page
          .getByRole('status')
          .getByText('Waiting for the host to start')
          .isVisible(),
      )
    await expect
      .poll(async () => Promise.all(lobbyMessage()), {
        timeout: 10_000,
        intervals: [250],
      })
      .toEqual(players.map(() => false))

    const nicknameReappearances: string[] = []
    const regressionCheckEndsAt = Date.now() + 10_000
    await expect
      .poll(
        async () => {
          const visibleNames = await Promise.all(
            players.map(async (player) =>
              (await player.page.locator('#nickname').isVisible()) ? player.name : null,
            ),
          )
          nicknameReappearances.push(
            ...visibleNames.filter((name): name is string => name !== null),
          )
          return Date.now() >= regressionCheckEndsAt
        },
        { timeout: 10_500, intervals: [250] },
      )
      .toBe(true)
    expect(nicknameReappearances).toEqual([])

    for (let q = 0; q < QUESTION_CORRECT.length; q += 1) {
      await Promise.all(
        players.map((player) =>
          // Choices only appear 5 s after each question starts, so wait longer than the default 5 s
          expect(player.page.locator('button[class*="answer-"]').first()).toBeVisible({
            timeout: 15_000,
          }),
        ),
      )

      const correctIndex = QUESTION_CORRECT[q]
      const answerOrder = [
        { player: players[0], correct: true },
        { player: players[1], correct: q < 2 },
        { player: players[2], correct: q === 0 },
        { player: players[3], correct: false },
        { player: players[4], correct: false },
      ]

      for (const { player, correct } of answerOrder) {
        const choiceIndex = correct
          ? correctIndex
          : Array.from({ length: 4 }, (_, index) => index).find(
              (index) => index !== correctIndex,
            )!
        const answerResponse = player.page.waitForResponse(
          (response) =>
            response.request().method() === 'POST' &&
            response.url().includes('/rest/v1/answers'),
        )
        await player.page.locator(`button[class*="answer-${choiceIndex}"]`).click()
        expect((await answerResponse).ok()).toBe(true)
      }

      for (const { player, correct } of answerOrder) {
        await expect(player.page.getByRole('heading', {
          name: correct ? 'Correct' : 'Incorrect',
          exact: true,
        })).toBeVisible()
        await expect(
          player.page.locator('[aria-live="polite"]').getByText('points', { exact: true }),
        ).toBeVisible()
      }

      if (q === QUESTION_CORRECT.length - 1) {
        await hostPage.evaluate(() => {
          const state = window as typeof window & { __announcements?: string[] }
          const announcements: string[] = []
          state.__announcements = announcements
          let lastAnnouncement = ''
          const recordAnnouncement = () => {
            const region = document.querySelector('[aria-live="polite"]')
            const current = region?.textContent?.trim() ?? ''
            if (current && current !== lastAnnouncement) {
              announcements.push(current)
              lastAnnouncement = current
            }
          }
          new MutationObserver(recordAnnouncement).observe(document.body, {
            childList: true,
            characterData: true,
            subtree: true,
          })
        })
      }

      await expect(hostPage.getByRole('button', { name: 'Next', exact: true })).toBeVisible()
      await hostPage.getByRole('button', { name: 'Next', exact: true }).click()

      if (q < QUESTION_CORRECT.length - 1) {
        await expect(hostPage.getByRole('heading', { name: 'Top 5', exact: true })).toBeVisible()
        await expect(hostPage.getByTestId('scoreboard')).toBeVisible()
        await hostPage.getByRole('button', { name: 'Continue', exact: true }).click()
      }
    }
    await expect(hostPage.getByRole('heading', { name: quizName, exact: true })).toBeVisible()

    await expect
      .poll(
        () => hostPage!.evaluate(() => {
          const state = window as typeof window & { __announcements?: string[] }
          const announcements = state.__announcements ?? []
          const showAllVisible = Array.from(document.querySelectorAll('button')).some(
            (button) => button.textContent?.trim() === 'Show all',
          )
          const restRows = Array.from(document.querySelectorAll('.card'))
          const tiedPlayersHaveRankFour = ['sim-4', 'sim-5'].every((name) => {
            const row = restRows.find((item) => item.textContent?.includes(name))
            return row?.firstElementChild?.textContent?.trim() === '4'
          })
          return (
            announcements.length === 3 &&
            !showAllVisible &&
            tiedPlayersHaveRankFour
          )
        }),
        { timeout: 20_000, intervals: [250] },
      )
      .toBe(true)

    const announcements = await hostPage.evaluate(() => {
      const state = window as typeof window & { __announcements?: string[] }
      return state.__announcements ?? []
    })
    expect(announcements[0]).toMatch(/^3rd place:/)
    expect(announcements[1]).toMatch(/^2nd place:/)
    expect(announcements[2]).toMatch(/^1st place:/)
    expect(announcements[2]).toContain('sim-1')

    await expect(hostPage.getByRole('button', { name: 'Show all', exact: true })).toHaveCount(0)
    for (const name of ['sim-4', 'sim-5']) {
      const row = hostPage.locator('.card').filter({ hasText: name })
      await expect(row).toBeVisible()
      await expect(row.getByText('4', { exact: true })).toBeVisible()
    }
  } finally {
    await closePlayers(players)
    await hostPage?.close()
  }
})
