import React, { useState, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, ArrowRight, ArrowDown, BedDouble, Wallet, Wrench, KeyRound, Sun, Moon, Plus, Pause, Play, Utensils, Users, Bell } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { House } from '../components/House';
import './Landing.css';

const roles = [
  {
    label: 'Owners', title: 'Property overview',
    rows: [[BedDouble, 'Room 204', '1 bed available'], [Wallet, 'Rent received', '₹8,500'], [Wrench, 'Kitchen tap', 'Assigned']],
    summary: 'Find a vacant bed, review a payment or assign a repair from the same workspace.',
  },
  {
    label: 'Residents', title: 'My stay',
    rows: [[KeyRound, 'My room', '204 · Bed B'], [Utensils, 'Dinner', 'Dal, rice & roti'], [Bell, 'Water supply', 'Notice posted']],
    summary: 'Check the menu, submit UPI payment proof and follow repair requests from your phone.',
  },
  {
    label: 'Staff', title: 'My tasks',
    rows: [[Wrench, 'Kitchen tap', 'In progress'], [Users, 'Visitor log', '2 guests inside'], [BedDouble, 'Room 204', 'Ready']],
    summary: 'Log visitors, check rooms and update maintenance tickets as you go.',
  },
];

const questions = [
  ['How do I join my PG?', 'Ask the property manager for your PG code. Choose Join a PG and enter that code when you register. If you already have a Member ID, sign in with it instead.'],
  ['Can two properties share StayDesk?', 'Each property has its own PG code, rooms and records. If you use the same email at more than one property, select the right PG when you sign in.'],
  ['When can I download my rent receipt?', 'After paying by UPI, submit the screenshot and transaction reference. Your receipt becomes available after the property manager verifies the payment.'],
];

export function Landing() {
  const { isDark, toggleTheme } = useTheme();
  const { user } = useAuth();
  const [paused, setPaused] = useState(false);
  const [role, setRole] = useState(roles[0]);
  const root = useRef(null);
  useEffect(() => {
    if (!window.IntersectionObserver) return;
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.target.classList.contains('scene')) {
          entry.target.classList.toggle('offscreen', !entry.isIntersecting);
        } else if (entry.isIntersecting) {
          entry.target.classList.add('arrived');
          observer.unobserve(entry.target);
        }
      }
    });
    root.current.querySelectorAll('.reveal, .scene').forEach(el => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  return <div className={paused ? 'landing paused' : 'landing'} ref={root}>
    <header>
      <div className="wrap">
        <Link className="wordmark" to="/"><img src="/favicon.svg" alt="" width="39" height="39"/>StayDesk</Link>
        <nav aria-label="Explore StayDesk">
          <a href="#features">How it works</a>
          <a href="#faq">FAQs</a>
        </nav>
        <div className="flex items-center gap-2 sm:gap-5">
          <button className="round" onClick={toggleTheme} aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}>
            {isDark ? <Sun/> : <Moon/>}
          </button>
          <Link className="entry" to={user ? '/dashboard' : '/login'}>{user ? 'Dashboard' : 'Sign in'}<ArrowUpRight size={18}/></Link>
        </div>
      </div>
    </header>
    <main>
      <section className="intro">
        <div className="wrap">
          <div className="pitch">
            <div className="eyebrow"><span/>PG &amp; co-living management</div>
            <h1>Your PG,<br/><em>in good hands.</em></h1>
            <p>See which beds are free, track rent and get repairs done. One place for owners, residents and staff.</p>
            <div className="choices">
              <Link className="start" to="/register?mode=owner">Register your PG <ArrowRight size={19}/></Link>
              <Link className="join" to="/register">Join a PG <ArrowUpRight size={18}/></Link>
            </div>
          </div>
          <div className="scene">
            <House/>
            <button className="round" onClick={()=>setPaused(!paused)} aria-label={paused ? 'Play animation' : 'Pause animation'}>
              {paused ? <Play/> : <Pause/>}
            </button>
          </div>
        </div>
      </section>
      <section id="features">
        <div className="wrap">
          <div className="role-intro reveal">
            <div className="eyebrow"><ArrowDown size={16}/>How it works</div>
            <h2>One property.<br/><span>Three views.</span></h2>
            <div className="roles" role="group" aria-label="Choose a role">
              {roles.map(r => <button key={r.label} aria-pressed={role===r} onClick={()=>setRole(r)}>{r.label}</button>)}
            </div>
            <p>{role.summary}</p>
          </div>
          <div className="sample reveal" aria-live="polite">
            <div className="sample-title"><h3>{role.title}</h3><span>Example</span></div>
            <div key={role.label}>
              {role.rows.map(([Icon, label, value])=><div className="sample-row" key={label}><Icon/>{label}<strong>{value}</strong></div>)}
            </div>
          </div>
        </div>
      </section>
      <section id="faq" className="wrap reveal">
        <h2>Quick answers</h2>
        <div>{questions.map(([q,a])=><details key={q}>
          <summary>{q}<Plus/></summary><p>{a}</p>
        </details>)}</div>
      </section>
    </main>
    <footer className="wrap"><strong>StayDesk</strong><Link to="/login">Sign in</Link><Link to="/register">Join a PG</Link><Link to="/register?mode=owner">Register your PG</Link></footer>
  </div>;
}