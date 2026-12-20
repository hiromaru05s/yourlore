import {fresh} from './engine.mjs';

const account = new URLSearchParams(location.search).get('archive') || 'guest';
const key = 'lore-human-expedition-v1:' + account;
const localGuest = account === 'local-guest-user' && ['localhost','127.0.0.1','[::1]'].includes(location.hostname);
const endpoint = '/api/expedition/save';

function checkVersion(state) {
  if (state && state.version !== 1) throw Error('この保存データには新しい版が必要です。');
  return state;
}

// The previous release used one IndexedDB per account. Only consult it when
// the server confirms the slot is empty. Never mix in anonymous guest data.
async function localState(write) {
  const db = await new Promise((resolve,reject) => {
    const req = indexedDB.open(key,2);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains('state')) req.result.createObjectStore('state');
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(Error('以前のタブを閉じてください。'));
  });
  try {
    return await new Promise((resolve,reject) => {
      const tx = db.transaction('state',write ? 'readwrite' : 'readonly');
      const store = tx.objectStore('state'), req = store.get('active');
      req.onsuccess = () => {
        if (!write) return;
        if ((req.result?.revision ?? 0) !== write.previousRevision) return tx.abort();
        store.put(write.save,'active');
      };
      tx.oncomplete = () => resolve(req.result);
      tx.onabort = () => reject(Error('端末の記録を確認できませんでした。'));
    });
  } finally { db.close(); }
}

async function request(data) {
  const body = data && JSON.stringify(data);
  for (let attempt=0; attempt<2; attempt++) {
    let response;
    try {
      response = await fetch(endpoint, {
        method:body ? 'POST' : 'GET', credentials:'same-origin', cache:'no-store',
        headers:{'X-Lore-Account':account,'Content-Type':'application/json'}, body,
        signal:AbortSignal.timeout(12000)
      });
      if (response.ok) return await response.json();
      if (response.status < 500) throw requestError(response.status);
    } catch (error) {
      if (error.status) throw error;
    }
  }
  throw Error('サーバーに接続できません。通信環境を確認してください。');
}

function requestError(status) {
  const message = status === 409 ? '別の端末で旅が進みました。最新の記録を読み込んでください。'
    : [401,403].includes(status) ? 'ログイン状態が変わりました。HOMEからログインし直してください。'
    : '保存データを確認できませんでした。';
  return Object.assign(Error(message),{status});
}

export async function readProgress() {
  if (localGuest) return checkVersion(await localState()) ?? fresh();
  const remote = checkVersion(await request());
  if (remote) return remote;
  if (!globalThis.indexedDB) return fresh();
  if (indexedDB.databases && !(await indexedDB.databases()).some(db => db.name === key)) return fresh();
  const legacy = checkVersion(await localState());
  if (!legacy?.revision) return fresh();
  try {
    await saveState(legacy,0);
    return legacy;
  } catch (error) {
    if (error.status !== 409) throw error;
    // Another device completed the import first.
    const current = checkVersion(await request());
    if (!current) throw error;
    return current;
  }
}

export async function saveState(save,previousRevision) {
  const data = {previousRevision,save};
  if (localGuest) return localState(data);
  const ack = await request(data);
  if (ack?.revision !== save.revision) throw Error('保存完了を確認できませんでした。');
}

export async function acquire() {
  if (!navigator.locks) return true;
  return new Promise((resolve,reject) => {
    navigator.locks.request(key+'-owner',{ifAvailable:true},lock => {
      resolve(!!lock);
      if (lock) return new Promise(()=>{});
    }).catch(reject);
  });
}
