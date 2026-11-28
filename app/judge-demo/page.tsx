'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { ArrowRight, Check, Infinity as InfinityIcon, RotateCcw, Sparkles } from 'lucide-react';
import SiteHeader from '../site-header';
import { findOpenChains, type Transfer } from '../../lib/open-circle';
import { change, type EventState } from '../../lib/live';
import { describeSameDayPickup, sameDayPickupBounds } from '../../lib/pickup';

const transfers: Transfer[] = [
  { from: 'asha', to: 'maya', piece: 'gift-cardigan' },
  { from: 'maya', to: 'noor', piece: 'linen-shirt' },
];
const sample: EventState = {
  name: 'Sample local circle',
  members: { asha: 'Asha · donor', maya: 'Maya · swapper', noor: 'Noor · recipient' },
  pieces: [
    { id: 'gift-cardigan', owner: 'asha', title: 'Oatmeal cardigan', size: 'M', condition: 'Good', color: '#e1d6bc', kind: 'knit', note: 'Cotton blend · chest 100 cm · length 57 cm · light pilling at cuffs.', image: '/images/cardigan.webp', chestCm: 100, lengthCm: 57, style: 'Minimal', offer: 'gift' },
    { id: 'linen-shirt', owner: 'maya', title: 'Linen occasion shirt', size: 'M', condition: 'Very good', color: '#a3ac87', kind: 'shirt', note: 'Linen · chest 104 cm · length 68 cm · small loose thread at cuff.', image: '/images/sage-shirt.webp', chestCm: 104, lengthCm: 68, style: 'Formal', offer: 'swap' },
  ],
  wants: { maya: ['gift-cardigan'], noor: ['linen-shirt'] },
  requests: { noor: true },
  preferences: {
    maya: { sizes: ['M'], styles: ['Minimal'], minChest: 90, maxChest: 110 },
    noor: { sizes: ['M'], styles: ['Formal'], minChest: 95, maxChest: 110 },
  },
  loops: [], receipts: {}, log: [],
};

const people = ['asha', 'maya', 'noor'] as const;
const display: Record<string, string> = { asha: 'Asha', maya: 'Maya', noor: 'Noor' };

export default function JudgeDemo() {
  const [state, setState] = useState<EventState>(() => structuredClone(sample));
  const [step, setStep] = useState<'gap' | 'match' | 'approvals' | 'handover' | 'complete'>('gap');
  const [loopId, setLoopId] = useState('');
  const [feedback, setFeedback] = useState('');
  const [pickupBounds, setPickupBounds] = useState<ReturnType<typeof sameDayPickupBounds>>(null);
  useEffect(() => {
    const update = () => setPickupBounds(sameDayPickupBounds());
    update();
    const timer = window.setInterval(update, 60_000);
    return () => window.clearInterval(timer);
  }, []);
  const found = findOpenChains(state).some(chain => JSON.stringify(chain) === JSON.stringify(transfers));
  const loop = state.loops.find(item => item.id === loopId);

  function runMatcher() {
    setFeedback(found ? '' : 'The sample chain could not be found. Reset the walkthrough and try again.');
    setStep(found ? 'match' : 'gap');
  }

  function propose(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFeedback('');
    try {
      const form = new FormData(event.currentTarget);
      const location = describeSameDayPickup(String(form.get('location') || ''), String(form.get('pickupAt') || ''));
      const next = change(state, 'maya', { type: 'open-propose', transfers, location });
      const created = next.loops[next.loops.length - 1];
      setState(next);
      setLoopId(created.id);
      setStep('approvals');
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : 'The sample proposal could not be created.');
      setStep('match');
    }
  }

  function approve(person: string) {
    if (!loopId) return;
    setFeedback('');
    try {
      const next = change(state, person, { type: 'approve', id: loopId });
      setState(next);
      if (next.loops.find(item => item.id === loopId)?.status === 'reserved') setStep('handover');
    } catch (error) { setFeedback(error instanceof Error ? error.message : 'Approval could not be recorded.'); }
  }

  function receive(person: string) {
    if (!loopId) return;
    setFeedback('');
    try {
      const next = change(state, person, { type: 'receive', id: loopId });
      setState(next);
      if (next.loops.find(item => item.id === loopId)?.status === 'complete') setStep('complete');
    } catch (error) { setFeedback(error instanceof Error ? error.message : 'Receipt could not be recorded.'); }
  }

  function reset() {
    setState(structuredClone(sample));
    setLoopId('');
    setStep('gap');
    setFeedback('');
  }

  return <div className="live-page judge-demo-page">
    <SiteHeader active="events" />
    <main className="judge-demo-main">
      <div className="judge-demo-topline"><span className="judge-demo-badge"><Sparkles size={14}/> INTERACTIVE SAMPLE · NO SIGN-IN</span><button className="text-btn" onClick={reset}><RotateCcw size={14}/> Reset walkthrough</button></div>
      <section className="judge-demo-hero">
        <div>
          <span className="eyebrow">LOOPFIT · OPEN CIRCLE</span>
          <h1>One gift can unlock the piece someone chose.</h1>
          <p>Walk through a sample local-community exchange. The matcher connects a donor, a willing swapper and someone who wants to receive without swapping.</p>
        </div>
        <div className="judge-demo-mark"><InfinityIcon size={58}/><span>GIFT → SWAP → RECEIVE</span></div>
      </section>

      <ol className="judge-demo-steps" aria-label="Walkthrough progress">
        {[
          ['gap', 'The gap'], ['match', 'The match'], ['approvals', 'Shared yes'], ['handover', 'Receipt'],
        ].map(([key, title], index) => <li key={key} className={step === key || (['match','approvals','handover','complete'].indexOf(step) > index) ? 'current' : ''}><span>{index + 1}</span>{title}</li>)}
      </ol>
      {feedback && <p className="judge-demo-feedback" role="status">{feedback}</p>}

      <section className="judge-demo-story" aria-live="polite">
        {step === 'gap' && <>
          <div className="judge-demo-copy"><span className="eyebrow">01 · A DIRECT SWAP DOESN’T WORK</span><h2>Three people. A missing connection.</h2><p>Asha is happy to give away a cardigan. Noor saved Maya’s shirt, but has nothing to offer in return. LoopFit looks for a willing bridge between the gift and the requested piece.</p><button className="dark-btn" onClick={runMatcher}>Run the Open Circle matcher <ArrowRight size={16}/></button></div>
          <div className="judge-demo-people">{people.map((person, index) => <div className="judge-person" key={person}><div className="judge-person-avatar">{display[person][0]}</div><strong>{display[person]}</strong><span>{['Offers a gift', 'Has a piece to exchange', 'Wants to receive'][index]}</span></div>)}</div>
        </>}

        {step === 'match' && <>
          <div className="judge-demo-copy"><span className="eyebrow">02 · A TWO-HANDOVER CHAIN</span><h2>The saved pieces connect.</h2><p>The sample uses the same Open Circle matching logic as the product. Each link is tied to a participant’s saved piece and offer type. Choose a nearby public meetup point and a real time both people can make today.</p><form className="judge-pickup-form" onSubmit={propose}><label>Public meetup point<input name="location" required maxLength={95} placeholder="Main library entrance, city centre"/></label><label>Today’s meetup time<input name="pickupAt" type="datetime-local" required min={pickupBounds?.min} max={pickupBounds?.max} disabled={!pickupBounds}/><small>{pickupBounds?'Your local time zone will be shown in the proposal.':'No same-day time remains today; reset the walkthrough another day to demo same-day pickup.'}</small></label><button className="dark-btn" disabled={!pickupBounds}>Propose this sample chain <ArrowRight size={16}/></button></form></div>
          <div className="judge-transfer-list">{transfers.map((transfer, index) => { const piece = state.pieces.find(item => item.id === transfer.piece)!; return <article className="judge-transfer" key={transfer.piece}><span className="eyebrow">HANDOVER {index + 1}</span><div className="judge-transfer-row"><img src={piece.image} alt={`${piece.title}, sample garment`}/><div><h3>{display[transfer.from]} <ArrowRight size={16}/> {display[transfer.to]}</h3><strong>{piece.title}</strong><p>{transfer.piece === 'gift-cardigan' ? 'Asha marked it as a gift; Maya saved it and meets the listed size, style and measurement preferences.' : 'Maya offers it for exchange; Noor saved this exact piece and opted in to receive without swapping.'}</p><small>Sample listing · size {piece.size} · {piece.condition}</small></div></div></article>; })}</div>
        </>}

        {step === 'approvals' && <>
          <div className="judge-demo-copy"><span className="eyebrow">03 · EVERYONE REVIEWS THE SAME PLAN</span><h2>{loop?.status === 'reserved' ? 'Everyone approved.' : 'A proposal needs three yeses.'}</h2><p>The pieces stay unreserved until all participants approve. This sample proposal records the public meetup point and today’s agreed time.</p><div className="judge-meeting">MEETUP · {loop?.handover}</div></div>
          <div className="judge-approval-list">{people.map(person => <div className="judge-approval" key={person}><div><strong>{display[person]}</strong><span>{loop?.approvals.includes(person) ? 'Approved this exact chain' : 'Needs to review and approve'}</span></div>{loop?.approvals.includes(person) ? <span className="judge-approved"><Check size={15}/> Approved</span> : <button className="outline-btn" onClick={() => approve(person)}>Approve as {display[person]} <Check size={14}/></button>}</div>)}</div>
        </>}

        {(step === 'handover' || step === 'complete') && <>
          <div className="judge-demo-copy"><span className="eyebrow">04 · RECIPIENTS CONFIRM RECEIPT</span><h2>{step === 'complete' ? 'Both handovers are recorded.' : 'Approvals reserve the pieces.'}</h2><p>Only recipients confirm they received their agreed garment. Asha does not claim receipt, and one completed handover cannot falsely complete the whole chain.</p></div>
          <div className="judge-approval-list">{transfers.map(transfer => <div className="judge-approval" key={transfer.piece}><div><strong>{display[transfer.to]} receives {state.pieces.find(item => item.id === transfer.piece)?.title}</strong><span>From {display[transfer.from]}</span></div>{state.receipts[loopId]?.includes(transfer.to) ? <span className="judge-approved"><Check size={15}/> Receipt confirmed</span> : <button className="outline-btn" onClick={() => receive(transfer.to)}>Confirm as {display[transfer.to]} <Check size={14}/></button>}</div>)}</div>
        </>}
      </section>

      <section className="judge-demo-proof"><div><span className="eyebrow">WHAT THE COUNTS MEAN</span><h2>{step === 'complete' ? `${loop?.items.length ?? 0} sample pieces received` : 'A proposal is not an impact claim.'}</h2></div><p>This guided walkthrough is simulated and stored only in this page. In a real event, LoopFit counts an exchange as complete only after the actual recipients confirm receipt. It does not convert listings into claimed carbon savings.</p></section>
      <footer className="judge-demo-footer"><span>Sample people and garments · No real exchange or pilot result is claimed</span><a href="/events?view=open">Explore sign-in shared events <ArrowRight size={15}/></a></footer>
    </main>
  </div>;
}
