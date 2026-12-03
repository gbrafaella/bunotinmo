'use client'

import Link from 'next/link'
import type { CSSProperties, FormEvent } from 'react'
import { useState } from 'react'

function chooseIndex(length: number) {
  const values = new Uint32Array(1)
  crypto.getRandomValues(values)
  return values[0] % length
}

export default function Home() {
  const [friends, setFriends] = useState<string[]>([])
  const [newFriend, setNewFriend] = useState('')
  const [addError, setAddError] = useState('')
  const [selected, setSelected] = useState<string | null>(null)
  const [drawer, setDrawer] = useState('')
  const [rollingName, setRollingName] = useState<string | null>(null)
  const [isDrawing, setIsDrawing] = useState(false)

  function addFriend(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const name = newFriend.trim()

    if (!name) {
      setAddError('Enter a name to add someone.')
      return
    }

    if (friends.some((friend) => friend.toLowerCase() === name.toLowerCase())) {
      setAddError('That friend is already in the draw.')
      return
    }

    setFriends((current) => [...current, name])
    setNewFriend('')
    setAddError('')
    setSelected(null)
  }

  function drawName() {
    if (!friends.length || isDrawing) return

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
              <span className="ready-mark">READY</span>
            </div>
            <div className="friend-grid">
              {friends.length
                ? friends.map((friend) => <span className="friend-cell" key={friend}>{friend}</span>)
                : <p className="friend-empty">Your list is empty.<br />Add a friend below to begin.</p>}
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
                disabled={isDrawing}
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
                aria-describedby={addError ? 'friend-error' : undefined}
                placeholder="Add a friend"
              />
              <button type="submit" aria-label="Add friend">Add</button>
              {addError && <p className="form-feedback" id="friend-error" role="alert">{addError}</p>}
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
            <button className="draw-button" onClick={drawName} disabled={isDrawing || friends.length === 0 || (drawer !== '' && friends.length < 2)}>
              {isDrawing ? 'Drawing…' : selected ? 'Draw again' : 'Draw a name'}
            </button>
            <p className="result-note">{selected ? `${drawer ? `${drawer} drew` : 'The selected person'} · ready for the next gift.` : `${drawer ? `${friends.length - 1} eligible names` : `${friends.length} entries`} · 1 result`}</p>
          </section>
        </div>

        <p className="privacy-note">Names stay with this exchange. No public signup or payment is needed.</p>
      </section>
    </main>
  )
}
