'use client'

import React, { FormEvent, useCallback, useEffect, useRef, useState } from 'react'
import { RealtimeChannel } from '@supabase/supabase-js'
import { Choice, Game, Participant, Question, supabase } from '@/types/types'
import { laterPhase } from '@/types/game-phase'
import { BrandLogo } from '@/components/brand'
import Lobby from './lobby'
import Quiz from './quiz'

enum Screens {
  lobby = 'lobby',
  quiz = 'quiz',
  results = 'result',
}

export default function Home({
  params: { id: gameId },
}: {
  params: { id: string }
}) {
  const stateRef = useRef<Participant | null>()
  const getGameRef = useRef<(() => Promise<void>) | null>(null)

  const onRegisterCompleted = useCallback((participant: Participant) => {
    setParticipant(participant)
    getGameRef.current?.()
  }, [])

  const [participant, setParticipant] = useState<Participant | null>()

  stateRef.current = participant

  const [currentScreen, setCurrentScreen] = useState(Screens.lobby)

  const [questions, setQuestions] = useState<Question[]>()

  const [currentQuestionSequence, setCurrentQuestionSequence] = useState(0)
  const [isAnswerRevealed, setIsAnswerRevealed] = useState(false)

  const getGame = async () => {
    const { data: game } = await supabase
      .from('games')
      .select()
      .eq('id', gameId)
      .single()
    if (!game) return
    setCurrentScreen((current) => laterPhase(current, game.phase) as Screens)
    if (game.phase == Screens.quiz) {
      setCurrentQuestionSequence(game.current_question_sequence)
      setIsAnswerRevealed(game.is_answer_revealed)
    }

    getQuestions(game.quiz_set_id)
  }

  /** Re-read the game row; used after a (re)connect because missed realtime events are not replayed */
  const syncGame = async () => {
    if (!stateRef.current) return
    const { data: game } = await supabase
      .from('games')
      .select()
      .eq('id', gameId)
      .single()
    if (!game) return
    setCurrentScreen((current) => laterPhase(current, game.phase) as Screens)
    setCurrentQuestionSequence(game.current_question_sequence)
    setIsAnswerRevealed(game.is_answer_revealed)
  }

  const getQuestions = async (quizSetId: string) => {
    const { data, error } = await supabase
      .from('questions')
      .select(`*, choices(*)`)
      .eq('quiz_set_id', quizSetId)
      .order('order', { ascending: true })
    if (error) {
      getQuestions(quizSetId)
      return
    }
    setQuestions(data)
  }

  getGameRef.current = getGame

  useEffect(() => {
    const setGameListner = (): RealtimeChannel => {
      return supabase
        .channel('game_participant')
        .on(
          'postgres_changes',
          {
            event: 'UPDATE',
            schema: 'public',
            table: 'games',
            filter: `id=eq.${gameId}`,
          },
          (payload) => {
            if (!stateRef.current) return

            // start the quiz game
            const game = payload.new as Game

            setCurrentScreen(
              (current) => laterPhase(current, game.phase) as Screens
            )
            if (game.phase != 'lobby') {
              setCurrentQuestionSequence(game.current_question_sequence)
              setIsAnswerRevealed(game.is_answer_revealed)
            }
          }
        )
        .subscribe((status) => {
          if (status === 'SUBSCRIBED') syncGame()
        })
    }

    const gameChannel = setGameListner()
    return () => {
      supabase.removeChannel(gameChannel)
    }
  }, [gameId])

  return (
    <main className="bg-ink min-h-screen text-white">
      {currentScreen == Screens.lobby && (
        <Lobby
          onRegisterCompleted={onRegisterCompleted}
          gameId={gameId}
        ></Lobby>
      )}
      {currentScreen == Screens.quiz && questions && (
        <Quiz
          question={questions![currentQuestionSequence]}
          questionCount={questions!.length}
          participantId={participant!.id}
          gameId={gameId}
          isAnswerRevealed={isAnswerRevealed}
        ></Quiz>
      )}
      {currentScreen == Screens.results && (
        <Results participant={participant!}></Results>
      )}
    </main>
  )
}

function Results({ participant }: { participant: Participant }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[radial-gradient(ellipse_at_top,rgb(var(--brand-primary)/0.35),transparent_60%)] p-4">
      <div className="card w-full max-w-md border-t-8 border-brand text-center motion-safe:animate-pop">
        <BrandLogo onDark={false} className="mx-auto mb-4 w-32" />
        <h2 className="pb-4 text-2xl font-bold break-words">
          Hey {participant.nickname}
        </h2>
        <p className="text-gray-700">Thanks for playing 🎉</p>
      </div>
    </div>
  )
}
