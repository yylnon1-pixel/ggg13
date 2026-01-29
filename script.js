const tg = window.Telegram.WebApp;

// Убедись, что BACKEND_URL совпадает с твоим актуальным ngrok!
const BACKEND_URL = "https://petrificant-phung-elliptically.ngrok-free.dev";
const API_URL = `${BACKEND_URL}/api`;

tg.expand();
tg.ready();

let userStore = null; 

// Заголовки для обхода защиты ngrok и корректной работы API
const requestHeaders = {
    "ngrok-skip-browser-warning": "true",
    "Content-Type": "application/json"
};

// 1. Инициализация профиля
function initProfile() {
    const user = tg.initDataUnsafe?.user;
    if (user) {
        document.getElementById('user-name').innerText = user.first_name || user.username || "User";
        if (user.photo_url) {
            const img = document.getElementById('user-photo');
            img.src = user.photo_url;
            img.style.display = 'block';
        }
    }
    tg.setHeaderColor(tg.themeParams.header_bg_color || tg.themeParams.bg_color);
}

// 2. Проверка: есть ли у юзера свой магазин (ТВОЯ ЛОГИКА)
async function checkUserStore() {
    const userId = String(tg.initDataUnsafe?.user?.id || 0);
    try {
        const response = await fetch(`${API_URL}/stores/`, { headers: requestHeaders });
        if (!response.ok) throw new Error('Ошибка сети');
        const stores = await response.json();
        
        userStore = stores.find(s => String(s.owner_id) === userId);
        
        const myBtn = document.getElementById('myBusinessBtn');
        if (myBtn) {
            if (userStore) {
                myBtn.innerText = "Shop"; 
                myBtn.style.background = "var(--btn-color)";
            } else {
                myBtn.innerText = "My";
            }
        }
    } catch (e) {
        console.error("Ошибка при проверке владельца магазина", e);
    }
}

// 3. Логика кнопки "MY" / "SHOP" (ФИКС ПУТИ)
function handleMyBusiness() {
    if (userStore) {
        // Убрали / перед названием файла
        window.location.href = `store_admin.html?id=${userStore.id}`;
    } else {
        window.location.href = `create_store.html`;
    }
}

// 4. Загрузка общего каталога (ТВОЯ ЛОГИКА + АВАТАРКИ)
async function loadCatalog(filter = 'products') {
    const content = document.getElementById('content');
    if (!content) return;
    
    content.innerHTML = '<p style="text-align:center; opacity:0.5; margin-top:50px;">Загрузка...</p>';

    try {
        const response = await fetch(`${API_URL}/stores/`, { headers: requestHeaders });
        if (!response.ok) throw new Error('Ошибка сервера');
        const stores = await response.json();
        
        const filteredStores = stores.filter(s => s.category === filter);

        if (filteredStores.length === 0) {
            content.innerHTML = `<p style="text-align:center; color:var(--hint-color); margin-top:50px;">Магазинов в категории "${filter}" пока нет</p>`;
            return;
        }

        content.innerHTML = filteredStores.map(s => {
            let avatarPath = s.avatar_url || "";
            if (avatarPath.startsWith('/')) {
                avatarPath = avatarPath.substring(1);
            }

            const avatar = avatarPath 
                ? (avatarPath.startsWith('http') ? avatarPath : `${BACKEND_URL}/${avatarPath}`)
                : 'https://via.placeholder.com/60';

            return `
                <div class="store-card" onclick="goToStore(${s.id})">
                    <img src="${avatar}" class="store-img" onerror="this.src='https://via.placeholder.com/60'">
                    <div class="store-info">
                        <h4 class="store-name">${s.name}</h4>
                        <p class="store-cat">${s.description || 'Без описания'}</p>
                        <div style="font-size: 11px; margin-top: 4px; color: var(--btn-color)">
                            ⭐ ${s.rating ? s.rating.toFixed(1) : '5.0'}
                        </div>
                    </div>
                    <span style="color: var(--hint-color); opacity: 0.5; font-size: 20px;">❯</span>
                </div>
            `;
        }).join('');
    } catch (e) {
        console.error("Ошибка каталога:", e);
        content.innerHTML = '<p style="color:red; text-align:center; padding:20px;">Ошибка загрузки</p>';
    }
}

// 5. Переход в магазин (ФИКС ПУТИ)
function goToStore(id) {
    if (window.Telegram?.WebApp?.HapticFeedback) {
        tg.HapticFeedback.impactOccurred('light'); 
    }
    // Убрали / перед названием файла
    window.location.href = `store.html?id=${id}`;
}

// 6. Переключение вкладок (ТВОЯ ЛОГИКА)
async function switchTab(type, el) {
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    el.classList.add('active');
    
    if (window.Telegram?.WebApp?.HapticFeedback) {
        tg.HapticFeedback.selectionChanged();
    }
    
    await loadCatalog(type);
}

// ЗАПУСК
async function main() {
    initProfile();
    await checkUserStore();
    await loadCatalog('products');
}

main();