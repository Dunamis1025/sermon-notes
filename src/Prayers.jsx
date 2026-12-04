import React, { useMemo, useState } from 'react';
import { t, locale } from './i18n';

// 기도 제목: 나의 기도 / 중보기도(누구를 위해) / 나라와 교회 — 응답받으면 표시하고 응답 내용을 적음
export const PRAYER_KEY = 'sermon-prayers-v1';

const KINDS = [
  { id: 'me', name: '나의 기도' },
  { id: 'intercede', name: '중보기도' },
  { id: 'nation', name: '나라와 교회' },
];

export function normalizePrayer(p) {
  const now = Date.now();
  return {
    id: String(p.id),
    kind: KINDS.some((k) => k.id === p.kind) ? p.kind : 'me',
    title: String(p.title || ''),
    person: String(p.person || ''),
    createdAt: Number(p.createdAt) || now,
    updatedAt: Number(p.updatedAt) || Number(p.createdAt) || now,
    answered: !!p.answered,
    answeredAt: p.answeredAt ? Number(p.answeredAt) : null,
    answer: String(p.answer || ''),
  };
}

const shortDate = (ts) => new Date(ts).toLocaleDateString(locale(), { month: 'short', day: 'numeric' });

export default function Prayers({ prayers, setPrayers, head, onSettings }) {
  const [kind, setKind] = useState('me');
  const [title, setTitle] = useState('');
  const [person, setPerson] = useState('');
  const [filter, setFilter] = useState('open'); // open | answered | all
  const [openId, setOpenId] = useState(null);

  function add() {
    const text = title.trim();
    if (!text) return;
    const now = Date.now();
    const p = normalizePrayer({
      id: `p${now}${Math.random().toString(36).slice(2, 6)}`,
      kind,
      title: text,
      person: kind === 'intercede' ? person.trim() : '',
      createdAt: now,
    });
    setPrayers((prev) => [p, ...prev]);
    setTitle(''); // 사람 이름은 그대로 둠 → 같은 사람의 기도 제목을 이어서 적기 쉬움
  }
  function patch(id, change) {
    setPrayers((prev) => prev.map((p) => (p.id === id ? { ...p, ...change, updatedAt: Date.now() } : p)));
  }
  function remove(id) {
    if (!window.confirm(t('이 기도 제목을 삭제할까요? 되돌릴 수 없어요.'))) return;
    setPrayers((prev) => prev.filter((p) => p.id !== id));
    setOpenId(null);
  }

  const counts = useMemo(
    () => ({
      open: prayers.filter((p) => !p.answered).length,
      answered: prayers.filter((p) => p.answered).length,
      all: prayers.length,
    }),
    [prayers]
  );
  const shown = useMemo(
    () =>
      prayers.filter(
        // 지금 펼쳐서 고치는 기도 제목은 응답 표시를 해도 사라지지 않게 함 (응답 내용을 바로 적을 수 있도록)
        (p) => p.id === openId || (filter === 'open' ? !p.answered : filter === 'answered' ? p.answered : true)
      ),
    [prayers, filter, openId]
  );
  const groups = KINDS.map((k) => ({
    ...k,
    items: shown
      .filter((p) => p.kind === k.id)
      .sort((a, b) =>
        k.id === 'intercede' && a.person !== b.person
          ? a.person.localeCompare(b.person, locale())
          : (b.answeredAt || b.createdAt) - (a.answeredAt || a.createdAt)
      ),
  })).filter((g) => g.items.length);

  return (
    <>
      <header className="topbar">
        {head}
        <button className="icon-btn" onClick={onSettings} aria-label={t('설정')}>
          ⚙︎
        </button>
      </header>

      <div className="prayadd">
        <div className="chips">
          {KINDS.map((k) => (
            <button key={k.id} className={kind === k.id ? 'chip on' : 'chip'} onClick={() => setKind(k.id)}>
              {t(k.name)}
            </button>
          ))}
        </div>
        {kind === 'intercede' && (
          <input
            type="text"
            value={person}
            onChange={(e) => setPerson(e.target.value)}
            placeholder={t('누구를 위한 기도인가요? (예: 김집사님)')}
            autoCorrect="off"
          />
        )}
        <div className="row">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && add()}
            placeholder={t('기도 제목을 적고 추가를 눌러요')}
            enterKeyHint="done"
          />
          <button className="primary" onClick={add} disabled={!title.trim()}>
            {t('추가')}
          </button>
        </div>
      </div>

      <div className="chips">
        {[
          ['open', '기도 중'],
          ['answered', '응답받음'],
          ['all', '전체'],
        ].map(([id, label]) => (
          <button key={id} className={filter === id ? 'chip on' : 'chip'} onClick={() => setFilter(id)}>
            {t(label)} {counts[id]}
          </button>
        ))}
      </div>

      {groups.length === 0 ? (
        <div className="empty">
          <p>{prayers.length === 0 ? t('아직 기도 제목이 없어요.') : t('여기에는 아직 없어요.')}</p>
          {prayers.length === 0 && <p className="sub">{t('위에서 종류를 고르고 기도 제목을 적어 보세요.')}</p>}
        </div>
      ) : (
        groups.map((g) => (
          <section key={g.id} className="praygroup">
            <h3>
              {t(g.name)} <span>{g.items.length}</span>
            </h3>
            <ul className="praylist">
              {g.items.map((p) => (
                <PrayerItem
                  key={p.id}
                  p={p}
                  open={openId === p.id}
                  onToggle={() => setOpenId(openId === p.id ? null : p.id)}
                  onPatch={(c) => patch(p.id, c)}
                  onDelete={() => remove(p.id)}
                />
              ))}
            </ul>
          </section>
        ))
      )}
    </>
  );
}

function PrayerItem({ p, open, onToggle, onPatch, onDelete }) {
  return (
    <li className={p.answered ? 'prayitem answered' : 'prayitem'}>
      <button className="praysum" onClick={onToggle}>
        <span className="praytitle">{p.title}</span>
        <span className="praymeta">
          {p.person && <b>{p.person}</b>}
          {p.answered ? `🙌 ${t('응답')} ${shortDate(p.answeredAt || p.updatedAt)}` : shortDate(p.createdAt)}
        </span>
        {p.answered && p.answer && !open && <span className="prayanswer">{p.answer}</span>}
      </button>

      {open && (
        <div className="prayedit">
          <textarea value={p.title} rows={2} onChange={(e) => onPatch({ title: e.target.value })} />
          {p.kind === 'intercede' && (
            <input
              type="text"
              value={p.person}
              onChange={(e) => onPatch({ person: e.target.value })}
              placeholder={t('누구를 위한 기도인가요? (예: 김집사님)')}
            />
          )}
          {p.answered ? (
            <>
              <label>{t('어떻게 응답하셨나요?')}</label>
              <textarea
                value={p.answer}
                rows={3}
                autoFocus={!p.answer}
                onChange={(e) => onPatch({ answer: e.target.value })}
                placeholder={t('응답받은 내용을 적어 보세요')}
              />
            </>
          ) : (
            <button className="primary" onClick={() => onPatch({ answered: true, answeredAt: Date.now() })}>
              🙌 {t('응답받았어요')}
            </button>
          )}
          <div className="row">
            {p.answered && <button onClick={() => onPatch({ answered: false, answeredAt: null })}>{t('다시 기도 중으로')}</button>}
            <button className="danger" onClick={onDelete}>
              {t('삭제')}
            </button>
          </div>
        </div>
      )}
    </li>
  );
}
