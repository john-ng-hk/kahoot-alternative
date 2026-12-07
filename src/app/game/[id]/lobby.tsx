import { Button } from '@/components/ui/button'
import { Notice } from '@/components/ui/notice'
import { BrandLogo } from '@/components/brand'
import { Participant, supabase } from '@/types/types'
import { FormEvent, useEffect, useRef, useState } from 'react'

export default function Lobby({
  gameId,
  onRegisterCompleted,
}: {
  gameId: string
  onRegisterCompleted: (participant: Participant) => void
}) {
  const [participant, setParticipant] = useState<Participant | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [checking, setChecking] = useState(true)
  const onRegisterCompletedRef = useRef(onRegisterCompleted)
  onRegisterCompletedRef.current = onRegisterCompleted
  const fetchParticipantRef = useRef<(() => Promise<void>) | null>(null)

  fetchParticipantRef.current = async () => {
    setChecking(true)
    setError(null)
    try {
      let userId: string | null = null

      const { data: sessionData, error: sessionError } =
        await supabase.auth.getSession()
      if (sessionError) throw sessionError

      if (sessionData.session) {
        userId = sessionData.session?.user.id ?? null
      } else {
        const { data, error: signInError } =
          await supabase.auth.signInAnonymously()
        if (signInError) throw signInError
        userId = data?.user?.id ?? null
      }

      if (!userId) {
        setError('Unable to identify your player account. Please try again.')
        return
      }

      const { data: participantData, error: participantError } = await supabase
        .from('participants')
        .select()
        .eq('game_id', gameId)
        .eq('user_id', userId)
        .maybeSingle()

      if (participantError) throw participantError

      if (participantData) {
        setParticipant(participantData)
        onRegisterCompletedRef.current(participantData)
      }
    } catch (fetchError) {
      setError(
        fetchError instanceof Error
          ? fetchError.message
          : 'Unable to check your game. Please try again.'
      )
    } finally {
      setChecking(false)
    }
  }

  useEffect(() => {
    void fetchParticipantRef.current?.()
  }, [gameId])

  return (
    <div className="flex min-h-screen items-center justify-center bg-[radial-gradient(ellipse_at_top,rgb(var(--brand-primary)/0.35),transparent_60%)] p-4">
      <div className="card w-full max-w-md border-t-8 border-brand motion-safe:animate-fade-up">
        <BrandLogo onDark={false} className="-ml-3 mb-4 w-32" />
        {checking && (
          <p className="text-gray-700" role="status">
            Checking your game...
          </p>
        )}

        {!checking && error && (
          <>
            <Notice>{error}</Notice>
            <Button
              className="mt-4 w-full"
              onClick={() => void fetchParticipantRef.current?.()}
            >
              Try again
            </Button>
          </>
        )}

        {!checking && !error && !participant && (
          <Register
            gameId={gameId}
            onRegisterCompleted={(participant) => {
              onRegisterCompleted(participant)
              setParticipant(participant)
            }}
          />
        )}

        {participant && (
          <div>
            <h1 className="pb-4 text-2xl font-bold break-words">
              Welcome {participant.nickname}
            </h1>
            <p className="text-gray-700">
              You have been registered and your nickname should show up on the
              admin screen. Please sit back and wait until the game master
              starts the game.
            </p>
            <p
              className="mt-4 flex items-center gap-2 font-semibold text-brand-dark motion-safe:animate-pulse-soft"
              role="status"
            >
              <span className="h-3 w-3 rounded-full bg-brand"></span>
              Waiting for the host to start
            </p>
          </div>
        )}

      </div>
    </div>
  )
}

function Register({
  onRegisterCompleted,
  gameId,
}: {
  onRegisterCompleted: (player: Participant) => void
  gameId: string
}) {
  const [nickname, setNickname] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const onFormSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()

    if (!nickname) {
      return
    }
    setSending(true)
    setError(null)
    const { data: participant, error } = await supabase
      .from('participants')
      .insert({ nickname, game_id: gameId })
      .select()
      .single()

    if (error) {
      setSending(false)

      return setError(error.message)
    }

    onRegisterCompleted(participant)
  }

  return (
    <form onSubmit={(e) => onFormSubmit(e)}>
      <label htmlFor="nickname" className="block pb-2 font-semibold">
        Your nickname
      </label>
      <input
        id="nickname"
        className="input"
        type="text"
        onChange={(val) => setNickname(val.currentTarget.value)}
        placeholder="Nickname"
        maxLength={20}
      />
      {error && (
        <div className="mt-4">
          <Notice>{error}</Notice>
        </div>
      )}
      <Button type="submit" disabled={sending} className="mt-4 w-full">
        Join
      </Button>
    </form>
  )
}
