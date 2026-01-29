const tg = window.Telegram.WebApp;
const API_URL = "https://petrificant-phung-elliptically.ngrok-free.dev"; 

const urlParams = new URLSearchParams(window.location.search);
let currentStoreId = urlParams.get('id');

// Переменные состояния
let storeCategory = 'goods';
let selectedStars = 0;

async function initStorePage() {
    tg.expand();
    tg.BackButton.show();
    tg.BackButton.onClick(() => { window.location.href = 'index.html'; });

    const currentUserId = String(tg.initDataUnsafe?.user?.id || 0);

    try {
        let storeData;
        if (!currentStoreId) {
            const resp = await fetch(`${API_URL}/stores/`);
            const allStores = await resp.json();
            storeData = allStores.find(s => String(s.owner_id) === currentUserId);
            if (storeData) currentStoreId = storeData.id;
        } else {
            const resp = await fetch(`${API_URL}/stores/${currentStoreId}`);
            storeData = await resp.json();
        }

        if (!storeData) {
            tg.showAlert("Магазин не найден!");
            window.location.href = 'index.html';
            return;
        }

        storeCategory = storeData.category || 'goods';
        const fileSection = document.getElementById('fileUploadSection');
        if (fileSection) {
            fileSection.style.display = storeCategory === 'goods' ? 'block' : 'none';
        }

        document.getElementById('storeName').innerText = storeData.name;
        document.getElementById('storeDescription').innerText = storeData.description || "Без описания";
        
        const avatarUrl = storeData.avatar_url?.startsWith('http') 
            ? storeData.avatar_url 
            : `${API_URL}${storeData.avatar_url || '/static/placeholder.png'}`;
        document.getElementById('storeAvatar').src = avatarUrl;

        const rating = storeData.rating || 5.0;
        const reviews = storeData.reviews_count || 0;
        document.getElementById('ratingValue').innerText = reviews > 0 ? rating.toFixed(1) : "Новый";
        document.getElementById('ratingCount').innerText = reviews > 0 ? `(${reviews} отзывов)` : "";

        const isOwner = String(storeData.owner_id) === currentUserId;
        if (isOwner) {
            document.getElementById('adminControls').style.display = 'flex';
            document.getElementById('itemsTitle').innerText = "Мои товары";
        } else {
            document.getElementById('adminControls').style.display = 'none';
            document.getElementById('itemsTitle').innerText = "Товары магазина";
        }

        renderProducts(storeData.items || [], isOwner);

    } catch (e) {
        tg.showAlert("Ошибка связи с сервером");
    }
}

// --- ИЗМЕНЕНО: Оплата через CryptoBot вместо Telegram Payments ---
async function buyItem(itemId) {
    try {
        tg.MainButton.setText("Создаем счет...").show().showProgress();

        const response = await fetch(`${API_URL}/orders/create`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                item_id: itemId,
                customer_id: tg.initDataUnsafe?.user?.id
            })
        });

        const data = await response.json();
        tg.MainButton.hide();

        if (response.ok && data.pay_url) {
            // Открываем счет CryptoBot. Ссылка откроется ПОВЕРХ Mini App.
            // Пользователь оплатит и просто закроет окно, оставшись в твоем приложении.
            tg.openLink(data.pay_url);
            
            tg.showPopup({
                title: "Счет сформирован",
                message: "Оплатите заказ во всплывающем окне. После оплаты бот пришлет уведомление и кнопки подтверждения сделки.",
                buttons: [{type: 'ok'}]
            });
        } else {
            tg.showAlert("Ошибка: " + (data.detail || "Не удалось создать счет"));
        }
    } catch (e) {
        tg.MainButton.hide();
        tg.showAlert("Ошибка при создании заказа");
    }
}

function setRating(n) {
    selectedStars = n;
    const stars = document.querySelectorAll('.stars-selector span');
    stars.forEach((s, i) => {
        if (i < n) {
            s.innerText = '★';
            s.classList.add('star-active');
        } else {
            s.innerText = '☆';
            s.classList.remove('star-active');
        }
    });
}

function openRatingSheet() {
    document.getElementById('ratingSheet').classList.add('show');
    document.getElementById('ratingOverlay').style.display = 'block';
}

function closeRatingSheet() {
    document.getElementById('ratingSheet').classList.remove('show');
    document.getElementById('ratingOverlay').style.display = 'none';
}

async function submitReview() {
    if (selectedStars === 0) return tg.showAlert("Пожалуйста, выберите количество звезд");

    const data = {
        store_id: parseInt(currentStoreId),
        rating: selectedStars,
        comment: document.getElementById('reviewComment').value
    };

    try {
        const resp = await fetch(`${API_URL}/reviews/create`, {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify(data)
        });

        if (resp.ok) {
            tg.showAlert("Спасибо за отзыв!");
            closeRatingSheet();
            initStorePage(); 
        }
    } catch (e) {
        tg.showAlert("Ошибка при отправке отзыва");
    }
}

function renderProducts(items, isOwner) {
    const grid = document.getElementById('myItemsGrid');
    if (items.length === 0) {
        grid.innerHTML = '<p style="color:var(--hint-color); padding:20px; grid-column:1/3; text-align:center;">Товаров пока нет.</p>';
        return;
    }

    grid.innerHTML = items.map(item => {
        const itemImg = item.image_url?.startsWith('http') 
            ? item.image_url 
            : `${API_URL}${item.image_url || '/static/item-placeholder.png'}`;
            
        return `
            <div class="store-card" style="display: flex; flex-direction: column; height: auto; padding: 10px;">
                <img src="${itemImg}" style="width:100%; height:120px; object-fit:cover; border-radius:10px; margin-bottom:8px;">
                <div style="flex:1; text-align: left;">
                    <h4 style="margin:0; font-size:14px; line-height:1.2;">${item.name}</h4>
                    <p style="margin:5px 0; font-size:15px; color:var(--btn-color); font-weight:bold;">${item.price} ₽</p>
                </div>
                ${isOwner ? 
                    `<button onclick="deleteItem(${item.id})" style="background:var(--sec-bg-color); border:none; border-radius:8px; padding:5px; margin-top:5px; color:red;">🗑 Удалить</button>` : 
                    `<button onclick="buyItem(${item.id})" style="background:var(--btn-color); color:white; border:none; border-radius:8px; padding:8px; width:100%; font-weight:600; font-size:12px;">Купить</button>`
                }
            </div>
        `;
    }).join('');
}

function openItemSheet() {
    document.getElementById('itemSheet').classList.add('show');
    document.getElementById('itemOverlay').style.display = 'block';
}

function closeItemSheet() {
    document.getElementById('itemSheet').classList.remove('show');
    document.getElementById('itemOverlay').style.display = 'none';
}

function previewItemImage(input) {
    const file = input.files[0];
    if (file) {
        const reader = new FileReader();
        reader.onload = (e) => {
            const preview = document.getElementById('itemPreview');
            preview.src = e.target.result;
            preview.style.display = 'block';
            document.getElementById('itemPlusIcon').style.display = 'none';
        }
        reader.readAsDataURL(file);
    }
}

async function createNewItem() {
    const name = document.getElementById('itemName').value.trim();
    const price = document.getElementById('itemPrice').value;
    const desc = document.getElementById('itemDesc').value.trim();
    const fileInput = document.getElementById('itemFileInput');
    const digitalFile = document.getElementById('digitalFile');

    if (!name || !price) return tg.showAlert("Заполните название и цену!");

    const formData = new FormData();
    formData.append('name', name);
    formData.append('price', price);
    formData.append('description', desc);
    formData.append('store_id', currentStoreId);
    
    if (fileInput.files[0]) formData.append('file', fileInput.files[0]);
    
    if (storeCategory === 'goods' && digitalFile && digitalFile.files[0]) {
        formData.append('digital_content', digitalFile.files[0]);
    }

    tg.MainButton.setText("Публикуем...").show().showProgress();

    try {
        const response = await fetch(`${API_URL}/products/create`, {
            method: 'POST',
            body: formData
        });

        if (response.ok) {
            tg.showAlert("Успешно добавлено!");
            closeItemSheet();
            initStorePage();
        } else {
            tg.showAlert("Ошибка при создании товара");
        }
    } catch (e) {
        tg.showAlert("Нет связи с сервером");
    } finally {
        tg.MainButton.hide();
        tg.MainButton.hideProgress();
    }
}

async function deleteItem(id) {
    tg.showConfirm("Вы уверены?", async (ok) => {
        if (ok) {
            try {
                const resp = await fetch(`${API_URL}/products/${id}`, { method: 'DELETE' });
                if (resp.ok) initStorePage();
            } catch (e) {
                tg.showAlert("Ошибка удаления");
            }
        }
    });
}

initStorePage();