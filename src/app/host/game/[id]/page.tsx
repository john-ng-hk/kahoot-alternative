'use client'

import {
  Answer,
  Choice,
  Game,
  Participant,
  Question,
  QuizSet,
  supabase,
} from '@/types/types'
import { useEffect, useState } from 'react'
import { Notice } from '@/components/ui/notice'
import { laterPhase } from '@/types/game-phase'
import { EndGameButton } from '@/components/end-game-button'
import Lobby from './lobby'
import Quiz from './quiz'
import Results from './results'

enum AdminScreens {
  lobby = 'lobby',
  quiz = 'quiz',
  result = 'result',
}

export default function Home({
  params: { id: gameId },
}: {
  params: { id: string }
}) {
  const [currentScreen, setCurrentScreen] = useState<AdminScreens>(
    AdminScreens.lobby
  )

  const [participants, setParticipants] = useState<Participant[]>([])

  const [error, setError] = useState<string | null>(null)

  const [quizSet, setQuizSet] = useState<QuizSet>()

  useEffect(() => {
    const getQuestions = async () => {
      const { data: gameData, error: gameError } = await supabase
        .from('games')
        .select()
        .eq('id', gameId)
        .single()
      if (gameError) {
        console.error(gameError.message)
        setError('Error getting game data')
        return
      }
      const { data, error } = await supabase
        .from('quiz_sets')
        .select(`*, questions(*, choices(*))`)
        .eq('id', gameData.quiz_set_id)
        .order('order', {
          ascending: true,
          referencedTable: 'questions',
        })
        .single()
      if (error) {
        console.error(error.message)
        getQuestions()
        return
      }
      setQuizSet(data)
    }

    /** Re-read participants and the game row; also run after a reconnect because missed realtime events are not replayed */
    const syncState = async () => {
      const { data } = await supabase
        .from('participants')
        .select()
        .eq('game_id', gameId)
        .order('created_at')
      if (data) setParticipants(data)

      const { data: gameData, error: gameError } = await supabase
        .from('games')
        .select()
        .eq('id', gameId)
        .single()

      if (gameError) {
        setError(gameError.message)
        console.error(gameError)
        return
      }

      setCurrentQuestionSequence(gameData.current_question_sequence)
      setCurrentScreen(
        (current) => laterPhase(current, gameData.phase) as AdminScreens
      )
    }

    const setGameListner = () => {
      supabase
        .channel('game')
        .on(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: 'participants',
            filter: `game_id=eq.${gameId}`,
          },
          (payload) => {
            setParticipants((currentParticipants) => {
              return [...currentParticipants, payload.new as Participant]
            })
          }
        )
        .on(
          'postgres_changes',
          {
            event: 'UPDATE',
            schema: 'public',
            table: 'games',
            filter: `id=eq.${gameId}`,
          },
          (payload) => {
            // start the quiz game
            const game = payload.new as Game
            setCurrentQuestionSequence(game.current_question_sequence)
            setCurrentScreen(
              (current) => laterPhase(current, game.phase) as AdminScreens
            )
          }
        )
        .subscribe((status) => {
          if (status === 'SUBSCRIBED') syncState()
        })
    }

    getQuestions()
    setGameListner()
  }, [gameId])

  const [currentQuestionSequence, setCurrentQuestionSequence] = useState(0)

  const onStarted = (game: Game) => {
    setCurrentQuestionSequence(game.current_question_sequence)
    setCurrentScreen(
      (current) => laterPhase(current, game.phase) as AdminScreens
    )
  }

  return (
    <main className="bg-ink min-h-screen">
      {error && (
        <div className="px-4 pb-4 pt-16">
          <Notice>{error}</Notice>
        </div>
      )}
      {currentScreen !== AdminScreens.result && (
        <EndGameButton
          gameId={gameId}
          className="fixed left-4 top-4 z-20"
        />
      )}
      {currentScreen == AdminScreens.lobby && (
        <Lobby
          participants={participants}
          gameId={gameId}
          onStarted={onStarted}
        ></Lobby>
      )}
      {currentScreen == AdminScreens.quiz &&
        quizSet?.questions?.[currentQuestionSequence] && (
          <Quiz
            question={quizSet.questions[currentQuestionSequence]}
            questionCount={quizSet.questions.length}
            gameId={gameId}
            participants={participants}
          ></Quiz>
        )}
      {currentScreen == AdminScreens.result && quizSet && (
        <Results
          participants={participants}
          quizSet={quizSet}
          gameId={gameId}
        ></Results>
      )}
      {currentScreen != AdminScreens.lobby && !quizSet && (
        <p className="p-6 pt-24 text-white">Loading game</p>
      )}
      {currentScreen == AdminScreens.quiz &&
        quizSet &&
        !quizSet.questions?.[currentQuestionSequence] && (
          <p className="p-6 pt-24 text-white">
            This quiz has no question at this position.
          </p>
        )}
    </main>
  )
}
