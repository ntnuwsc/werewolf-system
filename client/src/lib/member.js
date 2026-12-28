import { useSyncExternalStore } from 'react';
import { load, save, drop } from './storage';
import { send } from './connection';

// 社員登入狀態，存在這台裝置。登入只用來認人，不會取得信箱以外的資料，也不會存信箱
const KEY = 'f2f_member';
let member = load(KEY);
if (!member?.token) member = null;
const subs = new Set();
const set = (m) => { member = m; if (m) save(KEY, m); else drop(KEY); subs.forEach((f) => f()); };
export const useMember = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => member);
// 暱稱和帳號的名字相同才算本人，朋友借手機填別的暱稱時不會記到你的戰績
export const memberToken = (nickname) => (member?.name && member.name === nickname ? member.token : undefined);
export const logout = () => { set(null); try { window.google?.accounts.id.disableAutoSelect(); if (window.liff?.isLoggedIn()) window.liff.logout(); } catch { /* 沒載入就不用登出 */ } };

export async function login(provider, idToken) {
  const r = await send('member:login', { provider, idToken }, 40000);
  if (r.ok) set({ token: r.token, provider: r.provider, name: r.name, hint: r.hint });
  return r;
}
export async function rename(name) {
  const r = await send('member:name', { token: member?.token, provider: member?.provider, name }, 40000);
  if (r.ok) set({ ...member, name: r.name });
  else if (r.code === 'denied') set(null);
  return r;
}
export async function myGames() {
  const r = await send('member:games', { token: member?.token }, 40000);
  if (!r.ok && r.code === 'denied') set(null);
  return r;
}

const scripts = {};
export const loadScript = (src) => (scripts[src] ||= new Promise((ok, no) => {
  const s = document.createElement('script');
  s.src = src;
  s.onload = ok;
  s.onerror = () => { delete scripts[src]; no(new Error('登入元件載入失敗，請確認網路')); };
  document.head.append(s);
}));
export const GOOGLE_SDK = 'https://accounts.google.com/gsi/client';
export const LINE_SDK = 'https://static.line-scdn.net/liff/edge/2/sdk.js';
// 從 LINE 登入頁回來時，網址會帶這些參數
export const backFromLine = (() => { const p = new URLSearchParams(window.location.search); return p.has('liffClientId') || p.has('liff.state'); })();
