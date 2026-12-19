'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useLiveFeed } from '@/lib/live/useLiveFeed';
import { liveClock, type LiveFeed, type LivePlayer } from '@/lib/live/types';

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.max(0, s) % 60).padStart(2, '0')}`;
const STATUS: Record<string, string> = { scheduled: 'Удахгүй эхэлнэ', live: 'ШУУД', final: 'Дууссан' };
const TEAM_COLORS = ['#10294A', '#B4501A'];

export function LiveView({ id, initial }: { id: string; initial: LiveFeed }) {
  const { feed, gone, offset } = useLiveFeed(id, initial);
  const [tab, setTab] = useState<'plays' | 'home' | 'away'>('plays');
  if (!feed) return null;
  const c = liveClock(feed, offset);
  const teams = [feed.home, feed.away];
  const box = (teamId: string) => feed.players.filter((p) => p.teamId === teamId);

  return (
    <main className="livepage">
      <header className="lv-top">
        <Link href="/live" className="lv-back">← Шууд тоглолтууд</Link>
        <span>{feed.tournament} · {feed.category}{feed.court ? ` · ${feed.court}` : ''}</span>
      </header>

      <section className="lv-score" aria-live="polite">
        {teams.map((t, i) => (
          <div key={t.id} className={`lv-team ${i ? 'away' : 'home'}`}>
            <span className="lv-school"><i style={{ background: i ? '#F08A4B' : '#fff' }} />{t.school}</span>
            <span className="lv-meta">Баг алдаа {t.fouls}{t.bonus ? ' · бонус' : ''} · Завсарлага {t.timeouts}</span>
          </div>
        ))}
        <div className="lv-mid">
          <b>{feed.home.pts}</b><span>:</span><b>{feed.away.pts}</b>
        </div>
        <div className="lv-clock">
          <span className={`lv-status ${feed.status}`}>{STATUS[feed.status]}</span>
          {feed.status === 'live' && c && <span>{c.period}-р үе · {mmss(c.seconds)}</span>}
        </div>
      </section>

      {gone && <div className="note">Энэ тоглолтын шууд дамжуулалт хаагдсан байна.</div>}

      <div className="lv-grid">
        <section className="lv-video">
          {feed.embed && 'src' in feed.embed ? (
            <div className="lv-frame">
              <iframe src={feed.embed.src} title={`${feed.home.school} – ${feed.away.school} шууд дамжуулалт`} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen />
            </div>
          ) : feed.embed ? (
            <a className="btn dark press" href={feed.embed.watch} target="_blank" rel="noopener noreferrer">Видеог үзэх ↗</a>
          ) : (
            <div className="lv-novideo">Видео дамжуулалт байхгүй. Оноо, статистик шууд шинэчлэгдэнэ.</div>
          )}
          {feed.embed && <a className="lv-ext" href={feed.embed.watch} target="_blank" rel="noopener noreferrer">Видеог шинэ цонхонд нээх ↗</a>}

          <table className="lv-periods">
            <thead><tr><th /> {feed.periodPts.home.map((_, i) => <th key={i}>{i < feed.periods ? `${i + 1}` : `Н${i - feed.periods + 1}`}</th>)}<th>Нийт</th></tr></thead>
            <tbody>
              <tr><td>{feed.home.school}</td>{feed.periodPts.home.map((p, i) => <td key={i}>{p}</td>)}<td><b>{feed.home.pts}</b></td></tr>
              <tr><td>{feed.away.school}</td>{feed.periodPts.away.map((p, i) => <td key={i}>{p}</td>)}<td><b>{feed.away.pts}</b></td></tr>
            </tbody>
          </table>
        </section>

        <section className="lv-side">
          <div className="seg lv-tabs" role="tablist">
            <button role="tab" aria-selected={tab === 'plays'} className={tab === 'plays' ? 'on' : ''} onClick={() => setTab('plays')}>Явц</button>
            <button role="tab" aria-selected={tab === 'home'} className={tab === 'home' ? 'on' : ''} onClick={() => setTab('home')}>{feed.home.school}</button>
            <button role="tab" aria-selected={tab === 'away'} className={tab === 'away' ? 'on' : ''} onClick={() => setTab('away')}>{feed.away.school}</button>
          </div>
          {tab === 'plays' ? (
            <ol className="lv-plays">
              {feed.plays.map((p) => (
                <li key={p.id} className={p.pts ? 'scored' : ''}>
                  <i style={{ background: p.teamId === feed.away.id ? TEAM_COLORS[1] : p.teamId ? TEAM_COLORS[0] : '#8A96A8' }} />
                  <span>{p.text}</span>
                  <small>{p.period}-р үе {mmss(p.clock)}</small>
                </li>
              ))}
              {!feed.plays.length && <li className="muted">Тоглолт хараахан эхлээгүй.</li>}
            </ol>
          ) : (
            <BoxTable players={box(tab === 'home' ? feed.home.id : feed.away.id)} />
          )}
        </section>
      </div>
      <footer className="lv-foot">Grassroots League · оноо, статистикийг заалан дахь статистикч шууд оруулж байна.</footer>
    </main>
  );
}

function BoxTable({ players }: { players: LivePlayer[] }) {
  return (
    <div className="tablebox">
      <table className="box lv-box">
        <thead><tr><th>Тамирчин</th><th>Мин</th><th>Оноо</th><th>Самбар</th><th>Ассист</th><th>Тасл.</th><th>Хаалт</th><th>Алдаа</th><th>ТШ</th><th>3О</th><th>ЧШ</th></tr></thead>
        <tbody>
          {players.map((p) => (
            <tr key={p.id} className={p.onCourt ? 'oncourt' : ''}>
              <td>{p.onCourt && <i className="lv-on" aria-label="талбай дээр" />}{p.jersey != null ? `#${p.jersey} ` : ''}{p.name}</td>
              <td>{Math.floor(p.seconds / 60)}</td><td><b>{p.pts}</b></td><td>{p.reb}</td><td>{p.ast}</td><td>{p.stl}</td><td>{p.blk}</td><td>{p.pf}</td>
              <td>{p.fg}</td><td>{p.tp}</td><td>{p.ft}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
