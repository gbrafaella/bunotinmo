'use client'

import Link from 'next/link'
import type { CSSProperties, FormEvent } from 'react'
import { useEffect, useState } from 'react'
import { onAuthStateChanged, signInAnonymously } from 'firebase/auth'
import {
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
} from 'firebase/firestore'
import { getFirebaseClient } from '../lib/firebase'

function chooseIndex(length: number) {
  const values = new Uint32Array(1)
  crypto.getRandomValues(values)
  return values[0] % length
}

export default function Home() {
  const [friends, setFriends] = useState<string[]>([])
  const [newFriend, setNewFriend] = useState('')
  const [addError, setAddError] = useState('')
  const [firebaseError, setFirebaseError] = useState('')
  const [firebaseStatus, setFirebaseStatus] = useState<'connecting' | 'ready' | 'error'>('connecting')
  const [registrationEnabled, setRegistrationEnabled] = useState(true)
  const [registrationStatus, setRegistrationStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [registrationError, setRegistrationError] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [selected, setSelected] = useState<string | null>(null)
  const [drawer, setDrawer] = useState('')
  const [rollingName, setRollingName] = useState<string | null>(null)
  const [isDrawing, setIsDrawing] = useState(false)
  const formError = addError || registrationError || firebaseError

  useEffect(() => {
    const firebase = getFirebaseClient()
    if (!firebase) {
      setFirebaseStatus('error')
      setFirebaseError('Firebase is not configured. Follow the setup steps in docs/FIREBASE_SETUP.md.')
      setRegistrationEnabled(false)
      setRegistrationStatus('error')
      return
    }

    let unsubscribeFriends: (() => void) | undefined
    let unsubscribeRegistration: (() => void) | undefined
    let signInRequested = false

    const unsubscribeAuth = onAuthStateChanged(
      firebase.auth,
      (user) => {
        if (!user) {
          unsubscribeFriends?.()
          unsubscribeRegistration?.()
          if (!signInRequested) {
            signInRequested = true
            void signInAnonymously(firebase.auth).catch((error: unknown) => {
              console.error('Firebase anonymous sign-in failed.', error)
              setFirebaseStatus('error')
              setFirebaseError('Could not securely connect to Firebase. Check that Anonymous Authentication is enabled.')
            })
          }
          return
        }

        unsubscribeFriends?.()
        unsubscribeRegistration?.()
        setRegistrationStatus('loading')
        const participants = collection(firebase.db, 'users', user.uid, 'participants')
        unsubscribeFriends = onSnapshot(
          query(participants, orderBy('createdAt', 'asc')),
          (snapshot) => {
            setFriends(snapshot.docs
              .map((participant) => participant.data().name)
              .filter((name): name is string => typeof name === 'string'))
            setFirebaseStatus('ready')
            setFirebaseError('')
          },
          (error: Error) => {
            console.error('Loading saved names from Firebase failed.', error)
            setFirebaseStatus('error')
            setFirebaseError('Could not load saved names. Check your Firestore setup and security rules.')
          },
        )

        unsubscribeRegistration = onSnapshot(
          doc(firebase.db, 'settings', 'registration'),
          (snapshot) => {
            const enabled = snapshot.exists() ? snapshot.data().enabled : true
            if (typeof enabled !== 'boolean') {
              console.error('The Firestore registration setting must contain a boolean "enabled" field.')
              setRegistrationEnabled(false)
              setRegistrationStatus('error')
              setRegistrationError('The name-entry setting is invalid. Check the Firestore registration document.')
              return
            }

            setRegistrationEnabled(enabled)
            setRegistrationStatus('ready')
            setRegistrationError('')
          },
          (error: Error) => {
            console.error('Loading the name-entry setting from Firebase failed.', error)
            setRegistrationEnabled(false)
            setRegistrationStatus('error')
            setRegistrationError('Could not check whether adding names is enabled. Check Firestore rules.')
          },
        )
      },
      (error: Error) => {
        console.error('Firebase authentication state could not be read.', error)
        setFirebaseStatus('error')
        setFirebaseError('Could not verify the Firebase sign-in. Please refresh and try again.')
      },
    )

    return () => {
      unsubscribeAuth()
      unsubscribeFriends?.()
      unsubscribeRegistration?.()
    }
  }, [])

  async function addFriend(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (registrationStatus !== 'ready' || !registrationEnabled) {
      setAddError('Adding names is currently disabled.')
      return
    }

    const name = newFriend.trim()

    if (!name) {
      setAddError('Enter a name to add someone.')
      return
    }

    if (Array.from(name).length > 80) {
      setAddError('Names must be 80 characters or fewer.')
      return
    }

    if (friends.some((friend) => friend.toLowerCase() === name.toLowerCase())) {
      setAddError('That friend is already in the draw.')
      return
    }

    const firebase = getFirebaseClient()
    const user = firebase?.auth.currentUser
    if (!firebase || !user || firebaseStatus !== 'ready' || isSaving) {
      setAddError('Wait for Firebase to finish connecting before adding a name.')
      return
    }

    const participant = doc(
      firebase.db,
      'users',
      user.uid,
      'participants',
      `name-${encodeURIComponent(name.toLowerCase())}`,
    )

    setIsSaving(true)
    setAddError('')
    try {
      await runTransaction(firebase.db, async (transaction) => {
        const existingParticipant = await transaction.get(participant)
        if (existingParticipant.exists()) {
          throw new Error('DUPLICATE_NAME')
        }

        transaction.set(participant, { name, createdAt: serverTimestamp() })
      })
      setNewFriend('')
      setSelected(null)
    } catch (error) {
      if (error instanceof Error && error.message === 'DUPLICATE_NAME') {
        setAddError('That friend is already in the draw.')
      } else {
        console.error('Saving a name to Firebase failed.', error)
        setAddError('Could not save this name to Firebase. Check your connection and Firestore rules.')
      }
    } finally {
      setIsSaving(false)
    }
  }

  function drawName() {
    if (!friends.length || !drawer || isDrawing) return

    const eligibleFriends = drawer ? friends.filter((friend) => friend !== drawer) : friends
    if (!eligibleFriends.length) return

    // Increased roll duration for more anticipation
    const totalRolls = 15
    const winner = eligibleFriends[chooseIndex(eligibleFriends.length)]
    let roll = 0

    setIsDrawing(true)
    setSelected(null)
    setRollingName(eligibleFriends[chooseIndex(eligibleFriends.length)])

    const rollNames = window.setInterval(() => {
      roll += 1
      setRollingName(eligibleFriends[chooseIndex(eligibleFriends.length)])

      if (roll === totalRolls) {
        window.clearInterval(rollNames)
        window.setTimeout(() => {
          setSelected(winner)
          setRollingName(null)
          setIsDrawing(false)
        }, 250) // Slightly longer pause before impact
      }
    }, 80) // Faster interval for more intensity
  }

  return (
    <main className="app-shell">
      <nav className="topbar" aria-label="Main navigation">
        <Link className="brand" href="/" aria-label="VAULT home">VAULT</Link>
        <div className="nav-links">
          <a className="active" href="#draw">Draw</a>
          <a href="#friends">Friends</a>
        </div>
        <span className="nav-context">Friday gift swap</span>
      </nav>

      <section className="workspace" id="draw" aria-labelledby="page-title">
        <p className="route-label">Christmas exchange / Draw</p>
        <h1 id="page-title">Who gets the gift?</h1>
        <p className="lede">Choose a person to draw. They won’t get their own name.</p>

        <div className="workspace-grid">
          <section className="participant-panel" id="friends" aria-labelledby="friends-title">
            <div className="section-heading">
              <div>
                <h2 id="friends-title">Friends in this draw</h2>
                <p>{friends.length} {friends.length === 1 ? 'person' : 'people'} ready</p>
              </div>
              <span className="ready-mark">
                {firebaseStatus === 'ready' ? 'READY' : firebaseStatus === 'connecting' ? 'WAIT' : 'SETUP'}
              </span>
            </div>
            <div className="friend-grid">
              {friends.length
                ? friends.map((friend) => <span className="friend-cell" key={friend}>{friend}</span>)
                : <p className="friend-empty">
                  {firebaseStatus === 'connecting'
                    ? 'Loading your saved names…'
                    : firebaseStatus === 'error'
                      ? 'Connect Firebase to load or add names.'
                      : <>Your list is empty.<br />Add a friend below to begin.</>}
                </p>}
            </div>
            <label className="drawer-field" htmlFor="drawer-select">
              <span>Who is drawing?</span>
              <select
                id="drawer-select"
                value={drawer}
                onChange={(event) => {
                  setDrawer(event.target.value)
                  setSelected(null)
                }}
                disabled={isDrawing || firebaseStatus !== 'ready'}
              >
                <option value="">Choose a person</option>
                {friends.map((friend) => <option key={friend} value={friend}>{friend}</option>)}
              </select>
              <small>The person drawing won’t be selected.</small>
            </label>
            <form className="add-form" onSubmit={addFriend}>
              <label className="sr-only" htmlFor="new-friend">Friend name</label>
              <input
                id="new-friend"
                value={newFriend}
                onChange={(event) => {
                  setNewFriend(event.target.value)
                  if (addError) setAddError('')
                }}
                aria-describedby={formError ? 'friend-error' : undefined}
                maxLength={80}
                placeholder={registrationStatus === 'ready' && !registrationEnabled ? 'Adding names is disabled' : 'Add a friend'}
                disabled={firebaseStatus !== 'ready' || registrationStatus !== 'ready' || !registrationEnabled || isSaving}
              />
              <button
                type="submit"
                aria-label="Add friend"
                disabled={firebaseStatus !== 'ready' || registrationStatus !== 'ready' || !registrationEnabled || isSaving}
              >
                {isSaving ? 'Saving…' : 'Add'}
              </button>
              {formError && <p className="form-feedback" id="friend-error" role="alert">{formError}</p>}
            </form>
          </section>

          <section className={`result-panel ${isDrawing ? 'is-drawing' : ''} ${selected ? 'has-winner' : ''}`} aria-labelledby="result-title">
            {selected && <div className="winner-burst" aria-hidden="true"><span /><span /><span /><span /><span /><span /><span /><span /></div>}
            <p className="panel-label">RESULT STAGE</p>
            <h2 id="result-title">{selected ?  `${drawer}'s gift goes to` : isDrawing ? (drawer ? `${drawer} is choosing a name` : 'Choosing a name') : 'One name will resolve'}</h2>
            <div className={`result-name ${selected ? 'revealed' : ''} ${isDrawing ? 'drawing' : ''}`} aria-live="polite" aria-atomic="true">
              {selected
                ? selected.split('').map((character, index) => (
                  <span
                    className="result-letter"
                    key={`${character}-${index}`}
                    style={{ '--letter-index': index } as CSSProperties}
                  >
                    {character === ' ' ? ' ' : character}
                  </span>
                ))
                : isDrawing ? <span className="rolling-name" key={rollingName}>{rollingName}</span> : 'READY'}
            </div>
            {selected && <p className="winner-stamp" aria-hidden="true">GIFT<br />WINNER</p>}
            <button className="draw-button" onClick={drawName} disabled={firebaseStatus !== 'ready' || isDrawing || !drawer || friends.length < 2}>
              {isDrawing ? 'Drawing…' : selected ? 'Draw again' : 'Draw a name'}
            </button>
            <p className="result-note">{selected ? `${drawer ? `${drawer} drew` : 'The selected person'} · ready for the next gift.` : `${drawer ? `${friends.length - 1} eligible names` : `${friends.length} entries`} · 1 result`}</p>
          </section>
        </div>

        <p className="privacy-note">Names stay private to this browser profile. No public signup or payment is needed.</p>
      </section>
    </main>
  )
}
