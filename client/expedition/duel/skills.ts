type Skill = { id: string; name: string; mana: number; art: string; text: string; reason: string };
export type Tray = { name: string; portrait: string; tint: string; gold: number; skills: Skill[] };
const lock =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" aria-hidden="true"><path d="M5 10H19V21H5Z M8 10V7A4 4 0 0 1 16 7V10 M12 14V17"/></svg>';

// All artwork, names and effect text come from the static catalog. Save-derived
// counters are rendered as numbers, and the forecast is assigned as text.
export function showSkills(tray: Tray, mana: number, forecast: string, cast: (id: string) => void) {
  const bar = document.getElementById('active-skills')!;
  const mobile = document.getElementById('mobile-skills')!;
  const dialog = document.getElementById('confirm-skill') as HTMLDialogElement;
  if (dialog.open) dialog.close();
  const resources = Number(mana) + ' マナ　' + Number(tray.gold) + ' G';
  bar.style.setProperty('--accent', tray.tint);
  bar.innerHTML = `<div class="identity"><i style="background-image:url(/art/cards/${tray.portrait}.webp)"></i>
 <div><b>${tray.name}</b><span>固有スキル</span><small>${resources}</small></div></div>
 <div class="acts">${tray.skills
   .map(
     (s) => `<button data-skill="${s.id}" class="${s.reason ? 'inactive' : ''}" style="--image:url(/art/cards/${s.art}.webp)" aria-haspopup="dialog">
 <i></i><b class="mana-gem">${s.mana}</b><strong>${s.name}</strong>
 ${s.reason ? '<small>' + (s.reason === '未解禁' ? lock : '') + s.reason + '</small>' : ''}</button>`,
   )
   .join('')}</div>
 <div class="intent"><small>敵の予告</small><b></b></div>`;
  bar.querySelector('.intent b')!.textContent = forecast;
  mobile.innerHTML = `<div>${tray.name}　·　${resources}</div><div></div>${tray.skills
    .map(
      (s) =>
        `<button data-skill="${s.id}" style="--pic:url(/art/cards/${s.art}.webp)"><b>${s.mana}</b>${s.name}<small>${s.reason}</small></button>`,
    )
    .join('')}`;
  mobile.children[1].textContent = '予告　' + forecast;
  for (const host of [bar, mobile]) {
    host.onclick = (e) => {
      const id = (e.target as HTMLElement).closest('button')?.dataset.skill;
      const s = tray.skills.find((entry) => entry.id === id);
      if (!s) return;
      e.stopPropagation();
      dialog.innerHTML = `<i style="background-image:linear-gradient(transparent 30%,#10223a),url(/art/cards/${s.art}.webp)"></i>
    <small>${tray.name}　·　各ターン1回</small><b id="skill-name">${s.name}</b><p>${s.text}</p>
    <div><button autofocus>戻る</button><button data-cast ${s.reason ? 'disabled' : ''}>${s.reason || s.mana + ' マナで発動'}</button></div>`;
      dialog.onclick = (event) => {
        const button = (event.target as HTMLElement).closest('button');
        if (!button) return;
        dialog.close();
        if (button.hasAttribute('data-cast') && !s.reason) cast(s.id);
      };
      dialog.showModal();
    };
  }
}
