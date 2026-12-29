'use client';
import { useEffect, useRef, useState } from 'react';
import { CommissionSummary } from './commission-summary';
import { CustomerDatabase } from './customer-database';
import { AgentPVComparison } from './agent-pv-comparison';
import { OrderSearch } from './order-search';
import { WhatsAppButton } from './whatsapp-button';
import { creditWaitDays, pvWithoutCredit } from '../lib/credit-preview.mjs';
import { calculatePV } from '../lib/pv.mjs';
import { agents, categories, empty, fmt, type Order } from '../lib/orders';
import { usePVTracker } from '../hooks/use-pv-tracker';
import { InstallationDateField } from './installation-date-field';
import { LoginForm } from './login-form';
const views = [['orders', 'Orders / PV'], ['search', '订单查询'], ['commission', 'Commission'], ['customers', 'Customers']];
function uppercaseInput(input: HTMLInputElement) {
  const value = input.value.replace(/[a-z]/g, letter => letter.toUpperCase());
  if (input.value !== value) {
    const start = input.selectionStart;
    const end = input.selectionEnd;
    input.value = value;
    input.setSelectionRange(start, end);
  }
  return value;
}

export function PVDashboard() {
  const tracker = usePVTracker();
  const [view, setView] = useState('orders');
  const { db, ready, signedIn, email, setEmail, password, setPassword, form, setForm, editing, setEditing, month, setMonth, agent, setAgent, tab, setTab, message, setMessage, busy, setBusy, loaded, installed, total, waiting, creditCount, creditPV, visible, refresh, save, toggle, approveCredit, permanentlyCancel } = tracker;
  const editHeading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (view === 'orders' && editing) editHeading.current?.focus();
  }, [view, editing]);

  function editOrder(order: Order) {
    if (order.cancelled || busy) return;
    const { id, pv, cancelled, created_at, ...values } = order;
    setForm({ ...values, installed_on: order.installed_on || '' });
    setEditing(id);
    setView('orders');
  }

  if (!ready) return <main><p>Loading…</p></main>;
  if (!db) return <main className="login"><span className="brand">LG / PV TRACKER</span><h1>准备连接云端</h1><p>页面已准备好。请配置 Supabase 环境变量、执行数据库 migration，并创建管理员账号。</p><p>连接完成后即可登录录入订单。</p><small>当前没有保存任何顾客资料。</small></main>;
  if (!signedIn) return <LoginForm {...tracker} />;

  const withoutCredit = pvWithoutCredit(total, creditPV);

  return <main>
    <header><div><span className="brand">LG / PV TRACKER</span><h1>业绩总览<span className="dot">.</span></h1><p>记录订单，掌握每月进度。</p></div><button className="secondary" onClick={async () => { const { error } = await db.auth.signOut(); if (error) setMessage(error.message); }}>退出登录</button></header>
    <div className="toolbar"><select aria-label="Agent" value={agent} onChange={e => setAgent(e.target.value)}>{Object.entries(agents).map(([id, name]) => <option key={id} value={id}>{name} · {id}</option>)}</select><input aria-label="业绩月份" type="month" value={month} onChange={e => setMonth(e.target.value)} /><button className="secondary" onClick={() => void refresh()}>刷新</button></div>
    <nav className="view-tabs">{views.map(([key, label]) => <button key={key} onClick={() => setView(key)} className={view === key ? '' : 'secondary'}>{label}</button>)}</nav>
    {view === 'commission' ? <CommissionSummary orders={tracker.orders} agent={agent} month={month} loaded={loaded} /> : view === 'customers' ? <CustomerDatabase orders={tracker.orders} loaded={loaded} db={db} /> : view === 'search' ? <OrderSearch orders={tracker.orders} loaded={loaded} busy={busy} onEditOrder={editOrder} /> : <>
    <section className="stats"><article className="hero"><small>MONTHLY PERFORMANCE</small><h2>{loaded ? fmt(total) : '—'} <span>PV</span></h2><p>{month} · {agents[agent]}</p></article><article><small>已安装订单</small><h2>{loaded ? installed.length : '—'}</h2><p>计入当前月份</p></article><article><small>Waiting List</small><h2>{loaded ? waiting.length : '—'}</h2><p>等待安装 · 暂不计分</p></article><article><small>Credit 订单</small><h2>{loaded ? creditCount : '—'}</h2><p>当前 Agent · 不限月份</p></article></section>
    <section className="targets">{[15000, 22100].map(goal => <article key={goal}><div><strong>{fmt(goal)} PV 目标</strong><span>{loaded ? total >= goal ? '已达标 ✓' : '还差 ' + fmt(goal - total) : '加载中'}</span></div><progress max={goal} value={total} />{loaded && <p><strong>目前 Approved：{fmt(withoutCredit)} PV</strong> · {withoutCredit < goal ? '还差 ' + fmt(goal - withoutCredit) + ' PV' : withoutCredit === goal ? '刚好达标' : '超出 ' + fmt(withoutCredit - goal) + ' PV'}</p>}</article>)}<article><div><strong>等待 Credit PV</strong><b>{loaded ? fmt(creditPV) + ' PV' : '—'}</b></div><p>所选安装月份 · 已包含在上方总 PV</p></article></section>
    <AgentPVComparison orders={tracker.orders} month={month} loaded={loaded} />
    <p className="message" role="status">{message}</p>
    <div className="workspace"><section className="panel"><h2 ref={editHeading} tabIndex={-1}>{editing ? '修改订单' : '新增订单'}</h2><p className="muted">一张 Order Number 对应一台产品</p><form onSubmit={save}>
      <label>顾客姓名<input required value={form.customer} onChange={e => setForm({ ...form, customer: e.target.value.toUpperCase() })} /></label>
      <div className="pair"><label>电话<input type="tel" name="customer-phone" autoComplete="off" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} /></label><label>Order Number<input
          required
          name="order-number"
          autoCapitalize="characters"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          value={form.order_number}
          onKeyDown={e => {
            if (e.key === 'Enter' && !e.nativeEvent.isComposing) e.preventDefault();
          }}
          onChange={e => {
            const value = uppercaseInput(e.currentTarget);
            setForm(previous => ({ ...previous, order_number: value }));
          }}
        /></label></div>
      <label>Agent<select required value={form.agent} onChange={e => setForm({ ...form, agent: e.target.value })}><option value="" disabled>请选择 Agent</option>{Object.entries(agents).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
      <div className="pair"><label>产品<select required value={form.category} onChange={e => setForm({ ...form, category: e.target.value })}><option value="" disabled>请选择产品</option>{categories.map(c => <option key={c}>{c}</option>)}</select></label><label>型号<input autoCapitalize="characters" value={form.model} onChange={e => {
        const value = uppercaseInput(e.currentTarget);
        setForm(previous => ({ ...previous, model: value }));
      }} /></label></div>
      <label>购买方式<select value={form.sale_type} onChange={e => setForm({ ...form, sale_type: e.target.value })}><option value="subscribe">Subscribe</option><option value="cash">Cash Buy</option></select></label>
      {form.sale_type === 'cash' ? <><label>{form.category === 'Water purifier' ? '手填基础 PV（水机自动 +300）' : '手填 PV'}<input className="monthly-fee-input" type="text" inputMode="numeric" pattern="[0-9]+" onWheel={e => { if (document.activeElement === e.currentTarget) e.currentTarget.blur(); }} required value={form.manual_pv} onChange={e => { if (/^[0-9]*$/.test(e.target.value)) setForm({ ...form, manual_pv: e.target.value === '' ? '' : Number(e.target.value) }); }} /></label><label>Cash Buy original price RM<input required className="monthly-fee-input" type="text" inputMode="numeric" pattern="[1-9][0-9]*" onWheel={e => { if (document.activeElement === e.currentTarget) e.currentTarget.blur(); }} value={form.cash_price} onChange={e => { if (/^[0-9]*$/.test(e.target.value)) setForm({ ...form, cash_price: e.target.value === '' ? '' : Number(e.target.value) }); }} /></label></> : <>
        <div className="pair"><label>合约<select required value={form.years} onChange={e => setForm({ ...form, years: e.target.value === '' ? '' : Number(e.target.value) })}><option value="" disabled>请选择合约</option><option value={5}>5 年 × 17</option><option value={7}>7 年 × 20</option></select></label><label>{form.offer === 'special' ? '优惠后月费 RM' : '正常月费 RM'}<input required className="monthly-fee-input" type="number" onWheel={e => { if (document.activeElement === e.currentTarget) e.currentTarget.blur(); }} min={form.offer === 'bundle' ? 10 : 0} step="0.01" value={form.monthly_fee} onChange={e => setForm({ ...form, monthly_fee: e.target.value === '' ? '' : Number(e.target.value) })} /></label></div>
        <label>优惠<select required value={form.offer} onChange={e => setForm({ ...form, offer: e.target.value })}><option value="" disabled>请选择优惠</option><option value="normal">Normal price</option><option value="half">首 9 个月半价 · PV 用正常月费</option><option value="special">Special price</option><option value="bundle">Existing + New / New + New · 减 RM10</option></select></label>
        {form.offer === 'special' && <label>原价月费 RM（Original Monthly Price）<input type="number" min="0" step="0.01" placeholder="优惠前的正常月费" value={form.original_fee} onChange={e => setForm({ ...form, original_fee: e.target.value === '' ? '' : Number(e.target.value) })} /></label>}</>}
      <InstallationDateField value={form.installed_on} onChange={installed_on => setForm({ ...form, installed_on })} />
      <button type="button" aria-pressed={form.is_credit} className={form.is_credit ? 'selected' : 'secondary'} onClick={() => setForm(previous => ({ ...previous, is_credit: !previous.is_credit }))}>{form.is_credit ? 'Credit ✓ · 点击取消' : '标记 Credit'}</button>
      <label>备注<textarea rows={3} maxLength={1000} placeholder="例如：顾客方便安装的时间" value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} /></label>
      <div className="estimate">本单计分 <strong>{form.agent && form.category && (form.sale_type === 'cash' || (form.years && form.offer && form.monthly_fee !== '')) ? fmt(calculatePV(form)) + ' PV' : '—'}</strong></div><button disabled={busy}>{busy ? '保存中…' : editing ? '保存修改' : '保存订单'}</button>{editing && <button className="secondary" type="button" onClick={() => { setEditing(null); setForm(empty); }}>取消修改</button>}
    </form></section>
      <section className="panel"><nav>{[['orders', '本月已安装'], ['waiting', 'Waiting List'], ['credit', 'Credit'], ['cancelled', '已取消']].map(([key, label]) => <button key={key} className={tab === key ? 'selected' : 'secondary'} onClick={() => setTab(key)}>{label}</button>)}</nav><div className="orderlist">{!loaded ? <p className="empty">正在读取云端订单…</p> : !visible.length ? <div className="empty"><h3>这里还没有订单</h3><p>新增第一张订单，开始记录业绩。</p></div> : visible.map(o => { const days = tab === 'credit' ? creditWaitDays(o.created_at) : null; return <article className="order" key={o.id}><div className="orderhead"><strong>{o.customer}</strong><b>{fmt(Number(o.pv))} PV</b></div><p>{o.order_number} · {o.category} {o.model}</p>{o.notes && <p className="note">备注：{o.notes}</p>}<small>{o.installed_on ? 'Installed · ' + o.installed_on : 'Pending · Waiting List'} · Key in {new Date(o.created_at).toLocaleDateString('en-MY', { timeZone: 'Asia/Kuala_Lumpur' })}</small>{days !== null && <p>Credit · {days === 0 ? '今天 key 入' : '已等 ' + days + ' 天'}（按 key 单日期）</p>}<div className="actions"><WhatsAppButton phone={o.phone} />{o.phone && <a href={'tel:' + o.phone.replace(/[^+\d]/g, '')}>联系顾客</a>}{!o.cancelled && <button className="secondary" disabled={busy} onClick={() => editOrder(o)}>修改 / 安装</button>}{tab === 'credit' ? <>
        <button type="button" disabled={busy} onClick={() => void approveCredit(o)}>Approve</button>
        <button type="button" className="secondary" disabled={busy} onClick={() => void toggle(o, true)}>Reject</button>
      </> : <button className="secondary" disabled={busy} onClick={() => void toggle(o)}>{o.cancelled ? '恢复' : '取消订单'}</button>}{tab === 'cancelled' && <button type="button" className="secondary" disabled={busy} onClick={() => void permanentlyCancel(o)}>永久取消</button>}</div></article>; })}</div></section></div>
    </>}
    <footer>LG PV Tracker · 订单、计分、佣金与顾客资料</footer>
  </main>;
}
