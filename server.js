const express = require('express');
const app = express();
const http = require('http').createServer(app);
const io = require('socket.io')(http);
const low = require('lowdb');
const FileSync = require('lowdb/adapters/FileSync');
const fs = require('fs');

// Налаштування бази даних (Render може видаляти файли, тому перевіряємо наявність)
const dbFile = 'db.json';
const adapter = new FileSync(dbFile);
const db = low(adapter);

// Ініціалізація структури, якщо файл порожній
db.defaults({ users: [] }).write();

app.use(express.static('public'));

// ДАНІ МАГАЗИНУ (Константи)
const DATA = {
    chickens: [
        { breed: "Проста", price: 50, lvl: 1 },
        { breed: "Леггорн", price: 150, lvl: 3 },
        { breed: "Ломан", price: 300, lvl: 5 },
        { breed: "Амераукана", price: 600, lvl: 8 },
        { breed: "Маран", price: 1200, lvl: 12 }
    ],
    roosters: [
        { breed: "Сільський", price: 80, lvl: 1 },
        { breed: "Боєць", price: 200, lvl: 4 },
        { breed: "Фенікс", price: 500, lvl: 7 },
        { breed: "Брама", price: 1000, lvl: 10 },
        { breed: "Золотий", price: 2500, lvl: 15 }
    ],
    tools: [
        { name: "Стелаж Дерево", price: 100, slots: 1, lvl: 1 },
        { name: "Стелаж Метал", price: 500, slots: 3, lvl: 5 }
    ],
    food: [
        { name: "Просо (10)", price: 20, lvl: 1 },
        { name: "Комбікорм (10)", price: 50, lvl: 3 }
    ]
};

io.on('connection', (socket) => {
    console.log(`[${new Date().toLocaleTimeString()}] Новий гравець: ${socket.id}`);

    socket.on('register', (d) => {
        const exist = db.get('users').find({ u: d.u }).value();
        if (exist) return socket.emit('err', 'Логін зайнятий');
        if (d.p !== d.p2) return socket.emit('err', 'Паролі не збігаються');
        
        db.get('users').push({ 
            u: d.u, p: d.p, email: d.e, lvl: 1, xp: 0, money: 500, 
            eggs: 0, chickens: [], roosters: [], tools: [], food: [] 
        }).write();
        
        socket.emit('msg', 'Реєстрація успішна! Тепер увійдіть.');
        console.log(`Зареєстровано користувача: ${d.u}`);
    });

    socket.on('login', (d) => {
        const user = db.get('users').find({ u: d.u, p: d.p }).value();
        if (user) { 
            socket.join(d.u); 
            socket.emit('login_ok', { user, shop: DATA });
            console.log(`Вхід: ${d.u}`);
        } else { 
            socket.emit('err', 'Невірний логін або пароль'); 
        }
    });

    socket.on('buy', (d) => {
        let user = db.get('users').find({ u: d.u }).value();
        if (!user) return;
        const item = DATA[d.type][d.idx];
        if (user.money >= item.price && user.lvl >= item.lvl) {
            user.money -= item.price;
            user[d.type].push({ ...item, id: Date.now(), eggsLaid: 0, status: 'idle' });
            db.get('users').find({ u: d.u }).assign(user).write();
            io.to(d.u).emit('update', user);
        }
    });

    socket.on('mate', (d) => {
        let user = db.get('users').find({ u: d.u }).value();
        if (!user) return;
        let ch = user.chickens.find(c => c.id == d.cId);
        if (ch && ch.eggsLaid < 21 && ch.status === 'idle') {
            ch.eggsLaid++; user.eggs++; user.xp += 10;
            if (user.xp >= user.lvl * 100) { user.lvl++; user.xp = 0; }
            db.get('users').find({ u: d.u }).assign(user).write();
            io.to(d.u).emit('update', user);
        }
    });

    socket.on('sell_eggs', (d) => {
        let user = db.get('users').find({ u: d.u }).value();
        if (user && user.eggs > 0) {
            user.money += user.eggs * 5; 
            user.eggs = 0;
            db.get('users').find({ u: d.u }).assign(user).write();
            io.to(d.u).emit('update', user);
        }
    });

    socket.on('incubate', (d) => {
        let user = db.get('users').find({ u: d.u }).value();
        if (!user) return;
        let ch = user.chickens.find(c => c.id == d.cId);
        if (ch && ch.eggsLaid >= 21 && user.eggs >= 5 && ch.status !== 'incubating') {
            user.eggs -= 5; ch.status = 'incubating';
            io.to(d.u).emit('update', user);
            
            setTimeout(() => {
                let u2 = db.get('users').find({ u: d.u }).value();
                if (!u2) return;
                let ch2 = u2.chickens.find(c => c.id == d.cId);
                if (ch2) {
                    ch2.status = 'idle'; ch2.eggsLaid = 0;
                    u2.chickens.push({...DATA.chickens[0], id: Date.now(), eggsLaid: 0, status: 'idle'});
                    u2.xp += 50; 
                    db.get('users').find({ u: d.u }).assign(u2).write();
                    io.to(d.u).emit('update', u2);
                }
            }, 30000); // 30 секунд висиджування
        }
    });

    socket.on('admin_get_users', (p) => { 
        if(p === "123") socket.emit('admin_user_list', db.get('users').value()); 
    });

    socket.on('disconnect', () => {
        console.log('Гравець відключився');
    });
});

// ПОРТ ДЛЯ RENDER (важливо)
const PORT = process.env.PORT || 3000;
http.listen(PORT, () => {
    console.log(`-----------------------------------`);
    console.log(`ГРА ЗАПУЩЕНА НА ПОРТУ: ${PORT}`);
    console.log(`-----------------------------------`);
});
