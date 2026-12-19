import { useRef, useState } from 'react';
import { strengthOf } from '../utils/password';

// Экран входа/регистрации. Всё хранится в браузере пользователя,
// пароли хэшируются. Есть экспорт/импорт резервной копии.
export default function AuthScreen({ auth }) {
  const [name, setName] = useState('');
  const [pass, setPass] = useState('');
  const [pass2, setPass2] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef(null);

  const isRegister = auth.mode === 'register';
  const st = strengthOf(pass);
  const weak = isRegister && (st.score < 2 || pass !== pass2 || !pass2);

  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    if (isRegister && pass !== pass2) {
      auth.setError('Пароли не совпадают');
      return;
    }
    setBusy(true);
    if (isRegister) {
      await auth.registerAndLogin(name, pass);
    } else {
      await auth.login(name, pass);
    }
    setBusy(false);
  }

  function switchMode(m) {
    auth.setMode(m);
    auth.setError(null);
    setPass2('');
  }

  return (
    <div className="auth-wrap">
      <form className="auth-card" onSubmit={submit}>
        <div className="auth-logo">🏒</div>
        <h1>HOCKEY <em>ARENA</em></h1>
        <p className="auth-sub">Учебная демо-игрушка. Без реальных денег.</p>

        <div className="auth-tabs">
          <button
            type="button"
            className={auth.mode === 'login' ? 'auth-tab active' : 'auth-tab'}
            onClick={() => switchMode('login')}
          >
            Вход
          </button>
          <button
            type="button"
            className={auth.mode === 'register' ? 'auth-tab active' : 'auth-tab'}
            onClick={() => switchMode('register')}
          >
            Регистрация
          </button>
        </div>

        <input
          className="auth-input"
          placeholder="Ник (от 3 символов)"
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoFocus
        />

        <div className="auth-pass-row">
          <input
            className="auth-input"
            type={show ? 'text' : 'password'}
            placeholder={isRegister ? 'Пароль (от 12 символов)' : 'Пароль'}
            value={pass}
            onChange={(e) => setPass(e.target.value)}
          />
          <button
            type="button"
            className="eye-btn"
            onClick={() => setShow(!show)}
            title={show ? 'Скрыть пароль' : 'Показать пароль'}
          >
            {show ? '🙈' : '👁️'}
          </button>
        </div>

        {isRegister && (
          <div className="auth-pass-row">
            <input
              className="auth-input"
              type={show ? 'text' : 'password'}
              placeholder="Повтори пароль"
              value={pass2}
              onChange={(e) => setPass2(e.target.value)}
            />
          </div>
        )}

        {isRegister && (
          <div className="pw-meter">
            <div className={'pw-bars level-' + st.level}>
              {[0, 1, 2, 3].map((i) => (
                <span key={i} className={'pw-seg' + (i <= st.level ? ' on' : '')} />
              ))}
            </div>
            <span className="pw-label">
              {pass
                ? 'Надёжность: ' + st.label
                : 'Минимум 12 символов · без частых паролей и повторов'}
            </span>
          </div>
        )}

        {auth.error && <p className="auth-error">{auth.error}</p>}

        <button type="submit" className="auth-submit" disabled={busy || weak}>
          {busy ? 'Проверяем…' : isRegister ? 'Создать аккаунт' : 'Войти'}
        </button>

        <div className="auth-extra">
          <button type="button" className="auth-link-btn" onClick={auth.exportData}>
            ⬇ Экспорт данных
          </button>
          <button type="button" className="auth-link-btn" onClick={() => fileRef.current?.click()}>
            ⬆ Импорт
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json"
            hidden
            onChange={(e) => {
              if (e.target.files?.[0]) auth.importData(e.target.files[0]);
              e.target.value = '';
            }}
          />
        </div>

        <p className="auth-note">
          Аккаунты хранятся только в этом браузере, пароли — в виде SHA-256-хэша с солью.
          Это демо: не вводи сюда пароли от своих реальных сервисов. Делай резервную копию
          через «Экспорт данных».
        </p>
      </form>
    </div>
  );
}
