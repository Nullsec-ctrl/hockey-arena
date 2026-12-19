import { CURRENCIES, formatCoins, getCurrency } from '../hooks/useWallet';

// Панель аккаунта: ник, баланс (условные единицы), валюта, пополнение, выход, удаление.
export default function WalletBar({ wallet, user, onLogout, onDeleteAccount }) {
  const cur = getCurrency(wallet.currency);

  return (
    <div className="wallet">
      <span className="avatar" title={user}>{user.slice(0, 1).toUpperCase()}</span>
      <div className="wallet-info">
        <span className="wallet-nick">{user}</span>
        <span className="wallet-balance" title="Условные игровые единицы">
          {formatCoins(wallet.coins, cur)} <em>усл.</em>
        </span>
      </div>
      <select
        className="currency-select"
        value={wallet.currency}
        onChange={(e) => wallet.setCurrency(e.target.value)}
        title="Отображение (условные единицы)"
      >
        {CURRENCIES.map((c) => (
          <option key={c.id} value={c.id}>{c.icon} {c.label}</option>
        ))}
      </select>
      <button className="deposit-btn" onClick={() => wallet.deposit(5000)}>
        ＋ Пополнить
      </button>
      <button className="logout-btn" onClick={onLogout} title="Выйти из аккаунта">
        Выход
      </button>
      <button className="logout-btn danger" onClick={onDeleteAccount} title="Удалить аккаунт и все его данные">
        🗑
      </button>
    </div>
  );
}
