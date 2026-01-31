const socket = io();
let me = null, shopData = null, curShop = 'chickens';

function toggleAuth(s) {
    document.getElementById('login-box').style.display = s ? 'none' : 'block';
    document.getElementById('reg-box').style.display = s ? 'block' : 'none';
}

function doReg() {
    socket.emit('register', { u: document.getElementById('r-u').value, e: document.getElementById('r-e').value, p: document.getElementById('r-p').value, p2: document.getElementById('r-p2').value });
}

function doLogin() {
    socket.emit('login', { u: document.getElementById('l-u').value, p: document.getElementById('l-p').value });
}

socket.on('login_ok', d => {
    me = d.user; shopData = d.shop;
    document.getElementById('auth-screen').style.display = 'none';
    document.getElementById('game-screen').style.display = 'block';
    render();
});

socket.on('update', d => { me = d; render(); });

function render() {
    if(!me) return;
    document.getElementById('m').innerText = me.money;
    document.getElementById('l').innerText = me.lvl;
    document.getElementById('e').innerText = me.eggs;

    const farm = document.getElementById('my-chickens');
    farm.innerHTML = me.chickens.map(c => `
        <div class="card">
            <b>${c.breed}</b><br>🥚 ${c.eggsLaid}/21<br>
            ${c.status==='incubating' ? '⏳...' : 
              c.eggsLaid >= 21 ? `<button onclick="incubate('${c.id}')" class="btn-inc">Підкласти 5</button>` :
              `<button onclick="mate('${c.id}')">Зібрати</button>`}
        </div>
    `).join('');

    const sDiv = document.getElementById('shop-items');
    sDiv.innerHTML = shopData[curShop].map((it, i) => `
        <div class="card ${me.lvl < it.lvl ? 'locked' : ''}">
            <b>${it.breed || it.name}</b><br>💰${it.price}<br>
            <button onclick="buy('${curShop}', ${i})" ${me.lvl < it.lvl ? 'disabled' : ''}>Купити</button>
        </div>
    `).join('');
}

function filterShop(t) { curShop = t; render(); }
function buy(t, i) { socket.emit('buy', { u: me.u, type: t, idx: i }); }
function mate(id) { socket.emit('mate', { u: me.u, cId: id }); }
function sellEggs() { socket.emit('sell_eggs', { u: me.u }); }
function incubate(id) { socket.emit('incubate', { u: me.u, cId: id }); }
function showTab(t) { document.querySelectorAll('.tab').forEach(x => x.style.display = 'none'); document.getElementById(t + '-tab').style.display = 'block'; }
function openAdmin() { let p = prompt("Pass:"); if(p==="123") { socket.emit('admin_get_users', p); document.getElementById('admin-screen').style.display='block'; } }
function closeAdmin() { document.getElementById('admin-screen').style.display='none'; }

socket.on('admin_user_list', l => {
    document.getElementById('admin-list').innerHTML = l.map(u => `<tr><td>${u.u}</td><td>Lvl:${u.lvl}</td><td>💰${u.money}</td></tr>`).join('');
});
socket.on('msg', m => alert(m));
socket.on('err', e => alert(e));
