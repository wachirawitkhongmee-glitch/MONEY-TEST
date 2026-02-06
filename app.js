/**
 * Money Tracker App Logic
 */

// --- State Management ---
const STATE = {
    users: JSON.parse(localStorage.getItem('money_tracker_users')) || [],
    currentUser: localStorage.getItem('money_tracker_current_user') || null,
    transactions: JSON.parse(localStorage.getItem('money_tracker_transactions')) || [],
    groups: JSON.parse(localStorage.getItem('money_tracker_groups')) || [],
    currentView: 'dashboard'
};

// --- Core Services ---

const Storage = {
    save() {
        localStorage.setItem('money_tracker_users', JSON.stringify(STATE.users));
        localStorage.setItem('money_tracker_current_user', STATE.currentUser || '');
        localStorage.setItem('money_tracker_transactions', JSON.stringify(STATE.transactions));
        localStorage.setItem('money_tracker_groups', JSON.stringify(STATE.groups));
    },

    // Helper to get image base64
    readFile(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = reject;
            reader.readAsDataURL(file);
        });
    }
};

const Utils = {
    formatCurrency(amount) {
        return new Intl.NumberFormat('th-TH', { style: 'currency', currency: 'THB' }).format(amount);
    },
    formatDate(dateStr) {
        return new Date(dateStr).toLocaleDateString('th-TH', { year: 'numeric', month: 'short', day: 'numeric' });
    },
    generateId() {
        return Date.now().toString(36) + Math.random().toString(36).substr(2);
    }
};

// --- App Controller ---

const App = {
    init() {
        this.renderAuthRecentUsers();
        this.bindEvents();

        if (STATE.currentUser) {
            this.login(STATE.currentUser);
        } else {
            this.showScreen('auth-screen');
        }
    },

    bindEvents() {
        // Auth
        document.getElementById('login-btn').addEventListener('click', () => {
            const name = document.getElementById('username-input').value.trim();
            if (name) App.login(name);
        });

        document.getElementById('logout-btn').addEventListener('click', () => App.logout());

        // Navigation
        document.querySelectorAll('.nav-item').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const view = e.currentTarget.dataset.view;
                App.switchView(view);
            });
        });

        // Modal Close (Background click)
        document.getElementById('modal-overlay').addEventListener('click', (e) => {
            if (e.target.id === 'modal-overlay') App.closeModal();
        });
    },

    showScreen(screenId) {
        document.querySelectorAll('.screen').forEach(el => el.classList.remove('active'));
        document.getElementById(screenId).classList.add('active');
    },

    login(username) {
        STATE.currentUser = username;
        if (!STATE.users.includes(username)) {
            STATE.users.push(username);
        }
        Storage.save();

        // Update UI
        document.getElementById('user-avatar').textContent = username[0].toUpperCase();
        document.getElementById('user-name-display').textContent = username;

        this.showScreen('main-screen');
        this.switchView('dashboard');
    },

    logout() {
        STATE.currentUser = null;
        Storage.save();
        this.showScreen('auth-screen');
        this.renderAuthRecentUsers();
    },

    switchView(viewName) {
        STATE.currentView = viewName;

        // Update Nav
        document.querySelectorAll('.nav-item').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.view === viewName);
        });

        const container = document.getElementById('view-container');
        const header = document.getElementById('page-title');
        const actions = document.getElementById('header-actions');

        actions.innerHTML = ''; // Clear actions

        if (viewName === 'dashboard') {
            header.textContent = 'ภาพรวม';
            Views.renderDashboard(container);
        } else if (viewName === 'transactions') {
            header.textContent = 'รายการทั้งหมด';
            actions.innerHTML = `<button class="btn btn-primary" onclick="Actions.openAddTransactionModal()"><i class="fa-solid fa-plus"></i> เพิ่มรายการ</button>`;
            Views.renderTransactions(container);
        } else if (viewName === 'groups') {
            header.textContent = 'กลุ่มเก็บเงิน';
            actions.innerHTML = `<button class="btn btn-primary" onclick="Actions.openCreateGroupModal()"><i class="fa-solid fa-plus"></i> สร้างกลุ่ม</button>`;
            Views.renderGroups(container);
        }
    },

    openModal(contentHTML) {
        const overlay = document.getElementById('modal-overlay');
        overlay.innerHTML = `<div class="modal-content">${contentHTML}</div>`;
        overlay.classList.remove('hidden');
    },

    closeModal() {
        document.getElementById('modal-overlay').classList.add('hidden');
    },

    renderAuthRecentUsers() {
        const list = document.getElementById('recent-users-list');
        list.innerHTML = STATE.users.map(u =>
            `<button class="btn btn-secondary" style="margin: 4px" onclick="App.login('${u}')">${u}</button>`
        ).join('');
    }
};

// --- Actions (Business Logic) ---
const Actions = {
    async addTransaction(form) {
        const file = form.image.files[0];
        let imageBase64 = null;
        if (file) {
            try { imageBase64 = await Storage.readFile(file); } catch (e) { console.error(e); }
        }

        const newTx = {
            id: Utils.generateId(),
            date: form.date.value,
            type: form.type.value,
            category: form.category.value,
            desc: form.desc.value,
            amount: parseFloat(form.amount.value),
            image: imageBase64,
            user: STATE.currentUser
        };

        STATE.transactions.push(newTx);
        Storage.save();
        App.closeModal();
        App.switchView('transactions'); // Refresh
    },

    deleteTransaction(id) {
        if (!confirm('ยืนยันการลบ?')) return;
        STATE.transactions = STATE.transactions.filter(t => t.id !== id);
        Storage.save();
        App.switchView('transactions');
    },

    createGroup(form) {
        const newGroup = {
            id: Utils.generateId(),
            name: form.name.value,
            perPerson: parseFloat(form.perPerson.value),
            members: form.members.value.split(',').map(m => m.trim()).filter(m => m),
            paidStatus: {}, // { "Name": true/false }
            owner: STATE.currentUser
        };

        // Auto mark owner as not paid initially or whatever logic, defaulting to false
        newGroup.members.forEach(m => newGroup.paidStatus[m] = false);

        STATE.groups.push(newGroup);
        Storage.save();
        App.closeModal();
        App.switchView('groups');
    },

    toggleGroupPayment(groupId, memberName) {
        const group = STATE.groups.find(g => g.id === groupId);
        if (group) {
            group.paidStatus[memberName] = !group.paidStatus[memberName];
            Storage.save();
            App.switchView('groups'); // Re-render to show update
        }
    },

    // UI Popups
    openAddTransactionModal() {
        const today = new Date().toISOString().split('T')[0];
        App.openModal(`
            <h3>บันทึกรายรับ-รายจ่าย</h3>
            <form onsubmit="event.preventDefault(); Actions.addTransaction(this)" style="margin-top: 16px; display: flex; flex-direction: column; gap: 12px;">
                <div style="display: flex; gap: 10px;">
                    <select name="type" required>
                        <option value="expense">รายจ่าย</option>
                        <option value="income">รายรับ</option>
                    </select>
                    <input type="date" name="date" value="${today}" required>
                </div>
                <input type="text" name="category" placeholder="หมวดหมู่ (เช่น อาหาร, เดินทาง)" required list="category-list">
                <datalist id="category-list">
                    <option value="อาหาร">
                    <option value="เดินทาง">
                    <option value="ของใช้">
                    <option value="เงินเดือน">
                </datalist>
                <input type="text" name="desc" placeholder="รายละเอียดเพิ่มเติม">
                <input type="number" name="amount" placeholder="จำนวนเงิน" required min="0" step="0.01">
                
                <label style="font-size: 0.9rem">รูปสลิป / หลักฐาน</label>
                <input type="file" name="image" accept="image/*">
                
                <div style="display: flex; justify-content: flex-end; gap: 8px; margin-top: 8px;">
                    <button type="button" class="btn btn-secondary" onclick="App.closeModal()">ยกเลิก</button>
                    <button type="submit" class="btn btn-primary">บันทึก</button>
                </div>
            </form>
        `);
    },

    openCreateGroupModal() {
        App.openModal(`
            <h3>สร้างกลุ่มเก็บเงิน</h3>
            <form onsubmit="event.preventDefault(); Actions.createGroup(this)" style="margin-top: 16px; display: flex; flex-direction: column; gap: 12px;">
                <input type="text" name="name" placeholder="ชื่อกลุ่ม (เช่น ทริปเชียงใหม่)" required>
                <input type="number" name="perPerson" placeholder="เก็บคนละกี่บาท" required>
                
                <label>รายชื่อสมาชิก (คั่นด้วยจุลภาค ,)</label>
                <textarea name="members" placeholder="เช่น เดย์, ต็อต, ป๋อง" rows="3" required>${STATE.currentUser}</textarea>
                
                <div style="display: flex; justify-content: flex-end; gap: 8px; margin-top: 8px;">
                    <button type="button" class="btn btn-secondary" onclick="App.closeModal()">ยกเลิก</button>
                    <button type="submit" class="btn btn-primary">สร้างกลุ่ม</button>
                </div>
            </form>
        `);
    },

    viewImage(base64) {
        App.openModal(`
            <div style="text-align: center;">
                <img src="${base64}" class="full-img-view">
                <button class="btn btn-secondary" style="margin-top: 16px;" onclick="App.closeModal()">ปิด</button>
            </div>
        `);
    }
};

// --- View Renderers ---
const Views = {
    renderDashboard(container) {
        // Filter transactions for current user
        const txs = STATE.transactions.filter(t => t.user === STATE.currentUser);
        const income = txs.filter(t => t.type === 'income').reduce((sum, t) => sum + t.amount, 0);
        const expense = txs.filter(t => t.type === 'expense').reduce((sum, t) => sum + t.amount, 0);
        const balance = income - expense;

        container.innerHTML = `
            <div class="dashboard-grid">
                <div class="card stat-card">
                    <h3>รายรับรวม</h3>
                    <div class="value income">${Utils.formatCurrency(income)}</div>
                </div>
                <div class="card stat-card">
                    <h3>รายจ่ายรวม</h3>
                    <div class="value expense">${Utils.formatCurrency(expense)}</div>
                </div>
                <div class="card stat-card">
                    <h3>คงเหลือ</h3>
                    <div class="value">${Utils.formatCurrency(balance)}</div>
                </div>
            </div>
            
            <div class="card" style="height: 300px;">
                <canvas id="expenseChart"></canvas>
            </div>
        `;

        // Render Chart
        setTimeout(() => {
            const ctx = document.getElementById('expenseChart').getContext('2d');
            new Chart(ctx, {
                type: 'bar',
                data: {
                    labels: ['รายรับ', 'รายจ่าย', 'คงเหลือ'],
                    datasets: [{
                        label: 'สรุปยอดเงิน',
                        data: [income, expense, balance],
                        backgroundColor: ['#10B981', '#EF4444', '#3B82F6'],
                        borderRadius: 8
                    }]
                },
                options: { responsive: true, maintainAspectRatio: false }
            });
        }, 100);
    },

    renderTransactions(container) {
        const txs = STATE.transactions.filter(t => t.user === STATE.currentUser).sort((a, b) => new Date(b.date) - new Date(a.date));

        if (txs.length === 0) {
            container.innerHTML = `<div style="text-align: center; color: var(--text-muted); padding: 40px;">ยังไม่มีรายการ</div>`;
            return;
        }

        const rows = txs.map(t => `
            <tr>
                <td>${Utils.formatDate(t.date)}</td>
                <td><span class="badge ${t.type === 'income' ? 'badge-income' : 'badge-expense'}">${t.type === 'income' ? 'รายรับ' : 'รายจ่าย'}</span></td>
                <td>${t.category}</td>
                <td>${t.desc || '-'}</td>
                <td style="font-weight: 600; color: ${t.type === 'income' ? 'var(--success)' : 'var(--danger)'}">
                    ${t.type === 'income' ? '+' : '-'}${Utils.formatCurrency(t.amount)}
                </td>
                <td>
                    ${t.image ? `<img src="${t.image}" class="thumb-img" onclick="Actions.viewImage('${t.image}')">` : '-'}
                </td>
                <td>
                    <button class="btn-icon" onclick="Actions.deleteTransaction('${t.id}')"><i class="fa-solid fa-trash"></i></button>
                </td>
            </tr>
        `).join('');

        container.innerHTML = `
            <div class="table-container">
                <table>
                    <thead>
                        <tr>
                            <th>วันที่</th>
                            <th>ประเภท</th>
                            <th>หมวดหมู่</th>
                            <th>รายละเอียด</th>
                            <th>จำนวนเงิน</th>
                            <th>หลักฐาน</th>
                            <th>จัดการ</th>
                        </tr>
                    </thead>
                    <tbody>${rows}</tbody>
                </table>
            </div>
        `;
    },

    renderGroups(container) {
        // Show groups where user is owner OR member
        const myGroups = STATE.groups.filter(g => g.owner === STATE.currentUser || g.members.includes(STATE.currentUser));

        if (myGroups.length === 0) {
            container.innerHTML = `<div style="text-align: center; color: var(--text-muted); padding: 40px;">ยังไม่มีกลุ่มเก็บเงิน</div>`;
            return;
        }

        const cards = myGroups.map(g => {
            const memberListHtml = g.members.map(m => `
                <div class="member-item">
                    <span>${m}</span>
                    <div style="display: flex; alignItems: center; gap: 8px;">
                        <span style="font-size: 0.8rem; color: ${g.paidStatus[m] ? 'var(--success)' : 'var(--danger)'}">
                            ${g.paidStatus[m] ? 'จ่ายแล้ว' : 'ยังไม่จ่าย'}
                        </span>
                        <button onclick="Actions.toggleGroupPayment('${g.id}', '${m}')" class="btn-icon" style="color: ${g.paidStatus[m] ? 'var(--success)' : '#ccc'}">
                            <i class="fa-solid fa-circle-check" style="font-size: 1.2rem;"></i>
                        </button>
                    </div>
                </div>
            `).join('');

            const totalCollected = g.members.reduce((sum, m) => sum + (g.paidStatus[m] ? g.perPerson : 0), 0);
            const totalTarget = g.members.length * g.perPerson;

            return `
                <div class="card">
                    <div class="group-header">
                        <div>
                            <h3 style="font-weight: 600; margin-bottom: 4px;">${g.name}</h3>
                            <span style="font-size: 0.85rem; color: var(--text-muted);">คนละ ${Utils.formatCurrency(g.perPerson)}</span>
                        </div>
                        <div style="text-align: right;">
                            <div style="font-size: 1.2rem; font-weight: 700; color: var(--primary);">${Utils.formatCurrency(totalCollected)}</div>
                            <div style="font-size: 0.8rem; color: var(--text-muted);">จาก ${Utils.formatCurrency(totalTarget)}</div>
                        </div>
                    </div>
                    <div class="member-list">
                        ${memberListHtml}
                    </div>
                </div>
            `;
        }).join('');

        container.innerHTML = `<div class="groups-grid">${cards}</div>`;
    }
};

// Start App
window.addEventListener('DOMContentLoaded', () => App.init());
