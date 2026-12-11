// nutrition.js — Nourish & Prep (Anti-Inflammatory, Blood Sugar Balance, 15-Min Meals + Grocery List)
(function () {
  'use strict';

  const STORAGE_GROCERY = 'leanne_grocery_list_v1';

  const MEAL_IDEAS = [
    {
      title: '10-Min Berry & Chia Protein Bowl',
      tag: 'Blood Sugar Balance • Anti-Inflammatory',
      prep: '10 min',
      items: ['Greek yogurt or coconut yogurt', 'Wild blueberries', 'Chia seeds & ground flaxseed', 'Chopped walnuts', 'Cinnamon'],
      steps: 'Stir 1 tbsp chia and flax into yogurt, top with blueberries, walnuts, and a dash of cinnamon for steady morning energy.'
    },
    {
      title: '15-Min Sheet-Pan Salmon & Greens',
      tag: 'Omega-3 Joint Comfort • Hormone Support',
      prep: '15 min',
      items: ['Wild salmon fillet', 'Baby spinach or broccoli florets', 'Olive oil & lemon juice', 'Garlic powder & sea salt'],
      steps: 'Toss broccoli in olive oil and roast with seasoned salmon at 400F for 12 minutes; finish with fresh lemon.'
    },
    {
      title: '5-Min Low-Spoon Avocado & Egg Toast',
      tag: 'Quick Fatigue-Day Fuel • Zero Cooking Hassle',
      prep: '5 min',
      items: ['Sourdough or sprouted grain bread', 'Ripe avocado', '2 pasture-raised eggs (or pre-boiled eggs)', 'Pumpkin seeds & turmeric'],
      steps: 'Mash avocado with a pinch of turmeric and sea salt onto warm toast, top with sliced eggs and pumpkin seeds.'
    },
    {
      title: 'Golden Tart Cherry & Magnesium Wind-Down',
      tag: 'Evening Sleep & Recovery Sip',
      prep: '3 min',
      items: ['Unsweetened tart cherry juice', 'Sparkling water', 'Squeeze of fresh lime'],
      steps: 'Mix 2 oz tart cherry juice with sparkling water and lime 45 minutes before bed to support natural melatonin and muscle recovery.'
    }
  ];

  function getGroceryList() {
    try { return JSON.parse(localStorage.getItem(STORAGE_GROCERY) || '[]'); } catch (_) { return []; }
  }

  function saveGroceryList(list) {
    localStorage.setItem(STORAGE_GROCERY, JSON.stringify(list));
  }

  function injectNourishUI() {
    if (document.getElementById('nourish-prep-fab')) return;

    const btn = document.createElement('button');
    btn.id = 'nourish-prep-fab';
    btn.type = 'button';
    btn.textContent = '🥗 Nourish & Prep';
    btn.style.cssText = 'position:fixed;left:16px;bottom:18px;z-index:899;background:#FFFFFF;color:#1F2421;border:2px solid #78BE20;border-radius:999px;padding:10px 15px;font-weight:800;font-size:0.88rem;box-shadow:0 6px 20px rgba(0,0,0,0.14);cursor:pointer;';

    const modal = document.createElement('div');
    modal.id = 'nourish-prep-modal';
    modal.style.cssText = 'position:fixed;inset:0;background:rgba(18,22,20,0.62);z-index:945;display:none;align-items:flex-end;justify-content:center;backdrop-filter:blur(3px);';
    modal.innerHTML = `<div id="nourish-prep-sheet" style="width:100%;max-width:540px;max-height:90vh;background:#F6F5F0;border-radius:24px 24px 0 0;overflow-y:auto;padding-bottom:24px;"></div>`;

    modal.onclick = (e) => { if (e.target === modal) modal.style.display = 'none'; };
    btn.onclick = () => { modal.style.display = 'flex'; renderNourish(); };

    document.body.appendChild(btn);
    document.body.appendChild(modal);
  }

  function renderNourish() {
    const sheet = document.getElementById('nourish-prep-sheet');
    if (!sheet) return;
    const list = getGroceryList();

    sheet.innerHTML = `
      <div style="background:linear-gradient(135deg,#78BE20 0%,#5E9C14 100%);color:#FFF;padding:14px 16px;display:flex;justify-content:space-between;align-items:center;border-bottom:4px solid #F37021;position:sticky;top:0;">
        <div>
          <strong style="font-size:1.02rem;">🥗 Nourish &amp; Meal Prep</strong>
          <div style="font-size:0.75rem;opacity:0.95;">Anti-Inflammatory • Blood Sugar Balance • 15-Min Meals</div>
        </div>
        <button type="button" id="np-close" style="width:32px;height:32px;border-radius:50%;border:none;background:rgba(0,0,0,0.22);color:#FFF;font-weight:700;cursor:pointer;">✕</button>
      </div>
      <div style="padding:14px 16px;">
        <div style="background:#FFF;border:1px solid #E5E3DC;border-radius:16px;padding:13px;margin-bottom:14px;">
          <strong style="font-size:0.95rem;display:block;margin-bottom:8px;">🛒 Weekly Grocery &amp; Prep List</strong>
          <div style="display:flex;gap:6px;margin-bottom:10px;">
            <input id="np-item-input" type="text" placeholder="Add grocery item..." style="flex:1;padding:8px 10px;border-radius:10px;border:1px solid #D5D2C8;" />
            <button type="button" id="np-add-btn" style="padding:8px 14px;border:none;border-radius:10px;background:#F37021;color:#FFF;font-weight:700;cursor:pointer;">Add</button>
          </div>
          ${list.length ? list.map((it, idx) => `
            <div style="display:flex;align-items:center;justify-content:space-between;padding:6px 0;border-bottom:1px solid #F0EFEA;font-size:0.88rem;">
              <label style="display:flex;align-items:center;gap:8px;cursor:pointer;text-decoration:${it.checked ? 'line-through' : 'none'};opacity:${it.checked ? '0.6' : '1'};">
                <input type="checkbox" data-np-chk="${idx}" ${it.checked ? 'checked' : ''} />
                <span>${it.text}</span>
              </label>
              <button type="button" data-np-del="${idx}" style="border:none;background:none;color:#999;cursor:pointer;">✕</button>
            </div>`).join('') : '<div style="font-size:0.82rem;color:#666B68;">Tap "+ Add Ingredients" on any meal below or say "Hey Coach, add avocados to my grocery list".</div>'}
        </div>

        ${MEAL_IDEAS.map((m, idx) => `
          <div style="background:#FFF;border:1px solid #E5E3DC;border-radius:16px;padding:14px;margin-bottom:10px;">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <strong style="font-size:0.96rem;color:#1F2421;">${m.title}</strong>
              <span style="background:#FFF0E6;color:#D95B10;font-size:0.74rem;font-weight:700;padding:3px 9px;border-radius:999px;">${m.prep}</span>
            </div>
            <div style="font-size:0.75rem;color:#46780C;font-weight:700;margin:2px 0 6px;">${m.tag}</div>
            <div style="font-size:0.84rem;color:#444A47;line-height:1.4;margin-bottom:8px;">${m.steps}</div>
            <div style="display:flex;gap:8px;">
              <button type="button" data-np-meal-add="${idx}" style="flex:1;padding:8px;border:none;border-radius:10px;background:#78BE20;color:#FFF;font-weight:700;font-size:0.82rem;cursor:pointer;">+ Add Ingredients to List</button>
              <button type="button" data-np-meal-read="${idx}" style="padding:8px 12px;border:1px solid #E5E3DC;border-radius:10px;background:#F6F5F0;font-weight:700;font-size:0.82rem;cursor:pointer;">🔊 Read Steps</button>
            </div>
          </div>`).join('')}
      </div>`;

    sheet.querySelector('#np-close').onclick = () => { document.getElementById('nourish-prep-modal').style.display = 'none'; };
    sheet.querySelector('#np-add-btn').onclick = () => {
      const inp = sheet.querySelector('#np-item-input');
      const val = (inp?.value || '').trim();
      if (!val) return;
      const cur = getGroceryList();
      cur.unshift({ id: Date.now(), text: val, checked: false });
      saveGroceryList(cur);
      renderNourish();
    };
    sheet.querySelectorAll('[data-np-chk]').forEach((el) => {
      el.onchange = () => {
        const cur = getGroceryList();
        const i = Number(el.getAttribute('data-np-chk'));
        if (cur[i]) cur[i].checked = el.checked;
        saveGroceryList(cur);
        renderNourish();
      };
    });
    sheet.querySelectorAll('[data-np-del]').forEach((el) => {
      el.onclick = () => {
        const cur = getGroceryList();
        cur.splice(Number(el.getAttribute('data-np-del')), 1);
        saveGroceryList(cur);
        renderNourish();
      };
    });
    sheet.querySelectorAll('[data-np-meal-add]').forEach((el) => {
      el.onclick = () => {
        const meal = MEAL_IDEAS[Number(el.getAttribute('data-np-meal-add'))];
        if (!meal) return;
        const cur = getGroceryList();
        meal.items.forEach((item) => cur.unshift({ id: Date.now() + Math.random(), text: item, checked: false }));
        saveGroceryList(cur);
        renderNourish();
      };
    });
    sheet.querySelectorAll('[data-np-meal-read]').forEach((el) => {
      el.onclick = () => {
        const meal = MEAL_IDEAS[Number(el.getAttribute('data-np-meal-read'))];
        if (meal && window.FamilyVoice) window.FamilyVoice.speak(`${meal.title}. ${meal.steps}`);
      };
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', injectNourishUI);
  else injectNourishUI();
})();
